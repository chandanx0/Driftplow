import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { HudSnapshot } from '../game/types';

type TouchControl = 'left' | 'right' | 'go' | 'rev' | 'drift';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchChange: (input: { forward?: number; steer?: number; drift?: boolean }) => void;
}

export function GameHud({ hud, onToggleMute, onTogglePause, onRestart, onTouchChange }: GameHudProps) {
  const activePointersRef = useRef<Map<number, TouchControl>>(new Map());
  const [pressedControls, setPressedControls] = useState<ReadonlySet<TouchControl>>(() => new Set());

  const syncTouchControls = useCallback(() => {
    const active = new Set<TouchControl>(activePointersRef.current.values());
    setPressedControls(active);
    const left = active.has('left');
    const right = active.has('right');
    const go = active.has('go');
    const rev = active.has('rev');
    const drift = active.has('drift');

    const steer = left === right ? 0 : left ? 1 : -1;
    // Allow independent reversing while steering; REV overrides GO/DRIFT auto-throttle
    const forward = rev ? -1 : go || drift ? 1 : 0;

    onTouchChange({ steer, forward, drift });
  }, [onTouchChange]);

  const handleControlDown = useCallback(
    (control: TouchControl) => (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      activePointersRef.current.set(e.pointerId, control);
      syncTouchControls();
    },
    [syncTouchControls],
  );

  const handleControlUp = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);
      syncTouchControls();
    },
    [syncTouchControls],
  );

  useEffect(() => {
    const pointers = activePointersRef.current;
    return () => {
      pointers.clear();
      onTouchChange({ steer: 0, forward: 0, drift: false });
    };
  }, [onTouchChange]);

  const touchPadVisibility = 'flex [@media(hover:hover)_and_(pointer:fine)_and_(min-width:640px)]:hidden';

  const sec = Math.max(0, Math.ceil(hud.timeRemaining));
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  const timeStr = `${mins}:${String(remSec).padStart(2, '0')}`;
  const lowTime = hud.timeRemaining <= 10;
  const pct = Math.round(hud.clearedPercent);
  const goalReached = hud.clearedPercent >= hud.targetPercent;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row: Editorial archival ivory telemetry clusters matching Variation 21 */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Block progress & clock */}
        <div className="min-w-0 flex-1 max-w-[220px] rounded-[4px] border border-[#1C2321]/16 bg-[#FAF8F5]/95 px-3 py-2.5 text-[#1C2321] shadow-[0_6px_18px_rgba(28,35,33,0.12)] sm:max-w-[260px] sm:min-w-[228px] sm:flex-none sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[9px] font-semibold tracking-[0.12em] text-[#626A66] uppercase sm:text-[10px] sm:tracking-[0.14em]">
              LVL {hud.round}/50 · {hud.worldSize}×{hud.worldSize}m · {hud.difficultyLabel}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between gap-2 tabular-nums sm:gap-4">
            <span
              className={`font-display text-2xl leading-none font-normal tracking-tight sm:text-3xl ${
                lowTime ? 'text-[#FF5A36] italic' : 'text-[#1C2321]'
              }`}
            >
              {timeStr}
            </span>
            <span className={`font-mono text-lg leading-none font-semibold sm:text-2xl ${goalReached ? 'text-[#004E64]' : 'text-[#1C2321]'}`}>
              {pct}%
              <span className="ml-0.5 text-[10px] font-medium text-[#626A66] sm:ml-1 sm:text-xs">/ {hud.targetPercent}%</span>
            </span>
          </div>

          {/* Snow Clear Progress Bar with crisp target tick */}
          <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-[1px] bg-[#1C2321]/10 sm:mt-2.5 sm:h-2">
            <div
              className="h-full origin-left transition-transform duration-100"
              style={{
                width: '100%',
                transform: `scaleX(${Math.min(1, hud.clearedPercent / 100)})`,
                backgroundColor: goalReached ? '#FF5A36' : '#004E64',
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#1C2321]"
              style={{ left: `${hud.targetPercent}%` }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Top-Right: Score / Coins + square utility buttons */}
        <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-start sm:gap-2">
          <div className="flex items-center gap-2.5 rounded-[4px] border border-[#1C2321]/16 bg-[#FAF8F5]/95 px-3 py-2 text-[#1C2321] shadow-[0_6px_18px_rgba(28,35,33,0.12)] tabular-nums sm:gap-4 sm:px-4 sm:py-2.5">
            <div className="text-right">
              <div className="font-mono text-[9px] font-semibold tracking-[0.12em] text-[#626A66] uppercase">Score</div>
              <div className="font-mono text-sm leading-tight font-semibold text-[#1C2321] sm:text-lg">{Math.round(hud.score).toLocaleString()}</div>
            </div>
            <div className="h-6 w-px bg-[#1C2321]/12 sm:h-7" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#1C2321]/30 bg-[#FF5A36]" aria-hidden="true" />
              <div>
                <div className="font-mono text-[9px] font-semibold tracking-[0.12em] text-[#626A66] uppercase">Coins</div>
                <div className="font-mono text-sm leading-tight font-semibold text-[#004E64] sm:text-lg">{Math.round(hud.coins)}</div>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute [M]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#1C2321]/16 bg-[#FAF8F5]/95 text-[#1C2321] shadow-[0_4px_12px_rgba(28,35,33,0.1)] transition-colors hover:border-[#FF5A36] hover:text-[#FF5A36] sm:h-10 sm:w-10"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause [P / Esc]"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#1C2321]/16 bg-[#FAF8F5]/95 text-[#1C2321] shadow-[0_4px_12px_rgba(28,35,33,0.1)] transition-colors hover:border-[#FF5A36] hover:text-[#FF5A36] sm:h-10 sm:w-10"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" fill="currentColor">
                <rect x="6" y="5" width="4.5" height="14" rx="1" />
                <rect x="13.5" y="5" width="4.5" height="14" rx="1" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart block"
              title="Restart [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#1C2321]/16 bg-[#FAF8F5]/95 text-[#1C2321] shadow-[0_4px_12px_rgba(28,35,33,0.1)] transition-colors hover:border-[#FF5A36] hover:text-[#FF5A36] sm:h-10 sm:w-10"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Mobile / Android touch controls (hidden on desktop mouse) + dynamic Drift Combo readout */}
      <div className="flex items-end justify-between gap-2 sm:gap-3">
        {/* Touch-only left steering pad */}
        <div
          className={`pointer-events-auto items-center gap-2 touch-none select-none ${touchPadVisibility}`}
          onContextMenu={(e) => e.preventDefault()}
        >
          <button
            type="button"
            aria-label="Steer left"
            aria-pressed={pressedControls.has('left')}
            onPointerDown={handleControlDown('left')}
            onPointerUp={handleControlUp}
            onPointerCancel={handleControlUp}
            className={`flex h-14 w-13 touch-none select-none items-center justify-center rounded-[4px] border font-mono text-lg font-bold shadow-[0_6px_16px_rgba(28,35,33,0.18)] transition-transform sm:h-15 sm:w-15 ${
              pressedControls.has('left')
                ? 'scale-95 border-[#1C2321] bg-[#1C2321] text-[#FAF8F5]'
                : 'border-[#1C2321]/20 bg-[#FAF8F5]/95 text-[#1C2321]'
            }`}
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Steer right"
            aria-pressed={pressedControls.has('right')}
            onPointerDown={handleControlDown('right')}
            onPointerUp={handleControlUp}
            onPointerCancel={handleControlUp}
            className={`flex h-14 w-13 touch-none select-none items-center justify-center rounded-[4px] border font-mono text-lg font-bold shadow-[0_6px_16px_rgba(28,35,33,0.18)] transition-transform sm:h-15 sm:w-15 ${
              pressedControls.has('right')
                ? 'scale-95 border-[#1C2321] bg-[#1C2321] text-[#FAF8F5]'
                : 'border-[#1C2321]/20 bg-[#FAF8F5]/95 text-[#1C2321]'
            }`}
          >
            ▶
          </button>
        </div>

        {/* Dynamic Clean-Drift Combo Meter + Touch reverse / drift / forward triggers */}
        <div className="ml-auto flex flex-col items-end">
          {(hud.comboMultiplier > 1 || hud.isDrifting) && (
            <div className="mb-2 rounded-[4px] border border-[#FF5A36] bg-[#FAF8F5]/95 px-4 py-2.5 text-right shadow-[0_6px_18px_rgba(28,35,33,0.14)]">
              <div className="flex items-baseline justify-end gap-2 tabular-nums">
                <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#FF5A36] uppercase">
                  {hud.isDrifting ? 'Clean Drift' : 'Combo'}
                </span>
                <span className="font-display text-3xl leading-none font-normal italic text-[#1C2321]">
                  ×{hud.comboMultiplier}
                </span>
              </div>
              {/* Decay timer bar */}
              <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-[1px] bg-[#1C2321]/10">
                <div
                  className="h-full origin-left bg-[#FF5A36] transition-transform duration-75"
                  style={{
                    width: '100%',
                    transform: `scaleX(${hud.comboDecayRatio})`,
                  }}
                />
              </div>
              {/* Tier charge progress */}
              {hud.comboMultiplier < 8 && (
                <div className="mt-1 h-1 w-36 overflow-hidden rounded-[1px] bg-[#1C2321]/8">
                  <div
                    className="h-full origin-left bg-[#004E64] transition-transform duration-75"
                    style={{
                      width: '100%',
                      transform: `scaleX(${hud.comboMeter})`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Touch-only reverse / drift / forward triggers */}
          <div
            className={`pointer-events-auto items-center gap-1.5 touch-none select-none sm:gap-2 ${touchPadVisibility}`}
            onContextMenu={(e) => e.preventDefault()}
          >
            <button
              type="button"
              aria-label="Hold to reverse"
              aria-pressed={pressedControls.has('rev')}
              onPointerDown={handleControlDown('rev')}
              onPointerUp={handleControlUp}
              onPointerCancel={handleControlUp}
              className={`flex h-14 min-w-[54px] touch-none select-none flex-col items-center justify-center rounded-[4px] border px-2.5 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase shadow-[0_6px_16px_rgba(28,35,33,0.18)] transition-transform sm:h-15 sm:min-w-[64px] ${
                pressedControls.has('rev')
                  ? 'scale-95 border-[#004E64] bg-[#004E64] text-[#FAF8F5]'
                  : 'border-[#004E64]/45 bg-[#FAF8F5]/95 text-[#004E64]'
              }`}
            >
              <span className="text-[10px] leading-none" aria-hidden="true">▼</span>
              <span className="mt-0.5 leading-none">Rev</span>
            </button>
            <button
              type="button"
              aria-label="Hold to drift"
              aria-pressed={pressedControls.has('drift')}
              onPointerDown={handleControlDown('drift')}
              onPointerUp={handleControlUp}
              onPointerCancel={handleControlUp}
              className={`flex h-14 touch-none select-none items-center justify-center rounded-[4px] border px-3.5 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase shadow-[0_6px_16px_rgba(28,35,33,0.18)] transition-transform sm:h-15 sm:px-4 sm:text-[11px] ${
                pressedControls.has('drift')
                  ? 'scale-95 border-[#FF5A36] bg-[#e04826] text-white'
                  : 'border-[#FF5A36] bg-[#FF5A36] text-white'
              }`}
            >
              Drift
            </button>
            <button
              type="button"
              aria-label="Hold to drive forward"
              aria-pressed={pressedControls.has('go')}
              onPointerDown={handleControlDown('go')}
              onPointerUp={handleControlUp}
              onPointerCancel={handleControlUp}
              className={`flex h-14 min-w-[54px] touch-none select-none flex-col items-center justify-center rounded-[4px] border px-3 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase shadow-[0_6px_16px_rgba(28,35,33,0.18)] transition-transform sm:h-15 sm:min-w-[64px] sm:text-[11px] ${
                pressedControls.has('go')
                  ? 'scale-95 border-[#1C2321] bg-[#1C2321] text-[#FAF8F5]'
                  : 'border-[#1C2321] bg-[#1C2321]/92 text-[#FAF8F5]'
              }`}
            >
              <span className="text-[10px] leading-none" aria-hidden="true">▲</span>
              <span className="mt-0.5 leading-none">Go</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
