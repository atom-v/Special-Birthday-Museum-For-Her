import { useMemo } from "react";
import { CURATED_FAVORITES } from "../config/favoritesConfig.ts";
import { closeOverlay } from "../game/actions.ts";
import { getRealFavoriteSrc } from "../game/favoritesAssets.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function FavoriteModal() {
  const overlay = useGame((s) => s.overlay);
  const activeId = useGame((s) => s.activeFavoriteId);
  const discoveredCount = useGame((s) => s.discoveredFavorites.length);
  const open = overlay === "favorite";
  const { mounted, visible } = useAnimatedPresence(open, { exitMs: 240 });

  const item = CURATED_FAVORITES.find((f) => f.id === activeId) ?? CURATED_FAVORITES[0];
  const realSrc = open && item ? getRealFavoriteSrc(item) : null;

  const sparkles = useMemo(
    () => [
      { top: "10%", left: "10%", delay: "0s" },
      { top: "14%", right: "12%", delay: "0.6s" },
      { bottom: "16%", left: "14%", delay: "1.1s" },
      { bottom: "12%", right: "10%", delay: "0.35s" },
    ],
    []
  );

  if (!mounted || !item) return null;

  return (
    <div
      className={`fixed inset-0 z-[52] flex items-center justify-center bg-[#3b1c2d]/62 p-3 backdrop-blur-md sm:p-4 ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      onClick={() => open && closeOverlay()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="favorite-modal-title"
    >
      <div
        className={`relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-[#c9a45c]/65 bg-gradient-to-b from-[#fffdfb]/96 via-[#fff9f5]/96 to-[#fdf0f5]/96 px-5 py-6 text-center shadow-[0_24px_60px_rgba(62,25,46,0.28)] sm:px-9 sm:py-8 ${panelTransitionClass(
          visible,
          { durationClass: "duration-250" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-[1.5rem] border border-[#c9a45c]/25"
        />
        {sparkles.map((sp, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="photo-sparkle pointer-events-none absolute text-sm text-[#c9a45c]"
            style={{ top: sp.top, bottom: sp.bottom, left: sp.left, right: sp.right, animationDelay: sp.delay }}
          >
            ✦
          </span>
        ))}

        <button
          type="button"
          onClick={() => open && closeOverlay()}
          aria-label="Close favorite details"
          className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#c9a45c]/50 bg-[#fff9f5]/90 text-sm font-semibold text-[#7d3658] transition hover:border-[#c9a45c] hover:bg-white active:scale-95"
        >
          ✕
        </button>

        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#c9a45c]/50 bg-[#fff9f5] px-3.5 py-1 text-[11px] font-semibold tracking-[0.15em] text-[#9b6c2c] uppercase shadow-xs">
          <span>{item.icon}</span>
          <span>{item.category}</span>
        </div>

        <h2 id="favorite-modal-title" className="mt-1 font-script text-4xl leading-tight text-[#7d3658] sm:text-5xl">
          {item.title}
        </h2>
        <p className="mt-1 text-xs font-medium tracking-wide text-[#a36684] italic sm:text-sm">{item.subtitle}</p>

        {/* Visual showcase preview: real uploaded favorite photo when provided, or curated pastel medallion */}
        <div className="mx-auto mt-4 flex items-center justify-center overflow-hidden rounded-2xl border border-[#c9a45c]/50 bg-gradient-to-br from-[#fff9f5] via-[#f5c9da]/30 to-[#dcd3f2]/35 p-3 shadow-inner">
          {realSrc ? (
            <img src={realSrc} alt={item.title} className="max-h-48 w-full rounded-xl object-contain sm:max-h-56" />
          ) : (
            <div className="flex w-full items-center justify-center gap-4 py-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#c9a45c]/60 bg-[#fffdfb] text-3xl shadow-sm">
                {item.icon}
              </div>
              <div className="text-left">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-[#a36f30] uppercase">Curated Favorite</p>
                <p className="font-serif-display text-base font-semibold text-[#723654] sm:text-lg">{item.title}</p>
                {item.kind === "frame" && (
                  <p className="mt-0.5 text-[11px] text-[#9c7890]">Photo slot: public/{item.image}</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mx-auto my-4 h-px w-36 bg-gradient-to-r from-transparent via-[#c9a45c] to-transparent" />

        <p className="font-serif-display text-base leading-relaxed text-[#6b3956] italic sm:text-lg">{item.note}</p>

        <p className="mt-4 text-xs font-medium tracking-wide text-[#9e748d]">
          {discoveredCount} of {CURATED_FAVORITES.length} favorites discovered
        </p>

        <div className="mt-5 flex justify-center">
          <button type="button" className="btn-primary cursor-pointer px-7 py-2.5 text-xs" onClick={() => closeOverlay()}>
            KEEP EXPLORING
          </button>
        </div>
        <p className="mt-2.5 text-[11px] text-[#b090a8]">Press Esc or E to close</p>
      </div>
    </div>
  );
}
