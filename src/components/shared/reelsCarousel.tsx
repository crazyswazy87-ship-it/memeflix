/**
 * reelscarousel.tsx
 *
 * A five-card, looping "reels" carousel. The centre card is the largest and
 * plays; the cards either side step down in size. Every card has mute and
 * play/pause buttons, and round prev/next arrows sit at the edges.
 *
 * Usage:
 *   import ReelsCarousel, { type Reel } from "./reelscarousel";
 *
 *   const reels: Reel[] = [
 *     { id: "a", src: "/reels/a.mp4", poster: "/reels/a.jpg" },
 *     { id: "b", src: "/reels/b.mp4", caption: "LED Wallarts" },
 *   ];
 *
 *   <ReelsCarousel reels={reels} />
 *
 * No dependencies beyond React 17+. Styles are injected by the component and
 * are scoped to the `rc-` class prefix, so no CSS file or Tailwind is needed.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
} from "react";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface Reel {
  /** Unique key for the reel. */
  id: string;
  /** Video URL (mp4 / webm). */
  src: string;
  /** Optional poster image shown before the video loads. */
  poster?: string;
  /** Optional text overlaid on the card. Leave out if it is burned into the video. */
  caption?: string;
  /** Accessible label for the card. Falls back to the caption. */
  label?: string;
}

export interface ReelsCarouselProps {
  reels: Reel[];
  /** Index of the card that starts in the centre. Default 0. */
  initialIndex?: number;
  /** Play the centre card automatically. Default true. */
  autoPlay?: boolean;
  /** Start with sound off. Browsers block unmuted autoplay, so default is true. */
  startMuted?: boolean;
  /** Loop the centre video. Default true. */
  loop?: boolean;
  /** Move to the next card when the centre video ends (only when loop is false). */
  advanceOnEnd?: boolean;
  /** Called whenever the centre card changes. */
  onChange?: (index: number, reel: Reel) => void;
  className?: string;
  style?: CSSProperties;
}

