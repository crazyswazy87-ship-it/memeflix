import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { appwriteConfig, client } from "@/lib/appwrite/config";
import { getNotificationSender } from "@/lib/appwrite/api";
import { notificationsKey } from "@/lib/react-query/queriesAndMutations";
import { ONE_MINUTE } from "@/lib/react-query/queryClient";
import { QUERY_KEYS } from "@/lib/react-query/queryKeys";

type NotificationDoc = {
  $id: string;
  receiver?: string | { $id: string };
  sender?: any;
  [key: string]: any;
};

type NotificationList = {
  total: number;
  documents: NotificationDoc[];
};

const idOf = (value: unknown): string | null => {
  if (!value) return null;
  return typeof value === "string" ? value : (value as { $id?: string }).$id ?? null;
};

const MAX_CACHED = 30;

/**
 * Replaces the old `refetchInterval: 5000` (which ran 1 + up to 50 requests every
 * 5 seconds per open tab). One WebSocket subscription pushes each new / updated /
 * deleted notification straight into the React Query cache, so the bell, the
 * unread badges and the notifications page update instantly without any request
 * for the list itself.
 *
 * Mount ONCE (RootLayout). Only events for the signed-in user are applied.
 */
export function useNotificationsRealtime(userId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const channel = `databases.${appwriteConfig.databaseId}.collections.${appwriteConfig.notificationsCollectionId}.documents`;
    const key = notificationsKey(userId);

    const unsubscribe = client.subscribe<NotificationDoc>(channel, async (event) => {
      const doc = event.payload;
      if (!doc || idOf(doc.receiver) !== userId) return;

      const kind = event.events.some((e) => e.endsWith(".create"))
        ? "create"
        : event.events.some((e) => e.endsWith(".delete"))
          ? "delete"
          : "update";

      if (kind === "create") {
        // payload only has the sender id - fetch the profile ONCE (cached 5 min)
        let sender: unknown = null;
        const senderId = idOf(doc.sender);
        if (senderId) {
          try {
            sender = await queryClient.fetchQuery({
              queryKey: [QUERY_KEYS.GET_USER_BY_ID, "notification-sender", senderId],
              queryFn: () => getNotificationSender(senderId),
              staleTime: 5 * ONE_MINUTE,
            });
          } catch {
            sender = null; // show the notification even if the avatar lookup fails
          }
        }

        queryClient.setQueryData<NotificationList>(key, (old) => {
          if (!old) return old; // list not loaded yet - it will load fresh on first use
          if (old.documents.some((d) => d.$id === doc.$id)) return old;
          return {
            ...old,
            total: old.total + 1,
            documents: [{ ...doc, sender }, ...old.documents].slice(0, MAX_CACHED),
          };
        });
        return;
      }

      queryClient.setQueryData<NotificationList>(key, (old) => {
        if (!old) return old;
        if (kind === "delete") {
          return {
            ...old,
            total: Math.max(0, old.total - 1),
            documents: old.documents.filter((d) => d.$id !== doc.$id),
          };
        }
        return {
          ...old,
          documents: old.documents.map((d) =>
            d.$id === doc.$id ? { ...d, ...doc, sender: d.sender } : d
          ),
        };
      });
    });

    return () => unsubscribe();
  }, [userId, queryClient]);
}
