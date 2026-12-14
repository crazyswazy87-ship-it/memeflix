import type { INewPost, INewUser, IUpdatePost, IUpdateUser } from "@/types";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { ID, Query } from "appwrite";
import { toast } from "sonner";

import { QUERY_KEYS } from "./queryKeys";
import { ONE_MINUTE } from "./queryClient";
import { appwriteConfig, databases } from "../appwrite/config";
import {
  EMPTY_POST_STATE,
  checkIsFollowing,
  completeEmailSignup,
  createPost,
  createUserAccount,
  deletePost,
  deleteSavedPost,
  followUser,
  getAdminAnalytics,
  getCurrentUser,
  getExplorePosts,
  getFollowers,
  getFollowersCount,
  getFollowing,
  getFollowingCount,
  getNewFollowers,
  getNotes,
  getNotifications,
  getPostById,
  getPostComments,
  createPostComment,
  reactToComment,
  type CommentSort,
  type CommentReaction,
  getRecentPosts,
  getSavedPosts,
  getUserAnalytics,
  getUsers,
  likePost,
  loadFollowState,
  loadMyPostState,
  savePost,
  searchPosts,
  searchUsers,
  sendEmailOTP,
  signInAccount,
  signInWithGoogle,
  signOutAccount,
  unfollowUser,
  updatePost,
  updateUser,
  verifyEmailOTP,
  POST_SELECT,
  type MyPostState,
  type HomeFeedSort,
  getUserById,
  getUserFromDB,
} from "../appwrite/api";
import { clearPersistedCache } from "./queryClient";

/* =========================================================
   AUTH
========================================================= */

export const useSendEmailOTP = () =>
  useMutation({ mutationFn: (email: string) => sendEmailOTP(email) });

export const useVerifyEmailOTP = () =>
  useMutation({
    mutationFn: (data: { userId: string; secret: string }) => verifyEmailOTP(data),
  });

export const useCompleteEmailSignup = () =>
  useMutation({
    mutationFn: (data: { name: string; username: string; password: string }) =>
      completeEmailSignup(data),
  });

export const useSignInAccount = () =>
  useMutation({
    mutationFn: (user: { email: string; password: string }) => signInAccount(user),
  });

export const useSignOutAccount = () =>
  useMutation({
    mutationFn: signOutAccount,
    // the next person on this device must never see this user's cached data
    onSuccess: () => clearPersistedCache(),
  });

export const useSignInWithGoogle = () =>
  useMutation({ mutationFn: () => signInWithGoogle() });

export const useCreateUserAccount = () =>
  useMutation({ mutationFn: (user: INewUser) => createUserAccount(user) });

export const useGetCurrentUser = () =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_CURRENT_USER],
    queryFn: getCurrentUser,
    staleTime: 10 * ONE_MINUTE,
  });






/* =========================================================
   CACHE HELPERS (patch lists in place instead of refetching them)
========================================================= */

type AnyDoc = { $id: string; [key: string]: any };

const FEED_ROOT_KEYS = [
  QUERY_KEYS.GET_RECENT_POSTS,
  QUERY_KEYS.GET_EXPLORE_POSTS,
] as const;

