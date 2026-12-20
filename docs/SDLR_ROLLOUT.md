# SDLR — Scroll, Discover, Learn, Repeat

SDLR replaces Memeflix's current chronological-only Home ranking and the
simple likes/saves/reposts Explore score with a multi-signal discovery system.

## Current repository findings

- Home currently calls `getRecentPosts()`, which sorts by `$createdAt`.
- Explore currently calls `getExplorePosts()`, which sorts only by
  `trendingScore` or `topScore`.
- The existing score uses likes, saves and repost counts with a 24-hour decay.
- Reuse posts already store `originalPostId`; `incrementRepostCount()`
  resolves the root post and increments its repost counter.
- Follow relationships are stored in the existing follows collection.
- The current app does not persist feed impressions, watch duration, skips,
  or per-user interest profiles.
- Existing Functions recalculate aggregate scores, but there is no social graph
  ranking or event-driven interest-learning pipeline.

## SDLR engines

1. **Social Pulse** — measure activity from followed users, mutual connections
   and permitted community-level aggregates.
2. **Meme Chain** — retain the root post identity and record each reshare as a
   separate propagation event with its parent reshare, creator and visibility.
3. **Interest DNA** — update a viewer's interest profile from meaningful
   behaviours: completion, watch duration, replay, likes, saves, reshares,
   comments, skips and explicit negative feedback.

## Ranking model

The first scoring model uses normalized signals:

| Signal | Initial weight |
|---|---:|
| Personal relevance | 30% |
| Circle activity | 25% |
| Interaction quality | 20% |
| Recent velocity | 15% |
| Novelty | 10% |

Freshness and repeated-exposure discounts are applied after the weighted sum.
These are starting weights, not fixed truths; tune them from measured user
outcomes and guardrails.

The pure scoring implementation is in `src/lib/sdlr/scoring.ts`.

## Pulse surfaces

- **Global Pulse** — platform-wide momentum.
- **Circle Pulse** — momentum among followed and mutual connections.
- **Rising Memes** — posts with accelerating recent engagement.
- **Neighbourhood Pulse** — trends within opt-in, privacy-safe communities.

The first Home feed should be a hybrid: circle-relevant candidates plus a
controlled amount of global discovery. Do not let the friend graph become a
filter that prevents users from discovering new creators.

## Appwrite data requirements

The current collections are not enough to fully implement SDLR. Add these
collections (or equivalent schemas) before enabling the complete pipeline:

### post_events
- `postId` string, required
- `actorId` string, required
- `eventType` string, required
- `watchMs` integer, optional
- `source` string, optional (home, explore, profile, reshare)
- `createdAt` datetime/string, required
- `sessionId` string, optional
- `visibilityScope` string, required

Recommended indexes: `postId + createdAt`, `actorId + createdAt`,
`eventType + createdAt`.

### reshare_chains
- `originalPostId` string, required
- `resharePostId` string, required
- `resharedBy` string, required
- `parentReshareId` string, optional
- `createdAt` datetime/string, required
- `visibility` string, required

Recommended unique index: `resharePostId`. Add indexes for
`originalPostId + createdAt` and `resharedBy + createdAt`.

### user_interests
- `userId` string, required and unique
- `interestWeights` string (JSON) or structured category attributes
- `updatedAt` datetime/string

### social_signals
- `viewerId` string, required
- `postId` string, required
- `circleScore` float/double
- `interactionCount` integer
- `windowStart` and `windowEnd`

Recommended unique index: `viewerId + postId`. Prefer aggregated data over
exposing individual friends' private activity.

### feed_impressions
- `viewerId`, `postId`, `shownAt`, `surface`, `sessionId`
- Store bounded/retained impression history; avoid unbounded per-user reads.

## Implementation and rollout order

1. Deploy the pure scoring engine and verify its unit tests.
2. Create the collections and indexes above in Appwrite; set document-level
   permissions so users cannot read or write other users' private signals.
3. Add a server-side event ingestion Function. Validate event type, viewer,
   visibility and rate limits; never trust client-submitted counters.
4. Add an aggregation Function to update interest profiles, circle momentum
   and trend velocity asynchronously.
5. Add candidate generation: followed creators, mutual-network activity,
   global rising candidates and eligible public content.
6. Rank candidates with SDLR, then apply diversity, visibility, moderation,
   blocked-user and already-seen filters.
7. Switch Home to SDLR behind a feature flag. Keep chronological fallback.
8. Add Explore pulse modes and evaluate with offline metrics and a small
   controlled rollout before making SDLR the default.

## Non-negotiable guardrails

- Preserve existing UI and post interactions while replacing ranking logic.
- Respect post visibility, blocks, mutes, moderation and deleted content.
- Do not reveal who privately viewed, liked or saved a post.
- Never use private/friends-only events to recommend content to an unauthorized viewer.
- Do not let raw view counts dominate; use completion and meaningful interaction.
- Deduplicate by root post where appropriate, but retain reshare lineage.
- Keep Appwrite as source of truth; aggregate asynchronously to avoid
  per-feed N+1 queries.
- Do not deploy Redis until measured traffic demonstrates a need.
