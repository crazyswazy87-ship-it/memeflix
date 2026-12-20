
import Loader from "@/components/shared/Loader";
import type { Post } from "@/types";
import { Button } from "@/components/ui/button";
import {
  useFollowUser,
  useGetCurrentUser,
  useGetFollowers,
  useGetFollowing,
  useGetUserPosts,
  useGetUserProfileByAccountId,
  useGetUsersById,
  useIsFollowing,
  useUnfollowUser,
} from "@/lib/react-query/queriesAndMutations";
import { useNavigate, useParams } from "react-router-dom";
import { useInView } from "framer-motion";
import {
  useRef,
  useEffect,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import VerifiedBadge from "@/components/shared/VerifiedBadge";
import SmallPost from "@/components/shared/SmallPost";
import GridPostLists from "@/components/shared/GridPostLists";
import Legends from "./Legends";
import { SkeletonProfile } from "@/components/shared/SkeletonProfile";
import { formatPlugCount } from "@/lib/utils";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  FaInstagram,
  FaWhatsapp,
  FaFacebook,
  FaYoutube,
  FaSpotify,
  FaLinkedin,
  FaEnvelope,
  FaTelegram,
  FaPinterest,
  FaSnapchat,
  FaGithub,
} from "react-icons/fa";
import {
  FaTiktok,
  FaXTwitter,
  FaApple,
  FaMapLocationDot,
  FaThreads,
} from "react-icons/fa6";
import { Globe, ChevronDown, Heart } from "lucide-react";
import "../../styles/ChannelHeader.css";
import ExternalLinkDialog from "@/components/shared/ExternalLinkDialog";

type SocialLink = {
  label: string;
  url: string;
  icon: ReactNode;
};