/** Apply `fn` to the post with `postId` in every cached list that can contain it. */
function patchPostInCaches(qc: QueryClient, postId: string, fn: (post: AnyDoc) => AnyDoc) {
  const mapDoc = (d: AnyDoc) => (d?.$id === postId ? fn(d) : d);

  // infinite feeds: { pages: [{ documents: [...] }], pageParams }
  FEED_ROOT_KEYS.forEach((root) => {
    qc.setQueriesData<any>({ queryKey: [root] }, (old: any) =>
      old?.pages
        ? {
            ...old,
            pages: old.pages.map((page: any) => ({
              ...page,
              documents: page?.documents?.map(mapDoc),
            })),
          }
        : old
    );
  });

  // plain lists of posts
  qc.setQueriesData<any>({ queryKey: [QUERY_KEYS.GET_USER_POSTS] }, (old: any) =>
    Array.isArray(old) ? old.map(mapDoc) : old
  );
  qc.setQueriesData<any>({ queryKey: [QUERY_KEYS.SEARCH_POSTS] }, (old: any) =>
    old?.documents ? { ...old, documents: old.documents.map(mapDoc) } : old
  );

  // saved list: [{ post: {...} }]
  qc.setQueriesData<any>({ queryKey: [QUERY_KEYS.GET_SAVED_POSTS] }, (old: any) =>
    Array.isArray(old)
      ? old.map((s: any) => (s?.post?.$id === postId ? { ...s, post: fn(s.post) } : s))
      : old
  );

  // single post
  qc.setQueryData<any>([QUERY_KEYS.GET_POST_BY_ID, postId], (old: any) =>
    old ? fn(old) : old
  );
}

function removePostFromCaches(qc: QueryClient, postId: string) {
  const keep = (d: AnyDoc) => d?.$id !== postId;

  FEED_ROOT_KEYS.forEach((root) => {
    qc.setQueriesData<any>({ queryKey: [root] }, (old: any) =>
      old?.pages
        ? {
            ...old,
            pages: old.pages.map((page: any) => ({
              ...page,
              documents: page?.documents?.filter(keep),
            })),
          }
        : old
    );
  });
  qc.setQueriesData<any>({ queryKey: [QUERY_KEYS.GET_USER_POSTS] }, (old: any) =>
    Array.isArray(old) ? old.filter(keep) : old
  );
  qc.setQueriesData<any>({ queryKey: [QUERY_KEYS.SEARCH_POSTS] }, (old: any) =>
    old?.documents ? { ...old, documents: old.documents.filter(keep) } : old
  );
  qc.setQueriesData<any>({ queryKey: [QUERY_KEYS.GET_SAVED_POSTS] }, (old: any) =>
    Array.isArray(old) ? old.filter((s: any) => s?.post?.$id !== postId) : old
  );
}

function patchUserInCaches(qc: QueryClient, userId: string, fn: (user: AnyDoc) => AnyDoc) {
  const mapDoc = (d: AnyDoc) => (d?.$id === userId ? fn(d) : d);

  [QUERY_KEYS.GET_USERS, QUERY_KEYS.SEARCH_USERS].forEach((root) => {
    qc.setQueriesData<any>({ queryKey: [root] }, (old: any) =>
      old?.documents ? { ...old, documents: old.documents.map(mapDoc) } : old
    );
  });
  qc.setQueryData<any>([QUERY_KEYS.GET_USER_BY_ID, userId], (old: any) =>
    old ? fn(old) : old
  );
}

const bump = (value: unknown, delta: number) => Math.max(0, (Number(value) || 0) + delta);

export const useGetUserProfileByAccountId = (accountId?: string) =>
  useQuery({
    queryKey: ["GET_USER_PROFILE_BY_ACCOUNT_ID", accountId ?? ""],
    queryFn: async () => {
      if (!accountId) return null;
      return await getUserFromDB(accountId);
    },
    enabled: Boolean(accountId),
    staleTime: ONE_MINUTE,
  });
/* =========================================================
   POSTS - FEEDS
========================================================= */

/** Home feed: 10 posts per page, cursor based. Cached/persisted -> instant paint. */
export const useGetRecentPosts = (
  sort: HomeFeedSort = "latest",
  aura?: string
) =>
  useInfiniteQuery({
    queryKey: [QUERY_KEYS.GET_RECENT_POSTS, sort, aura ?? ""],
    queryFn: ({ pageParam }) => getRecentPosts({ pageParam, sort, aura }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage?.nextCursor ?? undefined,
    staleTime: ONE_MINUTE,
  });

/** Explore: "top" / "trending", 10 per page. Switching tabs keeps the old grid on screen. */
export const useGetExplorePosts = (
  mode: "top" | "trending" = "top",
  aura?: string
) =>
  useInfiniteQuery({
    queryKey: [QUERY_KEYS.GET_EXPLORE_POSTS, mode, aura ?? ""],
    queryFn: ({ pageParam }) => getExplorePosts({ pageParam, mode, aura }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage?.nextCursor ?? undefined,
    staleTime: 2 * ONE_MINUTE,
    placeholderData: keepPreviousData,
  });

export const useGetPostById = (postId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_POST_BY_ID, postId],
    queryFn: () => getPostById(postId as string),
    enabled: !!postId,
  });

