import type { BlockObstacle, DriftComboState, PlowStats } from './types';

export interface ClearResult {
  clearedCells: number;
  snowVolume: number;
  minGx: number;
  maxGx: number;
  minGz: number;
  maxGz: number;
  changed: boolean;
}

export const CLEAR_THRESHOLD = 0.2;

export function countClearedPercent(
  snow: Float32Array,
  mask: Uint8Array,
  totalWeight: number,
): number {
  if (totalWeight <= 0) return 0;
  let cleared = 0;
  for (let i = 0; i < snow.length; i++) {
    if (mask[i] === 1 && snow[i] <= CLEAR_THRESHOLD) {
      cleared++;
    }
  }
  return Math.min(100, (cleared / totalWeight) * 100);
}

/**
 * Clears snow covered by the angled front plow blade centered at (bladeX, bladeZ).
 * Also softly piles a small snow berm lip just outside the blade tips for tactile trenches.
 */
export function clearSnowAtBlade(
  snow: Float32Array,
  mask: Uint8Array,
  gridSize: number,
  worldSize: number,
  bladeX: number,
  bladeZ: number,
  forwardX: number,
  forwardZ: number,
  bladeWidth: number,
  bladeDepth = 1.25,
  pushBerm = true,
): ClearResult {
  const half = worldSize * 0.5;
  const cellSize = worldSize / gridSize;
  const rightX = -forwardZ;
  const rightZ = forwardX;
  const halfWidth = bladeWidth * 0.5;
  const halfDepth = bladeDepth * 0.5;
  const searchRadius = Math.hypot(halfWidth + (pushBerm ? 0.85 : 0.2), halfDepth + 0.4);

  const minGx = Math.max(0, Math.floor((bladeX - searchRadius + half) / cellSize));
  const maxGx = Math.min(gridSize - 1, Math.ceil((bladeX + searchRadius + half) / cellSize));
  const minGz = Math.max(0, Math.floor((bladeZ - searchRadius + half) / cellSize));
  const maxGz = Math.min(gridSize - 1, Math.ceil((bladeZ + searchRadius + half) / cellSize));

  let clearedCells = 0;
  let snowVolume = 0;
  let changed = false;

  for (let gz = minGz; gz <= maxGz; gz++) {
    const wz = -half + (gz + 0.5) * cellSize;
    const dz = wz - bladeZ;
    for (let gx = minGx; gx <= maxGx; gx++) {
      const wx = -half + (gx + 0.5) * cellSize;
      const dx = wx - bladeX;

      const localRight = dx * rightX + dz * rightZ;
      const localFwd = dx * forwardX + dz * forwardZ;
      const absR = Math.abs(localRight);
      const absF = Math.abs(localFwd);
      const idx = gz * gridSize + gx;
      const cur = snow[idx];

      if (absR <= halfWidth && absF <= halfDepth) {
        if (cur > 0.01) {
          const wasUnclean = cur > CLEAR_THRESHOLD;
          // Smooth interior clear with gentle taper only at very outer corner tip
          const edgeRatio = Math.max(absR / halfWidth, absF / halfDepth);
          const targetDepth = edgeRatio > 0.88 ? Math.min(cur, 0.11) : 0;
          if (cur > targetDepth) {
            snow[idx] = targetDepth;
            snowVolume += cur - targetDepth;
            changed = true;
            if (wasUnclean && targetDepth <= CLEAR_THRESHOLD && mask[idx] === 1) {
              clearedCells++;
            }
          }
        }
      } else if (
        pushBerm &&
        mask[idx] === 1 &&
        absR > halfWidth &&
        absR <= halfWidth + 0.88 &&
        absF <= halfDepth * 1.02 &&
        cur > 0.04
      ) {
        // Soft sculpted berm ridge along blade edges
        const t = 1 - (absR - halfWidth) / 0.88;
        const targetBerm = Math.min(1.32, cur + 0.045 * t);
        if (targetBerm > cur) {
          snow[idx] = targetBerm;
          changed = true;
        }
      }
    }
  }

  return {
    clearedCells,
    snowVolume,
    minGx,
    maxGx,
    minGz,
    maxGz,
    changed,
  };
}

export function createInitialComboState(maxDecay = 3.6): DriftComboState {
  return {
    multiplier: 1,
    meter: 0,
    decayTimer: 0,
    maxDecay,
    active: false,
    cleanDriftStreak: 0,
    peakMultiplier: 1,
    bestChainPoints: 0,
  };
}

