import type { PlowStats, SaveData, UpgradeDefinition, UpgradeKey, UpgradeLevels } from './types';

export const UPGRADE_DEFINITIONS: UpgradeDefinition[] = [
  {
    key: 'wideBlade',
    label: 'Wide Blade',
    effectLabel: '+0.45m plow swath',
    maxLevel: 5,
    baseCost: 110,
    costStep: 75,
    costScale: 1.35,
  },
  {
    key: 'turboTraction',
    label: 'Turbo Traction',
    effectLabel: '+12% drive speed',
    maxLevel: 5,
    baseCost: 100,
    costStep: 70,
    costScale: 1.35,
  },
  {
    key: 'driftSkis',
    label: 'Drift Skis',
    effectLabel: '+combo grip & window',
    maxLevel: 5,
    baseCost: 90,
    costStep: 65,
    costScale: 1.32,
  },
  {
    key: 'bonusTimer',
    label: 'Warm Salt Hopper',
    effectLabel: '+8s clock & edge melt',
    maxLevel: 5,
    baseCost: 120,
    costStep: 80,
    costScale: 1.38,
  },
];

export const DEFAULT_UPGRADES: UpgradeLevels = {
  wideBlade: 1,
  turboTraction: 1,
  driftSkis: 1,
  bonusTimer: 1,
};

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number | null {
  const def = UPGRADE_DEFINITIONS.find((u) => u.key === key);
  if (!def || currentLevel >= def.maxLevel) return null;
  const steps = Math.max(0, currentLevel - 1);
  return Math.round((def.baseCost + steps * def.costStep) * Math.pow(def.costScale, steps) / 10) * 10;
}

export function purchaseUpgrade(
  upgrades: UpgradeLevels,
  coins: number,
  key: UpgradeKey,
): { ok: boolean; upgrades: UpgradeLevels; coins: number; cost: number } {
  const cost = getUpgradeCost(key, upgrades[key]);
  if (cost === null || coins < cost) {
    return { ok: false, upgrades, coins, cost: cost ?? 0 };
  }
  return {
    ok: true,
    upgrades: {
      ...upgrades,
      [key]: upgrades[key] + 1,
    },
    coins: coins - cost,
    cost,
  };
}

export function computePlowStats(upgrades: UpgradeLevels): PlowStats {
  const w = upgrades.wideBlade - 1;
  const t = upgrades.turboTraction - 1;
  const d = upgrades.driftSkis - 1;
  const b = upgrades.bonusTimer - 1;

  return {
    bladeWidth: 3.1 + w * 0.55 + b * 0.14,
    bladeScaleVisual: 1 + w * 0.17,
    maxSpeed: 11.8 + t * 1.45,
    acceleration: 20.5 + t * 2.8,
    snowDrag: Math.max(0.08, 0.24 - t * 0.035),
    driftTurnRate: 2.85 + d * 0.22,
    comboDecaySeconds: 3.6 + d * 0.65,
    comboChargeRate: 0.72 + d * 0.14,
    bonusSeconds: b * 8,
  };
}

const SAVE_KEY = 'driftplow_save_v1';

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { bestScore: 0, bestRound: 1, muted: false };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestRound: typeof parsed.bestRound === 'number' && Number.isFinite(parsed.bestRound) ? Math.max(1, Math.floor(parsed.bestRound)) : 1,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { bestScore: 0, bestRound: 1, muted: false };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}
