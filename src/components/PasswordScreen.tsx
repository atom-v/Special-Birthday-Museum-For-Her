import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/AudioManager.ts";
import { messageConfig } from "../config/messageConfig.ts";
import { MUSEUM_PASSCODE, unlockMuseum, useGame } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";

export const PASSCODE_LENGTH = MUSEUM_PASSCODE.length;

export type KeypadStatus = "idle" | "error" | "unlocked";

export interface KeypadStepResult {
  code: string;
  outcome: "pending" | "valid" | "invalid";
}

/** Pure transition helper for keypad input and automatic 4-digit passcode validation. */
export function applyPasscodeKey(currentCode: string, key: string): KeypadStepResult {
  if (key === "clear") {
    return { code: "", outcome: "pending" };
  }
  if (key === "back") {
    return { code: currentCode.slice(0, -1), outcome: "pending" };
  }
  if (!/^\d$/.test(key) || currentCode.length >= PASSCODE_LENGTH) {
    return { code: currentCode, outcome: "pending" };
  }
  const next = currentCode + key;
  if (next.length < PASSCODE_LENGTH) {
    return { code: next, outcome: "pending" };
  }
  return {
    code: next,
    outcome: next === MUSEUM_PASSCODE ? "valid" : "invalid",
  };
}

interface KeypadCell {
  key: string;
  kind: "pink" | "lavender" | "clear" | "back";
  label: string;
}

const KEYPAD_CELLS: readonly KeypadCell[] = [
  { key: "1", kind: "pink", label: "Digit 1" },
  { key: "2", kind: "lavender", label: "Digit 2" },
  { key: "3", kind: "pink", label: "Digit 3" },
  { key: "4", kind: "lavender", label: "Digit 4" },
  { key: "5", kind: "pink", label: "Digit 5" },
  { key: "6", kind: "lavender", label: "Digit 6" },
  { key: "7", kind: "pink", label: "Digit 7" },
  { key: "8", kind: "lavender", label: "Digit 8" },
  { key: "9", kind: "pink", label: "Digit 9" },
  { key: "clear", kind: "clear", label: "Clear passcode" },
  { key: "0", kind: "lavender", label: "Digit 0" },
  { key: "back", kind: "back", label: "Backspace" },
];

function ClearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function BackspaceIcon() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 6H9.2a1.5 1.5 0 0 0-1.1.5L3 12l5.1 5.5a1.5 1.5 0 0 0 1.1.5H21a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 21 6Z" />
      <path d="M17.2 9.8 12.8 14.2" />
      <path d="m12.8 9.8 4.4 4.4" />
    </svg>
  );
}

