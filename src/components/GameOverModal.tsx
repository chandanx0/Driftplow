import type { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}

export function GameOverModal({ hud, onRetry, onTitle }: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1C2321]/58 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="w-full max-w-sm rounded-[4px] border border-[#1C2321]/18 bg-[#FAF8F5] p-6 text-center text-[#1C2321] shadow-[0_24px_60px_rgba(28,35,33,0.28)]"
      >
        <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#FF5A36] uppercase">
          Time Up · Level {hud.round} · {hud.worldSize}×{hud.worldSize}m · {hud.difficultyLabel}
        </p>
        <h2 id="gameover-title" className="font-display mt-1 text-4xl font-normal tracking-tight text-[#1C2321]">
          Shift Over
        </h2>

        <div className="mt-5 grid grid-cols-3 gap-2.5 border-y border-[#1C2321]/12 py-4 tabular-nums">
          <div className="rounded-[3px] border border-[#1C2321]/10 bg-[#F5F2EB] px-2 py-2.5">
            <div className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase">Cleared</div>
            <div className="font-mono mt-0.5 text-lg font-semibold text-[#1C2321]">{Math.round(hud.clearedPercent)}%</div>
          </div>
          <div className="rounded-[3px] border border-[#1C2321]/10 bg-[#F5F2EB] px-2 py-2.5">
            <div className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase">Target</div>
            <div className="font-mono mt-0.5 text-lg font-semibold text-[#FF5A36]">{hud.targetPercent}%</div>
          </div>
          <div className="rounded-[3px] border border-[#1C2321]/10 bg-[#F5F2EB] px-2 py-2.5">
            <div className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase">Best</div>
            <div className="font-mono mt-0.5 text-lg font-semibold text-[#004E64]">{hud.bestScore.toLocaleString()}</div>
          </div>
        </div>

        <p className="font-mono mt-3 text-[11px] font-medium tracking-[0.08em] text-[#626A66] uppercase tabular-nums">
          Final Score: <span className="font-semibold text-[#1C2321]">{Math.round(hud.score).toLocaleString()}</span>
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full cursor-pointer rounded-[4px] border border-[#1C2321] bg-[#1C2321] px-5 py-3 font-mono text-xs font-semibold tracking-[0.14em] text-[#FAF8F5] uppercase transition-colors hover:border-[#FF5A36] hover:bg-[#FF5A36]"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full cursor-pointer rounded-[4px] px-5 py-2 font-mono text-[11px] font-medium tracking-[0.12em] text-[#626A66] uppercase transition-colors hover:text-[#1C2321]"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