export function updateDriftCombo(
  state: DriftComboState,
  dt: number,
  isDrifting: boolean,
  snowVolumeCleared: number,
  stats: PlowStats,
): { leveledUp: boolean; reset: boolean } {
  const MAX_MULTIPLIER = 8;
  state.maxDecay = stats.comboDecaySeconds;

  const plowingFresh = snowVolumeCleared > 0.12;
  let leveledUp = false;
  let reset = false;

  if (isDrifting && plowingFresh) {
    state.active = true;
    state.decayTimer = stats.comboDecaySeconds;
    state.cleanDriftStreak += dt;
    const gain = (0.55 + Math.min(1.4, snowVolumeCleared * 0.25)) * stats.comboChargeRate * dt;
    state.meter += gain;
    while (state.meter >= 1 && state.multiplier < MAX_MULTIPLIER) {
      state.meter -= 1;
      state.multiplier += 1;
      state.peakMultiplier = Math.max(state.peakMultiplier, state.multiplier);
      leveledUp = true;
    }
    if (state.multiplier >= MAX_MULTIPLIER) {
      state.meter = 1;
    }
  } else if (plowingFresh && state.multiplier > 1) {
    // Non-drifting plowing gently preserves the combo decay timer
    state.decayTimer = Math.min(stats.comboDecaySeconds, state.decayTimer + dt * 0.65);
  } else if (state.active || state.multiplier > 1) {
    state.decayTimer -= dt;
    if (state.decayTimer <= 0) {
      state.decayTimer = 0;
      state.meter = 0;
      if (state.multiplier > 1) reset = true;
      state.multiplier = 1;
      state.active = false;
      state.cleanDriftStreak = 0;
    }
  }

  return { leveledUp, reset };
}

export function resetComboOnBump(state: DriftComboState): boolean {
  const hadCombo = state.multiplier > 1 || state.meter > 0.15;
  state.multiplier = 1;
  state.meter = 0;
  state.decayTimer = 0;
  state.active = false;
  state.cleanDriftStreak = 0;
  return hadCombo;
}

export interface CollisionHit {
  hit: boolean;
  pushX: number;
  pushZ: number;
  normalX: number;
  normalZ: number;
  obstacleId?: string;
}

/**
 * Resolves a circular plow hull against all block obstacles and outer world boundaries.
 */
export function resolvePlowCollisions(
  x: number,
  z: number,
  radius: number,
  obstacles: BlockObstacle[],
  worldSize: number,
): CollisionHit {
  let pushX = 0;
  let pushZ = 0;
  let normalX = 0;
  let normalZ = 0;
  let hit = false;
  let obstacleId: string | undefined;

  // World boundary fence
  const limit = worldSize * 0.5 - 1.35 - radius;
  if (x > limit) {
    pushX += limit - x;
    normalX = -1;
    hit = true;
  } else if (x < -limit) {
    pushX += -limit - x;
    normalX = 1;
    hit = true;
  }
  if (z > limit) {
    pushZ += limit - z;
    normalZ = -1;
    hit = true;
  } else if (z < -limit) {
    pushZ += -limit - z;
    normalZ = 1;
    hit = true;
  }

  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.isCircle && o.collisionRadius !== undefined) {
      const dx = x + pushX - o.x;
      const dz = z + pushZ - o.z;
      const minDist = radius + o.collisionRadius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        pushX += nx * overlap;
        pushZ += nz * overlap;
        normalX = nx;
        normalZ = nz;
        hit = true;
        obstacleId = o.id;
      }
    } else {
      const cx = x + pushX;
      const cz = z + pushZ;
      const closestX = Math.max(o.x - o.halfW, Math.min(cx, o.x + o.halfW));
      const closestZ = Math.max(o.z - o.halfD, Math.min(cz, o.z + o.halfD));
      const dx = cx - closestX;
      const dz = cz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        let nx = 0;
        let nz = 0;
        let overlap = 0;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          nz = dz / dist;
          overlap = radius - dist;
        } else {
          // Inside box center fallback
          const penX = o.halfW - Math.abs(cx - o.x);
          const penZ = o.halfD - Math.abs(cz - o.z);
          if (penX < penZ) {
            nx = cx < o.x ? -1 : 1;
            overlap = penX + radius;
          } else {
            nz = cz < o.z ? -1 : 1;
            overlap = penZ + radius;
          }
        }
        pushX += nx * overlap;
        pushZ += nz * overlap;
        normalX = nx;
        normalZ = nz;
        hit = true;
        obstacleId = o.id;
      }
    }
  }

  return { hit, pushX, pushZ, normalX, normalZ, obstacleId };
}

export interface RoundEvaluation {
  outcome: 'continue' | 'victory' | 'gameover';
  reason?: 'early_clear' | 'time_clear' | 'time_up';
  timeBonus: number;
  extraPercentBonus: number;
}

export function evaluateRoundEnd(
  clearedPercent: number,
  targetPercent: number,
  timeRemaining: number,
): RoundEvaluation {
  if (clearedPercent >= 96) {
    return {
      outcome: 'victory',
      reason: 'early_clear',
      timeBonus: Math.max(0, Math.round(timeRemaining * 4)),
      extraPercentBonus: Math.round((clearedPercent - targetPercent) * 5),
    };
  }
  if (timeRemaining <= 0) {
    if (clearedPercent >= targetPercent) {
      return {
        outcome: 'victory',
        reason: 'time_clear',
        timeBonus: 0,
        extraPercentBonus: Math.round((clearedPercent - targetPercent) * 5),
      };
    }
    return {
      outcome: 'gameover',
      reason: 'time_up',
      timeBonus: 0,
      extraPercentBonus: 0,
    };
  }
  if (clearedPercent >= targetPercent && timeRemaining <= 0.05) {
    return {
      outcome: 'victory',
      reason: 'time_clear',
      timeBonus: 0,
      extraPercentBonus: Math.round((clearedPercent - targetPercent) * 5),
    };
  }
  return {
    outcome: 'continue',
    timeBonus: 0,
    extraPercentBonus: 0,
  };
}
