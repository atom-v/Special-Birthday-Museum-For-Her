import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { photos, type PhotoConfig } from "../config/photoConfig.ts";
import { closeOverlay } from "../game/actions.ts";
import { getPhotoSrc, hasRealPhoto } from "../game/photoAssets.ts";
import { setState, useGame } from "../game/store.ts";
import {
  backdropTransitionClass,
  mediaRevealStyle,
  panelTransitionClass,
  staggeredTextStyle,
  useStagedItemTransition,
  type StagedRevealMode,
} from "../utils/transitions.ts";

const FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><rect width='100%' height='100%' fill='#fbdbe6'/><text x='50%' y='50%' text-anchor='middle' font-family='Georgia' font-size='36' fill='#8a3d68'>Image unavailable</text></svg>`
  );

const SPARKLES = [
  { pos: "-top-2.5 -left-2.5", size: "text-xs", delay: "0ms", color: "text-[#f7df9c]" },
  { pos: "-top-3 left-[26%]", size: "text-[10px]", delay: "420ms", color: "text-[#ffe7b3]" },
  { pos: "-top-2.5 -right-2.5", size: "text-sm", delay: "210ms", color: "text-[#f4cf7a]" },
  { pos: "top-[34%] -right-3", size: "text-[10px]", delay: "680ms", color: "text-[#ffd4e4]" },
  { pos: "-bottom-2.5 -right-2", size: "text-xs", delay: "360ms", color: "text-[#f7df9c]" },
  { pos: "-bottom-3 left-[30%]", size: "text-[10px]", delay: "850ms", color: "text-[#ffe7b3]" },
  { pos: "top-[60%] -left-3", size: "text-xs", delay: "520ms", color: "text-[#ffd4e4]" },
] as const;

const MOTES = [
  { pos: "bottom-2 -left-4", size: "h-1.5 w-1.5 bg-[#f7df9c]", delay: "0ms" },
  { pos: "top-[22%] -left-3.5", size: "h-1 w-1 bg-[#ffd9ec]", delay: "1100ms" },
  { pos: "bottom-4 -right-4", size: "h-1.5 w-1.5 bg-[#ffe7b3]", delay: "600ms" },
  { pos: "top-3 -right-3.5", size: "h-1 w-1 bg-[#f4cf7a]", delay: "1700ms" },
  { pos: "-bottom-3 left-[58%]", size: "h-1 w-1 bg-[#ffd9ec]", delay: "900ms" },
] as const;

/** Lightweight GPU-composited frame glow, corner sparkles, and floating motes around the photo. */
function PhotoSparkleLayer({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute -inset-4 transition-opacity duration-500 ease-out ${
        active ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className="absolute inset-0 rounded-2xl"
        style={{
          background:
            "radial-gradient(ellipse at 50% 50%, rgba(233, 198, 119, 0.28) 0%, rgba(255, 196, 222, 0.12) 55%, transparent 76%)",
        }}
      />
      {SPARKLES.map((sp, i) => (
        <span
          key={i}
          className={`photo-sparkle absolute ${sp.pos} ${sp.size} ${sp.color} drop-shadow-[0_0_6px_rgba(247,223,156,0.75)]`}
          style={{ animationDelay: sp.delay }}
        >
          ✦
        </span>
      ))}
      {MOTES.map((m, i) => (
        <span
          key={`m-${i}`}
          className={`photo-mote absolute rounded-full ${m.pos} ${m.size}`}
          style={{ animationDelay: m.delay }}
        />
      ))}
    </div>
  );
}

/** Shared photograph image wrapped with glow, sparkles, and blur-to-sharp reveal style. */
function PhotoStageMedia({
  photo,
  src,
  visible,
  mode,
  imgClassName,
  imgStyle,
  wrapperClassName,
}: {
  photo: PhotoConfig;
  src: string;
  visible: boolean;
  mode: StagedRevealMode;
  imgClassName: string;
  imgStyle?: CSSProperties;
  wrapperClassName: string;
}) {
  return (
    <div className={wrapperClassName}>
      <PhotoSparkleLayer active={visible} />
      <img
        key={photo.id}
        src={src}
        alt={photo.title}
        className={`relative z-[1] ${imgClassName}`}
        style={{ ...mediaRevealStyle(visible, mode), ...imgStyle }}
        onError={(e) => {
          if (e.currentTarget.src !== FALLBACK) e.currentTarget.src = FALLBACK;
        }}
      />
    </div>
  );
}

interface ViewerContentProps {
  photo: PhotoConfig;
  index: number;
  src: string;
  real: boolean;
  open: boolean;
  backdropVisible: boolean;
  contentVisible: boolean;
  mode: StagedRevealMode;
}

function MobilePhotoViewer({
  photo,
  index,
  src,
  real,
  open,
  backdropVisible,
  contentVisible,
  mode,
}: ViewerContentProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const [maxImgH, setMaxImgH] = useState<number | undefined>(undefined);

  // Measure the available container height so portrait, landscape, and square
  // photos always fit inside their section without stretching, clipping, or overlap.
  useLayoutEffect(() => {
    const update = () => {
      const bd = backdropRef.current;
      const st = stageRef.current;
      const info = infoRef.current;
      if (!bd || !st || !info) return;
      const bdStyle = getComputedStyle(bd);
      const stStyle = getComputedStyle(st);
      const bdInnerH = bd.clientHeight - parseFloat(bdStyle.paddingTop) - parseFloat(bdStyle.paddingBottom);
      const stPadY = parseFloat(stStyle.paddingTop) + parseFloat(stStyle.paddingBottom);
      const isTwoCol = window.innerWidth >= 480;
      if (isTwoCol) {
        const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const cardH = Math.min(bdInnerH, remPx * 25); // matches min-[480px]:h-[min(25rem,100%)]
        setMaxImgH(Math.max(100, Math.floor(cardH - stPadY - 12)));
      } else {
        const avail = Math.floor(bdInnerH - info.offsetHeight - stPadY - 12);
        const cap = Math.floor(window.innerHeight * 0.56);
        setMaxImgH(Math.max(100, Math.min(avail, cap)));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    if (backdropRef.current) ro.observe(backdropRef.current);
    if (infoRef.current) ro.observe(infoRef.current);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [photo.id]);

  return (
    <div
      ref={backdropRef}
      className={`absolute inset-0 z-[52] flex touch-none items-center justify-center bg-[#3d1c33]/70 backdrop-blur-md ${backdropTransitionClass(
        backdropVisible,
        mode === "close" ? "duration-[360ms]" : "duration-[460ms]"
      )}`}
      style={{
        paddingTop: "max(0.625rem, env(safe-area-inset-top))",
        paddingRight: "max(0.625rem, env(safe-area-inset-right))",
        paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.625rem, env(safe-area-inset-left))",
      }}
      onClick={() => open && closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
    >
      <div
        className={`glass relative flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl min-[480px]:h-[min(25rem,100%)] min-[480px]:flex-row ${panelTransitionClass(
          backdropVisible,
          { durationClass: mode === "close" ? "duration-[360ms]" : "duration-[480ms]" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          aria-label="Close"
          className="btn-soft absolute top-2.5 right-2.5 z-10 flex h-11 w-11 cursor-pointer items-center justify-center text-lg transition-transform duration-150 active:scale-95"
          onClick={(e) => {
            e.stopPropagation();
            if (open) closeOverlay();
          }}
        >
          ✕
        </button>

        {/* Left section — photograph */}
        <div
          ref={stageRef}
          className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#2b1424]/85 p-3 min-[480px]:h-full min-[480px]:w-[56%] min-[480px]:flex-none min-[480px]:p-4"
        >
          <PhotoStageMedia
            photo={photo}
            src={src}
            visible={contentVisible}
            mode={mode}
            wrapperClassName="relative flex max-h-full max-w-full items-center justify-center"
            imgClassName="h-auto w-auto max-w-full rounded-xl object-contain shadow-2xl ring-4 ring-[#e9c677]/70"
            imgStyle={{ maxHeight: maxImgH ? `${maxImgH}px` : "52dvh" }}
          />
        </div>

        {/* Right section — photo information (no Previous / Next buttons) */}
        <div
          ref={infoRef}
          className="flex min-h-0 min-w-0 shrink-0 touch-pan-y flex-col overflow-y-auto px-4 py-3 text-center min-[480px]:flex-1 min-[480px]:px-6 min-[480px]:pt-12 min-[480px]:pb-5"
        >
          <div className="my-auto w-full">
            <h2
              className="font-script text-2xl leading-tight text-[#a34d7c] min-[480px]:text-3xl"
              style={staggeredTextStyle(contentVisible, mode, 90, 10)}
            >
              {photo.title}
            </h2>
            <div
              className="mx-auto my-2 h-px w-20 bg-gradient-to-r from-transparent via-[#d9b36a] to-transparent"
              style={staggeredTextStyle(contentVisible, mode, 145, 6)}
            />
            <p
              className="font-serif-display text-sm leading-snug text-[#6a3a5c] min-[480px]:text-base"
              style={staggeredTextStyle(contentVisible, mode, 195, 8)}
            >
              {photo.caption}
            </p>
            <div
              className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[11px] tracking-wider text-[#9a7a92]"
              style={staggeredTextStyle(contentVisible, mode, 275, 6)}
            >
              {photo.date && <span>{photo.date}</span>}
              <span>
                {index + 1} / {photos.length}
              </span>
              <span className="capitalize">· {photo.room === "gallery" ? "Memory Gallery" : "Special Memories"}</span>
            </div>
            {!real && (
              <p
                className="mx-auto mt-2 max-w-xs rounded-lg bg-[#fff0d6] px-2.5 py-1 text-[11px] text-[#8a5a2a]"
                style={staggeredTextStyle(contentVisible, mode, 300, 6)}
              >
                Placeholder image — add your photo at <code className="break-all font-semibold">public/{photo.image}</code>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PhotoViewer() {
  const overlay = useGame((s) => s.overlay);
  const index = useGame((s) => s.photoIndex);
  const isTouch = useGame((s) => s.isTouch);
  const livePhoto = photos[index];
  const isOpen = overlay === "photo" && Boolean(livePhoto);
  const livePayload = useMemo(() => (livePhoto ? { photo: livePhoto, index } : null), [livePhoto, index]);

  const { mounted, backdropVisible, contentVisible, mode, activeItem } = useStagedItemTransition(
    isOpen,
    livePayload,
    livePhoto?.id ?? null,
    { switchOutMs: 180, closeMs: 380 }
  );

  const go = useCallback((delta: number) => {
    setState((s) => ({ photoIndex: (s.photoIndex + delta + photos.length) % photos.length }));
  }, []);

  // Warm-load requested and adjacent photos during switches/open so image swaps never flicker.
  useEffect(() => {
    if (!isOpen || !livePhoto) return;
    const warm = (p: PhotoConfig | undefined) => {
      if (!p) return;
      const img = new Image();
      img.src = getPhotoSrc(p);
    };
    warm(livePhoto);
    warm(photos[(index + 1) % photos.length]);
    warm(photos[(index - 1 + photos.length) % photos.length]);
  }, [isOpen, livePhoto, index]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "ArrowRight") go(1);
      else if (e.code === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, go]);

  const shownPhoto = activeItem?.photo;
  const shownIndex = activeItem?.index ?? index;
  const src = useMemo(() => (shownPhoto ? getPhotoSrc(shownPhoto) : FALLBACK), [shownPhoto]);
  if (!mounted || !shownPhoto) return null;
  const real = hasRealPhoto(shownPhoto);

  if (isTouch) {
    return (
      <MobilePhotoViewer
        photo={shownPhoto}
        index={shownIndex}
        src={src}
        real={real}
        open={isOpen}
        backdropVisible={backdropVisible}
        contentVisible={contentVisible}
        mode={mode}
      />
    );
  }

  return (
    <div
      className={`absolute inset-0 z-[52] flex items-center justify-center bg-[#3d1c33]/70 p-3 backdrop-blur-md sm:p-6 ${backdropTransitionClass(
        backdropVisible,
        mode === "close" ? "duration-[360ms]" : "duration-[460ms]"
      )}`}
      onClick={() => isOpen && closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-label={shownPhoto.title}
    >
      <div
        className={`glass relative flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-3xl ${panelTransitionClass(
          backdropVisible,
          { durationClass: mode === "close" ? "duration-[360ms]" : "duration-[480ms]" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          aria-label="Close"
          className="btn-soft absolute top-3 right-3 z-10 flex h-10 w-10 cursor-pointer items-center justify-center text-lg transition-transform duration-150 active:scale-95"
          onClick={() => isOpen && closeOverlay()}
        >
          ✕
        </button>

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#2b1424]/85 p-3 sm:p-5">
          <PhotoStageMedia
            photo={shownPhoto}
            src={src}
            visible={contentVisible}
            mode={mode}
            wrapperClassName="relative inline-flex max-h-full max-w-full items-center justify-center"
            imgClassName="max-h-[58vh] w-auto max-w-full rounded-xl object-contain shadow-2xl ring-4 ring-[#e9c677]/70"
          />
        </div>

        <div className="px-5 py-4 text-center sm:px-8">
          <h2
            className="font-script text-3xl text-[#a34d7c] sm:text-4xl"
            style={staggeredTextStyle(contentVisible, mode, 90, 12)}
          >
            {shownPhoto.title}
          </h2>
          <p
            className="mt-1 font-serif-display text-lg text-[#6a3a5c]"
            style={staggeredTextStyle(contentVisible, mode, 195, 10)}
          >
            {shownPhoto.caption}
          </p>
          <div
            className="mt-1 flex items-center justify-center gap-3 text-xs tracking-wider text-[#9a7a92]"
            style={staggeredTextStyle(contentVisible, mode, 270, 6)}
          >
            {shownPhoto.date && <span>{shownPhoto.date}</span>}
            <span>
              {shownIndex + 1} / {photos.length}
            </span>
            <span className="capitalize">· {shownPhoto.room === "gallery" ? "Memory Gallery" : "Special Memories"}</span>
          </div>
          {!real && (
            <p
              className="mx-auto mt-2 max-w-md rounded-lg bg-[#fff0d6] px-3 py-1.5 text-xs text-[#8a5a2a]"
              style={staggeredTextStyle(contentVisible, mode, 295, 6)}
            >
              Placeholder image — add your photo at <code className="font-semibold">public/{shownPhoto.image}</code>
            </p>
          )}
          <p
            className="mt-2 text-[11px] text-[#b090a8]"
            style={staggeredTextStyle(contentVisible, mode, 320, 4)}
          >
            ← → to browse · Press E to Close
          </p>
        </div>
      </div>
    </div>
  );
}
