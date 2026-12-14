# What you must configure in Appwrite (the app cannot do this for you)

## 1. Indexes (biggest read/speed win, takes 10 minutes)
Follow `docs/INDEXES.md`. Without `ft_caption` / `ft_username` search throws; without the unique indexes duplicate likes/follows are still possible.

## 2. Atomic counters need Appwrite >= 1.7
`incrementDocumentAttribute` is used for likes / saves / reposts / followers. On older servers the code falls back to read-then-write automatically (still works, not race-proof).
Make sure `likesCount, savesCount, repostCount, followersCount, followingCount` are **integer** attributes with default 0 and no max.

## 3. Notifications collection
- Collection permissions: `create` for role `users`; **remove** `read` / `update` / `delete` from the collection level.
- Turn **Document security ON**. The app now creates each notification with read/update/delete limited to the receiver, so users only see (and receive over Realtime) their own.
- Old notifications keep their old permissions until you migrate them.

## 4. platform_stats collection + Functions (admin dashboard)
1. Create collection `platform_stats` (attributes in INDEXES.md). Collection permissions: none (the Function sets the document permission).
2. Create three Functions, runtime **Bun 1.x**, entrypoint `src/main.ts`, install command `bun install`, root directory `functions/<name>`:

| Function | Trigger | Env vars |
|---|---|---|
| `platform-stats` | Events: `databases.<DB>.collections.<likes>.documents.*.create`, `.delete`, same for saves, and `...posts.documents.*.create`. Schedule: `0 3 * * *` | DATABASE_ID, POSTS_COLLECTION_ID, LIKES_COLLECTION_ID, SAVES_COLLECTION_ID, STATS_COLLECTION_ID, STATS_READ_ROLE (`label:admin` or `team:<id>`) |
| `recalculate-scores` | Schedule `*/10 * * * *` | DATABASE_ID, POSTS_COLLECTION_ID |
| `hot-feed` (optional) | HTTP, execute access: any | DATABASE_ID, POSTS_COLLECTION_ID, REDIS_URL |

3. Function API key scopes: `databases.read`, `databases.write` only.
4. Run `platform-stats` once manually (Executions -> Execute now) to create and fill the stats document.
5. Give your admin account the Auth label `admin` (Auth -> user -> Labels) so it can read the stats document.
6. Only then set `VITE_SERVER_SCORES=on` for the app build (stops the browser writing scores).

Until step 4 is done the admin dashboard still works: it shows totals computed from the newest 100 posts and the `approximate` flag is true.

## 5. Image transformations (optional)
Not available on the Free plan. On Pro set `VITE_IMAGE_TRANSFORMS=on`. Uploads are already compressed in the browser regardless.

## 6. Realtime
Nothing to enable - it is on by default. If notifications stop arriving instantly, check the browser console for a WebSocket error (usually a blocked `wss://` on a proxy/CDN).

## 7. Redis (only if you deploy `hot-feed`)
Use a managed Redis (Upstash / Redis Cloud). Put `REDIS_URL` in the Function's variables only. Not needed at your current size; see REPORT.md section 6.


## 8. Comments and reactions
Create the `comments` and `comment_reactions` collections and indexes listed in `docs/INDEXES.md`. Add `commentsCount` to posts and the reaction counter fields to comments as integer attributes with default 0. Enable Document security; comment read access is public per document, and reaction records are private to their author. The app currently rejects comments on non-public posts, but strict enforcement against direct API writes requires a server-side validation function.
