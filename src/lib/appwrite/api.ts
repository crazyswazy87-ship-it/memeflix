import { ID, Permission, Query, Role } from 'appwrite'
import type {
  INewPost,
  INewUser,
  IUpdatePost,
  IUpdateUser,
} from "../../types";

import {
  account,
  appwriteConfig,
  avatars,
  databases,
  storage,
} from "./config";
import { compressImageForUpload } from '../media';
import { safeTrendingScore } from '../utils';

/* =========================================================
   SHARED HELPERS (counters, scores, field selection)
========================================================= */

/** Only the creator fields the UI actually renders (keeps e-mail / phone off the wire). */
export const CREATOR_FIELDS = [
  "creator.$id",
  "creator.username",
  "creator.imageUrl",
  "creator.isVerified",
];

export const POST_SELECT = ["*", ...CREATOR_FIELDS];

/** When "on", a scheduled Appwrite Function recomputes trending/top scores
 *  (see functions/recalculate-scores) so the browser stops writing them. */
const SERVER_SCORES =
  String(import.meta.env.VITE_SERVER_SCORES ?? "").toLowerCase() === "on";

type Counted = {
  $createdAt: string;
  likesCount?: number;
  savesCount?: number;
  repostCount?: number;
};

export function computeScores(post: Counted) {
  const likes = post.likesCount || 0;
  const saves = post.savesCount || 0;
  const reposts = post.repostCount || 0;

  const hours = Math.max(
    (Date.now() - new Date(post.$createdAt).getTime()) / 3600000,
    1
  );

  const topScore = likes * 2 + saves * 5 + reposts * 3;
  const timeDecay = Math.exp(-hours / 24);
  const velocity = (likes + saves + reposts) / hours;

  return {
    topScore,
    trendingScore: safeTrendingScore(topScore * timeDecay * (1 + velocity)),
  };
}

const idOf = (value: unknown): string | null => {
  if (!value) return null;
  if (typeof value === "string") return value;
  return (value as { $id?: string }).$id ?? null;
};

/**
 * Atomic +/- on a numeric attribute (no recount of whole collections, no lost updates).
 * Falls back to read-modify-write only if the server does not support atomic
 * operations (Appwrite < 1.7). Permission errors are never retried.
 */
async function bumpCounter(
  collectionId: string,
  documentId: string,
  attribute: string,
  delta: number
) {
  const base = {
    databaseId: appwriteConfig.databaseId,
    collectionId,
    documentId,
    attribute,
    value: Math.abs(delta),
  };

  try {
    return delta >= 0
      ? await databases.incrementDocumentAttribute(base)
      : await databases.decrementDocumentAttribute({ ...base, min: 0 });
  } catch (error: any) {
    if (error?.code === 401 || error?.code === 403) throw error;

    const doc = await databases.getDocument(
      appwriteConfig.databaseId,
      collectionId,
      documentId
    );
    return databases.updateDocument(
      appwriteConfig.databaseId,
      collectionId,
      documentId,
      { [attribute]: Math.max(0, (Number(doc[attribute]) || 0) + delta) }
    );
  }
}

/** Writes top/trending scores unless the server-side job owns them. */
async function writeScores(postDoc: Counted & { $id: string }) {
  if (SERVER_SCORES) return;
  try {
    await databases.updateDocument(
      appwriteConfig.databaseId,
      appwriteConfig.postCollectionId,
      postDoc.$id,
      computeScores(postDoc)
    );
  } catch (error) {
    // scores are derived data - never fail the user's action because of them
    console.error("SCORE UPDATE ERROR:", error);
  }
}

/** Deterministic 17-char document id (FNV-1a + djb2) -> duplicates become cheap 409s. */
function stableId(prefix: string, parts: string[]): string {
  const text = parts.join("|");
  let a = 0x811c9dc5;
  let b = 5381;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = (Math.imul(b, 33) ^ c) >>> 0;
  }
  return prefix + a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/* =========================================================
   EMAIL OTP SIGNUP FLOW
========================================================= */

export async function sendEmailOTP(email: string) {
  try {
    const cleanEmail = email.trim().toLowerCase();

    const token = await account.createEmailToken(
      ID.unique(),
      cleanEmail
    );

    if (!token?.userId) {
      throw new Error("Failed to create verification token");
    }

    return token; // { userId, expire, phrase }
  } catch (error: any) {
    console.error("SEND EMAIL OTP ERROR:", error);

    if (error?.code === 409) {
      throw new Error("An account with this email already exists");
    }

    throw new Error(
      error?.message || "Unable to send verification code"
    );
  }
}

export async function verifyEmailOTP({
  userId,
  secret,
}: {
  userId: string;
  secret: string;
}) {
  try {
    const session = await account.createSession(userId, secret);

    if (!session) {
      throw new Error("Verification failed");
    }

    return session;
  } catch (error: any) {
    console.error("VERIFY EMAIL OTP ERROR:", error);

    throw new Error(
      error?.message || "Invalid or expired verification code"
    );
  }
}

export async function completeEmailSignup({
  name,
  username,
  password,
}: {
  name: string;
  username: string;
  password: string;
}) {
  try {
    // Requires an active session — created in verifyEmailOTP above
    const current = await account.get();

    if (!current) {
      throw new Error(
        "Your session expired. Please verify your email again."
      );
    }

    const reserved = [
      "memeflix",
      "memeflixx",
      "memeflixxx",
      "memefliix",
      "memefliixx",
      "memefl1x",
      "memefl1xx",
    ];

    const cleanUsername = username.trim().toLowerCase();
    const cleanName = name.trim();

    if (reserved.includes(cleanUsername)) {
      throw new Error("That username is reserved");
    }

    const existing = await databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      [Query.equal("username", cleanUsername), Query.limit(1)]
    );

    if (existing.documents.length > 0) {
      throw new Error("That username is already taken");
    }

    await account.updateName(cleanName);
    await account.updatePassword(password);

    const avatarUrl = avatars.getInitials(cleanName);

    const newUser = await saveUserToDB({
      accountId: current.$id,
      email: current.email,
      name: cleanName,
      imageUrl: avatarUrl.toString(),
      username: cleanUsername,
    });

    if (!newUser) {
      throw new Error("Failed to save your profile");
    }

    return newUser;
  } catch (error: any) {
    console.error("COMPLETE EMAIL SIGNUP ERROR:", error);

    throw new Error(
      error?.message ||
        "Something went wrong while creating your account"
    );
  }
}

/* =========================================================
   SAVE USER TO DATABASE
========================================================= */

