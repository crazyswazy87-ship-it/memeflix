import type { Post } from "@/types";

export type SdlrSignals = {
  followedCreatorIds?: ReadonlySet<string>;
  now?: number;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const ageInHours = (createdAt: string | undefined, now: number) => {
  if (!createdAt) return 24;
  const timestamp = Date.parse(createdAt);
  return Number.isFinite(timestamp)
    ? Math.max(0, (now - timestamp) / 3_600_000)
    : 24;
};

/**
 * SDLR = Scroll, Discover, Learn, Repeat.
 *
 * Scores only the already-fetched feed window; it never performs network work.
 * Social Pulse boosts creators the viewer follows and creators gaining traction
 * inside that followed-creator slice. Meme Chain rewards original posts that
 * are being reshared, while keeping a reshare connected to its source.
 * Learn uses aggregate engagement as a lightweight relevance signal. Repeat
 * applies freshness and creator diversity so one account cannot dominate.
 */
export function rankSdlrPosts<T extends Post>(
  posts: readonly T[],
  signals: SdlrSignals = {},
): T[] {
  if (posts.length < 2) return [...posts];

  const now = signals.now ?? Date.now();
  const followed = signals.followedCreatorIds ?? new Set<string>();
  const followedActivity = new Map<string, number>();

  for (const post of posts) {
    const creatorId = post.creator?.$id;
    if (creatorId && followed.has(creatorId)) {
      followedActivity.set(
        creatorId,
        (followedActivity.get(creatorId) ?? 0) + 1 + Math.log1p(post.repostCount ?? 0),
      );
    }
  }

  const maxActivity = Math.max(1, ...followedActivity.values());
  const scored = posts.map((post, index) => {
    const creatorId = post.creator?.$id ?? "";
    const ageHours = ageInHours(post.$createdAt, now);
    const likes = Math.max(0, post.likesCount ?? 0);
    const saves = Math.max(0, post.savesCount ?? 0);
    const reposts = Math.max(0, post.repostCount ?? 0);

    const socialPulse = followed.has(creatorId)
      ? 2.2 + ((followedActivity.get(creatorId) ?? 0) / maxActivity) * 1.8
      : 0;

    const memeChain = Math.log1p(reposts) * 1.6 +
      (post.originalPostId ? 0.45 : 0.9);

    const learn = Math.log1p(likes * 0.35 + saves * 1.8 + reposts * 1.2);
    const freshness = Math.exp(-ageHours / 48);
    const score = socialPulse + memeChain + learn * 1.35 + freshness * 1.6;

    return { post, index, creatorId, score };
  });

  // Stable greedy ordering: score first, then lightly penalise repeated creators.
  const remaining = [...scored];
  const ranked: T[] = [];
  const creatorRun = new Map<string, number>();

  while (remaining.length) {
    let bestIndex = 0;
    let bestScore = Number.NEGATIVE_INFINITY;

    remaining.forEach((candidate, index) => {
      const repeats = creatorRun.get(candidate.creatorId) ?? 0;
      const diversityPenalty = repeats > 0 ? Math.min(2.4, repeats * 0.8) : 0;
      const adjusted = candidate.score - diversityPenalty;
      if (adjusted > bestScore) {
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
