# Memeflix performance audit and changes

Everything below was checked against the code in the ZIP. Items marked UNVERIFIED need a real Appwrite project to confirm.

## 1. Current architecture (before)
- Vite + React + TS SPA. All 40+ pages were imported eagerly through one barrel file (`_root/index.ts`) so the first download contained admin, moderation and analytics code.
- One 1,700-line data layer `lib/appwrite/api.ts` + one hooks file. No shared QueryClient config, no persistence, `refetchInterval: 5000` on notifications.
- Feed: Home loaded one big list and ran `getDocument(creator)` per post. Like/save state was computed per card.
- Admin analytics downloaded up to 1,000 posts + 1,000 users + 1,000 follows and summed them in the browser.
- Static assets: 177 MB in `public/` (145 MB were emoji PNGs, 1024x1024 files shown at ~46px).

## 2. Biggest problems (ranked)
**CRITICAL**
1. Notifications: every 5 s, per open tab, 1 list (limit 50) + up to 50 sender `getDocument` calls, plus a second 5 s poller for counts. 
2. 177 MB of static assets (emoji picker pulled hundreds of 0.5-1.5 MB PNGs).
3. Admin analytics: three `limit(1000)` downloads + browser maths (and silently wrong above 1,000 rows).
4. Like/save/follow recounted whole collections and overwrote counters (race conditions, capped at 25 rows by default so counts were wrong past 25).

**HIGH**
5. Search and feed N+1: one `getDocument(creator)` per post / one `listDocuments(likes)` per post.
6. No route splitting: Home downloaded every page.
7. Errors swallowed: failed like/save/follow/delete looked successful.

**MEDIUM** : trending/top scores written from the browser (2-3 extra writes per click, stale for idle posts); orphaned image files after post delete; stray `tailwind@2` dependency; `console.log` of the user object in AdminRoute.

**LOW** : 5 unreachable files; `/public/...` URLs that only work in dev.

## 3. N+1 report
| Where | Before | After |
|---|---|---|
| `getNotifications` | 1 + up to 50 per 5 s | 2 requests (list + one `Query.equal("$id", ids)`), no polling |
| `searchPosts` / feed / saved posts | 1 per result for creator | 0 extra: `Query.select` pulls `creator.*` fields in the same response |
| Likes per post (`getPostsWithLikes`) | 1 per post | removed (unused; counts live on the post) |
| My like/my save per card | up to 2-3 per card | 2 requests per feed page, batched (`loadMyPostState`) |
| Follow state per `UserCard` | 1 + 2 counts per card | 1 per list (`loadFollowState`); counts read from the user document |
Verified by unit tests (`tests/api.test.ts`): 30 notifications = 2 requests; 10 posts = 2 requests; 12 user cards = 1 request.

## 4. Appwrite read changes
Home/Explore: 10 per page with cursors. Every list uses `Query.select` so unused fields (e-mail, phone) are not sent. Follower/following counts are atomic counters on the user document. `getNewFollowers`, `getFollowersCount`, `getFollowingCount` use `limit(1)` and read `total`. Username availability check now `limit(2)` + `select(["$id"])`.

## 5. React Query strategy
Defined in `lib/react-query/queryClient.ts`.
| Data | staleTime | Notes |
|---|---|---|
| default | 60 s | gcTime 24 h, no refetch on window focus, retry max 2, never retry 4xx except 429 |
| Home / Explore | 5 min | infinite, max 3 pages (30 posts), persisted to localStorage, `keepPreviousData` on tab switch |
| notifications | 120 s | updated by Realtime, refetch only on focus/reconnect |
| my like/save/follow state | 10 min | not persisted |
| current user | 10 min | not persisted |
| search | 5 min | |
Persisted: Home and Explore feed queries only (24 h, versioned `CACHE_BUSTER`), partitioned by authenticated account ID so private/visibility-scoped feed snapshots cannot be restored under another account. Anonymous sessions do not persist. User-scoped profiles, saved posts, notifications, notes and interaction state are not persisted. Cache buster 2 invalidates old payloads. All account partitions are cleared on sign-out.
Mutations: like, save, unsave, follow, unfollow, delete are optimistic with rollback and an error toast. Lists are patched in place (`patchPostInCaches`) instead of invalidated, because invalidating an infinite query refetches every loaded page.

