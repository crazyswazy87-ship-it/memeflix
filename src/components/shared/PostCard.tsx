
import { useEffect, useRef, useState } from "react";
import type { Models } from "appwrite";
import { Link } from "react-router";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { toast } from "sonner";
import { Volume2, VolumeX } from "lucide-react";

import { useUserContext } from "@/constants/context/AuthContext";
import {
  useDeletePost,
  useGetCurrentUser,
  useReportPost,
} from "@/lib/react-query/queriesAndMutations";
import {
  IMAGE_WIDTHS,
  getResponsiveImageSrc,
  getResponsiveSrcSet,
} from "@/lib/media";
import { appwriteConfig, storage } from "@/lib/appwrite/config";
import { formatCountRepost, multiFormatDateString } from "@/lib/utils";

import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Button } from "../ui/button";

import WordReveal from "./WordReveal";
import VerifiedBadge from "./VerifiedBadge";
import PostDetails from "./PostDetails";
import PostStats from "./PostStats";
import Comments from "./Comments";

import commentIcon from "../../../public/assetss/icons/message-text-1-svgrepo-com (4).svg";
import menuIcon from "../../../public/assetss/icons/more-svgrepo-com (1).svg";
import trashIcon from "../../../public/assetss/icons/trush-square-svgrepo-com.svg";
import reuseIcon from "../../../public/assetss/icons/recovery-convert-svgrepo-com.svg";
import reportIcon from "../../../public/assetss/icons/alarm-svgrepo-com.svg";
import detailsIcon from "../../../public/assetss/icons/maximize-1-svgrepo-com.svg";
import editIcon from "../../../public/assetss/icons/edit-svgrepo-com.svg";

import "../../styles/PostCard.css";
import"../../styles/PostStats.css";
import ShinyText from "./ShinyText";

// ======================================================
// TYPES
// ======================================================

type PostType = "text" | "image" | "video";

type Post = Models.Document & {
  caption: string;
  postType?: PostType;
  imageId?: string;
  imageUrl?: string;
  previewUrl?: string;
  videoId?: string;
  videoUrl?: string;
  aura?: string;
  hashtag?: string | string[];
  visibility?: string;
  sensitive?: boolean;
  likes: Models.Document[];
  originalPostId: string | null;
  repostCount: number;
  commentsCount?: number;
  savesCount?: number;
  creator: {
    $id: string;
    username: string;
    imageUrl?: string;
    isVerified: boolean;
  };
};

type PostCardProps = {
  post: Post;
};

type CommentPreview = {
  id: string;
  username: string;
  text: string;
};

// ======================================================
// LOCAL-ONLY DISMISSED POSTS
// ======================================================

const HIDDEN_POSTS_KEY = "memeflix_hidden_posts";

const getHiddenPostIds = (): string[] => {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(HIDDEN_POSTS_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];

    return Array.isArray(parsed)
      ? parsed.filter(
          (id): id is string => typeof id === "string",
        )
      : [];
  } catch {
    return [];
  }
};

const hidePostLocally = (postId: string): void => {
  if (typeof window === "undefined") return;

  try {
    const hiddenIds = getHiddenPostIds();

    if (!hiddenIds.includes(postId)) {
      window.localStorage.setItem(
        HIDDEN_POSTS_KEY,
        JSON.stringify([...hiddenIds, postId]),
      );
    }
  } catch {
    // The component still hides the post using React state.
  }
};

// ======================================================
// COMMENT PREVIEW
// ======================================================

const comments: CommentPreview[] = [
  {
    id: "1",
    username: "jummu.man33",
    text: "This is actually insane 😂",
  },
  {
    id: "2",
    username: "Amina",
    text: "Nahhh this is 🔥🔥",
  },
  {
    id: "3",
    username: "Wanjiku",
    text: "Okay this one goes hard 👀",
  },
  {
    id: "4",
    username: "Brian",
    text: "Bro really cooked with this 😂",
  },
  {
    id: "5",
    username: "Zuri",
    text: "I need this immediately 😭",
  },
];

const commentUsers = [
  {
    id: "1",
    name: "Amina",
    imageUrl: "https://randomuser.me/api/portraits/women/44.jpg",
  },
  {
    id: "2",
    name: "Brian",
    imageUrl: "https://randomuser.me/api/portraits/men/32.jpg",
  },
  {
    id: "3",
    name: "Wanjiku",
    imageUrl: "https://randomuser.me/api/portraits/women/68.jpg",
  },
  {
    id: "4",
    name: "Kevin",
    imageUrl: "https://randomuser.me/api/portraits/men/75.jpg",
  },
];

