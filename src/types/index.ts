import type { Models } from "appwrite";

export type SavedPost = Models.Document & {
  post: Post;
  user: Models.Document;
};

export type Save = Models.Document & {
  post: {
    $id: string;
  };
};

export type User = Models.Document & {
  $id: string;
  username?: string;
  name?: string;
  imageUrl?: string;
  isVerified?: boolean;
};

export type PostType = "text" | "image" | "video";

export type Post = Models.Document & {
  caption: string;
  creator: User & { username: string; isVerified?: boolean };

  // Post layout and media
  postType?: PostType;
  imageUrl?: string;
  previewUrl?: string;
  imageId?: string;
  videoId?: string;
  videoUrl?: string;

  // Post metadata
  aura?: string;
  hashtag?: string | string[];
  visibility?: string;
  sensitive?: boolean;

  // Reposts / shared posts
  originalPostId?: string;
  isRepost?: boolean;

  // Engagement
  likes?: Models.Document[];
  likesCount?: number;
  savesCount?: number;
  repostCount?: number;
  topScore?: number;
  trendingScore?: number;
};

export type INewPost = {
  userId: string;
  caption: string;
  file?: File[];
  imageUrl?: string;
  imageId?: string;
  videoId?: string;

  aura: string;
  visibility: string;
  postType: PostType;

  hashtag?: string;
  sensitive?: boolean;

  // Used when sharing or reposting another post
  originalPostId?: string;
};

export type IUpdatePost = {
  postId: string;
  caption: string;
  file?: File[];
  imageUrl?: string;
  imageId?: string;
  videoId?: string;

  aura?: string;
  postType?: PostType;
  visibility?: string;
  hashtag?: string;
  sensitive?: boolean;
};



export type IContextType = 
{
  user: IUser;
  isLoading: boolean;
  isVerified:boolean;
  isAuthenticated: boolean;
  setIsAuthenticated: React.Dispatch<React.SetStateAction<boolean>>;
  setUser: React.Dispatch<React.SetStateAction<IUser>>;
  checkAuthUser: () => Promise<boolean>;
};

export type INavLink = {
  imgURL: string;
  route: string;
  label: string;
};

export type IUpdateUser = {
  userId: string;
  name: string;
  username: string;
  bio: string;
  imageId: string;
  phoneNumber:string;
  imageUrl: URL | string;
  file: File[];
};



export type INote = {
  $id: string;
  text: string;

  user: {
    $id: string;
    username: string;
    imageUrl?: string;
    isVerified: boolean; 
  };

  users?: string[];

  mentions?: string[];

  expiresAt: string;

  $createdAt: string;
  $updatedAt: string;
};

export type IUser = {
  id: string;
  profileId?: string;
  name: string;
  username: string;
  email: string;
  phoneNumber?: string;
  imageUrl: string;
  bio: string;
  isVerified: boolean;
  isMods: boolean;
  isAdmin: boolean;
  
  whatsapp?: string;
  tinder?: string;
  tiktok?: string;
  website?: string;
  youtube?: string;
  facebook?: string;
  spotify?: string;
  linkedin?: string;
  mail?: string;
  onlyfans?: string;
  applemusic?: string;
  instagram?: string;
  xtwitter?: string;
  googlemaps?:string;
  telegram?:string;
  snapchat?:string;
  threads?:string;
  pintrest?:string;
  github?:string;
};

export type INewUser = {
  name: string;
  username: string;
  email: string;
  password: string;
  phoneNumber?: string;
};