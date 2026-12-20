/**
 * SDLR — Scroll, Discover, Learn, Repeat
 * Shared contracts for candidate generation, ranking and feedback.
 */

export type SdlrPulse = "global" | "circle" | "rising" | "neighbourhood";

export interface SdlrCandidateSignals {
  /** 0..1 match against the viewer's learned interests. */
  personalRelevance: number;
  /** 0..1 activity from the viewer's followed/mutual network. */
  circleActivity: number;
  /** 0..1 quality-weighted interaction strength. */
  interactionQuality: number;
  /** 0..1 recent engagement acceleration. */
  velocity: number;
  /** 0..1 novelty for this viewer, including creator/content diversity. */
  novelty: number;
  /** Age of the post in hours. */
  ageHours: number;
  /** Number of times this viewer has already been shown this post. */
  priorImpressions: number;
}

export interface SdlrScoreBreakdown {
  score: number;
  components: {
    personal: number;
    circle: number;
    quality: number;
    velocity: number;
    novelty: number;
  };
  penalties: {
    freshness: number;
    repeatExposure: number;
  };
}

export interface SdlrFeedCandidate<T> {
  post: T;
  signals: SdlrCandidateSignals;
  creatorId: string;
  pulse: SdlrPulse;
}
