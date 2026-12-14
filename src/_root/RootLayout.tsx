import { Suspense, useState } from "react";
import { Outlet } from "react-router-dom";

import LeftSidebar from "@/components/shared/LeftSidebar";
import Topbar from "@/components/shared/Topbar";
import Loader from "@/components/shared/Loader";
import { BottomNavBar } from "@/components/shared/BottomNavBar";

import { useUserContext } from "@/constants/context/AuthContext";
import { useNotificationsRealtime } from "@/hooks/useNotificationsRealtime";

const PrivateShell = () => {
  const { user } = useUserContext();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  useNotificationsRealtime(user?.id || undefined);

  return (
    <div className="w-full min-h-screen md:flex bg-black">
      <Topbar />

      <LeftSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <section className="flex flex-1 min-w-0 min-h-screen">
        <Suspense
          fallback={
            <div className="w-full min-h-screen bg-black flex items-center justify-center">
              <Loader />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </section>

      {!sidebarOpen && (
        <BottomNavBar
          onMenuClick={() => setSidebarOpen(true)}
        />
      )}
    </div>
  );
};

export const RootLayout = () => {
  const { user, isLoading, isAuthenticated } = useUserContext();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (!isAuthenticated || !user?.id) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader />
      </div>
    );
  }

  return <PrivateShell />;
};