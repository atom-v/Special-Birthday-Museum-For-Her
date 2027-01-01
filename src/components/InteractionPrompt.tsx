import { useGame } from "../game/store.ts";
import { pillTransitionClass, useAnimatedPresence, useRetainedValue } from "../utils/transitions.ts";

/** Single contextual prompt, placed below the crosshair so the view centre stays clear. */
export function InteractionPrompt() {
  const focus = useGame((s) => s.focus);
  const isTouch = useGame((s) => s.isTouch);
  const { mounted, visible } = useAnimatedPresence(Boolean(focus), { exitMs: 200 });
  const shown = useRetainedValue(focus, mounted);
  if (!mounted || !shown) return null;

  const isPressPrompt = /^Press\s+E\s+to\s+/i.test(shown.prompt);
  const label = isPressPrompt
    ? shown.prompt.replace(/^Press\s+E\s+to\s+/i, "")
    : shown.prompt.replace(/^E\s+[—–-]\s+/, "");
  const text = isTouch ? (isPressPrompt ? `Tap ● to ${label}` : `Tap ● ${label}`) : label;

  return (
    <div className={`absolute top-[62%] left-1/2 -translate-x-1/2 ${pillTransitionClass(visible)}`}>
      <div className="glass flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-[#8a3d68] sm:text-base">
        {isTouch ? (
          <span>{text}</span>
        ) : isPressPrompt ? (
          <span>
            Press <span className="mx-1 rounded-md bg-gradient-to-br from-[#f58bb4] to-[#b88ae8] px-2 py-0.5 text-white">E</span> to {label}
          </span>
        ) : (
          <>
            <span className="rounded-md bg-gradient-to-br from-[#f58bb4] to-[#b88ae8] px-2 py-0.5 text-white">E</span>
            <span>{label}</span>
          </>
        )}
      </div>
    </div>
  );
}