const normalizeExternalUrl = (
  platform: string,
  value?: string | null,
): string => {
  const raw = value?.trim();

  if (!raw) return "";

  // Do not treat an internal Memeflix profile as an external social link.
  if (
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/profile\//i.test(raw) ||
    /^\/profile\//i.test(raw)
  ) {
    return "";
  }

  if (platform === "mail") {
    const email = raw.replace(/^mailto:/i, "");
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ? `mailto:${email}`
      : "";
  }

  if (platform === "whatsapp") {
    const phone = raw.replace(/[^\d+]/g, "");

    if (/^\+?\d{7,15}$/.test(phone)) {
      return `https://wa.me/${phone.replace(/^\+/, "")}`;
    }
  }

  const platformDomains: Record<string, string> = {
    instagram: "https://www.instagram.com/",
    tiktok: "https://www.tiktok.com/@",
    facebook: "https://www.facebook.com/",
    youtube: "https://www.youtube.com/@",
    spotify: "https://open.spotify.com/",
    linkedin: "https://www.linkedin.com/in/",
    tinder: "https://tinder.com/",
    onlyfans: "https://onlyfans.com/",
    applemusic: "https://music.apple.com/",
    xtwitter: "https://x.com/",
    telegram: "https://t.me/",
    pinterest: "https://www.pinterest.com/",
    snapchat: "https://www.snapchat.com/add/",
    threads: "https://www.threads.net/@",
    github: "https://github.com/",
  };

  // Preserve a valid URL entered by the user.
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);

      if (!parsed.hostname.includes(".")) return "";

      return parsed.href;
    } catch {
      return "";
    }
  }

  // Allow a domain entered without https://.
  if (
    platform === "website" ||
    platform === "googlemaps"
  ) {
    if (/^(www\.)?[a-z\d-]+(\.[a-z\d-]+)+([/:?#].*)?$/i.test(raw)) {
      return `https://${raw}`;
    }
  }

  // Convert a username or handle into a platform URL.
  const base = platformDomains[platform];

  if (base) {
    const handle = raw.replace(/^@/, "").replace(/^\/+|\/+$/g, "");

    if (
      handle &&
      !/\s/.test(handle) &&
      !/^https?:\/\//i.test(handle)
    ) {
      return `${base}${handle}`;
    }
  }

  return "";
};
const Profile = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const profileRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(profileRef, { once: true });

  const [runShimmer, setRunShimmer] = useState(false);
  const [activeTab, setActiveTab] = useState<"grid" | "small">("grid");
  const [filter, setFilter] = useState<"recent" | "top" | "oldest">(
    "recent"
  );
  const [externalLink, setExternalLink] = useState<string | null>(null);

  const { data: currentUser } = useGetCurrentUser();
  const { data: user, isLoading } = useGetUsersById(id || "");

  const { data: userPosts, isLoading: postsLoading } = useGetUserPosts(
    id || ""
  );

  const { data: currentUserProfile } =
    useGetUserProfileByAccountId(currentUser?.$id);

  const { data: isFollowing } = useIsFollowing(
    currentUserProfile?.$id,
    user?.$id
  );

  const { mutate: follow, isPending: followingLoading } = useFollowUser();
  const { mutate: unfollow, isPending: unfollowingLoading } =
    useUnfollowUser();

  const loading = followingLoading || unfollowingLoading;

  const isOwnProfile = Boolean(
    currentUser &&
      user &&
      (currentUserProfile?.$id === user.$id ||
        currentUser.$id === user.accountId)
  );

  
  const handleFollow = () => {
    if (
      !currentUser?.$id ||
      !user?.$id ||
      !currentUserProfile?.$id ||
      loading ||
      isOwnProfile
    ) {
      return;
    }

    const followerId = currentUserProfile.$id;
    const followingId = user.$id;

    if (followerId === followingId) return;

    const wasFollowing = isPluggedIn;
    const payload = { followerId, followingId };

    // Update the interface immediately.
    setOptimisticFollowing(!wasFollowing);

    const rollback = () => {
      setOptimisticFollowing(wasFollowing);
    };

    if (wasFollowing) {
      unfollow(payload, {
        onSuccess: () => setOptimisticFollowing(null),
        onError: rollback,
      });
    } else {
      follow(payload, {
        onSuccess: () => setOptimisticFollowing(null),
        onError: rollback,
      });
    }
  };

  const totalImpressions = useMemo(() => {
    return (userPosts || []).reduce((acc, post) => {
      return (
        acc +
        (post.likesCount || 0) +
        (post.savesCount || 0) +
        (post.repostCount || 0)
      );
    }, 0);
  }, [userPosts]);

  const pluggedInCount = user?.followersCount ?? 0;
  const plugsCount = user?.followingCount ?? 0;

  const { data: followers } = useGetFollowers(user?.$id);
  const { data: following } = useGetFollowing(user?.$id);

  const [optimisticFollowing, setOptimisticFollowing] = useState<
    boolean | null
  >(null);

  const isPluggedIn = optimisticFollowing ?? Boolean(isFollowing);

  const postCount = userPosts?.length || 0;

  const formatCompact = (num: number) =>
    new Intl.NumberFormat("en", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(num);

  const sortedPosts = useMemo<Post[]>(() => {
    return ([...(userPosts || [])] as unknown as Post[]).sort((a, b) => {
      if (filter === "recent") {
        return (
          new Date(b.$createdAt).getTime() -
          new Date(a.$createdAt).getTime()
        );
      }

      if (filter === "oldest") {
        return (
          new Date(a.$createdAt).getTime() -
          new Date(b.$createdAt).getTime()
        );
      }

      if (filter === "top") {
        return (b.likesCount || 0) - (a.likesCount || 0);
      }

      return 0;
    });
  }, [userPosts, filter]);

  useEffect(() => {
    if (!isInView || !user?.isVerified) return;

    const timer = setTimeout(() => {
      setRunShimmer(true);
    }, 1200);

    return () => clearTimeout(timer);
  }, [isInView, user?.isVerified]);

  if (isLoading || !user) {
    return (
      <div className="ngosti">
        <SkeletonProfile />
      </div>
    );
  }

  const username = user.username || "Memelord";
  const avatar = user.imageUrl || "/assetss/images/profile-pic.png";

  // All 13 platforms. Missing or invalid values are hidden.

  const socialLinks: SocialLink[] = [
    {
      label: "WhatsApp",
      url: normalizeExternalUrl("whatsapp", user.whatsapp),
      icon: <FaWhatsapp />,
    },
    {
      label: "Instagram",
      url: normalizeExternalUrl("instagram", user.instagram),
      icon: <FaInstagram />,
    },
    {
      label: "TikTok",
      url: normalizeExternalUrl("tiktok", user.tiktok),
      icon: <FaTiktok />,
    },
    {
      label: "Facebook",
      url: normalizeExternalUrl("facebook", user.facebook),
      icon: <FaFacebook />,
    },
    {
      label: "Website",
      url: normalizeExternalUrl("website", user.website),
      icon: <Globe />,
    },
    {
      label: "YouTube",
      url: normalizeExternalUrl("youtube", user.youtube),
      icon: <FaYoutube />,
    },
    {
      label: "Spotify",
      url: normalizeExternalUrl("spotify", user.spotify),
      icon: <FaSpotify />,
    },
    {
      label: "LinkedIn",
      url: normalizeExternalUrl("linkedin", user.linkedin),
      icon: <FaLinkedin />,
    },
    {
      label: "Email",
      url: normalizeExternalUrl("mail", user.mail),
      icon: <FaEnvelope />,
    },
    {
      label: "Tinder",
      url: normalizeExternalUrl("tinder", user.tinder),
      icon: <Heart />,
    },
    {
      label: "OnlyFans",
      url: normalizeExternalUrl("onlyfans", user.onlyfans),
      icon: <span className="social-text-icon">OF</span>,
    },
    {
      label: "Apple Music",
      url: normalizeExternalUrl("applemusic", user.applemusic),
      icon: <FaApple />,
    },
    {
      label: "X",
      url: normalizeExternalUrl("xtwitter", user.xtwitter),
      icon: <FaXTwitter />,
    },
    {
      label: "Telegram",
      url: normalizeExternalUrl("telegram", user.telegram),
      icon: <FaTelegram />,
    },
    {
      label: "Pinterest",
      url: normalizeExternalUrl("pinterest", user.pinterest),
      icon: <FaPinterest />,
    },
    {
      label: "Snapchat",
      url: normalizeExternalUrl("snapchat", user.snapchat),
      icon: <FaSnapchat />,
    },
    {
      label: "Google Maps",
      url: normalizeExternalUrl("googlemaps", user.googlemaps),
      icon: <FaMapLocationDot />,
    },
    {
      label: "Threads",
      url: normalizeExternalUrl("threads", user.threads),
      icon: <FaThreads />,
    },
    {
      label: "GitHub",
      url: normalizeExternalUrl("github", user.github),
      icon: <FaGithub />,
    },
  ].filter((link) => link.url.trim() !== "");
  

  return (
    <div ref={profileRef} className="profile-container">
      <section className="ch" aria-label={`${username} profile`}>
        <div className="ch__banner" aria-hidden="true">
          <img src={avatar} alt="" />
        </div>

        <div className="ch__inner">
          <header className="ch__head">
            <img
              className="wavy-circle"
              src={avatar}
              alt={`${username} avatar`}
            />

            <div className="ch__meta">
              <h1
                className={`ch__title ${
                  runShimmer && user.isVerified
                    ? "username-shimmer"
                    : ""
                }`}
              >
                {username}
                {user.isVerified && <VerifiedBadge />}
              </h1>

              <div className="ch__stats">
                <span>{user.name}</span>
                <span>
                  ~{" "}
                  {user.bio }
                </span>
              </div>
            </div>

            <div
              className="ch__actions"
              role="group"
              aria-label="Profile actions"
            >
              {isOwnProfile ? (
                <button
                  type="button"
                  className="ch__btn ch__btn--sub"
                  onClick={() => navigate(`/update-profile/${user.$id}`)}
                >
                  Edit Profile
                </button>
              ) : (
                <button
                  type="button"
                  className="ch__btn ch__btn--sub"
                  onClick={handleFollow}
                  disabled={
                    loading ||
                    !currentUser?.$id ||
                    !currentUserProfile?.$id ||
                    !user?.$id ||
                    isOwnProfile
                  }
                  aria-label={isPluggedIn ? "Unplug from user" : "Plug in to user"}
                  aria-pressed={isPluggedIn}
                >
                  {isPluggedIn ? "Plugged in" : "Plug in"}
                  <ChevronDown size={18} />
                </button>
              )}

              {/* PLUGGED-IN COUNT */}
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className="ch__btn">
                    <img
                      src="/assetss/icons/plugins.png"
                      alt=""
                      className="damian"
                    />
                    {formatPlugCount(pluggedInCount)} Plugged In
                  </button>
                </DialogTrigger>

                <DialogContent className="plugs-sec">
                  <DialogHeader>
                    <DialogTitle className="justify-center flex">
                      ✦ MEMELORDS ✦
                    </DialogTitle>
                    <p>{formatPlugCount(pluggedInCount)} Plugged In</p>
                  </DialogHeader>

                  <div className="free-mind">
                    <Legends users={followers} type="followers" />
                  </div>

                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline" className="lock-btn2">
                        Continue browsing
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* PLUGS COUNT */}
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className="ch__btn">
                    <img
                      src="/assetss/icons/plugs.png"
                      alt=""
                      className="damian"
                    />
                    {formatPlugCount(plugsCount)} Plugs
                  </button>
                </DialogTrigger>

                <DialogContent className="plugs-sec">
                  <DialogHeader>
                    <DialogTitle className="justify-center flex">
                      ✦ MEMELORDS ✦
                    </DialogTitle>
                    <p>{formatPlugCount(plugsCount)} Plugs</p>
                  </DialogHeader>

                  <div className="free-mind">
                    <Legends users={following} type="following" />
                  </div>

                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline" className="lock-btn2">
                        Continue browsing
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* IMPRESSIONS */}
              <button
                type="button"
                className="ch__btn"
                title="Total impressions"
              >
                <span aria-hidden="true">✦</span>
                Imp {formatCompact(totalImpressions)}
              </button>

              {/* SOCIAL LINKS */}
              {socialLinks.length > 0 && (
                <div className="thayo" aria-label="External social links">
                  {socialLinks.map((link) => (
                    <button
                      key={link.label}
                      type="button"
                      className="ch__btn"
                      aria-label={`Open ${link.label} link`}
                      title={link.label}
                      onClick={() => setExternalLink(link.url)}
                    >
                      {link.icon}
                    </button>
                  ))}
                </div>
              )}

              {/* EXTERNAL LINK CONFIRMATION */}
              <ExternalLinkDialog
                open={Boolean(externalLink)}
                url={externalLink ?? ""}
                onCancel={() => setExternalLink(null)}
              />
            </div>
          </header>
        </div>
      </section>

      {/* EXISTING POST CONTROLS */}
      <div className="profile-tabs">
        <button
          type="button"
          className={`tab-btn ${
            activeTab === "grid" ? "active-tab" : ""
          }`}
          onClick={() => setActiveTab("grid")}
          aria-label="Grid post view"
        >
          <img
            src={
              activeTab === "grid"
                ? "/assetss/icons/row-y.png"
                : "/assetss/icons/row-n.png"
            }
            width={25}
            alt=""
          />
        </button>

        <button
          type="button"
          className={`tab-btn ${
            activeTab === "small" ? "active-tab" : ""
          }`}
          onClick={() => setActiveTab("small")}
          aria-label="Compact post view"
        >
          <img
            src={
              activeTab === "small"
                ? "/assetss/icons/grid-y.png"
                : "/assetss/icons/grid-n.png"
            }
            width={25}
            alt=""
          />
        </button>

        <div className="unk">
          <span>
            {postsLoading ? "..." : formatCompact(postCount)}{" "}
            <span className="dmc">memes</span>
          </span>
        </div>

        <div className="filter-bar">
          <button
            type="button"
            className={`filter-btn ${
              filter === "recent" ? "active-filter" : ""
            }`}
            onClick={() => setFilter("recent")}
          >
            Recent
          </button>

          <button
            type="button"
            className={`filter-btn ${
              filter === "top" ? "active-filter" : ""
            }`}
            onClick={() => setFilter("top")}
          >
            Top
          </button>

          <button
            type="button"
            className={`filter-btn ${
              filter === "oldest" ? "active-filter" : ""
            }`}
            onClick={() => setFilter("oldest")}
          >
            Oldest
          </button>
        </div>
      </div>

      <div className="profile-posts">
        {activeTab === "grid" ? (
          sortedPosts.length ? (
            <GridPostLists posts={sortedPosts} showUser />
          ) : postsLoading ? (
            <Loader />
          ) : (
            <p className="text-center py-8">No memes yet.</p>
          )
        ) : (
          <SmallPost posts={sortedPosts} showUser />
        )}
      </div>
    </div>
  );
};

export default Profile;