export async function saveUserToDB(user: {
  accountId: string;
  email: string;
  name: string;
  imageUrl: string;
  username: string;
}) {
  try {
    const newUser = await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      ID.unique(),
      user
    );

    return newUser;
  } catch (error: any) {
    console.error("DB ERROR:", error);

    throw new Error(
      error?.message ||
        "Failed to save user in database"
    );
  }
}

export async function createUserAccount(
  user: INewUser
) {
  try {
    const reserved = [
      "memeflix",
      "memeflixx",
      "memeflixxx",
      "memefliix",
      "memefliixx",
      "memefl1x",
      "memefl1xx",
    ];

    const cleanUsername = user.username
      .trim()
      .toLowerCase();

    const cleanEmail = user.email
      .trim()
      .toLowerCase();

    const cleanName = user.name.trim();

    if (reserved.includes(cleanUsername)) {
      throw new Error("Username is reserved");
    }

    /*
    |--------------------------------------------------------------------------
    | CREATE APPWRITE ACCOUNT
    |--------------------------------------------------------------------------
    */

    const newAccount = await account.create(
      ID.unique(),
      cleanEmail,
      user.password,
      cleanName
    );

    if (!newAccount) {
      throw new Error(
        "Account creation failed"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | CREATE AVATAR
    |--------------------------------------------------------------------------
    */

    const avatarUrl = avatars.getInitials(
      cleanName
    );


    /*
    |--------------------------------------------------------------------------
    | SAVE USER PROFILE
    |--------------------------------------------------------------------------
    */

    const newUser = await saveUserToDB({
      accountId: newAccount.$id,
      email: newAccount.email,
      name: newAccount.name,
      imageUrl: avatarUrl.toString(),
      username: cleanUsername,
    });

    if (!newUser) {
      throw new Error(
        "Failed to create user profile"
      );
    }

    return newUser;

  } catch (error: any) {
    console.error(
      "CREATE USER ERROR:",
      error
    );

    if (error?.code === 409) {
      throw new Error(
        "Email already exists"
      );
    }

    throw new Error(
      error?.message ||
        "Something went wrong creating your account"
    );
  }
}

  export async function signInWithGoogle() {
    const successUrl = `${window.location.origin}/auth/oauth-callback`;
    const failureUrl = `${window.location.origin}/sign-in`;

    return account.createOAuth2Session(
      "google",
      successUrl,
      failureUrl
    );
    }


export async function signInAccount(user: {
  email: string;
  password: string;
}) {
  try {
    const session =
      await account.createEmailPasswordSession(
        user.email.trim(),
        user.password
      );

    return session;

  } catch (error: any) {
    console.error(
      "SIGN IN ERROR:",
      error
    );

    throw new Error(
      error?.message ||
        "Unable to sign in"
    );
  }
}

export async function getCurrentUser() {
  try {
    const currentAccount =
      await account.get();

    return currentAccount;

  } catch (error: any) {
    if (error?.code === 401) {
      return null;
    }

    console.error(
      "GET CURRENT USER ERROR:",
      error
    );

    return null;
  }
}



export async function getUserFromDB(
  userId: string
) {
  try {
    const response =
      await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.userCollectionId,
        [
          Query.equal(
            "accountId",
            userId
          ),
          Query.limit(1),
        ]
      );

    if (
      !response.documents ||
      response.documents.length === 0
    ) {
      return null;
    }

    return response.documents[0];

  } catch (error: any) {
    console.error(
      "GET USER FROM DB ERROR:",
      error
    );

    return null;
  }
}


export async function getUserById(userId: string) {
  try {
    if (!userId?.trim()) {
      throw new Error("A profile document ID is required");
    }

    const user = await databases.getDocument(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      userId
    );

    return user;
  } catch (error) {
    console.error(
      "[getUserById] Failed to fetch profile:",
      userId,
      error
    );

    throw error;
  }
}

export async function signOutAccount() {
  try {
    await account.deleteSession("current");
    return true;
  } catch (error: any) {
    console.error(
      "SIGN OUT ERROR:",
      error
    );

    throw new Error(
      error?.message ||
        "Unable to sign out"
    );
  }
}

/* =========================================================
   PASSWORD RECOVERY
========================================================= */

export async function sendPasswordRecovery(email: string) {
  try {
    const origin = window.location.origin;

    return await account.createRecovery(
      email.trim(),
      `${origin}/forgot-password`
    );
  } catch (error: any) {
    console.error("SEND PASSWORD RECOVERY ERROR:", error);

    throw new Error(
      error?.message || "Unable to send password reset link."
    );
  }
}


/* =========================================================
   UPDATE PASSWORD FROM RECOVERY LINK
========================================================= */

export async function updatePasswordReset({
  userId,
  secret,
  password,
}: {
  userId: string;
  secret: string;
  password: string;
}) {
  try {
    return await account.updateRecovery(
      userId,
      secret,
      password
    );
  } catch (error: any) {
    console.error("UPDATE PASSWORD RESET ERROR:", error);

    throw new Error(
      error?.message || "Unable to change your password."
    );
  }
}


export async function createPost(post: INewPost) {
  let uploadedFileId: string | undefined;

  try {
    let imageUrl = post.imageUrl ?? "";
    let imageId = post.imageId ?? "";
    let videoId = post.videoId ?? "";

    const postType = post.postType;

    // Upload only newly selected media.
    if (post.file?.length) {
      const uploadedFile = await uploadFile(post.file[0]);

      if (!uploadedFile) {
        throw new Error("Upload failed");
      }

      uploadedFileId = uploadedFile.$id;

      if (postType === "image") {
        const previewUrl = getFilePreview(uploadedFile.$id);

        if (!previewUrl) {
          throw new Error("Image preview failed");
        }

        imageUrl = previewUrl;
        imageId = uploadedFile.$id;
        videoId = "";
      } else if (postType === "video") {
        videoId = uploadedFile.$id;
        imageUrl = "";
        imageId = "";
      } else {
        throw new Error("Text posts cannot contain uploaded media");
      }
    }

    if (postType === "image" && (!imageUrl || !imageId)) {
      throw new Error("Image posts require an image");
    }

    if (postType === "video" && !videoId) {
      throw new Error("Video posts require a video");
    }

    if (postType === "text" && !post.caption.trim()) {
      throw new Error("Text posts cannot be empty");
    }

    const newPost = await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.postCollectionId,
      ID.unique(),
      {
        creator: post.userId,
        caption: post.caption,
        postType,

        ...(postType === "image" && {
          imageUrl,
          imageId,
        }),

        ...(postType === "video" && {
          videoId,
        }),

        ...(post.originalPostId && {
          originalPostId: post.originalPostId,
        }),

        ...(post.hashtag && { hashtag: post.hashtag }),

        sensitive: post.sensitive ?? false,
        aura: post.aura || "Kanairo Aura",
        visibility: post.visibility || "Everyone",

        likesCount: 0,
        savesCount: 0,
        repostCount: 0,
        topScore: 0,
        trendingScore: 0,
      }
    );

    return newPost;
  } catch (error) {
    if (uploadedFileId) {
      try {
        await deleteFile(uploadedFileId);
      } catch (cleanupError) {
        console.error("[createPost] File cleanup failed:", cleanupError);
      }
    }

    console.error("[createPost] Failed:", error);
    throw error;
  }
}


