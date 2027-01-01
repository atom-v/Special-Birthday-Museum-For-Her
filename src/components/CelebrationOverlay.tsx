import { messageConfig } from "../config/messageConfig.ts";
import { useGame } from "../game/store.ts";
import { useAnimatedPresence } from "../utils/transitions.ts";

/** Non-blocking birthday greeting card; smoothly hides and remains hidden once the cake celebration is triggered. */
export function CelebrationOverlay() {
  const show = useGame((s) => s.celebrationMsg && s.celebration === "idle" && s.celebrationCount === 0);
  const { mounted, visible } = useAnimatedPresence(show, { exitMs: 320 });

  if (!mounted) return null;
  return (
    <div
      className={`pointer-events-none absolute top-[11%] left-1/2 z-[45] w-[min(92vw,34rem)] -translate-x-1/2 transition-[opacity,transform] duration-300 ease-out ${
        visible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 -translate-y-2 scale-[0.97]"
      }`}
    >
      <div className="anim-slide-down glass rounded-3xl px-6 py-5 text-center">
        <div className="text-xl tracking-[0.5em] text-[#d9588f]">♥ ✦ ♥</div>
        <h2 className="shimmer-text font-script text-4xl leading-tight sm:text-5xl">{messageConfig.cakeTitle}</h2>
        <p className="mt-2 font-serif-display text-lg text-[#6a3a5c] italic sm:text-xl">{messageConfig.cakeMessage}</p>
      </div>
    </div>
  );
}
