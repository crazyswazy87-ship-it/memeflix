/**
 * recalculate-scores  (Appwrite Function, runtime: Bun)
 *
 * SCHEDULE  every 10 minutes (cron: star-slash-10 star star star star)
 *
 * Trending uses a time-decay formula (score * e^(-hours/24)), so it changes even when
 * nobody interacts with a post. Computing it in the browser only at like/save time left
 * Explore ranked by stale numbers AND cost 2-3 extra writes per click. This job owns it:
 * it recomputes topScore / trendingScore for posts from the last 7 days (older posts have
 * decayed to ~0) and zeroes trending for posts that just aged out.
 *
 * Turn it on in the app with  VITE_SERVER_SCORES=on  (the browser then stops writing scores).
 */
import { Client, Databases, Query } from "node-appwrite";

type Ctx = {
  res: { json: (body: unknown, status?: number) => unknown };
  log: (msg: unknown) => void;
  error: (msg: unknown) => void;
};

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

const WINDOW_DAYS = 7;
const PAGE = 100;
const MAX_TRENDING = 2_147_483_647; // keep inside a 32-bit integer attribute

function scores(p: { $createdAt: string; likesCount?: number; savesCount?: number; repostCount?: number }) {
  const likes = p.likesCount || 0;
  const saves = p.savesCount || 0;
  const reposts = p.repostCount || 0;
  const hours = Math.max((Date.now() - new Date(p.$createdAt).getTime()) / 3_600_000, 1);

  const topScore = likes * 2 + saves * 5 + reposts * 3;
  const raw = topScore * Math.exp(-hours / 24) * (1 + (likes + saves + reposts) / hours);
  const trendingScore = Math.min(Math.round(Number.isFinite(raw) ? raw : 0), MAX_TRENDING);

  return { topScore, trendingScore };
}

export default async ({ res, log, error }: Ctx) => {
  try {
    const client = new Client()
      .setEndpoint(env("APPWRITE_FUNCTION_API_ENDPOINT"))
      .setProject(env("APPWRITE_FUNCTION_PROJECT_ID"))
      .setKey(env("APPWRITE_API_KEY"));
    const db = new Databases(client);
    const databaseId = env("DATABASE_ID");
    const postsId = env("POSTS_COLLECTION_ID");

    const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
    let updated = 0;
    let seen = 0;
    let cursor: string | null = null;

    for (;;) {
      const queries = [
        // index needed: posts.$createdAt (system attribute, already indexed by Appwrite)
        Query.greaterThan("$createdAt", since),
        Query.orderAsc("$createdAt"),
        Query.limit(PAGE),
        Query.select(["$id", "$createdAt", "likesCount", "savesCount", "repostCount", "topScore", "trendingScore"]),
      ];
      if (cursor) queries.push(Query.cursorAfter(cursor));

      const page = await db.listDocuments(databaseId, postsId, queries);
      for (const p of page.documents as unknown as Array<Parameters<typeof scores>[0] & {
        $id: string; topScore?: number; trendingScore?: number;
      }>) {
        seen++;
        const next = scores(p);
        // only write when something actually changed -> far fewer writes
        if (next.topScore !== p.topScore || next.trendingScore !== p.trendingScore) {
          await db.updateDocument(databaseId, postsId, p.$id, next);
          updated++;
        }
      }
      if (page.documents.length < PAGE) break;
      cursor = page.documents[page.documents.length - 1].$id;
    }

    // posts that just left the window still hold their last trending value -> zero them once
    const stale = await db.listDocuments(databaseId, postsId, [
      Query.lessThanEqual("$createdAt", since),
      Query.greaterThan("trendingScore", 0),
      Query.limit(PAGE),
      Query.select(["$id"]),
    ]);
    for (const p of stale.documents) {
      await db.updateDocument(databaseId, postsId, p.$id, { trendingScore: 0 });
      updated++;
    }

    log(`checked ${seen} recent posts, wrote ${updated}`);
    return res.json({ ok: true, seen, updated });
  } catch (e) {
    error(e instanceof Error ? e.message : String(e));
    return res.json({ ok: false }, 500);
  }
};