export async function uploadFile(file?: File) {
  if (!file) return null;

  try {
    // Shrinks big photos to <=1600px WebP before upload (skips GIF / small files)
    const prepared = await compressImageForUpload(file);

    return await storage.createFile(
      appwriteConfig.storageId,
      ID.unique(),
      prepared
    );
  } catch (error) {
    console.error("UPLOAD ERROR:", error);
  }
}

export  function getFilePreview(fileId: string) {
  try {
    const fileUrl = storage.getFileView(
      appwriteConfig.storageId,
      fileId)
      //1000,   // smaller width
      //1000,   // smaller height
      //'top',
      //100     // lower quality = shorter UR
    //)

    return fileUrl;
  } catch (error) {
    console.log(error)
  }
} 

export async function incrementRepostCount(
  postId: string,
  userId: string
) {
  try {
    // 1 read: find the ROOT post this one was reposted from
    const post = await databases.getDocument(
      appwriteConfig.databaseId,
      appwriteConfig.postCollectionId,
      postId,
      [Query.select(["$id", "originalPostId", "creator.$id"])]
    );

    const rootPostId = post.originalPostId || post.$id;

    // atomic +1 on the root (the call returns the updated root document)
    const root = await bumpCounter(
      appwriteConfig.postCollectionId,
      rootPostId,
      "repostCount",
      1
    );

    await writeScores(root as any);

    void createNotification({
      type: "repost",
      receiver: idOf(root.creator) ?? "",
      sender: userId,
      postId: rootPostId,
    });
  } catch (error) {
    // surface the failure - callers decide whether to toast
    console.error("REPOST COUNT ERROR:", error);
    throw error;
  }
}

/**
 * Latest notifications with the sender profile attached.
 * Always 2 requests (list + ONE batched users lookup) instead of 1 + up to 50.
 */
export async function getNotifications(userId: string) {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.notificationsCollectionId,
    [
      Query.equal("receiver", userId),
      Query.orderDesc("$createdAt"),
      Query.limit(30),
    ]
  );

  const senderIds = [
    ...new Set(
      res.documents
        .map((n: any) => idOf(n.sender))
        .filter((id): id is string => !!id)
    ),
  ];

  const senders = new Map<string, any>();

  if (senderIds.length > 0) {
    try {
      const users = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.userCollectionId,
        [
          Query.equal("$id", senderIds),
          Query.limit(senderIds.length),
          Query.select(["$id", "username", "name", "imageUrl", "isVerified"]),
        ]
      );
      users.documents.forEach((u: any) => senders.set(u.$id, u));
    } catch (error) {
      // notifications are still useful without avatars - degrade, don't fail
      console.error("NOTIFICATION SENDERS ERROR:", error);
    }
  }

  return {
    ...res,
    documents: res.documents.map((n: any) => ({
      ...n,
      sender: senders.get(idOf(n.sender) ?? "") ?? null,
    })),
  };
}

/** Fetches one sender profile (used by the realtime handler for a brand-new notification). */
export async function getNotificationSender(senderId: string) {
  return databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.userCollectionId,
    senderId,
    [Query.select(["$id", "username", "name", "imageUrl", "isVerified"])]
  );
}

export async function deleteFile(fileId: string) {
  try {
    await storage.deleteFile(appwriteConfig.storageId, fileId);

    return { status: "ok" };
  } catch (error) {
    console.log(error);
  }
}

export const HOME_PAGE_SIZE = 10;

export type HomeFeedSort =
  | "recommended"
  | "latest"
  | "trending"
  | "mostLiked"
  | "mostReused"
  | "mostCommented";

/** Cursor-paginated Home feed. Every sort uses the matching indexed counter/score. */
export async function getRecentPosts({
  pageParam,
  sort = "latest",
  aura,
}: {
  pageParam?: string | null;
  sort?: HomeFeedSort;
  aura?: string;
} = {}) {
  const orderBy: Record<HomeFeedSort, string> = {
    recommended: "topScore",
    latest: "$createdAt",
    trending: "trendingScore",
    mostLiked: "likesCount",
    mostReused: "repostCount",
    mostCommented: "commentsCount",
  };
  const queries = [
    ...(aura ? [Query.equal("aura", aura)] : []),
    Query.orderDesc(orderBy[sort]),
    Query.limit(HOME_PAGE_SIZE),
    Query.select(POST_SELECT),
  ];

  if (pageParam) queries.push(Query.cursorAfter(pageParam));

  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.postCollectionId,
    queries
  );

  return {
    documents: res.documents,
    nextCursor:
      res.documents.length === HOME_PAGE_SIZE
        ? res.documents[res.documents.length - 1].$id
        : null,
  };
}




export type LikeResult = {
  action: "created" | "removed";
  likeId: string | null;
  emoji: null;
  likesCount: number | null;
};

export async function likePost({
  postId,
  userId,
  existingLikeId,
}: {
  postId: string;
  userId: string;
  existingLikeId?: string | null;
}): Promise<LikeResult> {
  let likeId = existingLikeId;

  // If the caller doesn't know the current state, look it up.
  if (likeId === undefined) {
    const found = await databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.likesCollectionId,
      [
        Query.equal("post", postId),
        Query.equal("user", userId),
        Query.limit(1),
      ]
    );

    likeId = found.documents[0]?.$id ?? null;
  }

  // Unlike: remove the user's like and decrement the counter.
  if (likeId) {
    await databases.deleteDocument(
      appwriteConfig.databaseId,
      appwriteConfig.likesCollectionId,
      likeId
    );

    const post = await bumpCounter(
      appwriteConfig.postCollectionId,
      postId,
      "likesCount",
      -1
    );

    await writeScores(post as any);

    return {
      action: "removed",
      likeId: null,
      emoji: null,
      likesCount: Number(post.likesCount) || 0,
    };
  }

  // Like: create one record and increment the counter.
  const created = await databases.createDocument(
    appwriteConfig.databaseId,
    appwriteConfig.likesCollectionId,
    ID.unique(),
    {
      user: userId,
      post: postId,
      emoji: "",
    }
  );

  const post = await bumpCounter(
    appwriteConfig.postCollectionId,
    postId,
    "likesCount",
    1
  );

  await writeScores(post as any);

  void createNotification({
    type: "like",
    receiver: idOf(post.creator) ?? "",
    sender: userId,
    postId,
  });

  return {
    action: "created",
    likeId: created.$id,
    emoji: null,
    likesCount: Number(post.likesCount) || 0,
  };
}

