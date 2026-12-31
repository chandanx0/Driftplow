import type { BlockLayout, BlockObstacle, DifficultyTier, ObstacleKind, PickupDef, RectZone } from './types';

export const MAX_CAMPAIGN_LEVELS = 50;

const BLOCK_NAMES = [
  'Harbor Square',
  'Maple Lane',
  'Birch Market',
  'Lantern Row',
  'Pine Crossing',
  'Bellweather Loop',
  'Frost Hollow',
  'Nordic Wharf',
  'Cedar Point',
  'Sleighbell Court',
  'Snowdrop Alley',
  'Glacier Bend',
  'Hearthside Way',
  'Timberline Plaza',
  'Icicle Terrace',
  'Spruce Commons',
  'Fjord View',
  'Mitten Market',
  'Cocoa Corner',
  'Polar Ridge',
];

const COTTAGE_KINDS: ObstacleKind[] = [
  'cottage_red',
  'cottage_blue',
  'cottage_ochre',
  'bakery',
];

function seededRandom(seed: number): () => number {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rand: () => number, min: number, max: number): number {
  return min + rand() * (max - min);
}

function pointInRect(x: number, z: number, r: RectZone, pad = 0): boolean {
  return (
    Math.abs(x - r.x) <= r.w * 0.5 + pad &&
    Math.abs(z - r.z) <= r.d * 0.5 + pad
  );
}

export function getDifficultyTier(round: number): DifficultyTier {
  if (round <= 8) return 'Cozy';
  if (round <= 18) return 'Brisk';
  if (round <= 30) return 'Frosty';
  if (round <= 42) return 'Heavy';
  return 'Blizzard';
}

function getPaletteForRound(round: number) {
  const mode = (round - 1) % 3;
  if (mode === 0) {
    // Crisp golden Nordic morning
    return {
      skyHex: 0xa6c8e4,
      fogHex: 0xb7d2e8,
      sunHex: 0xffe2b0,
      sunIntensity: 1.55,
      hemiSkyHex: 0x8bbbe8,
      hemiGroundHex: 0x5c7696,
    };
  }
  if (mode === 1) {
    // Warm rosy alpine afternoon
    return {
      skyHex: 0xbec7dd,
      fogHex: 0xcbd0e0,
      sunHex: 0xffcda0,
      sunIntensity: 1.5,
      hemiSkyHex: 0x99b3db,
      hemiGroundHex: 0x67708a,
    };
  }
  // Soft pale-blue snowy twilight
  return {
    skyHex: 0x7e9ec0,
    fogHex: 0x8fabc9,
    sunHex: 0xffd7a8,
    sunIntensity: 1.4,
    hemiSkyHex: 0x6d96c4,
    hemiGroundHex: 0x485e7a,
  };
}

/**
 * Computes random plowing arena size bounds that scale smoothly across Levels 1-50+.
 */
function getWorldSizeRangeForRound(round: number): [number, number] {
  const r = Math.max(1, Math.floor(round));
  if (r === 1) return [34, 38];
  if (r <= 4) return [36, 44];
  if (r <= 8) return [40, 48];
  if (r <= 14) return [42, 52];
  if (r <= 22) return [46, 56];
  if (r <= 30) return [50, 62];
  if (r <= 38) return [54, 66];
  if (r <= 44) return [58, 72];
  return [60, 76];
}

function makeFreshSeed(round: number): number {
  return (Math.floor(Math.random() * 0x7fffffff) ^ (round * 2654435761)) >>> 0;
}

/**
 * Generates a connected, randomized town block with random plowing area size,
 * randomized buildings/landmarks inside every block island, and escalating difficulty.
 */