export const useGetPostComments = (
  postId?: string,
  sort: CommentSort = "first",
  userId?: string,
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: [QUERY_KEYS.GET_POST_COMMENTS, postId ?? "", sort, userId ?? ""],
    queryFn: ({ pageParam }) =>
      getPostComments(postId as string, sort, userId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage?.nextCursor ?? undefined,
    enabled: !!postId && enabled,
    staleTime: ONE_MINUTE,
  });

export const useCreatePostComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPostComment,
    onSuccess: async (comment) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: [QUERY_KEYS.GET_POST_COMMENTS, comment.postId] }),
        qc.invalidateQueries({ queryKey: [QUERY_KEYS.GET_RECENT_POSTS] }),
        qc.invalidateQueries({ queryKey: [QUERY_KEYS.GET_EXPLORE_POSTS] }),
        qc.invalidateQueries({ queryKey: [QUERY_KEYS.GET_POST_BY_ID, comment.postId] }),
      ]);
    },
    onError: () => toast.error("Couldn't post your comment. Please try again."),
  });
};

export const useReactToComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { commentId: string; userId: string; reaction: CommentReaction }) =>
      reactToComment(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [QUERY_KEYS.GET_POST_COMMENTS] });
      void qc.invalidateQueries({ queryKey: [QUERY_KEYS.GET_NOTIFICATIONS] });
    },
    onError: () => toast.error("Couldn't update your comment reaction."),
  });
};

export const useGetUserPosts = (userId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_USER_POSTS, userId ?? ""],
    queryFn: async () => {
      const res = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.postCollectionId,
        [
          Query.equal("creator", userId as string),
          Query.orderDesc("$createdAt"),
          Query.limit(100),
          Query.select(POST_SELECT),
        ]
      );
      return res.documents;
    },
    enabled: !!userId,
  });

export const useSearchPosts = (searchTerm: string, aura?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.SEARCH_POSTS, searchTerm, aura ?? ""],
    queryFn: () => searchPosts(searchTerm, aura),
    enabled: !!searchTerm,
    staleTime: 5 * ONE_MINUTE,
    placeholderData: keepPreviousData,
  });

/* =========================================================
   POSTS - MUTATIONS
========================================================= */

export const useCreatePost = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (post: INewPost) => createPost(post),

    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: [QUERY_KEYS.GET_RECENT_POSTS],
        }),
        qc.invalidateQueries({
          queryKey: [QUERY_KEYS.GET_USER_POSTS],
        }),
      ]);
    },
  });
};

export const useUpdatePost = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (post: IUpdatePost) => updatePost(post),

    onSuccess: (data) => {
      patchPostInCaches(qc, data.$id, (p) => ({
        ...p,
        ...data,
      }));

      void qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_RECENT_POSTS],
      });

      void qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_USER_POSTS],
      });
    },
  });
};


export const useDeletePost = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, imageId }: { postId?: string; imageId: string }) =>
      deletePost(postId as string, imageId),

    onMutate: async ({ postId }) => {
      if (!postId) return undefined;
      // snapshot every list we are about to edit so a failure can restore them
      const snapshot = qc.getQueriesData({});
      removePostFromCaches(qc, postId);
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error("Couldn't delete that meme. Please try again.");
    },
  });
};

/* =========================================================
   MY LIKE / SAVE STATE (batched: one request per feed page)
========================================================= */

