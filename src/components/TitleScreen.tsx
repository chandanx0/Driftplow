import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { getDifficultyTier, MAX_CAMPAIGN_LEVELS } from '../game/levels';

interface TitleScreenProps {
  bestScore: number;
  bestRound: number;
  onStartLevel: (level: number) => void;
  canvasMountRef: RefObject<HTMLDivElement | null>;
}

const LEVELS_PER_PAGE = 5;

export function TitleScreen({
  bestScore,
  bestRound,
  onStartLevel,
  canvasMountRef,
}: TitleScreenProps) {
  const maxUnlocked = Math.max(1, bestRound);
  const totalPages = Math.ceil(MAX_CAMPAIGN_LEVELS / LEVELS_PER_PAGE);
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [page, setPage] = useState(0);
  const slotRef = useRef<HTMLDivElement | null>(null);

  const safeSelected = Math.min(selectedLevel, maxUnlocked);
  const pageStart = page * LEVELS_PER_PAGE + 1;
  const pageEnd = Math.min(MAX_CAMPAIGN_LEVELS, pageStart + LEVELS_PER_PAGE - 1);

  // Align the single persistent Three.js canvas cleanly inside the framed viewport slot on Title
  useEffect(() => {
    const slot = slotRef.current;
    const mount = canvasMountRef.current;
    if (!slot || !mount) return;

    const syncMountToSlot = () => {
      const r = slot.getBoundingClientRect();
      mount.style.position = 'fixed';
      mount.style.top = `${r.top}px`;
      mount.style.left = `${r.left}px`;
      mount.style.width = `${Math.max(1, r.width)}px`;
      mount.style.height = `${Math.max(1, r.height)}px`;
      mount.style.borderRadius = '4px';
      mount.style.overflow = 'hidden';
      mount.style.zIndex = '5';
      mount.style.pointerEvents = 'none';
    };

    syncMountToSlot();
    const ro = new ResizeObserver(syncMountToSlot);
    ro.observe(slot);
    const scroller = slot.closest('[data-title-scroll]');
    scroller?.addEventListener('scroll', syncMountToSlot, { passive: true });
    window.addEventListener('resize', syncMountToSlot);

    return () => {
      ro.disconnect();
      scroller?.removeEventListener('scroll', syncMountToSlot);
      window.removeEventListener('resize', syncMountToSlot);
      // Restore full-bleed gameplay viewport when leaving Title
      mount.style.position = 'fixed';
      mount.style.top = '0px';
      mount.style.left = '0px';
      mount.style.width = '100%';
      mount.style.height = '100%';
      mount.style.borderRadius = '0px';
      mount.style.overflow = 'hidden';
      mount.style.zIndex = '0';
      mount.style.pointerEvents = 'auto';
    };
  }, [canvasMountRef]);

  return (
    <div
      data-title-scroll="true"
      className="fixed inset-0 z-10 overflow-x-hidden overflow-y-auto bg-transparent text-[#1C2321] lg:overflow-hidden"
    >
      <div className="mx-auto grid min-h-full max-w-[1440px] grid-rows-[auto_1fr_auto] px-5 py-5 sm:px-9 sm:py-6 lg:h-full lg:px-14 lg:py-8">
        {/* Minimalist Technical Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C2321]/12 pb-3.5 sm:pb-4">
          <div className="flex items-center gap-3 font-mono text-[10px] font-medium tracking-[0.14em] text-[#626A66] uppercase sm:gap-4 sm:text-[11px]">
            <span className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#FF5A36]" aria-hidden="true" />
            <span>Clearance Run #{String(safeSelected).padStart(2, '0')}</span>
            <span className="hidden opacity-30 sm:inline">/</span>
            <span className="hidden sm:inline">District 07</span>
            <span className="hidden opacity-30 md:inline">/</span>
            <span className="hidden md:inline">Drift Protocol Active</span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-[#1C2321]/12 bg-[#FAF8F5] px-3.5 py-1 font-mono text-[10px] font-medium tracking-[0.08em] text-[#1C2321] uppercase tabular-nums sm:gap-2.5 sm:px-4 sm:py-1.5 sm:text-[11px]">
            <span className="font-semibold text-[#004E64]">Best Record</span>
            <span>{bestScore.toLocaleString()}</span>
            <span className="font-semibold text-[#004E64]">·</span>
            <span>Level {bestRound}</span>
          </div>
        </header>

        {/* Main Split Editorial Stage */}
        <main className="grid grid-cols-1 items-center gap-7 py-6 lg:grid-cols-[1fr_minmax(380px,460px)] lg:gap-12 lg:py-5 xl:grid-cols-[1fr_520px] xl:gap-16">
          {/* Editorial Left Column */}
          <div className="order-2 flex max-w-[600px] flex-col gap-5 lg:order-1 lg:gap-6">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#FF5A36] uppercase sm:text-[11px]">
                <span className="text-[#1C2321]/60">§ 01</span>
                <span>Cozy Isometric Simulation</span>
              </div>
              <h1 className="font-display text-[3.4rem] leading-[0.92] font-normal tracking-[-0.04em] text-[#1C2321] sm:text-[4.6rem] xl:text-[5.5rem]">
                Driftplow
                <span className="mt-1 block font-display text-[2.3rem] leading-[0.98] font-normal italic tracking-[-0.02em] text-[#004E64] sm:text-[3.1rem] xl:text-[3.65rem]">
                  Snow &amp; Drift Co.
                </span>
              </h1>
            </div>

            <p className="max-w-[500px] border-t border-[#1C2321]/12 pt-3 text-sm leading-[1.6] text-[#626A66] sm:text-[15px] lg:text-base">
              Clear cozy snow-covered town blocks against the clock, chain clean-drift combo multipliers, and upgrade your plow between rounds.
            </p>

            {/* Primary CTA + Level Selector Panel */}
            <div className="flex flex-col gap-4 pt-1 lg:gap-5">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <button
                  type="button"
                  data-start="true"
                  onClick={() => onStartLevel(safeSelected)}
                  className="inline-flex cursor-pointer items-center gap-3.5 rounded-[4px] border border-[#1C2321] bg-[#1C2321] px-7 py-3.5 font-mono text-xs font-semibold tracking-[0.12em] text-[#FAF8F5] uppercase transition-colors hover:border-[#FF5A36] hover:bg-[#FF5A36] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A36] sm:px-8 sm:py-4 sm:text-[13px]"
                >
                  <span>{safeSelected === 1 ? 'Start Shift' : `Start Level ${safeSelected}`}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
                <div className="flex flex-col gap-0.5 border-l border-[#1C2321]/12 pl-4 sm:pl-5">
                  <span className="font-mono text-[9px] font-medium tracking-[0.14em] text-[#626A66] uppercase sm:text-[10px]">
                    Seasonal High
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#1C2321] tabular-nums sm:text-sm">
                    Best {bestScore.toLocaleString()} · Level {bestRound}
                  </span>
                </div>
              </div>

              {/* Refined Paged Level Selector Panel (Levels 1-50, sequentially unlocked) */}
              <div
                className="flex max-w-[520px] flex-col gap-3 rounded-[4px] border border-[#1C2321]/12 bg-[#FAF8F5] px-5 py-4 sm:px-6 sm:py-5"
                role="group"
                aria-label="Select starting level"
              >
                <div className="flex items-baseline justify-between font-mono text-[10px] tracking-[0.14em] text-[#626A66] uppercase sm:text-[11px]">
                  <span>Select Starting Level</span>
                  <span className="font-semibold text-[#1C2321] tabular-nums">
                    Range {pageStart}–{pageEnd} / {MAX_CAMPAIGN_LEVELS}
                  </span>
                </div>

                <div className="grid grid-cols-[36px_repeat(5,1fr)_36px] gap-1.5 sm:grid-cols-[40px_repeat(5,1fr)_40px] sm:gap-2">
                  <button
                    type="button"
                    disabled={page === 0}
                    aria-label="Previous levels"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className={`flex h-10 items-center justify-center rounded-[3px] border font-mono text-sm transition-colors sm:h-11 ${
                      page === 0
                        ? 'cursor-not-allowed border-[#1C2321]/8 text-[#1C2321]/25'
                        : 'cursor-pointer border-[#1C2321]/14 text-[#1C2321] hover:border-[#1C2321] hover:bg-white'
                    }`}
                  >
                    ‹
                  </button>

                  {Array.from({ length: pageEnd - pageStart + 1 }).map((_, idx) => {
                    const lvl = pageStart + idx;
                    const unlocked = lvl <= maxUnlocked;
                    const active = safeSelected === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled={!unlocked}
                        aria-disabled={!unlocked}
                        aria-pressed={active}
                        aria-label={
                          unlocked
                            ? `Level ${lvl}, ${getDifficultyTier(lvl)} difficulty`
                            : `Level ${lvl}, locked. Clear Level ${lvl - 1} to unlock`
                        }
                        title={unlocked ? `Level ${lvl} · ${getDifficultyTier(lvl)}` : `Clear Level ${lvl - 1} to unlock`}
                        onClick={() => {
                          if (!unlocked) return;
                          setSelectedLevel(lvl);
                        }}
                        className={`flex h-10 items-center justify-center rounded-[3px] border font-mono text-xs font-semibold tabular-nums transition-colors sm:h-11 sm:text-[13px] ${
                          !unlocked
                            ? 'cursor-not-allowed border-[#1C2321]/8 bg-transparent text-[#1C2321]/26'
                            : active
                              ? 'cursor-pointer border-[#FF5A36] bg-[#FF5A36] text-white'
                              : 'cursor-pointer border-[#1C2321]/14 bg-transparent text-[#1C2321] hover:border-[#004E64] hover:bg-white'
                        }`}
                      >
                        {unlocked ? (
                          lvl
                        ) : (
                          <>
                            <svg
                              viewBox="0 0 16 16"
                              width="13"
                              height="13"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
                              <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
                            </svg>
                            <span className="sr-only">{lvl}</span>
                          </>
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={page >= totalPages - 1}
                    aria-label="Next levels"
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className={`flex h-10 items-center justify-center rounded-[3px] border font-mono text-sm transition-colors sm:h-11 ${
                      page >= totalPages - 1
                        ? 'cursor-not-allowed border-[#1C2321]/8 text-[#1C2321]/25'
                        : 'cursor-pointer border-[#1C2321]/14 text-[#1C2321] hover:border-[#1C2321] hover:bg-white'
                    }`}
                  >
                    ›
                  </button>
                </div>

                <p className="font-mono text-[10px] tracking-[0.08em] text-[#626A66] sm:text-[11px]">
                  Level {safeSelected}/{MAX_CAMPAIGN_LEVELS} · {getDifficultyTier(safeSelected)} ·{' '}
                  {maxUnlocked > MAX_CAMPAIGN_LEVELS
                    ? 'All 50 levels unlocked'
                    : `Clear Level ${maxUnlocked} to unlock Level ${maxUnlocked + 1}`}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Live 3D Isometric Showcase Frame */}
          <div className="order-1 flex flex-col gap-2.5 lg:order-2">
            <div
              ref={slotRef}
              className="relative aspect-[4/3] w-full rounded-[4px] border border-[#1C2321]/14 bg-transparent lg:aspect-square"
            >
              {/* Paints warm archival #F5F2EB paper everywhere outside the live 3D viewport window */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -z-10 rounded-[4px]"
                style={{ boxShadow: '0 0 0 9999px #F5F2EB' }}
              />
              <div
                className="pointer-events-none absolute top-4 left-4 z-20 rounded-[2px] border border-[#1C2321]/14 bg-[#FAF8F5]/95 px-2.5 py-1 font-mono text-[9px] font-semibold tracking-[0.16em] text-[#1C2321] uppercase sm:top-5 sm:left-5 sm:text-[10px]"
              >
                Isometric Cam / #{String(safeSelected).padStart(2, '0')}
              </div>
            </div>
            <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.12em] text-[#626A66] uppercase sm:text-[10px]">
              <span>Simulation Buffer / Active</span>
              <span>1:1 Isometric Live Feed</span>
            </div>
          </div>
        </main>

        {/* Minimal Footer Controls Bar */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#1C2321]/12 pt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:gap-x-7">
            <div className="flex items-center gap-1.5">
              <span className="rounded-[3px] border border-[#1C2321]/14 bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1C2321] sm:text-[10px]">WASD</span>
              <span className="rounded-[3px] border border-[#1C2321]/14 bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1C2321] sm:text-[10px]">ARROWS</span>
              <span className="ml-1 font-mono text-[10px] tracking-[0.08em] text-[#626A66] uppercase">Drive</span>
            </div>
            <div className="hidden h-3.5 w-px bg-[#1C2321]/12 sm:block" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="rounded-[3px] border border-[#1C2321]/14 bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1C2321] sm:text-[10px]">SPACE</span>
              <span className="rounded-[3px] border border-[#1C2321]/14 bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1C2321] sm:text-[10px]">SHIFT</span>
              <span className="ml-1 font-mono text-[10px] tracking-[0.08em] text-[#626A66] uppercase">Drift</span>
            </div>
            <div className="hidden h-3.5 w-px bg-[#1C2321]/12 sm:block" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="rounded-[3px] border border-[#1C2321]/14 bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1C2321] sm:text-[10px]">ESC</span>
              <span className="ml-1 font-mono text-[10px] tracking-[0.08em] text-[#626A66] uppercase">Pause</span>
            </div>
            <div className="hidden h-3.5 w-px bg-[#1C2321]/12 sm:block" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="rounded-[3px] border border-[#1C2321]/14 bg-[#FAF8F5] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1C2321] sm:text-[10px]">M</span>
              <span className="ml-1 font-mono text-[10px] tracking-[0.08em] text-[#626A66] uppercase">Sound</span>
            </div>
          </div>

          <div className="hidden text-right font-mono text-[10px] leading-[1.5] tracking-[0.14em] text-[#1C2321] uppercase md:block">
            <div>Driftplow // Cozy Simulator</div>
            <div className="opacity-50">Municipal Winter Bureau</div>
          </div>
        </footer>
      </div>
    </div>
  );
}
