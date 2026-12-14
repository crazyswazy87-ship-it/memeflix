# Appwrite index plan

Create these in Console -> Databases -> (collection) -> Indexes.
Every index below is justified by a query that exists in the code today (file : function).
Appwrite already indexes `$id`, `$createdAt`, `$updatedAt` automatically, so none of those need creating.

## posts
| Key | Type | Attributes | Order | Used by |
|---|---|---|---|---|
| `idx_creator_created` | key | `creator`, `$createdAt` | ASC, DESC | api.ts `useGetUserPosts`, `getUserAnalytics` (equal creator + orderDesc $createdAt) |
| `idx_trending` | key | `trendingScore` | DESC | `getExplorePosts` mode=trending |
| `idx_top` | key | `topScore` | DESC | `getExplorePosts` mode=top |
| `idx_likes_count` | key | `likesCount` | DESC | Home sort, `getAdminAnalytics` top 10 |
| `idx_repost_count` | key | `repostCount` | DESC | Home "Most reused" sort |
| `idx_comments_count` | key | `commentsCount` | DESC | Home "Most commented" sort |
| `idx_aura_created` | key | `aura`, `$createdAt` | ASC, DESC | Home/Explore Aura filter + Latest |
| `idx_aura_trending` | key | `aura`, `trendingScore` | ASC, DESC | Home/Explore Aura filter + Trending |
| `idx_aura_top` | key | `aura`, `topScore` | ASC, DESC | Home Aura filter + Recommended / Explore Top |
| `idx_aura_likes` | key | `aura`, `likesCount` | ASC, DESC | Home Aura filter + Most liked |
| `idx_aura_reposts` | key | `aura`, `repostCount` | ASC, DESC | Home Aura filter + Most reused |
| `idx_aura_comments` | key | `aura`, `commentsCount` | ASC, DESC | Home Aura filter + Most commented |
| `ft_caption` | fulltext | `caption` | - | `searchPosts` (Query.search) - REQUIRED or search errors |

Home feed orders by `$createdAt` (built-in index). Aura-filtered sort queries need the matching composite indexes above. Posts must have an indexed string `aura` attribute; older posts with an empty Aura are excluded when a specific Aura is selected.

## comments
Attributes: `postId` string, `parentId` string (empty for top-level comments), `userId` string, `username` string, `imageUrl` string, `text` string, `helpfulCount` / `funnyCount` / `educationalCount` / `darkHumourCount` / `dadJokesCount` integers (default 0), and `reactionsCount` integer (default 0).

Enable Document security. The client assigns public read permission and author-only update/delete permission to each comment. Comments are accepted only on public posts by the app API; strict enforcement against direct client API writes needs server-side validation.

| Key | Type | Attributes | Order | Used by |
|---|---|---|---|---|
| `idx_post_created` | key | `postId`, `$createdAt` | ASC, DESC | Chronological comment pages |
| `idx_post_reactions` | key | `postId`, `reactionsCount` | ASC, DESC | Top Liked comment pages |
| `idx_parent_created` | key | `parentId`, `$createdAt` | ASC, DESC | Thread/reply lookups |

Add `commentsCount` as an integer attribute with default 0 to `posts`. Create the `comments` collection before enabling the UI.

## comment_reactions
Attributes: `commentId` string, `userId` string, `reaction` enum/string (`helpful`, `funny`, `educational`, `darkHumour`, `dadJokes`).

Enable Document security. Reaction records are private to the reacting user.

| Key | Type | Attributes | Used by |
|---|---|---|---|
| `uniq_comment_user` | **unique** | `commentId`, `userId` | One reaction per user per comment |
| `idx_user_comment` | key | `userId`, `commentId` | Batched viewer reaction lookup |



## likes
| Key | Type | Attributes | Used by |
|---|---|---|---|
| `uniq_user_post` | **unique** | `user`, `post` | `likePost` - also makes double-taps impossible |
| `idx_post` | key | `post` | `getLikes` |
| `idx_user` | key | `user` | `fetchMyPostStates` (equal user + equal post[]) |

## saves
| Key | Type | Attributes | Used by |
|---|---|---|---|
| `uniq_user_post` | **unique** | `user`, `post` | `savePost` (the code already expects a 409 on duplicates) |
| `idx_user` | key | `user` | `getSavedPosts`, `fetchMyPostStates` |
| `idx_post` | key | `post` | relation lookups |

## follows
| Key | Type | Attributes | Used by |
|---|---|---|---|
| `uniq_pair` | **unique** | `followerId`, `followingId` | `followUser` (409 = already following) |
| `idx_following` | key | `followingId`, `$createdAt` | followers list, `getNewFollowers`, `getFollowersCount` |
| `idx_follower` | key | `followerId`, `$createdAt` | following list, `checkIsFollowing`, batched `loadFollowState` |

## notifications
| Key | Type | Attributes | Order | Used by |
|---|---|---|---|---|
| `idx_receiver_created` | key | `receiver`, `$createdAt` | ASC, DESC | `getNotifications` |
| `idx_receiver_unread` | key | `receiver`, `isRead` | - | unread counts |

## users
| Key | Type | Attributes | Used by |
|---|---|---|---|
| `uniq_username` | **unique** | `username` | sign-up / UpdateProfile availability check |
| `idx_accountId` | key | `accountId` | `getUserFromDB` (runs on EVERY app start) |
| `ft_username` | fulltext | `username` | `searchUsers` |

## notes
| Key | Type | Attributes | Order | Used by |
|---|---|---|---|---|
| `idx_expires` | key | `expiresAt` | DESC | `getNotes` |

## reports
| Key | Type | Attributes | Used by |
|---|---|---|---|
| `uniq_report` | **unique** | `postId`, `reportedBy` | `useReportPost` duplicate check |

## platform_stats (new collection)
Attributes: `totalLikes` int, `totalSaves` int, `totalReposts` int, `updatedAt` string(40). No indexes. One document, id `global`.

### Before adding a UNIQUE index
Existing duplicates make index creation fail. Check first, remove duplicates, then create.

### Do NOT create
`comments` - `components/shared/Comments.tsx` is an 8-line placeholder and no code queries a comments collection, so there is nothing to index yet. Add indexes when comments are built (`post` + `$createdAt DESC`).