## 6. Redis: what to do
**Recommendation: do not add Redis yet.** At hundreds to a few thousand users the cost drivers were the N+1s, polling and bulk downloads, all now fixed without Redis. Redis only helps for identical public reads hit by many people at once.
If you outgrow that: deploy `functions/hot-feed` (written, type-checked, NOT wired into the app, NOT run against a real Redis).
- Keys: `memeflix:feed:<trending|top|latest>:<cursor|first>`
- TTL: trending 30 s, top 120 s, latest 20 s. Staleness is bounded by TTL, so no invalidation code is needed and Appwrite stays the only source of truth.
- Do not cache: per-user data (notifications, my likes/saves, follow state), anything permission-scoped.
- Credentials: `REDIS_URL` only in the Function environment. Falls back to Appwrite when Redis is down.

## 7. Index plan
See `docs/INDEXES.md`.

## 8. Images
- Done: static assets 177 MB -> 8.3 MB (emoji 145 MB -> 1.6 MB; resized to 192 px, 256-colour PNG, visual check recommended). New uploads are compressed in the browser to <= 1600 px WebP (`compressImageForUpload`; GIFs and files under 250 KB untouched).
- Feed images got `decoding="async"` and (when enabled) `srcset`. 
- Opt-in: `VITE_IMAGE_TRANSFORMS=on` serves resized WebP via Appwrite. It is off by default because transformations are not on the Free plan.
- Existing post images already in Storage stay full size until transformations are enabled.

## 9. Analytics
`getAdminAnalytics` = 5-6 small requests: three `limit(1)` totals, top 10 posts, last-7-day count, and one `platform_stats/global` document maintained by the `platform-stats` Function (event counters + nightly exact recount). Payload is a few KB instead of ~3,000 documents. Falls back (flagged `approximate`) to the newest 100 posts if the Function is not deployed. User analytics now pages through the user's own posts instead of silently stopping at 25.

## 10. Realtime
`hooks/useNotificationsRealtime.ts`, mounted once in `RootLayout`. Create / update / delete events patch the cache; the sender profile is fetched once and cached. Unread badges and the notification sound react to the cache automatically. Covered by `tests/realtime.test.tsx`. Not replaced with Realtime: likes/counts on other people's posts (low value, adds connections).

## 11. Security findings
1. **VERIFY NOW: admin gate is client-side.** `AdminRoute` trusts `user.isAdmin` / `isMods` from the users document. If a user can update their own document (they can for profile edits) and the collection allows writing those fields, anyone can promote themselves. Fix in Appwrite: use Auth Labels/Teams for admin, or remove `isAdmin`/`isMods` from user-writable permissions. UNVERIFIED because permissions live in your Appwrite console, not the ZIP.
2. Notifications were created with default permissions; now receiver-only (needs Document security ON, see APPWRITE_SETUP.md).
3. `.env.local` and `.git` were inside the ZIP. `.env.local` is gitignored and contains only public IDs (no server keys found). Do not share ZIPs with `.git` if the repo history ever held secrets.
4. No Redis/API keys exist in any `VITE_` variable. `.env.example` warns against adding any.
5. Counters (`likesCount` etc.) are written from the browser, so a malicious user could set them directly. Real fix is making counters server-only (a Function on like/save events). Not done: it is a larger change.
6. `console.log` of the whole user object in AdminRoute removed.

## 12. Code cleanup
Removed (no importers anywhere): `component/ShinyText.tsx`, `components/bits/ShinyText.tsx`, `components/shared/PostForm.tsx`, `components/shared/PostRates.tsx`, `_root/pages/UpdatePost.tsx`. Removed from api.ts: `getPostsWithLikes`, `getInfinitePosts`, duplicated hook-in-api functions. Removed dependency `tailwind@2`.
Not touched: `_root/index.ts` barrel (now unused by App; safe to delete after you confirm), the stray `@/` folder at the project root (a mis-generated `skeleton.tsx` copy).

## 13. Order to roll out
1. Create indexes (docs/INDEXES.md). 2. `npm install`, `npm run build`, deploy. 3. Notifications collection permissions. 4. Deploy `platform-stats`, run once. 5. Deploy `recalculate-scores`, then set `VITE_SERVER_SCORES=on`. 6. Upgrade to Pro + `VITE_IMAGE_TRANSFORMS=on` when ready. 7. Redis later, only if monitoring shows hot public reads.
