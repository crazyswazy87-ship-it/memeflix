//import Drops from "@/components/shared/Drops";
//import Loader from "@/components/shared/Loader";
import Occupation from "@/components/shared/Occupation";
import { OccupationsSkeleton } from "@/components/shared/OccupationSkeleton";
//import Occupation from "@/components/shared/Occupation";
import PostCard from "@/components/shared/PostCard";
import { SkeletonCard } from "@/components/shared/SkeletonCard";
import Loader from "@/components/shared/Loader";
import { useGetRecentPosts } from "@/lib/react-query/queriesAndMutations";
import type { Models } from "appwrite";
import { useInView } from "react-intersection-observer";
import { useEffect } from "react";

const Home = () => {
  
  const {
    data,
    isPending: isPostLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGetRecentPosts();

  // flatten pages; cached pages render instantly while fresh data loads behind them
  const posts = data?.pages.flatMap((page) => page?.documents ?? []);

  // invisible sentinel: start loading the next 10 posts before the user hits the bottom
  const { ref: sentinelRef, inView } = useInView({ rootMargin: "800px 0px" });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="flex flex-1 justify-center p-4">
      <div className="home-container w-ful max-w-3xl">
          {isPostLoading && !posts ? (
             <div className="ngosti">
                <OccupationsSkeleton />
                <span className="hellen mt-3">Summoning humour</span>
                 <SkeletonCard />
             </div>
          ) : (
            <>
            <Occupation />
            
            <ul className="flex flex-1 flex-col gap-7 w-full pt-5 ">
              {posts?.map((post: Models.Document) => (
                <PostCard post={post} key={post.$id}/>
              ))}
            </ul>
            <div ref={sentinelRef} aria-hidden="true" />
            {isFetchingNextPage && <Loader />}
            </>
          )}
      </div>
    </div>
  );
};

export default Home;
