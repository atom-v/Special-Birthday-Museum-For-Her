import { useMemo } from "react";
import { messageConfig } from "../config/messageConfig.ts";
import { startExperience } from "../game/actions.ts";
import { useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export function WelcomeScreen() {
  const phase = useGame((s) => s.phase);
  const unlocked = useGame((s) => s.unlocked);
  const isTouch = useGame((s) => s.isTouch);
  const { mounted, visible } = useAnimatedPresence(phase === "welcome" && unlocked, { appear: true, exitMs: 360 });
  const hearts = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: (i * 53) % 100,
        size: 14 + ((i * 7) % 22),
        delay: (i * 1.3) % 9,
        dur: 9 + ((i * 3) % 7),
        c: ["#ff8fb7", "#ffb3d1", "#c9aeff", "#ffd1a8"][i % 4],
      })),
    []
  );

  if (!mounted) return null;

  return (
    <div
      className={`absolute inset-0 z-[56] flex flex-col items-center justify-center overflow-hidden px-6 text-center ${backdropTransitionClass(
        visible,
        "duration-300"
      )}`}
      style={{ background: "radial-gradient(ellipse at 50% 35%, #fff4f8 0%, #fbdbe6 45%, #e3d4f7 100%)" }}
    >
      {hearts.map((h, i) => (
        <span
          key={i}
          aria-hidden
          className="pointer-events-none absolute bottom-0"
          style={{ left: `${h.left}%`, fontSize: h.size, color: h.c, animation: `floatUp ${h.dur}s linear ${h.delay}s infinite`, opacity: 0 }}
        >
          ♥
        </span>
      ))}

      <div className={`anim-fade relative z-10 flex max-w-3xl flex-col items-center ${panelTransitionClass(visible, { durationClass: "duration-300" })}`}>
        <div className="mb-4 text-sm tracking-[0.5em] text-[#b0809f] uppercase">✦ Welcome ✦</div>
        <h1 className="shimmer-text font-script text-6xl leading-tight sm:text-7xl md:text-8xl">{messageConfig.museumTitle}</h1>
        <p className="mt-3 font-serif-display text-xl text-[#8a4a6e] italic sm:text-3xl">{messageConfig.welcomeSubtitle}</p>

        <div className="my-8 h-px w-56 bg-gradient-to-r from-transparent via-[#d9b36a] to-transparent" />

        <button onClick={() => void startExperience()} className="btn-primary pulse-ring cursor-pointer px-10 py-4 text-sm sm:text-base">
          ENTER THE MUSEUM
        </button>

        <p className="mt-8 max-w-md text-sm leading-relaxed text-[#8a6a82]">
          {isTouch
            ? "Use the joystick to walk and drag to look around. Headphones recommended."
            : "Walk with W A S D, look with the mouse, press E to interact. Headphones & sound on recommended."}
        </p>
      </div>
    </div>
  );
}