export function generateBlockLayout(round: number, seed?: number): BlockLayout {
  const rIdx = Math.max(1, Math.floor(round));
  const usedSeed = seed !== undefined ? seed >>> 0 : makeFreshSeed(rIdx);
  const rand = seededRandom(usedSeed);

  const name =
    rIdx <= BLOCK_NAMES.length
      ? BLOCK_NAMES[rIdx - 1]
      : `${BLOCK_NAMES[(rIdx - 1) % BLOCK_NAMES.length]} ${Math.ceil(rIdx / BLOCK_NAMES.length)}`;

  // 1. Randomized arena size scaling with level
  const [minW, maxW] = getWorldSizeRangeForRound(rIdx);
  const worldSize = Math.round(randRange(rand, minW, maxW) / 2) * 2;
  const gridSize = Math.max(48, Math.min(92, Math.round(worldSize * 1.38)));
  const half = worldSize * 0.5;
  const margin = 2.8; // snowy border rim inside fence
  const usableHalf = half - margin;

  // 2. Dynamic road network scaled to arena size & level difficulty
  // Gently narrower avenues across 50 levels for brisker drifting precision
  const roadWidth = Math.max(5.2, Math.min(6.7, 6.5 - (rIdx - 1) * 0.026 + randRange(rand, -0.22, 0.22)));

  // Keep interior islands large enough for cozy cottages, bakery & clocktower!
  // Lv 1 (34-38m): 0-1 inner cross street (1x1 courtyard or 1x2 village lane)
  // Lv 2-10 (36-50m): 1x2 or 2x2 connected town blocks
  // Lv 11+ (46-76m): 2x2, 3x2, or 3x3 blocks
  const numInnerX =
    worldSize >= 50 && rIdx >= 10
      ? (rand() < 0.7 ? 2 : 1)
      : worldSize >= 42
        ? 1
        : rIdx === 1
          ? 0
          : rand() < 0.5 ? 1 : 0;
  const numInnerZ =
    worldSize >= 50 && rIdx >= 5
      ? (rand() < 0.55 ? 2 : 1)
      : worldSize >= 40
        ? 1
        : rand() < 0.6 ? 1 : 0;

  // Outer perimeter road centers inside the usable area
  const xRoadCenters: number[] = [-usableHalf + roadWidth * 0.5];
  if (numInnerX === 1) {
    xRoadCenters.push(randRange(rand, -2.0, 2.0));
  } else if (numInnerX === 2) {
    const span = usableHalf - roadWidth * 0.5;
    xRoadCenters.push(-span * randRange(rand, 0.3, 0.4));
    xRoadCenters.push(span * randRange(rand, 0.3, 0.4));
  }
  xRoadCenters.push(usableHalf - roadWidth * 0.5);

  const zRoadCenters: number[] = [-usableHalf + roadWidth * 0.5];
  if (numInnerZ === 1) {
    zRoadCenters.push(randRange(rand, -2.0, 2.0));
  } else if (numInnerZ === 2) {
    const span = usableHalf - roadWidth * 0.5;
    zRoadCenters.push(-span * randRange(rand, 0.3, 0.4));
    zRoadCenters.push(span * randRange(rand, 0.3, 0.4));
  }
  zRoadCenters.push(usableHalf - roadWidth * 0.5);

  const roadRects: RectZone[] = [];
  const totalRoadLen = usableHalf * 2;

  for (const rz of zRoadCenters) {
    roadRects.push({ x: 0, z: rz, w: totalRoadLen, d: roadWidth });
  }
  for (const rx of xRoadCenters) {
    roadRects.push({ x: rx, z: 0, w: roadWidth, d: totalRoadLen });
  }

  // Optional open central plaza only on roomy blocks with inner intersections so cottages keep full islands
  const addPlaza = worldSize >= 44 && numInnerX >= 1 && numInnerZ >= 1 && rand() < 0.5;
  if (addPlaza) {
    const px = xRoadCenters[Math.floor(xRoadCenters.length / 2)];
    const pz = zRoadCenters[Math.floor(zRoadCenters.length / 2)];
    const pSize = Math.min(9.6, Math.max(8.0, worldSize * 0.19));
    roadRects.push({ x: px, z: pz, w: pSize, d: pSize });
  }

  // 3. Identify enclosed buildable islands between roads & populate randomized buildings
  const obstacles: BlockObstacle[] = [];
  const islands: Array<{ cx: number; cz: number; w: number; d: number }> = [];

  for (let ix = 0; ix < xRoadCenters.length - 1; ix++) {
    const minX = xRoadCenters[ix] + roadWidth * 0.5 + 0.5;
    const maxX = xRoadCenters[ix + 1] - roadWidth * 0.5 - 0.5;
    const iw = maxX - minX;
    if (iw < 3.0) continue;

    for (let iz = 0; iz < zRoadCenters.length - 1; iz++) {
      const minZ = zRoadCenters[iz] + roadWidth * 0.5 + 0.5;
      const maxZ = zRoadCenters[iz + 1] - roadWidth * 0.5 - 0.5;
      const id = maxZ - minZ;
      if (id < 3.0) continue;

      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      islands.push({ cx, cz, w: iw, d: id });
    }
  }

  // Optional central fountain inside open plaza
  if (addPlaza && rand() < 0.75) {
    const plaza = roadRects[roadRects.length - 1];
    obstacles.push({
      id: 'fountain_plaza',
      kind: 'fountain',
      x: plaza.x,
      z: plaza.z,
      halfW: 1.65,
      halfD: 1.65,
      rotY: 0,
      height: 2.3,
      collisionRadius: 1.75,
      isCircle: true,
    });
  }

  // Shuffle islands so clocktower & bakery appear in fresh random blocks each run!
  const shuffled = [...islands].sort(() => rand() - 0.5);
  let placedClocktower = false;
  let placedBuildings = 0;
  let bldgIdx = 0;

  for (const isl of shuffled) {
    const padX = Math.max(0.35, isl.w * 0.06);
    const padZ = Math.max(0.35, isl.d * 0.06);
    const availW = Math.max(2.4, isl.w - padX * 2);
    const availD = Math.max(2.4, isl.d - padZ * 2);

    const isLarge = availW >= 10.0 && availD >= 6.0;

    const placeOneBuilding = (bx: number, bz: number, maxW: number, maxD: number) => {
      let kind: ObstacleKind;
      if (!placedClocktower && maxW >= 3.4 && maxD >= 3.4) {
        kind = 'clocktower';
        placedClocktower = true;
      } else {
        kind = COTTAGE_KINDS[Math.floor(rand() * COTTAGE_KINDS.length)];
      }

      const halfW = kind === 'clocktower'
        ? Math.min(2.5, maxW * 0.38)
        : Math.max(1.65, Math.min(3.0, maxW * randRange(rand, 0.34, 0.44)));
      const halfD = kind === 'clocktower'
        ? halfW
        : Math.max(1.55, Math.min(2.5, maxD * randRange(rand, 0.34, 0.44)));

      const rotY = Math.floor(rand() * 4) * (Math.PI / 2);
      const height = kind === 'clocktower' ? 10.5 : kind === 'bakery' ? 4.5 : randRange(rand, 3.8, 4.3);

      // Verify clean separation from road lanes (ignore plaza center unless overlapping badly)
      const hitRoad = roadRects.some((r) => pointInRect(bx, bz, r, Math.min(halfW, halfD) * 0.42));
      if (hitRoad) return false;
      const hitOther = obstacles.some((o) => Math.hypot(bx - o.x, bz - o.z) < Math.max(halfW, halfD) + Math.max(o.halfW, o.halfD) + 0.4);
      if (hitOther) return false;

      obstacles.push({
        id: `bldg_${bldgIdx++}`,
        kind,
        x: bx,
        z: bz,
        halfW,
        halfD,
        rotY,
        height,
      });
      placedBuildings++;
      return true;
    };

    if (isLarge && rand() < 0.78) {
      if (availW >= availD) {
        const subW = availW * 0.45;
        placeOneBuilding(isl.cx - availW * 0.25, isl.cz + randRange(rand, -0.4, 0.4), subW, availD);
        if (rand() < 0.88) {
          placeOneBuilding(isl.cx + availW * 0.25, isl.cz + randRange(rand, -0.4, 0.4), subW, availD);
        } else {
          obstacles.push({
            id: `stall_i_${bldgIdx++}`,
            kind: 'stall',
            x: isl.cx + availW * 0.24,
            z: isl.cz,
            halfW: 1.2,
            halfD: 0.85,
            rotY: rand() < 0.5 ? 0 : Math.PI,
            height: 2.4,
          });
        }
      } else {
        const subD = availD * 0.45;
        placeOneBuilding(isl.cx + randRange(rand, -0.4, 0.4), isl.cz - availD * 0.25, availW, subD);
        placeOneBuilding(isl.cx + randRange(rand, -0.4, 0.4), isl.cz + availD * 0.25, availW, subD);
      }
    } else {
      const placed = placeOneBuilding(isl.cx, isl.cz, availW, availD);
      if (placed && availW >= 6.0 && availD >= 6.0) {
        const cornerSignX = rand() < 0.5 ? -1 : 1;
        const cornerSignZ = rand() < 0.5 ? -1 : 1;
        const dx = isl.cx + cornerSignX * (availW * 0.36);
        const dz = isl.cz + cornerSignZ * (availD * 0.36);
        const clear = !roadRects.some((r) => pointInRect(dx, dz, r, 0.9)) &&
          obstacles.every((o) => Math.hypot(dx - o.x, dz - o.z) > Math.max(o.halfW, o.halfD) + 1.2);
        if (clear) {
          const propRoll = rand();
          if (propRoll < 0.4) {
            obstacles.push({
              id: `snow_i_${bldgIdx++}`,
              kind: 'snowman',
              x: dx,
              z: dz,
              halfW: 0.65,
              halfD: 0.65,
              rotY: rand() * Math.PI * 2,
              height: 1.9,
              collisionRadius: 0.65,
              isCircle: true,
            });
          } else if (propRoll < 0.72) {
            obstacles.push({
              id: `stall_i_${bldgIdx++}`,
              kind: 'stall',
              x: dx,
              z: dz,
              halfW: 1.15,
              halfD: 0.8,
              rotY: Math.floor(rand() * 4) * (Math.PI / 2),
              height: 2.4,
            });
          } else {
            obstacles.push({
              id: `pine_i_${bldgIdx++}`,
              kind: 'pine',
              x: dx,
              z: dz,
              halfW: 0.75,
              halfD: 0.75,
              rotY: rand() * Math.PI * 2,
              height: 3.6 + rand() * 1.5,
              collisionRadius: 0.7,
              isCircle: true,
            });
          }
        }
      }
    }
  }

  // Always guarantee a lively cozy town (at least 3 buildings + clocktower) by placing cottages in free interior pockets
  for (let attempt = 0; attempt < 80 && placedBuildings < 3; attempt++) {
    const bx = randRange(rand, -usableHalf + 3.2, usableHalf - 3.2);
    const bz = randRange(rand, -usableHalf + 3.2, usableHalf - 3.2);
    if (roadRects.some((r) => pointInRect(bx, bz, r, 1.5))) continue;
    if (obstacles.some((o) => Math.hypot(bx - o.x, bz - o.z) < Math.max(o.halfW, o.halfD) + 2.8)) continue;
    const kind = COTTAGE_KINDS[Math.floor(rand() * COTTAGE_KINDS.length)];
    obstacles.push({
      id: `bldg_extra_${bldgIdx++}`,
      kind,
      x: bx,
      z: bz,
      halfW: 2.0,
      halfD: 1.75,
      rotY: Math.floor(rand() * 4) * (Math.PI / 2),
      height: kind === 'bakery' ? 4.4 : 3.9,
    });
    placedBuildings++;
  }

  // Fallback clocktower in a clear interior pocket or scenic corner just outside the fence
  if (!placedClocktower) {
    let placedFallback = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      const cx = randRange(rand, -usableHalf + 3.0, usableHalf - 3.0);
      const cz = randRange(rand, -usableHalf + 3.0, usableHalf - 3.0);
      if (roadRects.some((r) => pointInRect(cx, cz, r, 1.8))) continue;
      if (obstacles.some((o) => Math.hypot(cx - o.x, cz - o.z) < Math.max(o.halfW, o.halfD) + 2.5)) continue;
      obstacles.push({
        id: 'clocktower_fallback',
        kind: 'clocktower',
        x: cx,
        z: cz,
        halfW: 2.1,
        halfD: 2.1,
        rotY: 0,
        height: 10.5,
      });
      placedFallback = true;
      break;
    }
    if (!placedFallback) {
      obstacles.push({
        id: 'clocktower_fallback',
        kind: 'clocktower',
        x: -half - 2.6,
        z: -half - 2.6,
        halfW: 2.1,
        halfD: 2.1,
        rotY: 0,
        height: 10.5,
      });
    }
  }

  // 4. Perimeter vintage streetlamps scaled cleanly to worldSize
  const lampEdge = usableHalf + 1.05;
  const lampSteps = Math.max(2, Math.round(worldSize / 16));
  let lampIdx = 0;
  for (let i = 0; i <= lampSteps; i++) {
    const t = -0.7 + (i / lampSteps) * 1.4;
    const pos = t * usableHalf;
    const ring: Array<[number, number]> = [
      [pos, -lampEdge],
      [pos, lampEdge],
      [-lampEdge, pos],
      [lampEdge, pos],
    ];
    for (const [lx, lz] of ring) {
      if (obstacles.some((o) => Math.hypot(lx - o.x, lz - o.z) < 2.2)) continue;
      obstacles.push({
        id: `lamp_${lampIdx++}`,
        kind: 'lamp',
        x: lx,
        z: lz,
        halfW: 0.25,
        halfD: 0.25,
        rotY: 0,
        height: 3.6,
        collisionRadius: 0.28,
        isCircle: true,
      });
    }
  }

  // Scatter extra snowy alpine pines inside open yard pockets scaled to world size
  const targetPines = Math.min(26, 8 + Math.round(worldSize * 0.26));
  let pineCount = 0;
  for (let attempt = 0; attempt < 150 && pineCount < targetPines; attempt++) {
    const px = randRange(rand, -(half - 1.5), half - 1.5);
    const pz = randRange(rand, -(half - 1.5), half - 1.5);
    if (roadRects.some((r) => pointInRect(px, pz, r, 1.35))) continue;
    if (obstacles.some((o) => Math.hypot(px - o.x, pz - o.z) < Math.max(o.halfW, o.halfD) + 1.65)) continue;
    obstacles.push({
      id: `pine_${pineCount++}`,
      kind: 'pine',
      x: px,
      z: pz,
      halfW: 0.78,
      halfD: 0.78,
      rotY: rand() * Math.PI * 2,
      height: 3.5 + rand() * 2.0,
      collisionRadius: 0.7,
      isCircle: true,
    });
  }

  // 5. Place player spawn cleanly on the southern outer avenue facing along an open road
  const southRoadZ = zRoadCenters[zRoadCenters.length - 1];
  const hasInnerNS = xRoadCenters.length >= 3;
  const spawnX = hasInnerNS ? xRoadCenters[1] : Math.min(0, -usableHalf + roadWidth + 2.5);
  const spawnZ = southRoadZ;
  const spawnAngle = hasInnerNS ? Math.PI : Math.PI * 0.5;

  // 6. Scatter Hot Cocoa & Brass Bell pickups at random street intersections
  const pickups: PickupDef[] = [];
  const intersections: Array<[number, number]> = [];
  for (const ix of xRoadCenters) {
    for (const iz of zRoadCenters) {
      if (Math.hypot(ix - spawnX, iz - spawnZ) < 6.0) continue;
      if (obstacles.some((o) => Math.hypot(ix - o.x, iz - o.z) < (o.collisionRadius ?? Math.max(o.halfW, o.halfD)) + 1.6)) {
        continue;
      }
      intersections.push([ix, iz]);
    }
  }
  const shuffledInts = intersections.sort(() => rand() - 0.5);
  const pickupCount = Math.min(shuffledInts.length, Math.min(12, 6 + Math.floor(rIdx * 0.8)));
  for (let i = 0; i < pickupCount; i++) {
    const [x, z] = shuffledInts[i];
    const kind = i % 2 === 0 ? 'cocoa' : 'bell';
    pickups.push({
      id: `pickup_${i}`,
      x,
      z,
      kind,
      value: kind === 'cocoa' ? 35 + rIdx * 5 : 50 + rIdx * 5,
      collected: false,
    });
  }

  // 7. Build snow grid & countable road mask
  const initialSnow = new Float32Array(gridSize * gridSize);
  const snowableMask = new Uint8Array(gridSize * gridSize);
  const cellSize = worldSize / gridSize;
  let totalSnowableWeight = 0;

  // Escalating snow depth scale across Levels 1-50!
  const snowDepthScale = Math.min(1.65, 0.8 + (rIdx - 1) * 0.0175);

  for (let gz = 0; gz < gridSize; gz++) {
    const wz = -half + (gz + 0.5) * cellSize;
    for (let gx = 0; gx < gridSize; gx++) {
      const wx = -half + (gx + 0.5) * cellSize;
      const idx = gz * gridSize + gx;

      const insideObstacle = obstacles.some((o) => {
        if (o.kind === 'pine' || o.kind === 'lamp' || o.kind === 'snowman') return false;
        const dx = wx - o.x;
        const dz = wz - o.z;
        if (o.isCircle && o.collisionRadius) {
          return dx * dx + dz * dz < (o.collisionRadius + 0.2) * (o.collisionRadius + 0.2);
        }
        return Math.abs(dx) < o.halfW + 0.25 && Math.abs(dz) < o.halfD + 0.25;
      });

      const onRoad = !insideObstacle && roadRects.some((r) => pointInRect(wx, wz, r, 0));

      const driftWave =
        0.5 +
        0.24 * Math.sin(wx * 0.28 + usedSeed * 0.001) * Math.cos(wz * 0.24 - rIdx * 0.5) +
        0.16 * Math.sin((wx + wz) * 0.43 + rIdx);

      if (onRoad) {
        snowableMask[idx] = 1;
        const d = Math.max(0.62, Math.min(1.62, (0.68 + driftWave * 0.36) * snowDepthScale));
        initialSnow[idx] = d;
        totalSnowableWeight += 1;
      } else {
        snowableMask[idx] = 0;
        initialSnow[idx] = insideObstacle ? 0.25 : 0.78 + driftWave * 0.28;
      }
    }
  }

  // Carve a crisp short starting pad around spawn so cobblestone contrast is immediately visible
  const clearPadRadius = 2.6;
  const backX = -Math.sin(spawnAngle);
  const backZ = -Math.cos(spawnAngle);
  for (let gz = 0; gz < gridSize; gz++) {
    const wz = -half + (gz + 0.5) * cellSize;
    for (let gx = 0; gx < gridSize; gx++) {
      const wx = -half + (gx + 0.5) * cellSize;
      const d1 = Math.hypot(wx - spawnX, wz - spawnZ);
      const d2 = Math.hypot(wx - (spawnX + backX * 1.4), wz - (spawnZ + backZ * 1.4));
      if (d1 < clearPadRadius || d2 < clearPadRadius * 0.85) {
        if (snowableMask[gz * gridSize + gx] === 1) {
          initialSnow[gz * gridSize + gx] = 0;
        }
      }
    }
  }

  // Escalating target clear % & timer scaled cleanly across 50 levels and randomized road area
  const targetPercent = Math.min(92, Math.round(66 + (rIdx - 1) * 0.54));
  const roadAreaSqM = totalSnowableWeight * cellSize * cellSize;
  const secondsPerSqM = Math.max(0.064, 0.118 - (rIdx - 1) * 0.0011);
  const baseDuration = Math.round(Math.max(52, Math.min(145, 32 + roadAreaSqM * secondsPerSqM)));

  return {
    round: rIdx,
    seed: usedSeed,
    name,
    difficultyLabel: getDifficultyTier(rIdx),
    snowDepthScale,
    worldSize,
    gridSize,
    targetPercent,
    baseDuration,
    spawnX,
    spawnZ,
    spawnAngle,
    roadRects,
    obstacles,
    pickups,
    initialSnow,
    snowableMask,
    totalSnowableWeight,
    palette: getPaletteForRound(rIdx),
  };
}