/** Paged list of reactions for the "who liked" views (never used to COUNT likes). */
export async function getLikes(postId: string, limit = 50) {
  return await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.likesCollectionId,
    [Query.equal("post", postId), Query.orderDesc("$createdAt"), Query.limit(limit)]
  );
}

/* ---------------------------------------------------------
   MY LIKE / MY SAVE for many posts in ONE round trip
--------------------------------------------------------- */

export type MyPostState = {
  likeId: string | null;
  emoji: string | null;
  saveId: string | null;
};

export const EMPTY_POST_STATE: MyPostState = {
  likeId: null,
  emoji: null,
  saveId: null,
};

async function fetchMyPostStates(userId: string, postIds: string[]) {
  const [likes, saves] = await Promise.all([
    databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.likesCollectionId,
      [
        Query.equal("user", userId),
        Query.equal("post", postIds),
        Query.limit(postIds.length),
      ]
    ),
    databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.savesCollectionId,
      [
        Query.equal("user", userId),
        Query.equal("post", postIds),
        Query.limit(postIds.length),
      ]
    ),
  ]);

  const map = new Map<string, MyPostState>();
  postIds.forEach((id) => map.set(id, { ...EMPTY_POST_STATE }));

  likes.documents.forEach((d: any) => {
    const pid = idOf(d.post);
    if (pid && map.has(pid)) {
      map.set(pid, { ...map.get(pid)!, likeId: d.$id, emoji: d.emoji ?? null });
    }
  });
  saves.documents.forEach((d: any) => {
    const pid = idOf(d.post);
    if (pid && map.has(pid)) {
      map.set(pid, { ...map.get(pid)!, saveId: d.$id });
    }
  });

  return map;
}

type Waiter = {
  resolve: (state: MyPostState) => void;
  reject: (error: unknown) => void;
};

const stateQueue = new Map<string, Map<string, Waiter[]>>();
let stateTimer: ReturnType<typeof setTimeout> | null = null;

async function flushStateQueue() {
  stateTimer = null;
  const batches = [...stateQueue.entries()];
  stateQueue.clear();

  for (const [userId, posts] of batches) {
    const ids = [...posts.keys()];
    // Appwrite allows at most 100 values per equal() query
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      try {
        const states = await fetchMyPostStates(userId, chunk);
        chunk.forEach((id) =>
          posts.get(id)!.forEach((w) => w.resolve(states.get(id) ?? EMPTY_POST_STATE))
        );
      } catch (error) {
        chunk.forEach((id) => posts.get(id)!.forEach((w) => w.reject(error)));
      }
    }
  }
}

/**
 * DataLoader-style batching: every PostStats that mounts in the same ~20ms window
 * (one feed page) is answered by a SINGLE pair of requests (likes + saves).
 * 12 posts on screen = 2 requests, not 12-36.
 */
export function loadMyPostState(userId: string, postId: string): Promise<MyPostState> {
  return new Promise((resolve, reject) => {
    if (!stateQueue.has(userId)) stateQueue.set(userId, new Map());
    const posts = stateQueue.get(userId)!;
    if (!posts.has(postId)) posts.set(postId, []);
    posts.get(postId)!.push({ resolve, reject });

    if (!stateTimer) stateTimer = setTimeout(flushStateQueue, 20);
  });
}

export async function savePost(postId: string, userId: string) {
  try {
    const saved = await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.savesCollectionId,
      ID.unique(),
      { user: userId, post: postId }
    );

    // atomic +1 (the old code re-listed saves, capped at 25, and overwrote the count)
    const post = await bumpCounter(
      appwriteConfig.postCollectionId,
      postId,
      "savesCount",
      1
    );
    await writeScores(post as any);

    void createNotification({
      type: "save",
      receiver: idOf(post.creator) ?? "",
      sender: userId,
      postId,
    });

    return saved;
  } catch (error: any) {
    if (error?.code === 409) return null; // already saved (unique index)
    throw error;
  }
}

export async function deleteSavedPost(savedRecordId: string, postId: string) {
  await databases.deleteDocument(
    appwriteConfig.databaseId,
    appwriteConfig.savesCollectionId,
    savedRecordId
  );

  const post = await bumpCounter(
    appwriteConfig.postCollectionId,
    postId,
    "savesCount",
    -1
  );
  await writeScores(post as any);
}

export async function getSavedPosts(userId: string) {
  const savedPosts = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.savesCollectionId,
    [
      Query.equal("user", userId),
      Query.orderDesc("$createdAt"),
      Query.limit(50),
      ...(pageParam ? [Query.cursorAfter(pageParam)] : []),
      Query.select([
        "*",
        "post.*",
        ...CREATOR_FIELDS.map((f) => "post." + f),
      ]),
    ]
  );

  return savedPosts.documents;
}

export async function getPostById(postId: string) {
  return await databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.postCollectionId,
    postId,
    [Query.select(POST_SELECT)]
  );
}



export type CommentReaction =
  | "helpful"
  | "funny"
  | "educational"
  | "darkHumour"
  | "dadJokes";

const COMMENT_REACTION_FIELDS: Record<CommentReaction, string> = {
  helpful: "helpfulCount",
  funny: "funnyCount",
  educational: "educationalCount",
  darkHumour: "darkHumourCount",
  dadJokes: "dadJokesCount",
};

export type PostComment = {
  $id: string;
  postId: string;
  parentId?: string;
  userId: string;
  username: string;
  imageUrl?: string;
  text: string;
  helpfulCount?: number;
  funnyCount?: number;
  educationalCount?: number;
  darkHumourCount?: number;
  dadJokesCount?: number;
  reactionsCount?: number;
  myReaction?: CommentReaction | null;
  $createdAt: string;
};

export type CommentSort = "first" | "topLiked" | "newest" | "oldest";