const myPostStateKey = (userId: string, postId: string) =>
  [QUERY_KEYS.MY_POST_STATE, userId, postId] as const;

export const useMyPostState = (postId?: string) => {
  const { data: account } = useGetCurrentUser();
  const userId = account?.$id;

  return useQuery({
    queryKey: myPostStateKey(userId ?? "", postId ?? ""),
    queryFn: () => loadMyPostState(userId as string, postId as string),
    enabled: !!userId && !!postId,
    staleTime: 10 * ONE_MINUTE,
    gcTime: 30 * ONE_MINUTE,
  });
};

const readState = async (qc: QueryClient, userId: string, postId: string) =>
  qc.ensureQueryData<MyPostState>({
    queryKey: myPostStateKey(userId, postId),
    queryFn: () => loadMyPostState(userId, postId),
    staleTime: 10 * ONE_MINUTE,
  });

/**
 * onMutate flips the cache optimistically BEFORE mutationFn runs, so mutationFn must not
 * read the cache to learn what the server has. onMutate stashes the pre-change state here.
 */
const preMutationState = new Map<string, MyPostState>();
const stateId = (userId: string, postId: string) => `${userId}:${postId}`;
const preFollowState = new Map<string, string | null>();

export const useLikePost = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      postId,
      userId,
      emoji,
    }: {
      postId: string;
      userId: string;
      emoji: string;
    }) => {
      const server = preMutationState.get(stateId(userId, postId));
      // "pending" can only appear if a previous request is still in flight -> look it up instead
      const known = server && server.likeId !== "pending" ? server : undefined;
      return likePost({
        postId,
        userId,
        emoji,
        existingLikeId: known ? known.likeId : undefined,
        existingEmoji: known ? known.emoji : undefined,
      });
    },

    // UI changes instantly; the request runs in the background
    onMutate: async ({ postId, userId, emoji }) => {
      const key = myPostStateKey(userId, postId);
      await qc.cancelQueries({ queryKey: key });

      const previous = await readState(qc, userId, postId);
      preMutationState.set(stateId(userId, postId), previous);

      const delta = !previous.likeId ? 1 : previous.emoji === emoji ? -1 : 0;
      const next: MyPostState =
        delta === -1
          ? { ...previous, likeId: null, emoji: null }
          : { ...previous, likeId: previous.likeId ?? "pending", emoji };

      qc.setQueryData(key, next);
      if (delta !== 0) {
        patchPostInCaches(qc, postId, (p) => ({
          ...p,
          likesCount: bump(p.likesCount, delta),
        }));
      }

      return { key, previous, delta };
    },

    onError: (_error, { postId }, context) => {
      if (!context) return;
      qc.setQueryData(context.key, context.previous);
      if (context.delta !== 0) {
        patchPostInCaches(qc, postId, (p) => ({
          ...p,
          likesCount: bump(p.likesCount, -context.delta),
        }));
      }
      toast.error("Couldn't save your reaction. Please try again.");
    },

    onSettled: (_result, _error, { postId, userId }) => {
      preMutationState.delete(stateId(userId, postId));
    },

    onSuccess: (result, { postId }, context) => {
      if (!context) return;
      qc.setQueryData<MyPostState>(context.key, {
        ...context.previous,
        likeId: result.likeId,
        emoji: result.emoji,
      });
      // the server's atomic counter is the truth - snap to it
      if (result.likesCount !== null) {
        patchPostInCaches(qc, postId, (p) => ({ ...p, likesCount: result.likesCount }));
      }
    },
  });
};