export function PasswordScreen() {
  const phase = useGame((s) => s.phase);
  const unlocked = useGame((s) => s.unlocked);
  const orientationBlocked = useGame((s) => s.orientationBlocked);
  const shouldShow = phase === "welcome" && !unlocked;
  const { mounted, visible } = useAnimatedPresence(shouldShow, { appear: false, exitMs: 360 });

  const [code, setCode] = useState("");
  const [status, setStatus] = useState<KeypadStatus>("idle");
  const [errorKey, setErrorKey] = useState(0);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const hearts = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        left: (i * 61) % 100,
        size: 13 + ((i * 7) % 18),
        delay: (i * 1.4) % 9,
        dur: 10 + ((i * 3) % 6),
        c: ["#ff8fb7", "#ffb3d1", "#c9aeff", "#ffd1a8"][i % 4],
      })),
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const flashPress = useCallback((k: string) => {
    setPressedKey(k);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setPressedKey(null), 130);
  }, []);

  const handleKey = useCallback(
    (key: string) => {
      if (!shouldShow || orientationBlocked || status !== "idle") return;
      if ((key === "back" || key === "clear") && code.length === 0) return;

      flashPress(key);
      const next = applyPasscodeKey(code, key);
      setCode(next.code);

      if (next.outcome === "valid") {
        audio.playSfx("keypadSuccess");
        setStatus("unlocked");
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          unlockMuseum();
        }, 220);
      } else if (next.outcome === "invalid") {
        audio.playSfx("keypadError");
        setStatus("error");
        setErrorKey((n) => n + 1);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          setCode("");
          setStatus("idle");
        }, 540);
      } else if (key === "back" || key === "clear") {
        audio.playSfx("keypadAction");
      } else if (/^\d$/.test(key)) {
        audio.playSfx("keypadDigit", { variant: Number(key) });
      }
    },
    [code, flashPress, orientationBlocked, shouldShow, status]
  );

  // Allow desktop hardware number keys without rendering an <input> (never opens mobile keyboard).
  useEffect(() => {
    if (!shouldShow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (orientationBlocked || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleKey(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKey("back");
      } else if (e.key === "Escape" || e.key === "Delete") {
        e.preventDefault();
        handleKey("clear");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey, orientationBlocked, shouldShow]);

  if (!mounted) return null;

  return (
    <div
      className={`absolute inset-0 z-[58] flex items-center justify-center overflow-hidden px-4 py-3 text-center select-none ${backdropTransitionClass(
        visible,
        "duration-300"
      )}`}
      style={{ background: "radial-gradient(ellipse at 50% 35%, #fff4f8 0%, #fbdbe6 45%, #e3d4f7 100%)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="museum-passcode-title"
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

      <div
        className={`glass anim-fade relative z-10 flex w-full max-w-[332px] flex-col items-center rounded-[28px] px-6 py-5 shadow-2xl sm:max-w-[366px] sm:px-8 sm:py-7 [@media(max-height:500px)]:max-w-[300px] [@media(max-height:500px)]:px-5 [@media(max-height:500px)]:py-3 ${panelTransitionClass(
          visible,
          { durationClass: "duration-300" }
        )}`}
      >
        <span className="text-[10px] font-semibold tracking-[0.38em] text-[#a97898] uppercase [@media(max-height:500px)]:hidden">
          ✦ Private Access ✦
        </span>

        <h1
          id="museum-passcode-title"
          className="shimmer-text mt-1 font-script text-4xl leading-tight sm:text-[42px] [@media(max-height:500px)]:mt-0 [@media(max-height:500px)]:text-3xl"
        >
          {messageConfig.museumTitle}
        </h1>

        <p className="mt-0.5 font-serif-display text-sm text-[#854c6f] italic sm:text-base [@media(max-height:500px)]:text-xs">
          Enter the 4-digit demo passcode (1234) to unlock
        </p>

        {/* Four circular hidden passcode indicators */}
        <div
          key={errorKey}
          className={`mt-4 mb-1.5 flex items-center justify-center gap-3.5 sm:mt-5 sm:gap-4 [@media(max-height:500px)]:mt-2.5 [@media(max-height:500px)]:mb-1 ${
            status === "error" ? "keypad-shake" : ""
          }`}
          aria-label={`Passcode progress: ${code.length} of ${PASSCODE_LENGTH} digits entered`}
        >
          {Array.from({ length: PASSCODE_LENGTH }, (_, idx) => {
            const filled = idx < code.length;
            const dotClass =
              status === "error"
                ? "scale-105 border-[#cf5b7b] bg-[#e57c98] shadow-[0_0_10px_rgba(207,91,123,0.45)]"
                : status === "unlocked"
                  ? "scale-120 border-[#d9b36a] bg-gradient-to-br from-[#f6a6c7] via-[#d9b36a] to-[#c4a2f1] shadow-[0_0_14px_rgba(217,179,106,0.65)]"
                  : filled
                    ? "scale-110 border-[#d9b36a] bg-gradient-to-br from-[#f387b2] to-[#b785e7] shadow-[0_0_10px_rgba(200,110,165,0.42)]"
                    : "border-[#d9b36a]/75 bg-white/65 shadow-inner";
            return (
              <span
                key={idx}
                aria-hidden
                className={`h-3.5 w-3.5 rounded-full border-[1.5px] transition-all duration-150 sm:h-4 sm:w-4 ${dotClass}`}
              />
            );
          })}
        </div>

        {/* Fixed-height feedback line prevents keypad shifting on validation error */}
        <div className="mb-3 flex min-h-[18px] items-center justify-center [@media(max-height:500px)]:mb-2 [@media(max-height:500px)]:min-h-[15px]" role="status" aria-live="polite">
          {status === "error" ? (
            <span className="text-xs font-medium text-[#b83f67]">Incorrect passcode — try again</span>
          ) : status === "unlocked" ? (
            <span className="text-xs font-medium text-[#95567b]">Welcome inside…</span>
          ) : (
            <span className="text-[11px] text-[#a37d97]/75">&nbsp;</span>
          )}
        </div>

        {/* 3-column circular numeric keypad */}
        <div className="grid grid-cols-3 justify-items-center gap-3 sm:gap-3.5 [@media(max-height:500px)]:gap-2">
          {KEYPAD_CELLS.map((cell) => {
            const isAction = cell.kind === "clear" || cell.kind === "back";
            const toneClass =
              cell.kind === "pink"
                ? "keypad-btn-pink text-[#7c355c]"
                : cell.kind === "lavender"
                  ? "keypad-btn-lavender text-[#6a3a7a]"
                  : "keypad-btn-action text-[#8c4b6e]";
            const isEmptyAction = isAction && code.length === 0;
            const isPressed = pressedKey === cell.key;

            return (
              <button
                key={cell.key}
                type="button"
                aria-label={cell.label}
                title={cell.label}
                disabled={status !== "idle" || (isEmptyAction && status === "idle")}
                onClick={() => handleKey(cell.key)}
                className={`keypad-btn inline-flex cursor-pointer items-center justify-center leading-none font-semibold tabular-nums transition focus-visible:ring-2 focus-visible:ring-[#d9b36a] focus-visible:outline-none disabled:cursor-default ${toneClass} ${
                  isEmptyAction ? "opacity-55" : "opacity-100"
                } ${isPressed ? "keypad-btn-pressed" : ""}`}
              >
                {cell.kind === "clear" ? (
                  <ClearIcon />
                ) : cell.kind === "back" ? (
                  <BackspaceIcon />
                ) : (
                  <span className="text-xl leading-none tracking-tight sm:text-[22px] [@media(max-height:500px)]:text-lg">
                    {cell.key}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