export async function getPostComments(
  postId: string,
  sort: CommentSort = "first",
  userId?: string,
  pageParam?: string | null
) {
  const orderAttribute = sort === "topLiked" ? "reactionsCount" : "$createdAt";
  const descending = sort === "newest" || sort === "topLiked";
  const response = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.commentsCollectionId,
    [
      Query.equal("postId", postId),
      descending ? Query.orderDesc(orderAttribute) : Query.orderAsc(orderAttribute),
      Query.limit(50),
      ...(pageParam ? [Query.cursorAfter(pageParam)] : []),
      Query.select([
        "$id", "postId", "parentId", "userId", "username", "imageUrl", "text",
        "helpfulCount", "funnyCount", "educationalCount", "darkHumourCount",
        "dadJokesCount", "reactionsCount", "$createdAt",
      ]),
    ]
  );

  const result = {
    ...response,
    nextCursor: response.documents.length === 50
      ? response.documents[response.documents.length - 1].$id
      : null,
  };
  if (!userId || response.documents.length === 0) return result;

  const reactionRecords = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.commentReactionsCollectionId,
    [
      Query.equal("userId", userId),
      Query.equal("commentId", response.documents.map((comment) => comment.$id)),
      Query.limit(response.documents.length),
      Query.select(["commentId", "reaction"]),
    ]
  );
  const byComment = new Map(
    reactionRecords.documents.map((item: any) => [item.commentId, item.reaction])
  );

  return {
    ...result,
    documents: response.documents.map((comment: any) => ({
      ...comment,
      myReaction: (byComment.get(comment.$id) as CommentReaction | undefined) ?? null,
    })),
  };
}

export async function createPostComment({
  postId,
  userId,
  username,
  imageUrl,
  text,
  parentId,
}: {
  postId: string;
  userId: string;
  username: string;
  imageUrl?: string;
  text: string;
  parentId?: string;
}) {
  const cleanText = text.trim();
  if (!postId || !userId || !cleanText) throw new Error("A post and comment are required");
  if (cleanText.length > 2000) throw new Error("Comments must be 2,000 characters or fewer");

  const post = await databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.postCollectionId,
    postId,
    [Query.select(["$id", "creator.$id", "creator.accountId", "visibility"])]
  );
  const currentAccount = await account.get();
  const authorProfile = await databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.userCollectionId,
    userId,
    [Query.select(["accountId"])]
  );
  if (authorProfile.accountId !== currentAccount.$id) {
    throw new Error("You can only comment as your signed-in profile");
  }
  if (post.visibility && post.visibility !== "Everyone") {
    throw new Error("Comments are currently available on public posts only");
  }

  let parent: any = null;
  let parentAccountId: string | null = null;
  if (parentId) {
    parent = await databases.getDocument(
      appwriteConfig.databaseId,
      appwriteConfig.commentsCollectionId,
      parentId,
      [Query.select(["$id", "postId", "userId"])]
    );
    if (parent.postId !== postId) throw new Error("Reply must belong to this post");
    const parentUser = await databases.getDocument(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      parent.userId,
      [Query.select(["accountId"])]
    );
    parentAccountId = parentUser.accountId ?? null;
  }

  const comment = await databases.createDocument(
    appwriteConfig.databaseId,
    appwriteConfig.commentsCollectionId,
    ID.unique(),
    {
      postId,
      parentId: parentId ?? "",
      userId,
      username,
      imageUrl: imageUrl ?? "",
      text: cleanText,
      helpfulCount: 0,
      funnyCount: 0,
      educationalCount: 0,
      darkHumourCount: 0,
      dadJokesCount: 0,
      reactionsCount: 0,
    },
    [
      Permission.read(Role.any()),
      Permission.update(Role.user(authorProfile.accountId)),
      Permission.delete(Role.user(authorProfile.accountId)),
    ]
  );

  const receiver = parent ? parentAccountId : post.creator?.accountId;
  void createNotification({
    type: parent ? "comment_reply" : "comment",
    receiver: receiver ?? "",
    sender: userId,
    postId,
    eventId: comment.$id,
  });

  try {
    await bumpCounter(appwriteConfig.postCollectionId, postId, "commentsCount", 1);
  } catch (error) {
    console.error("COMMENT COUNT ERROR:", error);
  }

  return comment;
}

