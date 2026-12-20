import type { Post } from "@/types";

export type SdlrSignals = {
  followedCreatorIds?: ReadonlySet<string>;
  now?: number;
};

const ageInHours = (createdAt: string | undefined, now: number) => {
  if (!createdAt) return 24;
  const timestamp = Date.parse(createdAt);
  return Number.isFinite(timestamp)
    ? Math.max(0, (now - timestamp) / 3_600_000)
    : 24;
};

const rootOf = (post: Post) => post.originalPostId || post.$id;

/**
 * SDLR = Scroll, Discover, Learn, Repeat.
 * Runs entirely over the bounded feed window: no network or database work.
 */
export function rankSdlrPosts<T extends Post>(
  posts: readonly T[],
  signals: SdlrSignals = {},
): T[] {
  if (posts.length < 2) return [...posts];

  const now = signals.now ?? Date.now();
  const followed = signals.followedCreatorIds ?? new Set<string>();
  const groupActivity = new Map<string, number>();
  const chainActivity = new Map<string, number>();

  // Social Pulse: measure activity from followed creators inside this feed window.
  // Meme Chain: aggregate visible reshares against their root post.
  for (const post of posts) {
    const creatorId = post.creator?.$id ?? "";
    const rootId = rootOf(post);
    const chainWeight = 1 + Math.log1p(Math.max(0, post.repostCount ?? 0));

    chainActivity.set(rootId, (chainActivity.get(rootId) ?? 0) + chainWeight);
    if (creatorId && followed.has(creatorId)) {
      groupActivity.set(
        creatorId,
        (groupActivity.get(creatorId) ?? 0) + chainWeight,
      );
    }
  }

  const maxGroupActivity = Math.max(1, ...groupActivity.values());
  const maxChainActivity = Math.max(1, ...chainActivity.values());

  const remaining = posts.map((post, index) => {
    const creatorId = post.creator?.$id ?? "";
    const rootId = rootOf(post);
    const ageHours = ageInHours(post.$createdAt, now);
    const likes = Math.max(0, post.likesCount ?? 0);
    const saves = Math.max(0, post.savesCount ?? 0);
    const reposts = Math.max(0, post.repostCount ?? 0);

    // Friends' posts gain weight, with an extra lift when several followed
    // creators are active in the current discovery window.
    const socialPulse = followed.has(creatorId)
      ? 2.0 + ((groupActivity.get(creatorId) ?? 0) / maxGroupActivity) * 2.0
      : 0;

    // A reshare retains its root identity; posts in a currently active chain
    // inherit part of the root's momentum without requiring another query.
    const chainMomentum = (chainActivity.get(rootId) ?? 0) / maxChainActivity;
    const memeChain =
      Math.log1p(reposts) * 1.5 +
      (post.originalPostId ? 0.55 : 0.85) +
      chainMomentum * 1.1;

    // Lightweight implicit learning from aggregate actions already on each post.
    const learn = Math.log1p(likes * 0.35 + saves * 1.8 + reposts * 1.2);
    const freshness = Math.exp(-ageHours / 48);
    const score = socialPulse + memeChain + learn * 1.35 + freshness * 1.6;

    return { post, index, creatorId, score };
  });

  // Greedy stable ranking adds creator diversity without random shuffling.
  const ranked: T[] = [];
  const creatorRun = new Map<string, number>();

  while (remaining.length) {
    let bestIndex = 0;
    let bestScore = Number.NEGATIVE_INFINITY;

    remaining.forEach((candidate, index) => {
      const repeats = creatorRun.get(candidate.creatorId) ?? 0;
      const diversityPenalty = repeats > 0 ? Math.min(2.4, repeats * 0.8) : 0;
      const adjusted = candidate.score - diversityPenalty;
      if (adjusted > bestScore || (adjusted === bestScore && candidate.index < remaining[bestIndex].index)) {
        bestScore = adjusted;
        bestIndex = index;
      }
    });

    const [chosen] = remaining.splice(bestIndex, 1);
    ranked.push(chosen.post);
    creatorRun.set(chosen.creatorId, (creatorRun.get(chosen.creatorId) ?? 0) + 1);
  }

  return ranked;
}
