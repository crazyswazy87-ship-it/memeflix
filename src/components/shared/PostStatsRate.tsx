import {
} from "@/lib/react-query/queriesAndMutations";
import type { Post} from "@/types";
import { useEffect, useState } from "react";

import { getLikes } from "@/lib/appwrite/api";


import { formatCountRepost } from "@/lib/utils";







type PostStatsProps = {
  post?: Post;
  userId: string;
};

const PostStatsRate = ({ post }: PostStatsProps) => {
  const [likesCount, setLikesCount] = useState(0);

   /* ---------------- FETCH ---------------- */
  useEffect(() => {
    const fetchLikes = async () => {
      const res = await getLikes(post?.$id || "");
      const docs = res.documents;

      setLikesCount(docs.length);

    };

    if (post?.$id) fetchLikes();
  }, [post?.$id]);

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