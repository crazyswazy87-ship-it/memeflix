/**
 * hot-feed  (Appwrite Function, runtime: Bun)  -  OPTIONAL, not wired into the app by default.
 *
 * Redis sits BETWEEN the app and Appwrite for the public lists every user asks for at the
 * same moment (Explore trending / top, first page of Home). Appwrite is still the only source
 * of truth: entries expire on their own after a short TTL and are deleted on new posts.
 *
 *   GET ?list=trending|top|latest&cursor=<postId>
 *   -> { documents, nextCursor, cache: "hit" | "miss" | "bypass" }
 *
 * Redis credentials live ONLY in this function's environment (REDIS_URL) - never in VITE_*.
 * If Redis is down the function silently falls back to Appwrite ("bypass").
 *
 * Cache keys   memeflix:feed:<list>:<cursor|first>
 * TTL          trending 30s, top 120s, latest 20s   (stale for at most that long)
 */
import { Client, Databases, Query } from "node-appwrite";
import Redis from "ioredis";

type Ctx = {
  req: { query?: Record<string, string | undefined> };
  res: { json: (body: unknown, status?: number, headers?: Record<string, string>) => unknown };
  error: (msg: unknown) => void;
};

const LISTS = {
  trending: { order: "trendingScore", ttl: 30 },
  top: { order: "topScore", ttl: 120 },
  latest: { order: "$createdAt", ttl: 20 },
} as const;
type ListName = keyof typeof LISTS;

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

let redis: Redis | null = null;
function getRedis(): Redis | null {
  if (!process.env.REDIS_URL) return null;
  redis ??= new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 800,
    lazyConnect: false,
  });
  redis.on("error", () => undefined); // never crash the function because of the cache
  return redis;
}

export default async ({ req, res, error }: Ctx) => {
  const list = (req.query?.list ?? "trending") as ListName;
  if (!(list in LISTS)) return res.json({ error: "unknown list" }, 400);
  const cursor = req.query?.cursor || null;
  if (cursor && !/^[A-Za-z0-9_.-]{1,36}$/.test(cursor)) return res.json({ error: "bad cursor" }, 400);

  const key = `memeflix:feed:${list}:${cursor ?? "first"}`;
  const cache = getRedis();

  try {
    if (cache) {
      const hit = await cache.get(key);
      if (hit) return res.json({ ...JSON.parse(hit), cache: "hit" }, 200, { "cache-control": "public, max-age=10" });
    }
  } catch {
    /* Redis unavailable -> continue to Appwrite */
  }

  try {
    const client = new Client()
      .setEndpoint(env("APPWRITE_FUNCTION_API_ENDPOINT"))
      .setProject(env("APPWRITE_FUNCTION_PROJECT_ID"))
      .setKey(env("APPWRITE_API_KEY"));
    const db = new Databases(client);

    const queries = [
      Query.orderDesc(LISTS[list].order),
      Query.limit(10),
      Query.select(["*", "creator.$id", "creator.username", "creator.imageUrl", "creator.isVerified"]),
    ];
    if (cursor) queries.push(Query.cursorAfter(cursor));

    const page = await db.listDocuments(env("DATABASE_ID"), env("POSTS_COLLECTION_ID"), queries);
    const payload = {
      documents: page.documents,
      nextCursor: page.documents.length === 10 ? page.documents[page.documents.length - 1].$id : null,
    };

    try {
      if (cache) await cache.set(key, JSON.stringify(payload), "EX", LISTS[list].ttl);
    } catch {
      /* ignore cache write failures */
    }

    return res.json({ ...payload, cache: cache ? "miss" : "bypass" }, 200, { "cache-control": "public, max-age=10" });
  } catch (e) {
    error(e instanceof Error ? e.message : String(e));
    return res.json({ error: "feed unavailable" }, 500);
  }
};