export async function reactToComment({
  commentId,
  userId,
  reaction,
}: {
  commentId: string;
  userId: string;
  reaction: CommentReaction;
}) {
  const field = COMMENT_REACTION_FIELDS[reaction];
  const currentAccount = await account.get();
  const reactingProfile = await databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.userCollectionId,
    userId,
    [Query.select(["accountId"])]
  );
  if (reactingProfile.accountId !== currentAccount.$id) {
    throw new Error("You can only react as your signed-in profile");
  }
  const existing = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.commentReactionsCollectionId,
    [
      Query.equal("commentId", commentId),
      Query.equal("userId", userId),
      Query.limit(1),
    ]
  );
  const current = existing.documents[0] as any;

  if (current?.reaction === reaction) {
    await databases.deleteDocument(
      appwriteConfig.databaseId,
      appwriteConfig.commentReactionsCollectionId,
      current.$id
    );
    await bumpCounter(appwriteConfig.commentsCollectionId, commentId, field, -1);
    await bumpCounter(appwriteConfig.commentsCollectionId, commentId, "reactionsCount", -1);
    return null;
  }

  if (current) {
    const previousField = COMMENT_REACTION_FIELDS[current.reaction as CommentReaction];
    if (previousField) {
      await bumpCounter(appwriteConfig.commentsCollectionId, commentId, previousField, -1);
    }
    await databases.updateDocument(
      appwriteConfig.databaseId,
      appwriteConfig.commentReactionsCollectionId,
      current.$id,
      { reaction }
    );
  } else {
    await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.commentReactionsCollectionId,
      stableId("cr", [commentId, userId]),
      { commentId, userId, reaction },
      [
        Permission.read(Role.user(reactingProfile.accountId)),
        Permission.update(Role.user(reactingProfile.accountId)),
        Permission.delete(Role.user(reactingProfile.accountId)),
      ]
    );
    await bumpCounter(appwriteConfig.commentsCollectionId, commentId, "reactionsCount", 1);
  }

  await bumpCounter(appwriteConfig.commentsCollectionId, commentId, field, 1);
  const comment = await databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.commentsCollectionId,
    commentId,
    [Query.select(["$id", "postId", "userId"])]
  );
  const commentUser = await databases.getDocument(
    appwriteConfig.databaseId,
    appwriteConfig.userCollectionId,
    comment.userId,
    [Query.select(["accountId"])]
  );
  void createNotification({
    type: "comment_reaction",
    receiver: commentUser.accountId,
    sender: userId,
    postId: comment.postId,
    eventId: stableId("reaction", [commentId, userId, reaction]),
  });
  return reaction;
}
export async function updatePost(post: IUpdatePost) {
  let newUploadedFileId: string | undefined;

  try {
    const existingPost = await databases.getDocument(
      appwriteConfig.databaseId,
      appwriteConfig.postCollectionId,
      post.postId
    );

    let imageUrl = post.imageUrl ?? existingPost.imageUrl ?? "";
    let imageId = post.imageId ?? existingPost.imageId ?? "";
    let videoId = post.videoId ?? existingPost.videoId ?? "";

    if (post.file?.length) {
      const uploadedFile = await uploadFile(post.file[0]);

      if (!uploadedFile) {
        throw new Error("Upload failed");
      }

      newUploadedFileId = uploadedFile.$id;

      if (post.postType === "image") {
        const previewUrl = getFilePreview(uploadedFile.$id);

        if (!previewUrl) {
          throw new Error("Image preview failed");
        }

        imageUrl = previewUrl;
        imageId = uploadedFile.$id;
        videoId = "";
      } else if (post.postType === "video") {
        imageUrl = "";
        imageId = "";
        videoId = uploadedFile.$id;
      } else {
        throw new Error("Text posts cannot contain uploaded media");
      }
    } else if (post.postType === "text") {
      imageUrl = "";
      imageId = "";
      videoId = "";
    } else if (post.postType === "image") {
      videoId = "";
    } else if (post.postType === "video") {
      imageUrl = "";
      imageId = "";
    }

    if (post.postType === "image" && (!imageUrl || !imageId)) {
      throw new Error("Image posts require an image");
    }

    if (post.postType === "video" && !videoId) {
      throw new Error("Video posts require a video");
    }

    if (post.postType === "text" && !post.caption.trim()) {
      throw new Error("Text posts cannot be empty");
    }

    const updatedPost = await databases.updateDocument(
      appwriteConfig.databaseId,
      appwriteConfig.postCollectionId,
      post.postId,
      {
        caption: post.caption,
        imageUrl,
        imageId,
        videoId,
        aura: post.aura ?? existingPost.aura,
        visibility: post.visibility ?? existingPost.visibility,
        postType: post.postType,
        hashtag: post.hashtag ?? existingPost.hashtag,
        sensitive: post.sensitive ?? existingPost.sensitive ?? false,
      }
    );

    // Delete old media only after the database update succeeds.
    const retainedIds = new Set([imageId, videoId].filter(Boolean));
    const oldMediaIds = [
      existingPost.imageId,
      existingPost.videoId,
    ].filter(
      (id): id is string =>
        Boolean(id) && !retainedIds.has(id as string)
    );

    for (const oldId of new Set(oldMediaIds)) {
      try {
        await deleteFile(oldId);
      } catch (cleanupError) {
        console.error(
          "[updatePost] Old media cleanup failed:",
          oldId,
          cleanupError
        );
      }
    }

    return updatedPost;
  } catch (error) {
    // If updating failed, remove the newly uploaded file.
    if (newUploadedFileId) {
      try {
        await deleteFile(newUploadedFileId);
      } catch (cleanupError) {
        console.error(
          "[updatePost] New media cleanup failed:",
          cleanupError
        );
      }
    }

    console.error("[updatePost] Failed:", error);
    throw error;
  }
}

export async function deletePost(postId: string, imageId: string) {
  if (!postId || !imageId) throw new Error("Missing post or image id");

  await databases.deleteDocument(
    appwriteConfig.databaseId,
    appwriteConfig.postCollectionId,
    postId
  );

  // The old code left the image behind in Storage forever (you keep paying for it).
  // Best effort: a failed file delete must not make the post delete look failed.
  try {
    await storage.deleteFile(appwriteConfig.storageId, imageId);
  } catch (error) {
    console.error("ORPHANED FILE (delete manually):", imageId, error);
  }

  return { status: "ok" };
}

// ============================== GET POSTS
export async function searchPosts(searchTerm: string, aura?: string) {
  const posts = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.postCollectionId,
    [
      Query.search("caption", searchTerm),
      ...(aura ? [Query.equal("aura", aura)] : []),
      Query.limit(20),
      Query.select(POST_SELECT),
    ]
  );

  return posts;
}

export async function getUsers(limit?: number) {
  const users = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.userCollectionId,
    [Query.orderDesc("$createdAt"), Query.limit(limit ?? 25)]
  );

  return users;
}

export async function searchUsers(searchTerm: string) {
  try {
    const users = await databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      [
        Query.search("username", searchTerm), // change field if needed
        Query.limit(20),
      ]
    );

    if (!users) throw Error;

    return users;
  } catch (error) {
    console.log(error);
  }
}



// ============================== UPDATE USER
export async function updateUser(user: IUpdateUser) {
  const hasFileToUpdate = user.file.length > 0;
  try {
    let image = {
      imageUrl: user.imageUrl,
      imageId: user.imageId,
    };

    if (hasFileToUpdate) {
      // Upload new file to appwrite storage
      const uploadedFile = await uploadFile(user.file[0]);
      if (!uploadedFile) throw Error;

      // Get new file url
      const fileUrl = getFilePreview(uploadedFile.$id);
      if (!fileUrl) {
        await deleteFile(uploadedFile.$id);
        throw Error;
      }

      image = { ...image, imageUrl: fileUrl, imageId: uploadedFile.$id };
    }

    //  Update user
    const updatedUser = await databases.updateDocument(
      appwriteConfig.databaseId,
      appwriteConfig.userCollectionId,
      user.userId,
      {
        name: user.name,
        username: user.username,
        bio: user.bio,
        ...(user.phoneNumber && { phoneNumber: user.phoneNumber }),
        imageUrl: image.imageUrl,
        imageId: image.imageId,
      }
    );

    // Failed to update
    if (!updatedUser) {
      // Delete new file that has been recently uploaded
      if (hasFileToUpdate) {
        await deleteFile(image.imageId);
      }
      // If no new file uploaded, just throw error
      throw Error;
    }

    // Safely delete old file after successful update
    if (user.imageId && hasFileToUpdate) {
      await deleteFile(user.imageId);
    }

    return updatedUser;
  } catch (error) {
    console.log(error);
  }
}



