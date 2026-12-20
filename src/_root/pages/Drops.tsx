import ReelsCarousel from "@/components/shared/reelsCarousel";


type Reel = { id: string; src: string; poster: string };

const Drops = () => {
  const reels: Reel[] = [
    { id: "1", src: "/reels/reel-1.mp4", poster: "/reels/reel-1.jpg" },
    { id: "2", src: "/reels/reel-2.mp4", poster: "/reels/reel-2.jpg" },
    { id: "3", src: "/reels/reel-3.mp4", poster: "/reels/reel-3.jpg" },
    { id: "4", src: "/reels/reel-4.mp4", poster: "/reels/reel-4.jpg" },
    { id: "5", src: "/reels/reel-5.mp4", poster: "/reels/reel-5.jpg" },
  ];
  return (
     <ReelsCarousel reels={reels} />
  )
}

export default Drops