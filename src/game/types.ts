export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type UpgradeKey = 'wideBlade' | 'turboTraction' | 'driftSkis' | 'bonusTimer';

export type UpgradeLevels = Record<UpgradeKey, number>;

export interface UpgradeDefinition {
  key: UpgradeKey;
  label: string;
  effectLabel: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  costScale: number;
}

export interface PlowStats {
  bladeWidth: number;
  bladeScaleVisual: number;
  maxSpeed: number;
  acceleration: number;
  snowDrag: number;
  driftTurnRate: number;
  comboDecaySeconds: number;
  comboChargeRate: number;
  bonusSeconds: number;
}

export type ObstacleKind =
  | 'cottage_red'
  | 'cottage_blue'
  | 'cottage_ochre'
  | 'bakery'
  | 'clocktower'
  | 'pine'
  | 'lamp'
  | 'snowman'
  | 'fountain'
  | 'stall';

export interface BlockObstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
  height: number;
  collisionRadius?: number;
  isCircle?: boolean;
}

export interface PickupDef {
  id: string;
  x: number;
  z: number;
  kind: 'cocoa' | 'bell';
  value: number;
  collected: boolean;
}

export interface RectZone {
  x: number; // center x
  z: number; // center z
  w: number;
  d: number;
}

export type DifficultyTier = 'Cozy' | 'Brisk' | 'Frosty' | 'Heavy' | 'Blizzard';

export interface BlockLayout {
  round: number;
  seed: number;
  name: string;
  difficultyLabel: DifficultyTier;
  snowDepthScale: number;
  worldSize: number; // square world width/depth in meters
  gridSize: number; // number of snow cells per axis
  targetPercent: number; // 0-100 required to win
  baseDuration: number; // seconds before Bonus Timer upgrade
  spawnX: number;
  spawnZ: number;
  spawnAngle: number; // radians, 0 = +Z, Math.PI = -Z
  roadRects: RectZone[];
  obstacles: BlockObstacle[];
  pickups: PickupDef[];
  initialSnow: Float32Array;
  snowableMask: Uint8Array; // 1 = countable road/plaza cell, 0 = building/yard
  totalSnowableWeight: number;
  palette: {
    skyHex: number;
    fogHex: number;
    sunHex: number;
    sunIntensity: number;
    hemiSkyHex: number;
    hemiGroundHex: number;
  };
}

export interface DriftComboState {
  multiplier: number;
  meter: number; // 0..1 progress to next tier
  decayTimer: number; // seconds left before combo resets
  maxDecay: number;
  active: boolean;
  cleanDriftStreak: number; // cumulative seconds of clean drifting
  peakMultiplier: number;
  bestChainPoints: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  round: number;
  blockName: string;
  worldSize: number;
  difficultyLabel: DifficultyTier;
  timeRemaining: number;
  duration: number;
  clearedPercent: number;
  targetPercent: number;
  score: number;
  bestScore: number;
  bestRound: number;
  coins: number;
  roundCoins: number;
  comboMultiplier: number;
  comboDecayRatio: number; // 0..1
  comboMeter: number; // 0..1
  isDrifting: boolean;
  speedRatio: number;
  muted: boolean;
  upgrades: UpgradeLevels;
  endReason?: 'early_clear' | 'time_clear' | 'time_up';
  timeBonus?: number;
  extraPercentBonus?: number;
  peakMultiplier?: number;
  pickupsCollected?: number;
  pickupsTotal?: number;
}

export interface SaveData {
  bestScore: number;
  bestRound: number;
  muted: boolean;
}