export const useSavePost = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ postId, userId }: { postId: string; userId: string }) =>
      savePost(postId, userId),

    onMutate: async ({ postId, userId }) => {
      const key = myPostStateKey(userId, postId);
      await qc.cancelQueries({ queryKey: key });
      const previous = await readState(qc, userId, postId);

      qc.setQueryData<MyPostState>(key, { ...previous, saveId: previous.saveId ?? "pending" });
      patchPostInCaches(qc, postId, (p) => ({ ...p, savesCount: bump(p.savesCount, 1) }));

      return { key, previous };
    },

    onError: (_error, { postId }, context) => {
      if (!context) return;
      qc.setQueryData(context.key, context.previous);
      patchPostInCaches(qc, postId, (p) => ({ ...p, savesCount: bump(p.savesCount, -1) }));
      toast.error("Couldn't save that meme. Please try again.");
    },

    onSuccess: (saved, { postId, userId }, context) => {
      if (!context) return;
      if (saved) {
        qc.setQueryData<MyPostState>(context.key, { ...context.previous, saveId: saved.$id });
      } else {
        // 409: it was already saved - keep it saved but undo the optimistic +1
        patchPostInCaches(qc, postId, (p) => ({ ...p, savesCount: bump(p.savesCount, -1) }));
      }
      qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_SAVED_POSTS, userId],
        refetchType: "none",
      });
    },
  });
};

export const useDeleteSavedPost = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({
      savedRecordId,
      postId,
    }: {
      savedRecordId: string;
      postId: string;
      userId: string;
    }) => deleteSavedPost(savedRecordId, postId),

    onMutate: async ({ postId, userId }) => {
      const key = myPostStateKey(userId, postId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<MyPostState>(key) ?? EMPTY_POST_STATE;

      qc.setQueryData<MyPostState>(key, { ...previous, saveId: null });
      patchPostInCaches(qc, postId, (p) => ({ ...p, savesCount: bump(p.savesCount, -1) }));

      return { key, previous };
    },

    onError: (_error, { postId }, context) => {
      if (!context) return;
      qc.setQueryData(context.key, context.previous);
      patchPostInCaches(qc, postId, (p) => ({ ...p, savesCount: bump(p.savesCount, 1) }));
      toast.error("Couldn't remove that save. Please try again.");
    },

    onSuccess: (_data, { userId }) => {
      qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_SAVED_POSTS, userId],
        refetchType: "none",
      });
    },
  });
};

export const useGetSavedPosts = (userId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_SAVED_POSTS, userId ?? ""],
    queryFn: () => getSavedPosts(userId as string),
    enabled: !!userId,
    retry: 1,
    staleTime: 2 * ONE_MINUTE,
  });

export const useReportPost = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({
      postId,
      userId,
      creatorId,
      reason,
      details,
    }: {
      postId: string;
      userId: string;
      creatorId: string;
      reason: string;
      details?: string;
    }) => {
      // validate BEFORE touching the database
      if (creatorId === userId) throw new Error("You can't report your own meme");
      if (!reason) throw new Error("Reason is required");

      const existing = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        [
          Query.equal("postId", postId),
          Query.equal("reportedBy", userId),
          Query.limit(1),
        ]
      );

      if (existing.documents.length > 0) {
        throw new Error("You already reported this meme");
      }

      return await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        ID.unique(),
        {
          postId,
          reportedBy: userId,
          reason,
          details: details || "",
          status: "pending",
          createdAt: new Date().toISOString(),
        }
      );
    },
    onSuccess: (_data, { postId }) => {
      qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_POST_BY_ID, postId],
        refetchType: "none",
      });
    },
  });
};


/* =========================================================
   USERS
========================================================= */

export const useGetUsers = (limit?: number) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_USERS, limit ?? "default"],
    queryFn: () => getUsers(limit),
    staleTime: 2 * ONE_MINUTE,
  });

export const useSearchUsers = (searchTerm: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.SEARCH_USERS, searchTerm],
    queryFn: () => searchUsers(searchTerm),
    enabled: !!searchTerm.trim(),
    staleTime: 5 * ONE_MINUTE,
    placeholderData: keepPreviousData,
  });

/**
 * Fetch a profile using its Appwrite user-document ID.
 */
