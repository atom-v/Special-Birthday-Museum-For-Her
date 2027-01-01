import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/AudioManager.ts";
import { tryInteract } from "../game/InteractionManager.tsx";
import { input } from "../game/input.ts";
import { useRoomTransition } from "../game/roomTransition.ts";
import { isActive, useGame } from "../game/store.ts";
import { useAnimatedPresence } from "../utils/transitions.ts";

const RADIUS = 56;

/** Mobile controls: virtual joystick (left), drag-to-look (everywhere else), action + run buttons. */
export function TouchControls() {
  const isTouch = useGame((s) => s.isTouch);
  const orientationBlocked = useGame((s) => s.orientationBlocked);
  const phase = useGame((s) => s.phase);
  const overlay = useGame((s) => s.overlay);
  const paused = useGame((s) => s.paused);
  const showSettings = useGame((s) => s.showSettings);
  const started = useGame((s) => s.started);
  const focused = useGame((s) => s.focus !== null);
  const celebrating = useGame((s) => s.celebration === "playing");
  const songLocked = useGame((s) => s.birthdaySongPlaying);
  const moveLocked = celebrating || songLocked;
  const { blocking: transitionBlocking } = useRoomTransition();
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [run, setRun] = useState(false);

  const joyId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });

  const visible =
    isTouch &&
    !orientationBlocked &&
    phase === "playing" &&
    overlay === "none" &&
    !paused &&
    !showSettings &&
    started &&
    !transitionBlocking;
  const { mounted, visible: fadedIn } = useAnimatedPresence(visible, { exitMs: 180 });

  // Reset active touch tracking whenever controls hide or positional movement locks for the birthday song.
  useEffect(() => {
    if (!visible || moveLocked) {
      joyId.current = null;
      input.joyX = 0;
      input.joyY = 0;
      input.run = false;
      setKnob({ x: 0, y: 0 });
      setRun(false);
    }
    if (!visible) {
      lookId.current = null;
    }
  }, [visible, moveLocked]);

  if (!mounted) return null;

  const joyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (moveLocked || joyId.current !== null) return;
    joyId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    joyMove(e);
  };
  const joyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (moveLocked) {
      input.joyX = 0;
      input.joyY = 0;
      return;
    }
    if (e.pointerId !== joyId.current) return;
    let dx = e.clientX - joyCenter.current.x;
    let dy = e.clientY - joyCenter.current.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      dx = (dx / d) * RADIUS;
      dy = (dy / d) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    const nx = dx / RADIUS;
    const ny = -dy / RADIUS;
    const dead = 0.12;
    input.joyX = Math.abs(nx) < dead ? 0 : nx;
    input.joyY = Math.abs(ny) < dead ? 0 : ny;
  };
  const joyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyId.current) return;
    joyId.current = null;
    setKnob({ x: 0, y: 0 });
    input.joyX = 0;
    input.joyY = 0;
  };

  const lookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookId.current !== null) return;
    lookId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastLook.current = { x: e.clientX, y: e.clientY };
  };
  const lookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookId.current) return;
    input.lookDX += e.clientX - lastLook.current.x;
    input.lookDY += e.clientY - lastLook.current.y;
    lastLook.current = { x: e.clientX, y: e.clientY };
  };
  const lookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === lookId.current) lookId.current = null;
  };

  return (
    <div
      className={`absolute inset-0 z-[35] transition-opacity duration-200 ease-out ${
        fadedIn && visible ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
      }`}
      style={{ touchAction: "none" }}
    >
      {/* drag-to-look: covers the screen, sits BELOW the joystick and buttons */}
      <div className="absolute inset-0" style={{ touchAction: "none" }} onPointerDown={lookDown} onPointerMove={lookMove} onPointerUp={lookUp} onPointerCancel={lookUp} />

      {/* joystick */}
      <div
        aria-disabled={moveLocked}
        className={`absolute flex items-center justify-center rounded-full border-2 border-white/70 bg-white/25 backdrop-blur-sm transition-opacity duration-200 ${
          moveLocked ? "pointer-events-none opacity-40" : ""
        }`}
        style={{
          width: RADIUS * 2 + 24,
          height: RADIUS * 2 + 24,
          left: "max(1.25rem, env(safe-area-inset-left))",
          bottom: "max(1.25rem, env(safe-area-inset-bottom))",
          touchAction: "none",
        }}
        onPointerDown={joyDown}
        onPointerMove={joyMove}
        onPointerUp={joyUp}
        onPointerCancel={joyUp}
      >
        <div className="h-14 w-14 rounded-full bg-gradient-to-br from-[#f58bb4] to-[#b88ae8] shadow-lg ring-2 ring-white/80" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>

      {/* action + run */}
      <div
        className="absolute flex flex-col items-center gap-4"
        style={{
          right: "max(1.25rem, env(safe-area-inset-right))",
          bottom: "max(1.25rem, env(safe-area-inset-bottom))",
        }}
      >
        <button
          aria-label="Run"
          disabled={moveLocked}
          className={`flex h-14 w-14 items-center justify-center rounded-full border-2 text-xs font-bold backdrop-blur-sm transition-opacity duration-200 disabled:pointer-events-none disabled:opacity-40 ${run ? "border-white bg-[#d9588f] text-white" : "border-white/70 bg-white/35 text-[#8a3d68]"}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (moveLocked) return;
            audio.playSfx("uiClick");
            input.run = !input.run;
            setRun(input.run);
          }}
        >
          RUN
        </button>
        <button
          aria-label="Interact"
          disabled={moveLocked}
          className={`flex h-24 w-24 items-center justify-center rounded-full border-4 border-white text-3xl font-bold text-white shadow-xl transition-all ${focused && !moveLocked ? "pulse-ring scale-110 bg-gradient-to-br from-[#f58bb4] to-[#b88ae8]" : "bg-[#c9a5c0]/70"}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            if (!moveLocked && isActive()) tryInteract();
          }}
        >
          {focused ? "✦" : "•"}
        </button>
      </div>
    </div>
  );
}