// ======================================================
// ANIMATED COMMENT PREVIEW
// Only rotates while this preview is in view.
// ======================================================

const AnimatedComments = ({
  users,
}: {
  users: typeof commentUsers;
}) => {
  const previewRef = useRef<HTMLDivElement | null>(null);
  const previewInView = useInView(previewRef, {
    once: false,
    amount: 0.35,
  });

  const [commentIndex, setCommentIndex] = useState(0);

  useEffect(() => {
    if (!previewInView) return;

    const interval = window.setInterval(() => {
      setCommentIndex((previous) => (previous + 1) % comments.length);
    }, 6000);

    return () => window.clearInterval(interval);
  }, [previewInView]);

  const activeComment = comments[commentIndex];

  return (
    <div className="liked-by" ref={previewRef}>
      <div className="people-here">
        <div className="avatar-stack">
          {users.slice(0, 3).map((person, index) => (
            <div
              className="wavy-avatar-border"
              key={person.id}
              style={{ zIndex: 3 - index }}
            >
              <img
                src={person.imageUrl}
                alt={person.name}
                className="wavy-circle-tabs"
                loading="lazy"
              />
            </div>
          ))}
        </div>

        {users.length > 3 && (
          <span className="people-count">
            <span className="comment-count">
              +{formatCountRepost(users.length - 3)}
            </span>
          </span>
        )}
      </div>

      <div className="comment-window">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeComment.id}
            className="comment-line"
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -18, opacity: 0 }}
            transition={{
              duration: 0.35,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <strong className="plugwalk">
              {activeComment.username}
            </strong>
            <span>{activeComment.text}</span>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

// ======================================================
// POST CARD
// ======================================================

const PostCard = ({ post }: PostCardProps) => {
  const { user } = useUserContext();
  const { data: currentUser } = useGetCurrentUser();

  const cardRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isInView = useInView(cardRef, { once: true });

  const [isMuted, setIsMuted] = useState(true);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [videoSrc, setVideoSrc] = useState("");

  const [showCaption, setShowCaption] = useState(false);

  const [showSensitiveContent, setShowSensitiveContent] = useState(false);

  const [reason, setReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportOpen, setReportOpen] = useState(false);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);

  const [isHidden, setIsHidden] = useState(
    () => getHiddenPostIds().includes(post.$id),
  );

  const {
    mutate: deletePostMutation,
    isPending: isDeleting,
  } = useDeletePost();

  const {
    mutateAsync: reportPost,
    isPending: isReporting,
  } = useReportPost();

  const postType: PostType =
    post.postType ??
    (post.videoId
      ? "video"
      : post.imageId || post.imageUrl
        ? "image"
        : "text");

  const userWithProfile = user as
    | (typeof user & { profileId?: string })
    | null
    | undefined;

  const creatorId = post.creator?.$id ?? "";

  const isPostOwner = Boolean(
    creatorId &&
      (
        userWithProfile?.id === creatorId ||
        userWithProfile?.profileId === creatorId ||
        currentUser?.$id === creatorId
      ),
  );

  // Reset per-post state if React reuses this component.
  useEffect(() => {
    setIsHidden(getHiddenPostIds().includes(post.$id));
    setShowSensitiveContent(false);
    setShowCaption(false);
    setImgLoaded(false);
    setImgError(false);
    setIsMuted(true);
    setDetailsOpen(false);
    setCommentsOpen(false);
    setReportOpen(false);
  }, [post.$id]);

  // Resolve the video URL.
  useEffect(() => {
    if (postType !== "video") {
      setVideoSrc("");
      return;
    }

    if (post.videoUrl) {
      setVideoSrc(post.videoUrl);
      return;
    }

    if (!post.videoId || !appwriteConfig.storageId) {
      setVideoSrc("");
      return;
    }

    try {
      const url = storage.getFileView(
        appwriteConfig.storageId,
        post.videoId,
      );

      setVideoSrc(url.toString());
    } catch (error) {
      console.error("Unable to resolve video URL:", error);
      setVideoSrc("");
    }
  }, [post.$id, post.videoId, post.videoUrl, postType]);

  // Pause videos while the caption or sensitive-content warning is shown.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (
      (post.sensitive && !showSensitiveContent) ||
      showCaption
    ) {
      video.pause();
      return;
    }

    // Do not start videos for cards outside the viewport.
    if (!isInView) {
      video.pause();
      return;
    }

    void video.play().catch(() => {
      // Autoplay may be blocked by the browser.
    });
  }, [
    isInView,
    showCaption,
    videoSrc,
    post.sensitive,
    showSensitiveContent,
  ]);

  

  // Preserve the existing delayed caption behavior.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowCaption(true);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [post.$id]);

  // ----------------------------------------------------
  // NOT INTERESTED — NO API REQUEST
  // ----------------------------------------------------

  const handleNotInterested = () => {
    hidePostLocally(post.$id);
    setIsHidden(true);
    toast.success("Post hidden from your feed.");
  };

  // ----------------------------------------------------
  // DELETE
  // ----------------------------------------------------

  const handleDeletePost = () => {
    if (!isPostOwner || isDeleting) return;

    deletePostMutation(
      {
        postId: post.$id,
        imageId: post.imageId ?? "",
      },
      {
        onSuccess: () => {
          toast.success("Meme deleted");
        },
        onError: () => {
          toast.error("Failed to delete meme");
        },
      },
    );
  };

  // ----------------------------------------------------
  // REPORT
  // ----------------------------------------------------

  const handleReport = async () => {
    if (isPostOwner) {
      toast.error("You can't report your own post.");
      setReportOpen(false);
      return;
    }

    if (!reason) {
      toast.error("Select a reason");
      return;
    }

    if (!user?.id) {
      toast.error("Sign in to report a post");
      return;
    }

    try {
      await reportPost({
        postId: post.$id,
        userId: user.id,
        creatorId,
        reason,
        details: reportDetails,
      });

      toast.success(
        "Report submitted. Thanks for keeping Memeflix safe.",
      );

      setReportOpen(false);
      setReason("");
      setReportDetails("");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to submit report",
      );
    }
  };

  // Invalid and locally dismissed posts should not render.
  if (!post.creator || isHidden) return null;

  const imageSrc = getResponsiveImageSrc(post, IMAGE_WIDTHS.feed);

  const imagePreviewSrc =
    post.previewUrl ||
    getResponsiveImageSrc(post, IMAGE_WIDTHS.thumb);

  const hashtagText =
    typeof post.hashtag === "string"
      ? post.hashtag.replace(/^#/, "").trim()
      : Array.isArray(post.hashtag)
        ? post.hashtag
            .filter((tag): tag is string => typeof tag === "string")
            .map((tag) => tag.replace(/^#/, "").trim())
            .filter(Boolean)
            .join(" ")
        : "";

  // ----------------------------------------------------
  // RENDER
  // ----------------------------------------------------

  return (
    <>
      <article ref={cardRef} className="post-card">
        {/* USER HEADER */}
        <div className="post-user">
          <Link
            to={`/profile/${post.creator.$id}`}
            className="wavy-circle-cxl"
          >
            <img
              src={
                post.creator.imageUrl ||
                "/assetss/icons/profile-placeholder.svg"
              }
              alt={`${post.creator.username}'s avatar`}
              className="post-avatar wavy-circle-xxx"
              loading="lazy"
            />
          </Link>

          <div className="username">
            <Link
              to={`/profile/${post.creator.$id}`}
              className="nameuser"
            >
              <div className="nameuser">
                {post.creator.isVerified ? (
                  <ShinyText
                    text={post.creator.username}
                    color="#D1D5DB"
                    shineColor="#ffffff"
                    speed={2}
                    shineWidth={40}
                    softness={0.8}
                    trigger="loop"
                    delay={0}
                    angle={120}
                    className="nameuser"
                    bands={1}
                    glow={0}
                    direction="right"
                    easing="smooth"
                    yoyo={false}
                    followPointer={false}
                    pauseOnHover={false}
                    disabled={false}
                  />
                ) : (
                  <span>{post.creator.username}</span>
                )}
              </div>
            </Link>

            {post.creator.isVerified && <VerifiedBadge />}

            <span className="time">
              {multiFormatDateString(post.$createdAt)}
            </span>
          </div>

          <div className="aditicha">
            <img
              src="/assetss/icons/profile-tick-svgrepo-com (1).svg"
              alt=""
              className="nawamal"
            />
          </div>

          {/* POST MENU */}
          <div className="post-menu">
            <ButtonGroup>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="aditicha"
                    aria-label="Post menu"
                  >
                    <img
                      src={menuIcon}
                      alt=""
                      width={30}
                      height={30}
                    />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  className="desc-back"
                >
                  <DropdownMenuGroup>
                    {isPostOwner && (
                      <DropdownMenuItem asChild>
                        <Link
                          to={`/update-post/${post.$id}`}
                          className="deta1ls-sec"
                        >
                          <img
                            src={editIcon}
                            alt=""
                            width={23}
                            height={23}
                          />
                          <span className="tgl">Edit</span>
                        </Link>
                      </DropdownMenuItem>
                    )}

                    <DropdownMenuItem asChild>
                      <Link
                        to={`/repost/${post.$id}`}
                        className="deta1ls-sec"
                      >
                        <img
                          src={reuseIcon}
                          alt=""
                          width={23}
                          height={23}
                          className="warn"
                        />
                        <span className="tgl">Reuse</span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onSelect={() => setDetailsOpen(true)}
                    >
                      <div className="deta1ls-sec">
                        <img
                          src={detailsIcon}
                          alt=""
                          width={23}
                          height={23}
                          className="warn"
                        />
                        <span className="tgl">Details</span>
                      </div>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>

                  <DropdownMenuSeparator />

                  <DropdownMenuGroup>
                    {!isPostOwner && (
                      <>
                        <DropdownMenuItem
                          onSelect={handleNotInterested}
                        >
                          <div className="deta1ls-sec">
                            <img
                              src="/assetss/icons/notintrested.png"
                              alt=""
                              width={21}
                              height={21}
                              className="warn"
                            />
                            <span className="tgl">
                              Not interested
                            </span>
                          </div>
                        </DropdownMenuItem>

                        <DropdownMenuItem
                          onSelect={() => setReportOpen(true)}
                        >
                          <div className="deta1ls-sec">
                            <img
                              src={reportIcon}
                              alt=""
                              width={23}
                              height={23}
                              className="warn"
                            />
                            <span className="tgl">Report</span>
                          </div>
                        </DropdownMenuItem>
                      </>
                    )}

                    {isPostOwner && (
                      <DropdownMenuItem
                        variant="destructive"
                        disabled={isDeleting}
                        onSelect={handleDeletePost}
                      >
                        <div className="deta1ls-sec">
                          <img
                            src={trashIcon}
                            alt=""
                            width={23}
                            height={23}
                          />
                          <span className="tgl">
                            {isDeleting ? "Deleting..." : "Delete"}
                          </span>
                        </div>
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </ButtonGroup>
          </div>
        </div>

        {/* POST CONTENT */}
        <div
          className={`idk post-content post-content--${postType} ${
            post.sensitive && !showSensitiveContent
              ? "post-content--sensitive"
              : ""
          }`}
        >
          {post.sensitive && !showSensitiveContent ? (
            <div
              className="sensitive-warning"
              role="status"
              aria-label="Sensitive content warning"
            >
              <div
                className="sensitive-warning__icon"
                aria-hidden="true"
              >
                <img
                  src="/assetss/icons/hide2.png"
                  alt=""
                  className="sensitive"
                />
              </div>

              <h3>Sensitive Content</h3>

              <p>
                This post may contain sensitive or disturbing material.
                View it only if you're comfortable.
              </p>

              <button
                type="button"
                className="sensitive-warning__button"
                onClick={() => setShowSensitiveContent(true)}
              >
                View Post
              </button>
            </div>
          ) : (
            <>
              {/* IMAGE POST */}
              {postType === "image" && (
                <>
                  {showCaption && (
                    <motion.div
                      className="idk-cap cursor-pointer"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5 }}
                      onClick={() => setShowCaption(false)}
                    >
                      <WordReveal text={post.caption} speed={120} />
                    </motion.div>
                  )}

                  <div className="post-img-wrapper">
                    {!imgError && (
                      <img
                        src={imagePreviewSrc}
                        alt=""
                        aria-hidden="true"
                        decoding="async"
                        className={`post-img ${
                          imgLoaded ? "sharp" : "blur"
                        }`}
                      />
                    )}

                    {!imgError ? (
                      <img
                        src={imageSrc}
                        srcSet={getResponsiveSrcSet(post)}
                        sizes="(max-width: 768px) 100vw, 720px"
                        decoding="async"
                        alt="Post image"
                        className={`post-img absolute top-0 left-0 transition-opacity duration-300 ${
                          imgLoaded ? "opacity-100" : "opacity-0"
                        }`}
                        loading="lazy"
                        onLoad={() => setImgLoaded(true)}
                        onError={() => setImgError(true)}
                        onClick={() =>
                          setShowCaption((previous) => !previous)
                        }
                      />
                    ) : (
                      <img
                        src="/assetss/images/default-meme.png"
                        className="post-img"
                        alt="Image unavailable"
                      />
                    )}
                  </div>
                </>
              )}

              {/* VIDEO POST */}
              {postType === "video" && (
                <div className="post-video-wrapper">
                  {showCaption && (
                    <motion.div
                      className="idk-cap cursor-pointer"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5 }}
                      onClick={() => setShowCaption(false)}
                    >
                      <WordReveal text={post.caption} speed={120} />
                    </motion.div>
                  )}

                  {videoSrc ? (
                    <>
                      <video
                        ref={videoRef}
                        src={videoSrc}
                        className="post-video"
                        playsInline
                        loop
                        muted={isMuted}
                        controls={false}
                        preload="metadata"
                        onClick={() =>
                          setShowCaption((previous) => !previous)
                        }
                      />

                      <button
                        type="button"
                        className="post-video-mute"
                        aria-label={
                          isMuted ? "Unmute video" : "Mute video"
                        }
                        onClick={() => {
                          const nextMuted = !isMuted;
                          setIsMuted(nextMuted);

                          if (videoRef.current) {
                            videoRef.current.muted = nextMuted;
                          }
                        }}
                      >
                        {isMuted ? (
                          <VolumeX size={18} />
                        ) : (
                          <Volume2 size={18} />
                        )}
                      </button>
                    </>
                  ) : (
                    <div className="post-media-error">
                      <span aria-hidden="true">🎬</span>
                      <p>Video unavailable</p>
                    </div>
                  )}
                </div>
              )}

              {/* TEXT-ONLY MEME POST */}
              {postType === "text" && (
                <div className="text-meme-card">
                  <div className="text-meme-copy">
                    <WordReveal text={post.caption} speed={120} />
                  </div>

                  {hashtagText && (
                    <div className="text-meme-hashtag">
                      {hashtagText
                        .split(/\s+/)
                        .map((tag) => `#${tag}`)
                        .join(" ")}
                    </div>
                  )}

                  <div className="text-meme-brand">
                    <span>MEMEFLIX</span>
                    <span>SDLR</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* POST STATS */}
        <PostStats
          post={post}
          userId={user?.id ?? ""}
        />

        {/* COMMENTS */}
        <div className="comments-section">
          <AnimatedComments users={commentUsers} />

          <div className="post-comments-action">
            <Drawer
              open={commentsOpen}
              onOpenChange={setCommentsOpen}
            >
              <DrawerTrigger asChild>
                <button
                  type="button"
                  className="comment-action-button"
                  aria-label={`View comments (${post.commentsCount ?? 0})`}
                >
                  <img
                    src={commentIcon}
                    alt=""
                    className="gengeng"
                  />
                  <span className="kount">{formatCountRepost(post.commentsCount ?? 0)}</span>
                </button>
              </DrawerTrigger>

              <DrawerContent className="max-h-[80vh] p00p">
                <DrawerHeader>
                  <DrawerTitle>Comments</DrawerTitle>
                </DrawerHeader>

                <div className="min-h-0 overflow-y-auto px-4 py-3">
                  <Comments postId={post.$id} isOpen={commentsOpen} />
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        </div>

        {/* DETAILS DRAWER — SAME STYLE AS COMMENTS */}
        <Drawer
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
        >
          <DrawerContent className="max-h-[80vh] p00p">
            <DrawerHeader>
              <DrawerTitle className="diff">
                <img
                  src="/assetss/images/block7.png"
                  width={40}
                  alt="Memeflix"
                />
                <span className="ditf">Memeflix</span>
              </DrawerTitle>
            </DrawerHeader>

            <div className="min-h-0 overflow-y-auto px-4 pb-6">
              <PostDetails
                post={post}
                userId={currentUser?.$id || ""}
              />
            </div>
          </DrawerContent>
        </Drawer>
      </article>

      {/* REPORT FORM */}
      {reportOpen && !isPostOwner && (
        <div className="rep0o">
          <div
            className="rep0o"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`report-title-${post.$id}`}
          >
            <h3
              id={`report-title-${post.$id}`}
              className="text-white font-bold"
            >
              Report This Meme
            </h3>

            <select
              className="w-full rounded bg-black p-2 text-white"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              <option value="">Select reason</option>
              <option value="spam">Spam</option>
              <option value="nudity">Nudity</option>
              <option value="hate">Hate Speech</option>
              <option value="violence">Violence</option>
            </select>

            <textarea
              placeholder="Extra details (optional)"
              className="w-full rounded bg-black p-2 text-white"
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
            />

            <div className="flex justify-between p-4">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="repo-btnn"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleReport}
                disabled={isReporting}
                className="repo-btn"
              >
                {isReporting ? "Reporting..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PostCard;
