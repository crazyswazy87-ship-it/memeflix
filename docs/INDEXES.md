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
| `idx_aura_created` | key | `aura`, `$createdAt` | ASC, DESC | Home/Explore Aura filter + Latest |
| `idx_aura_trending` | key | `aura`, `trendingScore` | ASC, DESC | Home/Explore Aura filter + Trending |
| `idx_aura_top` | key | `aura`, `topScore` | ASC, DESC | Home Aura filter + Recommended / Explore Top |
| `idx_aura_likes` | key | `aura`, `likesCount` | ASC, DESC | Home Aura filter + Most liked |
| `idx_aura_reposts` | key | `aura`, `repostCount` | ASC, DESC | Home Aura filter + Most reused |
| `ft_caption` | fulltext | `caption` | - | `searchPosts` (Query.search) - REQUIRED or search errors |

Home feed orders by `$createdAt` (built-in index). Aura-filtered sort queries need the matching composite indexes above. Posts must have an indexed string `aura` attribute; older posts with an empty Aura are excluded when a specific Aura is selected.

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
