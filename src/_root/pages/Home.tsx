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
import { useEffect, useState } from "react";
import { AURA_OPTIONS } from "@/constants/auras";
import type { HomeFeedSort } from "@/lib/appwrite/api";

const Home = () => {
  const [sort, setSort] = useState<HomeFeedSort>("recommended");
  const [aura, setAura] = useState("");

  const {
    data,
    isPending: isPostLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGetRecentPosts(sort, aura || undefined);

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

            <div className="flex flex-wrap items-center gap-2 px-1 pt-3">
              <label className="sr-only" htmlFor="home-feed-sort">Sort memes</label>
              <select
                id="home-feed-sort"
                aria-label="Sort memes"
                className="rounded-xl border border-dark-4 bg-dark-3 px-3 py-2 text-sm text-white"
                value={sort}
                onChange={(event) => setSort(event.target.value as HomeFeedSort)}
              >
                <option value="recommended">Recommended</option>
                <option value="latest">Latest</option>
                <option value="trending">Trending</option>
                <option value="mostLiked">Most liked</option>
                <option value="mostReused">Most reused</option>
                <option value="mostCommented">Most commented</option>
              </select>
              <label className="sr-only" htmlFor="home-feed-aura">Filter by Aura</label>
              <select
                id="home-feed-aura"
                aria-label="Filter by Aura"
                className="rounded-xl border border-dark-4 bg-dark-3 px-3 py-2 text-sm text-white"
                value={aura}
                onChange={(event) => setAura(event.target.value)}
              >
                <option value="">All Auras</option>
                {AURA_OPTIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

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