interface Metrics {
  radius: number;
  centerWidth: number;
  step: number;
  stageHeight: number;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/** Width and height of a card, as a multiple of the centre card's width, by distance from centre. */
const WIDTH_RATIO = [1, 0.9, 0.79] as const;
const HEIGHT_RATIO = [1.72, 1.31, 1.15] as const;

const COMPACT_BREAKPOINT = 760;

function getMetrics(stageWidth: number): Metrics {
  const compact = stageWidth < COMPACT_BREAKPOINT;
  const radius = compact ? 1 : 2;
  const centerWidth = compact
    ? Math.min(Math.max(stageWidth * 0.58, 160), 300)
    : Math.min(Math.max(stageWidth * 0.195, 200), 304);
  const step = compact ? centerWidth * 0.9 : centerWidth * 1.03;
  const stageHeight = Math.round(centerWidth * HEIGHT_RATIO[0] + 48);
  return { radius, centerWidth, step, stageHeight };
}

/** Signed circular distance of card `index` from the active card. */
function circularOffset(index: number, active: number, total: number): number {
  let d = (((index - active) % total) + total) % total;
  if (d > total / 2) d -= total;
  return d;
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const CSS = `
.rc-root{position:relative;width:100%;user-select:none;-webkit-user-select:none;touch-action:pan-y;outline:none}
.rc-root:focus-visible{outline:2px solid #111;outline-offset:4px;border-radius:12px}
.rc-stage{position:relative;width:100%;overflow:hidden}
.rc-card{position:absolute;left:50%;top:50%;border-radius:20px;overflow:hidden;background:#d9d1ca;
  box-shadow:0 6px 24px rgba(0,0,0,.14);cursor:pointer;
  transition:transform .55s cubic-bezier(.22,.8,.2,1),width .55s cubic-bezier(.22,.8,.2,1),
  height .55s cubic-bezier(.22,.8,.2,1),opacity .4s ease}
.rc-card[data-center="true"]{cursor:default;box-shadow:0 14px 40px rgba(0,0,0,.22)}
.rc-card[data-hidden="true"]{opacity:0;pointer-events:none}
.rc-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;background:#d9d1ca}
.rc-caption{position:absolute;left:12px;right:12px;bottom:14%;margin:0;text-align:center;color:#fff;
  font:600 15px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-shadow:0 1px 6px rgba(0,0,0,.55);pointer-events:none}
.rc-controls{position:absolute;top:12px;right:12px;display:flex;gap:8px;z-index:2}
.rc-ctl{width:34px;height:34px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;color:#fff;
  background:rgba(255,255,255,.34);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);cursor:pointer;
  transition:background .2s ease,transform .2s ease}
.rc-ctl:hover{background:rgba(255,255,255,.55)}
.rc-ctl:active{transform:scale(.94)}
.rc-ctl:focus-visible{outline:2px solid #fff;outline-offset:2px}
.rc-ctl svg{width:16px;height:16px;display:block}
.rc-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:10;width:48px;height:48px;border-radius:50%;
  border:0;padding:0;display:grid;place-items:center;background:#fff;color:#111;cursor:pointer;
  box-shadow:0 2px 10px rgba(0,0,0,.2);transition:background .2s ease,color .2s ease,transform .2s ease}
.rc-arrow:hover{background:#111;color:#fff}
.rc-arrow:active{transform:translateY(-50%) scale(.94)}
.rc-arrow:focus-visible{outline:2px solid #111;outline-offset:3px}
.rc-arrow svg{width:20px;height:20px;display:block}
.rc-prev{left:2%}
.rc-next{right:2%}
@media (max-width:${COMPACT_BREAKPOINT - 1}px){
  .rc-arrow{width:40px;height:40px}
  .rc-prev{left:8px}
  .rc-next{right:8px}
}
@media (prefers-reduced-motion:reduce){
  .rc-card,.rc-ctl,.rc-arrow{transition:none}
}
`;

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const ChevronLeft = (): ReactElement => (
  <svg {...svgProps}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

const ChevronRight = (): ReactElement => (
  <svg {...svgProps}>
    <path d="M9 18l6-6-6-6" />
  </svg>
);

const PlayIcon = (): ReactElement => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
  </svg>
);

const PauseIcon = (): ReactElement => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

const VolumeOnIcon = (): ReactElement => (
  <svg {...svgProps}>
    <path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

const VolumeOffIcon = (): ReactElement => (
  <svg {...svgProps}>
    <path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" />
    <path d="M22 9l-6 6M16 9l6 6" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Sample data (replace via the `reels` prop)                          */
/* ------------------------------------------------------------------ */

const SAMPLE_REELS: Reel[] = [
  { id: "sample-1", src: "/reels/reel-1.mp4", poster: "/reels/reel-1.jpg" },
  { id: "sample-2", src: "/reels/reel-2.mp4", poster: "/reels/reel-2.jpg" },
  { id: "sample-3", src: "/reels/reel-3.mp4", poster: "/reels/reel-3.jpg" },
  { id: "sample-4", src: "/reels/reel-4.mp4", poster: "/reels/reel-4.jpg" },
  { id: "sample-5", src: "/reels/reel-5.mp4", poster: "/reels/reel-5.jpg" },
];

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function ReelsCarousel({
  reels = SAMPLE_REELS,
  initialIndex = 0,
  autoPlay = true,
  startMuted = true,
  loop = true,
  advanceOnEnd = false,
  onChange,
  className,
  style,
}: ReelsCarouselProps): ReactElement | null {
  const total = reels.length;

  const [active, setActive] = useState<number>(() =>
    total > 0 ? ((initialIndex % total) + total) % total : 0,
  );
  const [playing, setPlaying] = useState<boolean>(autoPlay);
  const [muted, setMuted] = useState<boolean>(startMuted);
  const [stageWidth, setStageWidth] = useState<number>(1200);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const dragStartX = useRef<number | null>(null);
  const didDrag = useRef<boolean>(false);

  /* Track stage width so the layout scales. */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    setStageWidth(el.clientWidth || 1200);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setStageWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const metrics = useMemo<Metrics>(() => getMetrics(stageWidth), [stageWidth]);

  /* Navigation */
  const goTo = useCallback(
    (index: number) => {
      if (total === 0) return;
      setActive(((index % total) + total) % total);
    },
    [total],
  );
  const next = useCallback(() => goTo(active + 1), [goTo, active]);
  const prev = useCallback(() => goTo(active - 1), [goTo, active]);

  /* Notify parent when the centre card changes. */
  useEffect(() => {
    const reel = reels[active];
    if (reel) onChange?.(active, reel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  /* Only the centre card plays; everything else is paused and muted state follows the toggle. */
  useEffect(() => {
    videoRefs.current.forEach((video, i) => {
      if (!video) return;
      video.muted = muted;
      if (i === active && playing) {
        const attempt = video.play();
        if (attempt !== undefined) {
          attempt.catch(() => {
            // Autoplay with sound was blocked: retry muted rather than stalling.
            video.muted = true;
            setMuted(true);
            video.play().catch(() => setPlaying(false));
          });
        }
      } else {
        video.pause();
        if (i !== active) video.currentTime = 0;
      }
    });
  }, [active, playing, muted, total]);

  /* Keyboard support */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
  };

  /* Swipe support */
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    dragStartX.current = e.clientX;
    didDrag.current = false;
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 48) {
      didDrag.current = true;
      if (dx < 0) next();
      else prev();
    }
  };

  const onVideoEnded = (index: number): void => {
    if (!loop && advanceOnEnd && index === active) next();
  };

  if (total === 0) return null;

  return (
    <div
      className={["rc-root", className].filter(Boolean).join(" ")}
      style={style}
      role="region"
      aria-roledescription="carousel"
      aria-label="Reels"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <style>{CSS}</style>

      <div
        ref={stageRef}
        className="rc-stage"
        style={{ height: metrics.stageHeight }}
      >
        {reels.map((reel, i) => {
          const offset = circularOffset(i, active, total);
          const distance = Math.abs(offset);
          const hidden = distance > metrics.radius;

          // Hidden cards wait just outside the visible window so they slide in.
          const clamped = Math.max(-(metrics.radius + 1), Math.min(metrics.radius + 1, offset));
          const sizeIndex = Math.min(distance, WIDTH_RATIO.length - 1);
          const width = metrics.centerWidth * WIDTH_RATIO[sizeIndex];
          const height = metrics.centerWidth * HEIGHT_RATIO[sizeIndex];
          const isCenter = i === active;

          return (
            <div
              key={reel.id}
              className="rc-card"
              data-center={isCenter}
              data-hidden={hidden}
              aria-hidden={hidden}
              aria-label={reel.label ?? reel.caption ?? `Reel ${i + 1} of ${total}`}
              style={{
                width,
                height,
                zIndex: 10 - distance,
                transform: `translate(calc(-50% + ${clamped * metrics.step}px), -50%)`,
              }}
              onClick={() => {
                if (didDrag.current) {
                  didDrag.current = false;
                  return;
                }
                if (!isCenter && !hidden) {
                  goTo(i);
                  setPlaying(true);
                }
              }}
            >
              <video
                ref={(el) => {
                  videoRefs.current[i] = el;
                }}
                className="rc-video"
                src={reel.src}
                poster={reel.poster}
                muted={muted}
                loop={loop}
                playsInline
                preload={hidden ? "none" : "metadata"}
                onEnded={() => onVideoEnded(i)}
              />

              {reel.caption && <p className="rc-caption">{reel.caption}</p>}

              {!hidden && (
                <div className="rc-controls">
                  <button
                    type="button"
                    className="rc-ctl"
                    aria-label={muted ? "Unmute" : "Mute"}
                    aria-pressed={!muted}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isCenter) {
                        goTo(i);
                        setPlaying(true);
                      }
                      setMuted((m) => !m);
                    }}
                  >
                    {muted ? <VolumeOffIcon /> : <VolumeOnIcon />}
                  </button>
                  <button
                    type="button"
                    className="rc-ctl"
                    aria-label={isCenter && playing ? "Pause" : "Play"}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isCenter) {
                        setPlaying((p) => !p);
                      } else {
                        goTo(i);
                        setPlaying(true);
                      }
                    }}
                  >
                    {isCenter && playing ? <PauseIcon /> : <PlayIcon />}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {total > 1 && (
        <>
          <button type="button" className="rc-arrow rc-prev" aria-label="Previous reel" onClick={prev}>
            <ChevronLeft />
          </button>
          <button type="button" className="rc-arrow rc-next" aria-label="Next reel" onClick={next}>
            <ChevronRight />
          </button>
        </>
      )}
    </div>
  );
}

export default ReelsCarousel;
