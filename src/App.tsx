import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { WorkshopModal } from './components/WorkshopModal';
import { DriftplowEngine } from './game/engine';
import type { HudSnapshot, UpgradeKey } from './game/types';
import { DEFAULT_UPGRADES } from './game/upgrades';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  round: 1,
  blockName: 'Harbor Square',
  worldSize: 36,
  difficultyLabel: 'Cozy',
  timeRemaining: 72,
  duration: 72,
  clearedPercent: 0,
  targetPercent: 68,
  score: 0,
  bestScore: 0,
  bestRound: 1,
  coins: 0,
  roundCoins: 0,
  comboMultiplier: 1,
  comboDecayRatio: 0,
  comboMeter: 0,
  isDrifting: false,
  speedRatio: 0,
  muted: false,
  upgrades: { ...DEFAULT_UPGRADES },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DriftplowEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new DriftplowEngine(el, (snapshot) => {
      setHud(snapshot);
    }, autostart);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartLevel = useCallback((level: number) => engineRef.current?.startAtLevel(level), []);
  const handleNextBlock = useCallback(() => engineRef.current?.startNextBlock(), []);
  const handleRestart = useCallback(() => engineRef.current?.restartCurrentBlock(), []);
  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleTitle = useCallback(() => engineRef.current?.returnToTitle(), []);
  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    engineRef.current?.buyUpgrade(key);
  }, []);
  const handleTouchChange = useCallback((input: { forward?: number; steer?: number; drift?: boolean }) => {
    engineRef.current?.setTouchInput(input);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#F5F2EB]">
      {/* Isolated WebGL canvas container — never re-mounted on React HUD updates */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="fixed inset-0 h-full w-full"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          bestRound={hud.bestRound}
          onStartLevel={handleStartLevel}
          canvasMountRef={mountRef}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={handleRestart}
          onTouchChange={handleTouchChange}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          round={hud.round}
          blockName={hud.blockName}
          onResume={handleTogglePause}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}

      {hud.phase === 'victory' && (
        <WorkshopModal
          hud={hud}
          onBuyUpgrade={handleBuyUpgrade}
          onNextBlock={handleNextBlock}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetry={handleRestart}
          onTitle={handleTitle}
        />
      )}
    </main>
  );
}
