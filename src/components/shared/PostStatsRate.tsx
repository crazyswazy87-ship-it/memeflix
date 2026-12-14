import {
  useGetCurrentUser,
  useLikePost,
} from "@/lib/react-query/queriesAndMutations";
import type { Post} from "@/types";
import { useEffect, useState } from "react";

import { getLikes } from "@/lib/appwrite/api";


import { formatCountRepost } from "@/lib/utils";







type PostStatsProps = {
  post?: Post;
  userId: string;
};

const PostStatsRate = ({ post, userId }: PostStatsProps) => {
  const [likesCount, setLikesCount] = useState(0);
  const [postLikes, setPostLikes] = useState<any[]>([]);
  const [emojiMap, setEmojiMap] = useState<Record<string, number>>({});
  

  
  const { mutate: likePost } = useLikePost();

  const { data: currentUser } = useGetCurrentUser();

  // Emoji reactions will be added when the emoji package is installed.
  const EMOJIS: {
    value: string;
    component: React.ReactNode;
  }[] = [];

   /* ---------------- FETCH ---------------- */
  useEffect(() => {
    const fetchLikes = async () => {
      const res = await getLikes(post?.$id || "");
      const docs = res.documents;

      setPostLikes(docs);
      setLikesCount(docs.length);

      const map: Record<string, number> = {};

      docs.forEach((like) => {
        if (like.emoji) {
          map[like.emoji] = (map[like.emoji] || 0) + 1;
        }
      });

      setEmojiMap(map);
    };

    if (post?.$id) fetchLikes();
  }, [post?.$id]);

  /* ---------------- CLICK HANDLER ---------------- */
  const handleReact = (value: string) => {
  if (!currentUser || !post?.$id) return;

  const userId = currentUser.$id;

  const existing = postLikes.find(
    (l) => l.user === userId
  );

  let updatedLikes = [...postLikes];
  let updatedMap = { ...emojiMap };
  let updatedCount = likesCount;

  // CASE 1: remove same emoji
  if (existing?.emoji === value) {
    updatedLikes = updatedLikes.filter(
      (l) => l.user !== userId
    );

    updatedMap[value] = Math.max(
      0,
      (updatedMap[value] || 1) - 1
    );

    updatedCount = Math.max(0, updatedCount - 1);
  }

  // CASE 2: switch emoji
  else if (existing) {
    const prev = existing.emoji;

    updatedLikes = updatedLikes.map((l) =>
      l.user === userId ? { ...l, emoji: value } : l
    );

    updatedMap[prev] = Math.max(
      0,
      (updatedMap[prev] || 1) - 1
    );

    updatedMap[value] = (updatedMap[value] || 0) + 1;
  }

  // CASE 3: new reaction
  else {
    updatedLikes.push({
      user: userId,
      emoji: value,
    });

    updatedMap[value] = (updatedMap[value] || 0) + 1;
    updatedCount += 1;
  }

  setPostLikes(updatedLikes);
  setEmojiMap(updatedMap);
  setLikesCount(updatedCount);

  likePost({
    postId: post.$id,
    userId,
    emoji: value,
  });
};
  /* ---------------- UI ---------------- */
  return (
    <div className="w-full space-y-2">
      <span className="ipm">Total Impressions: {formatCountRepost(likesCount)}</span>
      {likesCount > 0 && (
        <div className="bg-card border rounded-xl p-3">
          <span className="text-sm text-muted-foreground">
            {formatCountRepost(likesCount)} total impressions
          </span>
        </div>
      )}
            
      {/* <div className="deejay">
       <PostStats post={post}  />
      </div>
      */}
    </div>
  );
};

export default PostStatsRate