// ============Analytics
export async function getUserAnalytics(userId: string) {
  // page through the user's posts (the old query had no limit => silently capped at 25)
  const posts: any[] = [];
  let cursor: string | null = null;

  for (let page = 0; page < 5; page++) {
    const queries = [
      Query.equal("creator", userId),
      Query.orderDesc("$createdAt"),
      Query.limit(100),
      Query.select(POST_SELECT),
    ];
    if (cursor) queries.push(Query.cursorAfter(cursor));

    const response = await databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.postCollectionId,
      queries
    );

    posts.push(...response.documents);
    if (response.documents.length < 100) break;
    cursor = response.documents[response.documents.length - 1].$id;
  }

  const sum = (key: string) =>
    posts.reduce((acc, post) => acc + (post[key] || 0), 0);

  return {
    posts,
    totalPosts: posts.length,
    totalLikes: sum("likesCount"),
    totalSaves: sum("savesCount"),
    totalReposts: sum("repostCount"),
  };
}

type GetExplorePostsProps = {
  pageParam?: string | null;
  mode?: "top" | "trending";
  aura?: string;
};


//emza
/**
 * Admin dashboard data. Everything except the engagement sums is answered by
 * `limit(1)` queries (Appwrite returns the exact `total` without sending documents).
 * Sums come from ONE small document written by the platform-stats Function
 * (functions/platform-stats). Until that Function is deployed we fall back to
 * summing the 100 newest posts and flag the result as approximate.
 */
export async function getAdminAnalytics() {
  const db = appwriteConfig.databaseId;
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [users, posts, follows, top, recent, stats] = await Promise.allSettled([
    databases.listDocuments(db, appwriteConfig.userCollectionId, [Query.limit(1)]),
    databases.listDocuments(db, appwriteConfig.postCollectionId, [Query.limit(1)]),
    databases.listDocuments(db, appwriteConfig.followsCollectionId, [Query.limit(1)]),
    databases.listDocuments(db, appwriteConfig.postCollectionId, [
      Query.orderDesc("likesCount"),
      Query.limit(10),
      Query.select(POST_SELECT),
    ]),
    databases.listDocuments(db, appwriteConfig.postCollectionId, [
      Query.greaterThan("$createdAt", weekAgo),
      Query.limit(1),
    ]),
    databases.getDocument(db, appwriteConfig.statsCollectionId, "global"),
  ]);

  const ok = <T,>(r: PromiseSettledResult<T>): T | null =>
    r.status === "fulfilled" ? r.value : null;

  let totalLikes = 0;
  let totalSaves = 0;
  let totalReposts = 0;
  let approximate = false;

  const statsDoc = ok(stats) as any;
  if (statsDoc) {
    totalLikes = statsDoc.totalLikes || 0;
    totalSaves = statsDoc.totalSaves || 0;
    totalReposts = statsDoc.totalReposts || 0;
  } else {
    approximate = true;
    try {
      const sample = await databases.listDocuments(db, appwriteConfig.postCollectionId, [
        Query.orderDesc("$createdAt"),
        Query.limit(100),
        Query.select(["$id", "likesCount", "savesCount", "repostCount"]),
      ]);
      sample.documents.forEach((p: any) => {
        totalLikes += p.likesCount || 0;
        totalSaves += p.savesCount || 0;
        totalReposts += p.repostCount || 0;
      });
    } catch (error) {
      console.error("ADMIN ANALYTICS FALLBACK ERROR:", error);
    }
  }

  return {
    users: ok(users)?.total ?? 0,
    posts: ok(posts)?.total ?? 0,
    follows: ok(follows)?.total ?? 0,

    totalLikes,
    totalSaves,
    totalReposts,
    totalEngagement: totalLikes + totalSaves + totalReposts,

    topPosts: ok(top)?.documents ?? [],
    recentPostsCount: ok(recent)?.total ?? 0,
    approximate,
  };
}

export const EXPLORE_PAGE_SIZE = 10;

export const getExplorePosts = async ({
  pageParam,
  mode = "top",
  aura,
}: GetExplorePostsProps) => {
  const queries: string[] = [
    ...(aura ? [Query.equal("aura", aura)] : []),
    Query.limit(EXPLORE_PAGE_SIZE),
    Query.select(POST_SELECT),
    Query.orderDesc(mode === "trending" ? "trendingScore" : "topScore"),
  ];

  if (pageParam) {
    queries.push(Query.cursorAfter(pageParam));
  }

  const response = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.postCollectionId,
    queries
  );

  return {
    documents: response.documents,
    nextCursor:
      response.documents.length === EXPLORE_PAGE_SIZE
        ? response.documents[response.documents.length - 1].$id
        : null,
  };
};

export async function createNotification({
  type,
  receiver,
  sender,
  postId,
  emoji,
  eventId,
}: {
  type: "like" | "save" | "repost" | "follow" | "mention" | "comment" | "comment_reply" | "comment_reaction";
  receiver: string;
  sender: string;
  postId?: string;
  emoji?: string;
  eventId?: string;
}) {
  // prevent self notification / missing receiver
  if (!receiver || receiver === sender) return null;

  const post = type === "follow" ? null : postId || null;

  // Reposts may repeat; everything else is de-duplicated by a deterministic id,
  // so the old "list existing first" read is gone (a duplicate is just a cheap 409).
  const documentId =
    type === "repost"
      ? ID.unique()
      : stableId("n", [type, sender, receiver, post ?? "", ...((type === "comment" || type === "comment_reply" || type === "comment_reaction") && eventId ? [eventId] : [])]);

  try {
    return await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.notificationsCollectionId,
      documentId,
      {
        type,
        receiver,
        sender,
        post,
        emoji: emoji || null,
        isRead: false,
      },
      // Only the receiver may read / mark-read / delete it. With document security
      // enabled on the collection this also keeps realtime events private per user.
      [
        Permission.read(Role.user(receiver)),
        Permission.update(Role.user(receiver)),
        Permission.delete(Role.user(receiver)),
      ]
    );
  } catch (error: any) {
    if (error?.code === 409) return null; // duplicate - expected
    // a failed notification must never fail the like / save / follow itself
    console.error("NOTIFICATION ERROR:", error);
    return null;
  }
}

/**
 * Full recount. Kept only for admin repair / reconciliation - follow and unfollow
 * now use atomic counters instead of re-listing the follows collection.
 */
