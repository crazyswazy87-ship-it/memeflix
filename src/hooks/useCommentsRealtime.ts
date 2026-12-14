import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { appwriteConfig, client } from "@/lib/appwrite/config";
import { QUERY_KEYS } from "@/lib/react-query/queryKeys";

/**
 * Subscribe only while a post's comment drawer is open. Appwrite streams the
 * collection channel, so events are filtered by postId before touching the cache.
 */
export function useCommentsRealtime(postId: string, enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || !postId) return;

    const channel = `databases.${appwriteConfig.databaseId}.collections.${appwriteConfig.commentsCollectionId}.documents`;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const unsubscribe = client.subscribe<any>(channel, (event) => {
      if (event.payload?.postId !== postId) return;

      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: [QUERY_KEYS.GET_POST_COMMENTS, postId],
        });
      }, 100);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [enabled, postId, queryClient]);
}
