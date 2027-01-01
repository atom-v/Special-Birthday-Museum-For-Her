import { audio } from "../audio/AudioManager.ts";
import { closeSettings } from "../game/actions.ts";
import { updateSettings, useGame, type Quality } from "../game/store.ts";
import { backdropTransitionClass, panelTransitionClass, useAnimatedPresence } from "../utils/transitions.ts";
import { ControlsGuide } from "./PauseOverlay.tsx";

export function SettingsPanel() {
  const open = useGame((s) => s.showSettings);
  const settings = useGame((s) => s.settings);
  const isTouch = useGame((s) => s.isTouch);
  const { mounted, visible } = useAnimatedPresence(open, { exitMs: 240 });
  if (!mounted) return null;

  const qualities: Quality[] = ["low", "medium", "high"];

  return (
    <div
      className={`absolute inset-0 z-[55] flex items-center justify-center bg-[#5a2a4a]/35 p-4 backdrop-blur-sm ${backdropTransitionClass(
        visible,
        "duration-250"
      )}`}
      onClick={() => visible && closeSettings()}
      role="dialog"
      aria-label="Settings"
    >
      <div
        className={`glass max-h-[90dvh] w-full max-w-md touch-pan-y overflow-y-auto rounded-3xl p-6 ${panelTransitionClass(
          visible,
          { durationClass: "duration-250" }
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-script text-4xl text-[#a34d7c]">Settings</h2>
          <button aria-label="Close settings" className="btn-soft h-9 w-9 cursor-pointer transition-transform duration-150 active:scale-95" onClick={closeSettings}>
            ✕
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm text-[#6a3a5c]">
          <label className="block">
            <div className="mb-1 flex justify-between font-semibold">
              <span>Volume</span>
              <span>{Math.round(settings.volume * 100)}%</span>
            </div>
            <input className="w-full" type="range" min={0} max={1} step={0.01} value={settings.volume} onChange={(e) => updateSettings({ volume: Number(e.target.value), muted: false })} />
          </label>

          <label className="flex cursor-pointer items-center justify-between font-semibold">
            <span>Mute sound</span>
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={settings.muted}
              onChange={(e) => {
                const nextMuted = e.target.checked;
                if (!nextMuted) audio.setMuted(false);
                audio.playSfx("uiClick");
                updateSettings({ muted: nextMuted });
              }}
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between font-semibold">
            <span>
              Gentle head-bob
              <span className="block text-xs font-normal text-[#9a7a92]">Turn off to reduce motion</span>
            </span>
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={settings.headBob}
              onChange={(e) => {
                audio.playSfx("uiClick");
                updateSettings({ headBob: e.target.checked });
              }}
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between font-semibold">
              <span>Look sensitivity</span>
              <span>{settings.sensitivity.toFixed(1)}×</span>
            </div>
            <input className="w-full" type="range" min={0.4} max={2.5} step={0.1} value={settings.sensitivity} onChange={(e) => updateSettings({ sensitivity: Number(e.target.value) })} />
          </label>

          <div>
            <div className="mb-2 font-semibold">Graphics quality</div>
            <div className="grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q}
                  aria-pressed={settings.quality === q}
                  onClick={() => {
                    audio.playSfx("uiClick");
                    updateSettings({ quality: q });
                  }}
                  className={`cursor-pointer rounded-full px-3 py-2 text-xs font-semibold capitalize ${settings.quality === q ? "btn-primary !tracking-wider" : "btn-soft"}`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-[#d9b36a]/40 pt-4">
          <div className="text-center font-serif-display text-lg font-semibold text-[#8a3d68]">Controls</div>
          <ControlsGuide touch={isTouch} />
        </div>

        <button className="btn-primary mt-6 w-full cursor-pointer py-3 text-xs" onClick={closeSettings}>
          DONE
        </button>
      </div>
    </div>
  );
}
