import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearSnowAtBlade,
  countClearedPercent,
  createInitialComboState,
  evaluateRoundEnd,
  resetComboOnBump,
  resolvePlowCollisions,
  updateDriftCombo,
} from './simulation';
import {
  computePlowStats,
  DEFAULT_UPGRADES,
  getUpgradeCost,
  purchaseUpgrade,
} from './upgrades';
import { generateBlockLayout } from './levels';

test('clearSnowAtBlade clears cells in swath and increases cleared percentage', () => {
  const layout = generateBlockLayout(1, 12345);
  const snow = new Float32Array(layout.initialSnow);
  const before = countClearedPercent(snow, layout.snowableMask, layout.totalSnowableWeight);
  const fx = Math.sin(layout.spawnAngle);
  const fz = Math.cos(layout.spawnAngle);

  const res = clearSnowAtBlade(
    snow,
    layout.snowableMask,
    layout.gridSize,
    layout.worldSize,
    layout.spawnX + fx * 3.8,
    layout.spawnZ + fz * 3.8,
    fx,
    fz,
    4.0,
    1.8,
    true,
  );
  const after = countClearedPercent(snow, layout.snowableMask, layout.totalSnowableWeight);

  assert.equal(res.changed, true);
  assert.ok(res.clearedCells > 0);
  assert.ok(res.snowVolume > 0);
  assert.ok(after > before);
});

test('drift combo builds tiers during clean drifts and resets cleanly on bump', () => {
  const stats = computePlowStats(DEFAULT_UPGRADES);
  const combo = createInitialComboState(stats.comboDecaySeconds);

  let leveled = false;
  for (let i = 0; i < 60; i++) {
    const r = updateDriftCombo(combo, 0.05, true, 1.5, stats);
    if (r.leveledUp) leveled = true;
  }

  assert.equal(leveled, true);
  assert.ok(combo.multiplier >= 2);
  assert.ok(combo.peakMultiplier >= combo.multiplier);

  const hadCombo = resetComboOnBump(combo);
  assert.equal(hadCombo, true);
  assert.equal(combo.multiplier, 1);
  assert.equal(combo.active, false);
});

test('upgrade purchases deduct coins, increase plow stats, and enforce max level', () => {
  const firstCost = getUpgradeCost('wideBlade', 1);
  assert.ok(firstCost !== null && firstCost > 0);

  const baseStats = computePlowStats(DEFAULT_UPGRADES);
  const denied = purchaseUpgrade(DEFAULT_UPGRADES, firstCost - 1, 'wideBlade');
  assert.equal(denied.ok, false);

  const bought = purchaseUpgrade(DEFAULT_UPGRADES, firstCost + 50, 'wideBlade');
  assert.equal(bought.ok, true);
  assert.equal(bought.upgrades.wideBlade, 2);
  assert.equal(bought.coins, 50);

  const upgradedStats = computePlowStats(bought.upgrades);
  assert.ok(upgradedStats.bladeWidth > baseStats.bladeWidth);
  assert.equal(getUpgradeCost('wideBlade', 5), null);
});

test('resolvePlowCollisions separates plow from solid cottage and world edge', () => {
  const layout = generateBlockLayout(1, 4242);
  const hitWall = resolvePlowCollisions(layout.worldSize * 0.6, 0, 1.2, [], layout.worldSize);
  assert.equal(hitWall.hit, true);
  assert.ok(hitWall.pushX < 0);

  const solid = layout.obstacles.find(
    (o) =>
      o.kind === 'fountain' ||
      o.kind.startsWith('cottage_') ||
      o.kind === 'bakery' ||
      o.kind === 'clocktower',
  );
  assert.ok(solid);
  const probeOffset = solid.isCircle
    ? (solid.collisionRadius ?? solid.halfW) - 0.3
    : solid.halfW + 0.5;
  const hitSolid = resolvePlowCollisions(solid.x + probeOffset, solid.z, 1.2, layout.obstacles, layout.worldSize);
  assert.equal(hitSolid.hit, true);
  assert.ok(hitSolid.pushX > 0);
});

test('level generator spawns player on open road and evaluates round outcomes', () => {
  for (let round = 1; round <= 50; round++) {
    const layout = generateBlockLayout(round, round * 1009 + 77);
    assert.ok(layout.totalSnowableWeight > 250, `round ${round} must have sufficient plowable road area`);
    assert.ok(layout.worldSize >= 34 && layout.worldSize <= 76, `round ${round} worldSize out of range: ${layout.worldSize}`);
    assert.ok(layout.targetPercent >= 66 && layout.targetPercent <= 92);
    assert.ok(layout.baseDuration >= 52 && layout.baseDuration <= 145);
    const hit = resolvePlowCollisions(layout.spawnX, layout.spawnZ, 1.15, layout.obstacles, layout.worldSize);
    assert.equal(hit.hit, false, `round ${round} spawn must be clear of obstacles`);
  }

  assert.equal(evaluateRoundEnd(97, 75, 22).outcome, 'victory');
  assert.equal(evaluateRoundEnd(80, 75, 0).outcome, 'victory');
  assert.equal(evaluateRoundEnd(60, 75, 0).outcome, 'gameover');
  assert.equal(evaluateRoundEnd(50, 75, 20).outcome, 'continue');
});

test('different seeds produce randomized building placements and variable area sizes with escalating difficulty', () => {
  const a = generateBlockLayout(3, 1111);
  const b = generateBlockLayout(3, 99999);
  const bldgSig = (l: ReturnType<typeof generateBlockLayout>) =>
    l.obstacles
      .filter((o) => o.kind.startsWith('cottage_') || o.kind === 'bakery' || o.kind === 'clocktower')
      .map((o) => `${o.kind}@${Math.round(o.x)},${Math.round(o.z)}`)
      .join('|');
  assert.notEqual(bldgSig(a), bldgSig(b), 'randomized seeds should vary building layouts');

  const lv1 = generateBlockLayout(1, 4242);
  const lv25 = generateBlockLayout(25, 4242);
  const lv50 = generateBlockLayout(50, 4242);
  assert.ok(lv25.worldSize > lv1.worldSize, 'mid-campaign levels should have larger plowing areas');
  assert.ok(lv50.worldSize >= lv25.worldSize, 'late-campaign levels should stay large or grow further');
  assert.ok(lv50.targetPercent > lv25.targetPercent && lv25.targetPercent > lv1.targetPercent, 'higher levels should require higher clear %');
  assert.ok(lv50.snowDepthScale > lv25.snowDepthScale && lv25.snowDepthScale > lv1.snowDepthScale, 'higher levels should have deeper snow');
});
