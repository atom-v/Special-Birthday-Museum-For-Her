import { useRoomTransition } from "../game/roomTransition.ts";

/**
 * Subtle pastel transition veil shared across doorway thresholds, room warps,
 * and the loading-to-museum reveal. Never flashes harsh white or dead black.
 */
export function TransitionVeil() {
  const { opacity, durationMs, mode } = useRoomTransition();
  if (mode === "none" && opacity === 0) return null;

  const isVeil = mode === "veil";
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 ${isVeil ? "z-[54] backdrop-blur-md" : "z-[38]"}`}
      style={{
        opacity,
        transitionProperty: "opacity",
        transitionDuration: `${durationMs}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        background: isVeil
          ? "radial-gradient(ellipse at 50% 40%, #fff4f8 0%, #fbdbe6 50%, #e3d4f7 100%)"
          : "radial-gradient(ellipse at 50% 50%, rgba(255, 244, 248, 0.14) 0%, rgba(246, 214, 230, 0.48) 58%, rgba(217, 198, 247, 0.7) 100%)",
      }}
    />
  );
}
