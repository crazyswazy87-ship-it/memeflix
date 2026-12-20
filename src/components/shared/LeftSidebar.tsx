import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  useSignOutAccount,
  useGetNotifications,
  useGetUserPosts,
  useGetFollowersCount,
  useGetFollowingCount,
} from "@/lib/react-query/queriesAndMutations";
import { useEffect, useMemo } from "react";
import type { INavLink } from "@/types";
import { sidebarLinks } from "@/constants";
import { Button } from "../ui/button";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useUserContext } from "@/constants/context/AuthContext";
import LogoutDetails from "./logoutDetails";
import { DialogStickyFooter } from "./Terms&Condition";
import VerifiedBadge from "./VerifiedBadge";
import Alitics from "./Alitics";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { formatCount } from "@/lib/utils";
import Supports from "./Supports";
import Edits from "./Edits";

const LeftSidebar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useUserContext();

  const userId = user?.id || "";
  const accountId = user?.id || "";

  const { data: userPosts = [] } = useGetUserPosts(userId);

  const { data: followersCount = 0 } =
    useGetFollowersCount(accountId);

  const { data: followingCount = 0 } =
    useGetFollowingCount(accountId);

  const postsCount = userPosts.length;
  const { isSuccess } = useSignOutAccount();
  const queryClient = useQueryClient();




  const { data } = useGetNotifications(
    user?.id || ""
  );

  const notifications =
    data?.documents || [];

  // ✅ memoized counts
  const counts = useMemo(() => {
    const c = {
      like: 0,
      save: 0,
      repost: 0,
      follow: 0,
      mention: 0,
    };

    notifications.forEach((n: { isRead?: boolean; type?: string }) => {
      const type = n.type as keyof typeof c | undefined;
      if (!n.isRead && type && type in c) c[type]++;
    });

    return c;
  }, [notifications]);

  const totalUnread = useMemo(() => {
    return Object.values(counts).reduce((a, b) => a + b, 0);
  }, [counts]);

  useEffect(() => {
    if (isSuccess) navigate(0);
  }, [isSuccess]);

  const handleLogoClick = () => {
    if (pathname === "/") {
      queryClient.invalidateQueries({ queryKey: ["GET_NOTIFICATIONS", user.id] });
    } else {
      navigate("/");
    }
  };

  return (
  <nav className="leftsidebar">
    {/* BRAND */}
    <Link
      to="/"
      className="sidebar-brand"
      onClick={handleLogoClick}
    >
      <img
        src="/assetss/images/logo-1.png"
        alt="logo"
        className="sidebar-logo"
        onClick={() => window.location.reload()}
      />
    </Link>

    {/* PROFILE */}
    <div className="sidebar-profile">
      <Link
        to={`/profile/${user.id}`}
        className="wavy-circle-xl"
      >
        <img
          src={user.imageUrl || "/assetss/images/profile-pic.png"}
          alt={user.username || "profile"}
          className="sidebar-profile-image"
        />
      </Link>

      <div className="sidebar-username">
        <span>{user.username || "Memelord"}</span>
        {user.isVerified && <VerifiedBadge />}
      </div>

      {/* Stats */}
      <div className="sidebar-stats">
        <div>
          <strong>{formatCount(postsCount)}</strong>
          <span>Posts</span>
        </div>

        <div className="sidebar-stat-line" />

        <div>
          <strong>{formatCount(followersCount)}</strong>
          <span>Plugins</span>
        </div>

        <div className="sidebar-stat-line" />

        <div>
          <strong>{formatCount(followingCount)}</strong>
          <span>Plugs</span>
        </div>
      </div>

      {/* Bio */}
      {user.bio && (
        <div className="sidebar-bio">
          <span>~ {user.bio}</span>
        </div>
      )}
    </div>

    {/* STORY / HIGHLIGHTS 
    <div className="sidebar-highlights">
      <span className="sidebar-section-title">Story Highlights</span>

      <div className="highlight-row">
        <div className="highlight">
          <div className="highlight-circle highlight-add">
            +
          </div>
          <span>New</span>
        </div>

        <div className="highlight">
          <div className="highlight-circle">
            <img
              src={user.imageUrl || "/assetss/images/profile-pic.png"}
              alt=""
            />
          </div>
          <span>Memes</span>
        </div>

        <div className="highlight">
          <div className="highlight-circle">
            <img
              src={user.imageUrl || "/assetss/images/profile-pic.png"}
              alt=""
            />
          </div>
          <span>Funny</span>
        </div>

        <div className="highlight">
          <div className="highlight-circle">
            <img
              src={user.imageUrl || "/assetss/images/profile-pic.png"}
              alt=""
            />
          </div>
          <span>More</span>
        </div>
      </div>
    </div>
    */}

    {/* NAVIGATION */}
    <ul className="sidebar-navigation">
      {sidebarLinks.map((link: INavLink) => {
        const isActive = pathname === link.route;

        return (
          <li key={link.label}>
            <NavLink
              to={link.route}
              className={`sidebar-nav-link ${
                isActive ? "sidebar-nav-active" : ""
              }`}
            >
              <img
                src={link.imgURL}
                alt={link.label}
                className="sidebar-nav-icon"
              />

              <span>{link.label}</span>
            </NavLink>
          </li>
        );
      })}

      {/* NOTIFICATIONS */}
      <li>
        <Link
          to="/notifications"
          className="sidebar-nav-link"
        >
          <div className="sidebar-notification-icon">
            <img
              src={
                totalUnread > 0
                  ? "/assetss/icons/noti.png"
                  : "/assetss/icons/notii.png"
              }
              alt="Notifications"
              className="yaman"
            />

            {totalUnread > 0 && (
              <span className="sidebar-notification-count">
                {formatCount(totalUnread)}
              </span>
            )}
          </div>

          <span>Notifications</span>
        </Link>
      </li>

      {/* SETTINGS / PROFILE MENU */}
      <li>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="sidebar-nav-link sidebar-menu-button">
              <span className="sidebar-settings-icon">⚙</span>
              <span>Settings</span>
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent className="p0p">
            <DropdownMenuItem>
              <Link to={`/profile/${user.id}`}
              className=" wavy-circle">
                <img
                  src={user.imageUrl || "/assetss/images/profile-pic.png"}
                  alt="profile"
                  className="sidebar-profile-image"
                />
              </Link>
            </DropdownMenuItem>

            {!user.isVerified && (
              <DropdownMenuItem>
                <Link to="/verify/:id" className="seg-prof">
                  <VerifiedBadge />
                  Get Verified
                </Link>
              </DropdownMenuItem>
            )}

            <DropdownMenuItem>
              <Link to={`/update-profile/${user.id}`}>
                <Button className="regulr">
                  <Edits />
                </Button>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem>
              {user.isVerified ? (
                <Link to="/analytics">
                  <Button className="regulr">
                    <Alitics />
                  </Button>
                </Link>
              ) : (
                <div
                  className="regulr"
                  onClick={() =>
                    toast.message(
                      "Get Verified to Unlock This Feature"
                    )
                  }
                >
                  <Alitics />
                </div>
              )}
            </DropdownMenuItem>

            <DropdownMenuItem>
              <Link to="/support">
                <div className="regulr">
                  <Supports />
                </div>
              </Link>
            </DropdownMenuItem>

            <LogoutDetails />
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    </ul>

    {/* LOGOUT */}
    <div className="sidebar-logout">
      <LogoutDetails />
    </div>

    <DialogStickyFooter />
  </nav>
  );
};

export default LeftSidebar;