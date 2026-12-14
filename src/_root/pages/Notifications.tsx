import { useState } from "react";
import {
  useGetCurrentUser,
  useGetNotifications,
  useGetPostById,
  markNotificationAsRead,
  notificationsKey,
} from "@/lib/react-query/queriesAndMutations";
import { toast } from "sonner";

import Loader from "@/components/shared/Loader";
import PostDetails from "@/components/shared/PostDetails";
import VerifiedBadge from "@/components/shared/VerifiedBadge";

import nyegey from "../../../public/assetss/icons/save-icon.png";
import rusee from "../../../public/assetss/icons/reuse-1.png";
import ment from "../../../public/assetss/icons/tag.png";

import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { SkeletonDemo } from "@/components/shared/SkeletonDemo";

const timeAgo = (date: string) => {
  const seconds = Math.floor(
    (Date.now() - new Date(date).getTime()) / 1000
  );

  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;

  return `${Math.floor(seconds / 86400)}d ago`;
};

const Notifications = () => {
  const { data: currentUser, isLoading: userLoading } =
    useGetCurrentUser();

  const { data, isLoading } = useGetNotifications(currentUser?.$id);

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);

  const queryClient = useQueryClient();

  const { data: postData, isLoading: postLoading } =
    useGetPostById(selectedPostId || "");

  if (userLoading || isLoading || !currentUser) {
    return (
      <div className="ngosti">
        <SkeletonDemo />
      </div>
    );
  }

  const notifications = data?.documents || [];

  const handleNotificationClick = async (n: any) => {
    const postId =
      typeof n.post === "object"
        ? n.post?.$id
        : n.post || null;

    if (!postId) return;

    // Already read: open the post without another write.
    if (n.isRead) {
      setSelectedPostId(postId);
      return;
    }

    const key = notificationsKey(currentUser.$id);
    const snapshot = queryClient.getQueryData(key);

    // Optimistically mark the notification as read.
    queryClient.setQueryData(key, (old: any) => {
      if (!old) return old;

      return {
        ...old,
        documents: old.documents.map((item: any) =>
          item.$id === n.$id
            ? { ...item, isRead: true }
            : item
        ),
      };
    });

    try {
      await markNotificationAsRead(n.$id);
    } catch (err) {
      console.error("Failed to update notification:", err);

      // Restore the previous notification state on failure.
      queryClient.setQueryData(key, snapshot);

      toast.error("Couldn't mark that notification as read.");
    }

    setSelectedPostId(postId);
  };

  return (
    <div className="notifications-container">
      {notifications.length === 0 ? (
        <p className="text-gray-400">No notifications yet</p>
      ) : (
        <div className="flex flex-col gap-3">
          {notifications.map((n: any) => (
            <div
              key={n.$id}
              onClick={() => handleNotificationClick(n)}
              className={`notification-card noty cursor-pointer transition hover:bg-white/5 ${
                n.isRead ? "opacity-40" : "bg-white/8"
              }`}
            >
              <Link
                to={`/profile/${n.sender?.$id}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mbotas wavy-circle-sm">
                  <img
                    height={50}
                    width={40}
                    src={n.sender?.imageUrl}
                    className="mbota"
                    alt="user"
                  />
                </div>
              </Link>

              <div className="inadii">
                <p className="ment">
                  <Link
                    to={`/profile/${n.sender?.$id}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="usrrr">
                      {n.sender?.username || "Someone"}
                      {n.sender?.isVerified && <VerifiedBadge />}
                    </span>
                  </Link>{" "}

                  {n.type === "like" && (
                    <>liked your meme</>
                  )}

                  {n.type === "save" && (
                    <>
                      saved your meme for later{" "}
                      <img
                        src={nyegey}
                        alt="save"
                        className="inline w-9 h-9"
                      />
                    </>
                  )}

                  {n.type === "repost" && (
                    <>
                      reused your meme{" "}
                      <img
                        src={rusee}
                        alt="repost"
                        className="inline w-7.5 h-7.5"
                      />
                    </>
                  )}

                  {n.type === "comment" && <>commented on your meme</>}
                  {n.type === "comment_reply" && <>replied to your comment</>}
                  {n.type === "comment_reaction" && <>reacted to your comment</>}

                  {n.type === "mention" && (
                    <>
                      mentioned you on a note{" "}
                      <img
                        src={ment}
                        alt="mention"
                        className="inline w-7.5 h-7.5"
                      />
                    </>
                  )}

                  {n.type === "follow" && (
                    <>
                      plugged in to your meme feed{" "}
                      <img
                        src="/assetss/images/lef.png"
                        alt="follow"
                        className="inline w-10 h-10"
                      />
                    </>
                  )}
                </p>
              </div>

              <span className="text-xs text-gray-300">
                {timeAgo(n.$createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* POST MODAL */}
      {selectedPostId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p00p">
          <div className="post-card-two max-h-[90vh] overflow-y-auto rounded-lg relative popo pt-13">
            <button
              type="button"
              className="absolute top-2 right-2 text-white text-xl"
              onClick={() => setSelectedPostId(null)}
              aria-label="Close post"
            >
              ✕
            </button>

            {postLoading || !postData ? (
              <Loader />
            ) : (
              <PostDetails
                post={postData}
                userId={postData.creator.$id}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Notifications;
