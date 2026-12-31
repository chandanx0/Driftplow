interface PauseModalProps {
  round: number;
  blockName: string;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ round, blockName, onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#1C2321]/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-xs rounded-[4px] border border-[#1C2321]/18 bg-[#FAF8F5] p-6 text-center text-[#1C2321] shadow-[0_24px_60px_rgba(28,35,33,0.28)]"
      >
        <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#626A66] uppercase">
          Block {round} · {blockName}
        </p>
        <h2 id="pause-title" className="font-display mt-1 text-4xl font-normal tracking-tight text-[#1C2321]">
          Paused
        </h2>

        <div className="mt-5 flex flex-col gap-2.5 border-t border-[#1C2321]/12 pt-5">
          <button
            type="button"
            onClick={onResume}
            className="w-full cursor-pointer rounded-[4px] border border-[#1C2321] bg-[#1C2321] px-5 py-3 font-mono text-xs font-semibold tracking-[0.14em] text-[#FAF8F5] uppercase transition-colors hover:border-[#FF5A36] hover:bg-[#FF5A36]"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full cursor-pointer rounded-[4px] border border-[#1C2321]/18 bg-[#F5F2EB] px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#1C2321] uppercase transition-colors hover:border-[#004E64] hover:bg-white"
          >
            New Random Layout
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
