import { lazy, Suspense } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useUserContext } from "@/constants/context/AuthContext";

const ChromaGrid = lazy(() => import("@/components/shared/ChromaGrid"));

export const AuthLayout = () => {
  const { isAuthenticated, isLoading } = useUserContext();

  const itemc = [
    {
      image: "/assetss/images/memeflix.icon.jpg",
      title: "Memeflix",
      subtitle: "The Home of Meme Culture",
      handle: "@memeflix",
      borderColor: "#FF3B30",
      gradient: "linear-gradient(145deg, #FF3B30, #000)",
      url: "#",
    },
    {
      image: "/assetss/images/memeflix.icon.jpg",
      title: "Block Seven",
      subtitle: "Building Culture Through Technology",
      handle: "@blockseven",
      borderColor: "#FF9500",
      gradient: "linear-gradient(180deg, #FF9500, #000)",
      url: "#",
    },
    {
      image: "/assetss/images/memeflix.icon.jpg",
      title: "Meme Lords",
      subtitle: "Create. Share. Go Viral.",
      handle: "@memelords",
      borderColor: "#AF52DE",
      gradient: "linear-gradient(145deg, #AF52DE, #000)",
      url: "#",
    },
    {
      image: "/assetss/images/memeflix.icon.jpg",
      title: "Advertise on Memeflix",
      subtitle: "Put Your Brand in the Culture",
      handle: "@memeflixads",
      borderColor: "#34C759",
      gradient: "linear-gradient(180deg, #34C759, #000)",
      url: "#",
    },
    {
      image: "/assetss/images/memeflix.icon.jpg",
      title: "Meme Marketing",
      subtitle: "Turn Attention Into Influence",
      handle: "@mememarketing",
      borderColor: "#007AFF",
      gradient: "linear-gradient(145deg, #007AFF, #000)",
      url: "#",
    },
    {
      image: "/assetss/images/memeflix.icon.jpg",
      title: "Your Brand Here",
      subtitle: "Reach the Memeflix Community",
      handle: "@advertise",
      borderColor: "#FFD60A",
      gradient: "linear-gradient(180deg, #FFD60A, #000)",
      url: "#",
    },
  ];

  // Wait until Appwrite finishes checking the current session
  if (isLoading) {
    return null;
  }

  // Already logged in → don't allow access to auth pages
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <>
      <section className="flex flex-1 justify-center items-center flex-col py-10 overflow-x-hidden board">
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </section>

      <div className="hide-on-xl manifest">
        <Suspense fallback={null}>
          <ChromaGrid
            items={itemc}
            radius={300}
            damping={0.45}
            fadeOut={0.6}
            ease="power3.out"
          />
        </Suspense>
      </div>
    </>
  );
};