import type { HudSnapshot, UpgradeKey } from '../game/types';
import { getUpgradeCost, UPGRADE_DEFINITIONS } from '../game/upgrades';

interface WorkshopModalProps {
  hud: HudSnapshot;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onNextBlock: () => void;
}

export function WorkshopModal({ hud, onBuyUpgrade, onNextBlock }: WorkshopModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1C2321]/58 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="workshop-title"
        className="w-full max-w-xl rounded-[4px] border border-[#1C2321]/18 bg-[#FAF8F5] p-6 text-[#1C2321] shadow-[0_24px_60px_rgba(28,35,33,0.28)] sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1C2321]/12 pb-4">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#FF5A36] uppercase">
              Level {hud.round} Cleared · {hud.worldSize}×{hud.worldSize}m · {hud.difficultyLabel}
            </p>
            <h2 id="workshop-title" className="font-display mt-0.5 text-4xl font-normal leading-tight tracking-tight text-[#1C2321]">
              {hud.blockName}
            </h2>
          </div>
          <div className="text-right tabular-nums">
            <div className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#626A66] uppercase">Coins</div>
            <div className="font-mono text-2xl font-semibold text-[#004E64]">{Math.round(hud.coins)}</div>
          </div>
        </div>

        {/* Summary stats row */}
        <div className="mt-4 grid grid-cols-3 gap-3 tabular-nums">
          <div className="rounded-[3px] border border-[#1C2321]/10 bg-[#F5F2EB] px-3.5 py-2.5">
            <div className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase">Cleared</div>
            <div className="font-mono mt-0.5 text-xl font-semibold text-[#1C2321]">{Math.round(hud.clearedPercent)}%</div>
          </div>
          <div className="rounded-[3px] border border-[#1C2321]/10 bg-[#F5F2EB] px-3.5 py-2.5">
            <div className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase">Peak Drift</div>
            <div className="font-mono mt-0.5 text-xl font-semibold text-[#FF5A36]">×{hud.peakMultiplier ?? 1}</div>
          </div>
          <div className="rounded-[3px] border border-[#1C2321]/10 bg-[#F5F2EB] px-3.5 py-2.5">
            <div className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase">Round Bonus</div>
            <div className="font-mono mt-0.5 text-xl font-semibold text-[#004E64]">+{(hud.timeBonus ?? 0) + (hud.extraPercentBonus ?? 0)}</div>
          </div>
        </div>

        {/* Plow Upgrades Workshop */}
        <div className="mt-5">
          <h3 className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#626A66] uppercase">
            § Garage Upgrades
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {UPGRADE_DEFINITIONS.map((def) => {
              const level = hud.upgrades[def.key];
              const cost = getUpgradeCost(def.key, level);
              const isMax = cost === null;
              const canAfford = cost !== null && hud.coins >= cost;
              return (
                <button
                  key={def.key}
                  type="button"
                  disabled={isMax || !canAfford}
                  onClick={() => onBuyUpgrade(def.key)}
                  className={`flex flex-col justify-between rounded-[4px] border p-3.5 text-left transition-colors ${
                    isMax
                      ? 'border-[#1C2321]/10 bg-[#F5F2EB]/70 opacity-70'
                      : canAfford
                        ? 'cursor-pointer border-[#1C2321]/20 bg-white hover:border-[#FF5A36] hover:bg-[#FFFBF9]'
                        : 'cursor-not-allowed border-[#1C2321]/10 bg-[#F5F2EB] opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1C2321]">{def.label}</span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#004E64]">
                      {isMax ? 'MAX' : `${cost} c`}
                    </span>
                  </div>
                  <span className="font-mono mt-1 text-[10px] tracking-[0.06em] text-[#626A66] uppercase">{def.effectLabel}</span>
                  <div className="mt-2.5 flex gap-1.5" aria-label={`Level ${level} of ${def.maxLevel}`}>
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 flex-1 rounded-[1px] ${
                          i < level ? 'bg-[#FF5A36]' : 'bg-[#1C2321]/12'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#1C2321]/12 pt-4">
          <span className="font-mono text-xs font-semibold tracking-[0.08em] text-[#626A66] uppercase tabular-nums">
            Score {Math.round(hud.score).toLocaleString()}
          </span>
          <button
            type="button"
            data-start="true"
            onClick={onNextBlock}
            className="inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[4px] border border-[#1C2321] bg-[#1C2321] px-6 py-3 font-mono text-xs font-semibold tracking-[0.12em] text-[#FAF8F5] uppercase transition-colors hover:border-[#FF5A36] hover:bg-[#FF5A36]"
          >
            <span>Start Block {hud.round + 1}</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
