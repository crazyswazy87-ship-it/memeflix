//import Drops from "@/components/shared/Drops";
//import Loader from "@/components/shared/Loader";
import Occupation from "@/components/shared/Occupation";
import { OccupationsSkeleton } from "@/components/shared/OccupationSkeleton";
//import Occupation from "@/components/shared/Occupation";
import PostCard from "@/components/shared/PostCard";
import { SkeletonCard } from "@/components/shared/SkeletonCard";
import Loader from "@/components/shared/Loader";
import { useGetFollowing, useGetRecentPosts } from "@/lib/react-query/queriesAndMutations";
import { useUserContext } from "@/constants/context/AuthContext";
import { rankSdlrPosts } from "@/lib/sdlr/rankPosts";
import type { Post } from "@/types";
import { useInView } from "react-intersection-observer";
import { useEffect, useMemo } from "react";

const Home = () => {
  const { user } = useUserContext();
  
  const {
    data,
    isPending: isPostLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGetRecentPosts();

  // SDLR ranks only the bounded, already-cached 30-post window.
  const rawPosts = useMemo(
    () => data?.pages.flatMap((page) => page?.documents ?? []).slice(0, 30) ?? [],
    [data?.pages],
  );
  const { data: following } = useGetFollowing(user?.id);
  const followedCreatorIds = useMemo(
    () => new Set((following ?? []).map((item) => String(item.followingId ?? "")).filter(Boolean)),
    [following],
  );
  const posts = useMemo(
    () => rankSdlrPosts(rawPosts as unknown as Post[], { followedCreatorIds }),
    [rawPosts, followedCreatorIds],
  );

  // Keep the feed bounded; the query retains only the latest three 10-post pages.
  // invisible sentinel: start loading the next 10 posts before the user hits the bottom
  const { ref: sentinelRef, inView } = useInView({ rootMargin: "800px 0px" });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="flex flex-1 justify-center p-4">
      <div className="home-container w-ful max-w-3xl">
          {isPostLoading && posts.length === 0 ? (
             <div className="ngosti">
                <OccupationsSkeleton />
                <span className="hellen mt-3">Summoning humour</span>
                 <SkeletonCard />
             </div>
          ) : (
            <>
            <Occupation />
            
            <ul className="flex flex-1 flex-col gap-7 w-full pt-5 ">
              {posts?.map((post) => (
                <PostCard post={post as unknown as Post} key={post.$id}/>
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