export const useGetUsersById = (userId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_USER_BY_ID, userId ?? ""],
    queryFn: async () => {
      if (!userId) {
        throw new Error("A user ID is required to load this profile.");
      }

      const user = await getUserById(userId);

      if (!user) {
        throw new Error(`No user document found for ID: ${userId}`);
      }

      return user;
    },
    enabled: Boolean(userId?.trim()),
    retry: 1,
    staleTime: ONE_MINUTE,
  });

export const useUpdateUser = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (user: IUpdateUser) => updateUser(user),

    onSuccess: async (data) => {
      await qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_CURRENT_USER],
      });

      if (data?.$id) {
        await qc.invalidateQueries({
          queryKey: [QUERY_KEYS.GET_USER_BY_ID, data.$id],
        });

        await qc.invalidateQueries({
          queryKey: [QUERY_KEYS.GET_USERS],
        });

        await qc.invalidateQueries({
          queryKey: [QUERY_KEYS.SEARCH_USERS],
        });
      }
    },
  });
};




/* =========================================================
   FOLLOWS (optimistic; counts come from the user document)
========================================================= */

/** data = the follow document id when following, otherwise null. */
export const useIsFollowing = (followerId?: string, followingId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.CHECK_IS_FOLLOWING, followerId ?? "", followingId ?? ""],
    queryFn: () => loadFollowState(followerId as string, followingId as string),
    enabled: !!followerId && !!followingId,
    staleTime: 10 * ONE_MINUTE,
  });

/** Kept for existing callers; prefer useIsFollowing + the user document counts. */
export const useCheckIsFollowing = (followerId: string, followingId: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.CHECK_IS_FOLLOWING, "bool", followerId, followingId],
    queryFn: () => checkIsFollowing(followerId, followingId),
    enabled: !!followerId && !!followingId,
  });

type FollowVars = { followerId: string; followingId: string };

export const useFollowUser = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ followerId, followingId }: FollowVars) =>
      followUser(followerId, followingId),

    onMutate: async ({ followerId, followingId }) => {
      const key = [QUERY_KEYS.CHECK_IS_FOLLOWING, followerId, followingId];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<string | null>(key) ?? null;

      qc.setQueryData(key, "pending");
      patchUserInCaches(qc, followingId, (u) => ({
        ...u,
        followersCount: bump(u.followersCount, 1),
      }));
      patchUserInCaches(qc, followerId, (u) => ({
        ...u,
        followingCount: bump(u.followingCount, 1),
      }));

      return { key, previous };
    },

    onError: (_error, { followerId, followingId }, context) => {
      if (!context) return;
      qc.setQueryData(context.key, context.previous);
      patchUserInCaches(qc, followingId, (u) => ({
        ...u,
        followersCount: bump(u.followersCount, -1),
      }));
      patchUserInCaches(qc, followerId, (u) => ({
        ...u,
        followingCount: bump(u.followingCount, -1),
      }));
      toast.error("Couldn't follow. Please try again.");
    },

    onSuccess: (follow, { followingId }, context) => {
      if (!context) return;
      qc.setQueryData(context.key, follow?.$id ?? context.previous ?? "pending");
      qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_FOLLOWERS, followingId],
        refetchType: "none",
      });
    },
  });
};

