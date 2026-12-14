import { Client, Account ,Databases ,Storage, Avatars } from 'appwrite'


export const appwriteConfig =  {
  projectId: import.meta.env.VITE_APPWRITE_PROJECT_ID,
  url: import.meta.env.VITE_APPWRITE_URL,
  databaseId: import.meta.env.VITE_APPWRITE_DATABASE_ID,
  storageId: import.meta.env.VITE_APPWRITE_STORAGE_ID,
  userCollectionId: import.meta.env.VITE_APPWRITE_USER_COLLECTION_ID,
  postCollectionId: import.meta.env.VITE_APPWRITE_POST_COLLECTION_ID,
  savesCollectionId: import.meta.env.VITE_APPWRITE_SAVES_COLLECTION_ID,
  likesCollectionId: import.meta.env.VITE_APPWRITE_LIKES_COLLECTION_ID,
  followsCollectionId:  import.meta.env.VITE_APPWRITE_FOLLOWS_COLLECTION_ID ?? "follows",
  notesCollectionId: import.meta.env.VITE_APPWRITE_NOTES_COLLECTION_ID,

  // These collections were previously hard-coded by name; the env vars are optional
  // and default to the same names, so nothing changes unless you set them.
  notificationsCollectionId:
    import.meta.env.VITE_APPWRITE_NOTIFICATIONS_COLLECTION_ID ?? "notifications",
  reportsCollectionId:
    import.meta.env.VITE_APPWRITE_REPORTS_COLLECTION_ID ?? "reports",
  // Single-document collection written by the platform-stats Function (admin dashboard).
  statsCollectionId:
    import.meta.env.VITE_APPWRITE_STATS_COLLECTION_ID ?? "platform_stats",
  commentsCollectionId:
    import.meta.env.VITE_APPWRITE_COMMENTS_COLLECTION_ID ?? "comments",
  commentReactionsCollectionId:
    import.meta.env.VITE_APPWRITE_COMMENT_REACTIONS_COLLECTION_ID ?? "comment_reactions",
}

export const client = new Client();

client.setProject(appwriteConfig.projectId)
client.setEndpoint(appwriteConfig.url);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);
export const avatars = new Avatars(client);