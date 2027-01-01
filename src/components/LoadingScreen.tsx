import { useGame } from "../game/store.ts";
import { backdropTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function LoadingScreen() {
  const phase = useGame((s) => s.phase);
  const progress = useGame((s) => s.loadProgress);
  const label = useGame((s) => s.loadLabel);
  const fatal = useGame((s) => s.fatalError);
  const { mounted, visible } = useAnimatedPresence(phase === "loading", { appear: true, exitMs: 480 });
  if (!mounted) return null;

  const pct = Math.round(progress * 100);
  return (
    <div
      className={`absolute inset-0 z-[55] flex flex-col items-center justify-center px-8 text-center ${backdropTransitionClass(
        visible,
        phase === "playing" ? "duration-500" : "duration-300"
      )}`}
      style={{ background: "radial-gradient(ellipse at 50% 40%, #fff4f8 0%, #fbdbe6 50%, #e3d4f7 100%)" }}
      role="status"
      aria-live="polite"
    >
      <div
        className={`flex w-full flex-col items-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible ? "scale-100" : "scale-[1.02]"
        }`}
      >
        <div className="font-script text-5xl text-[#a34d7c] sm:text-6xl">Preparing your museum…</div>
        <div className="mt-8 h-3 w-full max-w-md overflow-hidden rounded-full bg-white/70 shadow-inner ring-1 ring-[#d9b36a]/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#f58bb4] via-[#d98ad8] to-[#b88ae8] transition-[width] duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-4 flex w-full max-w-md items-center justify-between text-sm text-[#8a4a6e]">
          <span>{fatal ? "Something went wrong" : label}</span>
          <span className="font-semibold tabular-nums">{pct}%</span>
        </div>
      </div>
    </div>
  );
}