export const useUnfollowUser = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ followerId, followingId }: FollowVars) => {
      const followId = preFollowState.get(stateId(followerId, followingId));
      // "pending" is the optimistic placeholder, not a real document id
      return unfollowUser(followerId, followingId, followId === "pending" ? null : followId);
    },

    onMutate: async ({ followerId, followingId }) => {
      const key = [QUERY_KEYS.CHECK_IS_FOLLOWING, followerId, followingId];
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<string | null>(key) ?? null;
      preFollowState.set(stateId(followerId, followingId), previous);

      qc.setQueryData(key, null);
      patchUserInCaches(qc, followingId, (u) => ({
        ...u,
        followersCount: bump(u.followersCount, -1),
      }));
      patchUserInCaches(qc, followerId, (u) => ({
        ...u,
        followingCount: bump(u.followingCount, -1),
      }));

      return { key, previous };
    },

    onError: (_error, { followerId, followingId }, context) => {
      if (!context) return;
      qc.setQueryData(context.key, context.previous);
      patchUserInCaches(qc, followingId, (u) => ({
        ...u,
        followersCount: bump(u.followersCount, 1),
      }));
      patchUserInCaches(qc, followerId, (u) => ({
        ...u,
        followingCount: bump(u.followingCount, 1),
      }));
      toast.error("Couldn't unfollow. Please try again.");
    },

    onSettled: (_data, _error, { followerId, followingId }) => {
      preFollowState.delete(stateId(followerId, followingId));
    },

    onSuccess: (_data, { followingId }) => {
      qc.invalidateQueries({
        queryKey: [QUERY_KEYS.GET_FOLLOWERS, followingId],
        refetchType: "none",
      });
    },
  });
};

export const useGetFollowers = (userId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_FOLLOWERS, userId ?? ""],
    queryFn: () => getFollowers(userId as string),
    enabled: !!userId,
    staleTime: 2 * ONE_MINUTE,
  });

export const useGetFollowing = (userId?: string) =>
  useQuery({
    queryKey: [QUERY_KEYS.GET_FOLLOWING, userId ?? ""],
    queryFn: () => getFollowing(userId as string),
    enabled: !!userId,
    staleTime: 2 * ONE_MINUTE,
  });

export const useGetFollowersCount = (userId: string) =>
  useQuery({
    queryKey: ["FOLLOWERS_COUNT", userId],
    queryFn: () => getFollowersCount(userId),
    enabled: !!userId,
  });

export const useGetFollowingCount = (userId: string) =>
  useQuery({
    queryKey: ["FOLLOWING_COUNT", userId],
    queryFn: () => getFollowingCount(userId),
    enabled: !!userId,
  });

export const useGetNewFollowers = (userId?: string, days = 3) =>
  useQuery({
    queryKey: ["NEW_FOLLOWERS", userId ?? "", days],
    queryFn: () => getNewFollowers(userId as string, days),
    enabled: !!userId,
    staleTime: 5 * ONE_MINUTE,
  });

/* =========================================================
   NOTIFICATIONS  (no polling - see useNotificationsRealtime)
========================================================= */

export const notificationsKey = (userId: string) =>
  [QUERY_KEYS.GET_NOTIFICATIONS, userId] as const;

export const useGetNotifications = (userId?: string) =>
  useQuery({
    queryKey: notificationsKey(userId ?? ""),
    queryFn: () => getNotifications(userId as string),
    enabled: !!userId,
    // Realtime keeps this list fresh while the app is open. These two are only the
    // safety net for events missed while offline / asleep (still throttled by staleTime).
    staleTime: 2 * ONE_MINUTE,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

export async function markNotificationAsRead(id: string) {
  return await databases.updateDocument(
    appwriteConfig.databaseId,
    appwriteConfig.notificationsCollectionId,
    id,
    { isRead: true }
  );
}

/* =========================================================
   NOTES
========================================================= */

export const useGetNotes = () =>
  useQuery({
    queryKey: [QUERY_KEYS.NOTES],
    queryFn: getNotes,
    staleTime: 2 * ONE_MINUTE,
  });

/* =========================================================
   ANALYTICS
========================================================= */

export const useGetUserAnalytics = (userId?: string) =>
  useQuery({
    queryKey: ["GET_ANALYTICS", userId ?? ""],
    queryFn: () => getUserAnalytics(userId as string),
    enabled: !!userId,
    staleTime: 5 * ONE_MINUTE,
  });

export const useGetAdminAnalytics = () =>
  useQuery({
    queryKey: [QUERY_KEYS.ADMIN_ANALYTICS],
    queryFn: getAdminAnalytics,
    staleTime: 5 * ONE_MINUTE,
  });
