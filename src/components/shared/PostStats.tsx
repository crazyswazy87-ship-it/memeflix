
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, Heart, FolderPlus, Repeat2 } from "lucide-react";
import { toast } from "sonner";

import {
  useGetCurrentUser,
  useMyPostState,
  useLikePost,
  useSavePost,
  useDeleteSavedPost,
} from "@/lib/react-query/queriesAndMutations";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { formatCount, formatCountRepost } from "@/lib/utils";
import type { Post } from "@/types";
import PostDetails from "./PostDetails";

// Keep the same outer classes as the original component.
import "../../../public/assetss/icons/archive-1-svgrepo-com (2).svg";

type PostStatsProps = {
  post?: Post;
  userId: string;
};

const PostStats = ({ post, userId }: PostStatsProps) => {
  const navigate = useNavigate();

  const { data: currentUser } = useGetCurrentUser();
  const { data: myState } = useMyPostState(post?.$id);

  const { mutate: likePost, isPending: isLiking } = useLikePost();
  const { mutate: savePost, isPending: isSaving } = useSavePost();
  const { mutate: deleteSavedPost, isPending: isDeletingSave } =
    useDeleteSavedPost();

  const [openDialog, setOpenDialog] = useState(false);
  const [folderDialog, setFolderDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  if (!post) return null;

  const isLiked = Boolean(myState?.likeId);
  const isSaved = Boolean(myState?.saveId);

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  const handleLike = (e: React.MouseEvent<HTMLButtonElement>) => {
    stop(e);

    if (!currentUser) {
      toast.error("Sign in to like memes");
      return;
    }

    if (isLiking) return;

    // This requires the updated boolean-toggle mutation described below.
    likePost({
      postId: post.$id,
      userId: currentUser.$id,
      emoji: "like",
    });
  };

  const handleSave = (e: React.MouseEvent<HTMLButtonElement>) => {
    stop(e);

    if (!currentUser) {
      toast.error("Sign in to save memes");
      return;
    }

    setFolderDialog(true);
  };

  const handleToggleSave = () => {
    if (!currentUser || !post || isSaving || isDeletingSave) return;

    if (isSaved && myState?.saveId) {
      deleteSavedPost({
        savedRecordId: myState.saveId,
        postId: post.$id,
        userId: currentUser.$id,
      });
      return;
    }

    savePost({
      postId: post.$id,
      userId: currentUser.$id,
    });
  };

  const handleRepost = (e: React.MouseEvent<HTMLButtonElement>) => {
    stop(e);

    if (!currentUser) {
      toast.error("Sign in to repost memes");
      return;
    }

    navigate(`/repost/${post.$id}`);
  };

  return (
    <>
      <div className="rounded-bat">
        <button
          className="action-button send-button"
          onClick={handleSave}
          disabled={isSaving || isDeletingSave}
          aria-label="Save meme to a collection"
          aria-pressed={isSaved}
        >
          <div className="tension">
            <Bookmark
              className="gengeng"
              fill={isSaved ? "currentColor" : "none"}
            />
            <span className="kount">
              {formatCountRepost(post.savesCount ?? 0)}
            </span>
          </div>
        </button>

        <button
          className="action-button send-button"
          onClick={handleRepost}
          aria-label="Repost meme"
        >
          <div className="tension">
            <Repeat2 className="gengeng" />
            <span className="kount">
              {formatCountRepost(post.repostCount ?? 0)}
            </span>
          </div>
        </button>

        <button
          className="action-button heart-button"
          onClick={handleLike}
          disabled={!currentUser || isLiking}
          aria-label={isLiked ? "Unlike meme" : "Like meme"}
          aria-pressed={isLiked}
        >
          <div className="tension">
            <Heart
              className="gengeng"
              fill={isLiked ? "currentColor" : "none"}
            />
            <span className="kount">{formatCount(post.likesCount ?? 0)}</span>
          </div>
        </button>
      </div>

      <Dialog open={folderDialog} onOpenChange={setFolderDialog}>
        <DialogContent className="condit1ons">
          <DialogHeader>
            <DialogTitle className="diff">
              Save to collection
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <button
              className="deta1ls-sec w-full"
              onClick={() => {
                setFolderDialog(false);
                handleToggleSave();
              }}
              disabled={isSaving || isDeletingSave}
            >
              <Bookmark size={20} />
              <span>{isSaved ? "Remove saved meme" : "Quick save"}</span>
            </button>

            <div className="flex gap-2">
              <input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Name your new collection"
                maxLength={60}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-transparent px-3 py-2"
              />
              <button
                className="action-button"
                disabled={!newFolderName.trim()}
                onClick={() => {
                  // Connect to createCollection() in Step 3.
                  toast.info("Collection creation needs the collections API.");
                }}
              >
                <FolderPlus size={20} />
              </button>
            </div>

            <p className="text-sm text-white/60">
              Folder selection will be connected to your collections
              database in the next step.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="condit1ons">
          <DialogHeader>
            <DialogTitle className="diff">
              <img src="/assetss/images/block7.png" width={40} alt="" />
              <span className="ditf">Memeflix</span>
              <Link to={`/profile/${post.creator?.$id}`}>
                @{post.creator?.username}
              </Link>
            </DialogTitle>
          </DialogHeader>

          <PostDetails post={post} userId={currentUser?.$id || userId || ""} />
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PostStats;
