// Plain const object (the project has erasableSyntaxOnly on, which forbids enums).
export const QUERY_KEYS = {
  // AUTH KEYS
  CREATE_USER_ACCOUNT: "createUserAccount",
  // USER KEYS
  GET_CURRENT_USER: "getCurrentUser",
  GET_USERS: "getUsers",
  GET_USER_BY_ID: "getUserById",
  // POST KEYS
  GET_POSTS: "getPosts",
  GET_INFINITE_POSTS: "getInfinitePosts",
  GET_RECENT_POSTS: "getRecentPosts",
  GET_POST_BY_ID: "getPostById",
  GET_POST_COMMENTS: "getPostComments",
  GET_USER_POSTS: "getUserPosts",
  GET_FILE_PREVIEW: "getFilePreview",
  //  SEARCH KEYS
  SEARCH_POSTS: "getSearchPosts",
  SEARCH_USERS: "getSearchUsers",
  //SAVED POSTS
  GET_SAVED_POSTS: "getSavedPosts",
  //EXPLORE
 GET_EXPLORE_POSTS: "getExplorePosts",
  // FOLLOW SYSTEM
  GET_FOLLOWERS: "getFollowers",
  GET_FOLLOWING: "getFollowing",
  CHECK_IS_FOLLOWING: "checkIsFollowing",
  // NOTIFICATIONS (string values kept identical to the old hard-coded keys)
  GET_NOTIFICATIONS: "GET_NOTIFICATIONS",
  // PER-USER INTERACTION STATE (my like / my save for a post) - batched, never persisted
  MY_POST_STATE: "MY_POST_STATE",
  MY_FOLLOW_STATE: "MY_FOLLOW_STATE",
  // NOTES
  NOTES: "NOTES",
  // ADMIN
  ADMIN_ANALYTICS: "admin-analytics",
} as const;