export async function syncFollowerCount(userId: string) {
  const [followers, following] = await Promise.all([
    databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.followsCollectionId,
      [Query.equal("followingId", userId), Query.limit(1)]
    ),
    databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.followsCollectionId,
      [Query.equal("followerId", userId), Query.limit(1)]
    ),
  ]);

  await databases.updateDocument(
    appwriteConfig.databaseId,
    appwriteConfig.userCollectionId,
    userId,
    {
      followersCount: followers.total,
      followingCount: following.total,
    }
  );
}

export async function followUser(followerId: string, followingId: string) {
  if (!followerId || !followingId || followerId === followingId) return null;

  try {
    const follow = await databases.createDocument(
      appwriteConfig.databaseId,
      appwriteConfig.followsCollectionId,
      ID.unique(),
      { followerId, followingId }
    );

    // atomic counters; a counter failure must not undo a successful follow
    await Promise.all([
      bumpCounter(appwriteConfig.userCollectionId, followingId, "followersCount", 1),
      bumpCounter(appwriteConfig.userCollectionId, followerId, "followingCount", 1),
    ]).catch((error) => console.error("FOLLOW COUNTER ERROR:", error));

    void createNotification({
      type: "follow",
      receiver: followingId,
      sender: followerId,
    });

    return follow;
  } catch (error: any) {
    if (error?.code === 409) return null; // already following (unique index)
    throw error;
  }
}

export async function unfollowUser(
  followerId: string,
  followingId: string,
  followId?: string | null
) {
  let id = followId;

  if (!id) {
    const res = await databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.followsCollectionId,
      [
        Query.equal("followerId", followerId),
        Query.equal("followingId", followingId),
        Query.limit(1),
      ]
    );
    id = res.documents[0]?.$id;
  }

  if (!id) return null;

  await databases.deleteDocument(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    id
  );

  await Promise.all([
    bumpCounter(appwriteConfig.userCollectionId, followingId, "followersCount", -1),
    bumpCounter(appwriteConfig.userCollectionId, followerId, "followingCount", -1),
  ]).catch((error) => console.error("UNFOLLOW COUNTER ERROR:", error));

  return true;
}

export async function getNewFollowers(userId: string, days = 3) {
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - days);

  // limit(1): only `total` is needed, never the documents
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    [
      Query.equal("followingId", userId),
      Query.greaterThanEqual("$createdAt", fromDate.toISOString()),
      Query.limit(1),
    ]
  );

  return res.total;
}

export async function checkIsFollowing(
  followerId: string,
  followingId: string
) {
  if (!followerId || !followingId) return false;

  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    [
      Query.equal("followerId", followerId),
      Query.equal("followingId", followingId),
      Query.limit(1),
    ]
  );

  return res.documents.length > 0;
}

export async function getFollowersCount(userId: string) {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    [Query.equal("followingId", userId), Query.limit(1)]
  );

  return res.total;
}

export async function getFollowingCount(userId: string) {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    [Query.equal("followerId", userId), Query.limit(1)]
  );

  return res.total;
}

export async function getFollowers(userId: string) {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    [Query.equal("followingId", userId), Query.orderDesc("$createdAt"), Query.limit(100)]
  );

  return res.documents;
}

export async function getFollowing(userId: string) {
  const res = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.followsCollectionId,
    [Query.equal("followerId", userId), Query.orderDesc("$createdAt"), Query.limit(100)]
  );

  return res.documents;
}

export async function createNote(note: {
  text: string;
  userId: string;
  users?: string[];
  mentions?: string[];
  isVerified: boolean;
  username: string;
  imageUrl: string;
  emoji: string;
  expiresAt: string;
}) {
  const newNote = await databases.createDocument(
    appwriteConfig.databaseId,
    appwriteConfig.notesCollectionId,
    ID.unique(),
    {
      text: note.text,
      user: note.userId,
      username: note.username,
      imageUrl: note.imageUrl,
      users: note.users || [],
      mentions: note.mentions || [],
      expiresAt: note.expiresAt,
      isVerified: note.isVerified,
      emoji: note.emoji || "",
    }
  );

  // ✅ SEND NOTIFICATIONS FOR MENTIONS
  if (note.mentions?.length) {
  await Promise.all(
    note.mentions.map(async (mentionedUserId) => {
      await createNotification({
        type: "mention",
        receiver: mentionedUserId,
        sender: note.userId,
        postId: newNote.$id,
      });
    })
  );
}

  return newNote;
}

export async function getNotes() {
  const now = new Date().toISOString();

  const response = await databases.listDocuments(
    appwriteConfig.databaseId,
    appwriteConfig.notesCollectionId,
    [
      Query.greaterThan("expiresAt", now),
      Query.orderDesc("$createdAt"),
      Query.limit(50),
    ]
  );

  return response.documents;
}

export async function deleteNote(noteId: string) {
  try {
    await databases.deleteDocument(
      appwriteConfig.databaseId,
      appwriteConfig.notesCollectionId,
      noteId
    );

    return true;
  } catch (error) {
    console.log(error);
    return false;
  }
}


/* ---------------------------------------------------------
   "Do I follow these users?" for a whole list in ONE request
--------------------------------------------------------- */

type FollowWaiter = {
  resolve: (followId: string | null) => void;
  reject: (error: unknown) => void;
};

const followQueue = new Map<string, Map<string, FollowWaiter[]>>();
let followTimer: ReturnType<typeof setTimeout> | null = null;

async function flushFollowQueue() {
  followTimer = null;
  const batches = [...followQueue.entries()];
  followQueue.clear();

  for (const [followerId, targets] of batches) {
    const ids = [...targets.keys()];
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      try {
        const res = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.followsCollectionId,
          [
            Query.equal("followerId", followerId),
            Query.equal("followingId", chunk),
            Query.limit(chunk.length),
          ]
        );
        const found = new Map<string, string>();
        res.documents.forEach((d: any) => found.set(d.followingId, d.$id));
        chunk.forEach((id) =>
          targets.get(id)!.forEach((w) => w.resolve(found.get(id) ?? null))
        );
      } catch (error) {
        chunk.forEach((id) => targets.get(id)!.forEach((w) => w.reject(error)));
      }
    }
  }
}

/** Resolves to the follow document id (so unfollow needs no lookup) or null. */
export function loadFollowState(followerId: string, followingId: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (!followQueue.has(followerId)) followQueue.set(followerId, new Map());
    const targets = followQueue.get(followerId)!;
    if (!targets.has(followingId)) targets.set(followingId, []);
    targets.get(followingId)!.push({ resolve, reject });

    if (!followTimer) followTimer = setTimeout(flushFollowQueue, 20);
  });
}
