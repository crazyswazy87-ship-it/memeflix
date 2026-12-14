/**
 * platform-stats  (Appwrite Function, runtime: Bun - runs TypeScript directly, no build step)
 *
 * Keeps ONE small document  platform_stats/global  that the admin dashboard reads
 * instead of downloading thousands of posts / users / follows.
 *
 * Triggers (configure in Appwrite Console -> Functions -> Settings):
 *   EVENTS   databases.*.collections.<LIKES_ID>.documents.*.create / .delete
 *            databases.*.collections.<SAVES_ID>.documents.*.create / .delete
 *            databases.*.collections.<POSTS_ID>.documents.*.create     (counts reposts)
 *   SCHEDULE 0 3 * * *     (nightly full reconcile - the authoritative recount)
 *
 * Appwrite stays the source of truth: if this document ever drifts, the nightly
 * reconcile overwrites it with exact numbers.
 */
import { Client, Databases, Permission, Query, Role } from "node-appwrite";

type Ctx = {
  req: {
    headers: Record<string, string | undefined>;
    bodyJson?: Record<string, unknown>;
  };
  res: { json: (body: unknown, status?: number) => unknown };
  log: (msg: unknown) => void;
  error: (msg: unknown) => void;
};

const env = (name: string, fallback?: string): string => {
  const value = process.env[name] ?? fallback;
  if (value === undefined) throw new Error(`Missing environment variable ${name}`);
  return value;
};

const STAT_DOC_ID = "global";

function setup() {
  const client = new Client()
    .setEndpoint(env("APPWRITE_FUNCTION_API_ENDPOINT"))
    .setProject(env("APPWRITE_FUNCTION_PROJECT_ID"))
    .setKey(env("APPWRITE_API_KEY")); // function-scoped key: databases.read/write only

  return {
    db: new Databases(client),
    databaseId: env("DATABASE_ID"),
    postsId: env("POSTS_COLLECTION_ID"),
    likesId: env("LIKES_COLLECTION_ID"),
    savesId: env("SAVES_COLLECTION_ID"),
    statsId: env("STATS_COLLECTION_ID", "platform_stats"),
    readRole: env("STATS_READ_ROLE", "label:admin"),
  };
}

type Setup = ReturnType<typeof setup>;
type Totals = { totalLikes: number; totalSaves: number; totalReposts: number };

const roleFromString = (role: string) => {
  const [kind, id] = role.split(":");
  if (kind === "team" && id) return Role.team(id);
  if (kind === "label" && id) return Role.label(id);
  return Role.label("admin");
};

async function ensureStatsDoc(s: Setup) {
  try {
    await s.db.getDocument(s.databaseId, s.statsId, STAT_DOC_ID);
  } catch (e: unknown) {
    if ((e as { code?: number }).code !== 404) throw e;
    await s.db.createDocument(
      s.databaseId,
      s.statsId,
      STAT_DOC_ID,
      { totalLikes: 0, totalSaves: 0, totalReposts: 0, updatedAt: new Date().toISOString() },
      [Permission.read(roleFromString(s.readRole))]
    );
  }
}

async function bump(s: Setup, attribute: keyof Totals, delta: number) {
  await ensureStatsDoc(s);
  const amount = Math.abs(delta);
  // atomic server-side increment: concurrent likes can never overwrite each other
  if (delta >= 0) {
    await s.db.incrementDocumentAttribute(s.databaseId, s.statsId, STAT_DOC_ID, attribute, amount);
  } else {
    await s.db.decrementDocumentAttribute(s.databaseId, s.statsId, STAT_DOC_ID, attribute, amount, 0);
  }
}

/** Exact recount by paging posts 100 at a time (cursor pagination, selects only counters). */
async function reconcile(s: Setup, log: Ctx["log"]): Promise<Totals & { posts: number }> {
  const totals: Totals = { totalLikes: 0, totalSaves: 0, totalReposts: 0 };
  let cursor: string | null = null;
  let posts = 0;

  for (;;) {
    const queries = [
      Query.limit(100),
      Query.orderAsc("$id"),
      Query.select(["$id", "likesCount", "savesCount", "repostCount"]),
    ];
    if (cursor) queries.push(Query.cursorAfter(cursor));

    const page = await s.db.listDocuments(s.databaseId, s.postsId, queries);
    for (const p of page.documents as Array<Record<string, unknown>>) {
      totals.totalLikes += Number(p.likesCount) || 0;
      totals.totalSaves += Number(p.savesCount) || 0;
      totals.totalReposts += Number(p.repostCount) || 0;
    }
    posts += page.documents.length;
    if (page.documents.length < 100) break;
    cursor = page.documents[page.documents.length - 1].$id;
  }

  await ensureStatsDoc(s);
  await s.db.updateDocument(s.databaseId, s.statsId, STAT_DOC_ID, {
    ...totals,
    updatedAt: new Date().toISOString(),
  });

  log(`reconciled ${posts} posts`);
  return { ...totals, posts };
}

export default async ({ req, res, log, error }: Ctx) => {
  try {
    const s = setup();
    const trigger = req.headers["x-appwrite-trigger"];
    const event = req.headers["x-appwrite-event"] ?? "";

    if (trigger === "event") {
      const created = event.endsWith(".create");
      const deleted = event.endsWith(".delete");
      if (!created && !deleted) return res.json({ ok: true, ignored: event });
      const delta = created ? 1 : -1;

      if (event.includes(`.collections.${s.likesId}.`)) await bump(s, "totalLikes", delta);
      else if (event.includes(`.collections.${s.savesId}.`)) await bump(s, "totalSaves", delta);
      else if (event.includes(`.collections.${s.postsId}.`) && created) {
        // a post with originalPostId set is a repost ("reuse")
        if (req.bodyJson?.originalPostId) await bump(s, "totalReposts", 1);
      }
      return res.json({ ok: true, event });
    }

    // schedule or manual execution = full authoritative recount
    const result = await reconcile(s, log);
    return res.json({ ok: true, ...result });
  } catch (e) {
    error(e instanceof Error ? e.message : String(e));
    return res.json({ ok: false }, 500);
  }
};
