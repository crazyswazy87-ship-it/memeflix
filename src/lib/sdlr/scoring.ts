import type { SdlrCandidateSignals, SdlrScoreBreakdown } from "./types";

/**
 * SDLR v1 ranking weights.
 * Keep weights centralized so they can later be tuned from measured outcomes.
 */
export const SDLR_WEIGHTS = {
  personal: 0.30,
  circle: 0.25,
  quality: 0.20,
  velocity: 0.15,
  novelty: 0.10,
} as const;

const clamp01 = (value: number): number =>
  Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

/**
 * Scores one candidate using normalized signals.
 *
 * Freshness is a soft multiplier, not a hard cutoff: a highly relevant post
 * can still surface after the initial burst. Repeat exposure reduces the score
 * progressively without permanently hiding content.
 */
export function scoreSdlrCandidate(
  signals: SdlrCandidateSignals,
): SdlrScoreBreakdown {
  const components = {
    personal: clamp01(signals.personalRelevance) * SDLR_WEIGHTS.personal,
    circle: clamp01(signals.circleActivity) * SDLR_WEIGHTS.circle,
    quality: clamp01(signals.interactionQuality) * SDLR_WEIGHTS.quality,
    velocity: clamp01(signals.velocity) * SDLR_WEIGHTS.velocity,
    novelty: clamp01(signals.novelty) * SDLR_WEIGHTS.novelty,
  };

  const weighted = Object.values(components).reduce((sum, value) => sum + value, 0);

  // 72-hour half-life. Freshness never reaches zero, preserving useful older posts.
  const ageHours = Math.max(0, Number(signals.ageHours) || 0);
  const freshness = 0.55 + 0.45 * Math.exp(-Math.LN2 * ageHours / 72);

  // First exposure has no penalty; repeated impressions are progressively discounted.
  const impressions = Math.max(0, Math.floor(signals.priorImpressions || 0));
  const repeatExposure = 1 / (1 + impressions * 0.35);

  const score = Math.round(weighted * freshness * repeatExposure * 1_000_000) / 1_000_000;

  return {
    score,
    components,
    penalties: { freshness, repeatExposure },
  };
}

/**
 * Stable ranking helper. Ties are resolved by the original input order so
 * pagination does not become randomly unstable between renders.
 */
export function rankSdlrCandidates<T extends { signals: SdlrCandidateSignals }>(
  candidates: readonly T[],
): T[] {
  return candidates
    .map((candidate, index) => ({
      candidate,
      index,
      score: scoreSdlrCandidate(candidate.signals).score,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ candidate }) => candidate);
}
