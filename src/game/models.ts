import * as THREE from 'three';
import type { BlockObstacle, PickupDef } from './types';

export interface PlowRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  bladePivot: THREE.Group;
  beaconGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  brakeMat: THREE.MeshStandardMaterial;
  exhaustWorldOffset: THREE.Vector3;
  shadowDisc: THREE.Mesh;
}

/**
 * Shared cozy Nordic material library for consistent PBR roughness/metalness contrast.
 */
export interface WorldMaterials {
  snowCap: THREE.MeshStandardMaterial;
  trimCream: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  brickChimney: THREE.MeshStandardMaterial;
  windowLit: THREE.MeshStandardMaterial;
  pineDark: THREE.MeshStandardMaterial;
  pineLight: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  awningRed: THREE.MeshStandardMaterial;
  awningCream: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  cocoaCeramic: THREE.MeshStandardMaterial;
  cocoaLiquid: THREE.MeshStandardMaterial;
  scarf: THREE.MeshStandardMaterial;
  carrot: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createWorldMaterials(clockTex: THREE.CanvasTexture): WorldMaterials & { clockFace: THREE.MeshStandardMaterial } {
  const snowCap = new THREE.MeshStandardMaterial({ color: 0xe6eef6, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.25 });
  const trimCream = new THREE.MeshStandardMaterial({ color: 0xe4d7c1, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.35 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x4b3022, roughness: 0.84, metalness: 0.0, envMapIntensity: 0.3 });
  const brickChimney = new THREE.MeshStandardMaterial({ color: 0x7c3b2c, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.3 });
  const windowLit = new THREE.MeshStandardMaterial({
    color: 0xffc86b,
    emissive: 0xff9424,
    emissiveIntensity: 1.05,
    roughness: 0.24,
    metalness: 0.05,
  });
  const pineDark = new THREE.MeshStandardMaterial({ color: 0x1e4032, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.25 });
  const pineLight = new THREE.MeshStandardMaterial({ color: 0x2b5743, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.25 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x252c36, roughness: 0.42, metalness: 0.72 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x778391, roughness: 0.88, metalness: 0.04, envMapIntensity: 0.3 });
  const awningRed = new THREE.MeshStandardMaterial({ color: 0xb03a2a, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.3 });
  const awningCream = new THREE.MeshStandardMaterial({ color: 0xede5d3, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.3 });
  const lampGlow = new THREE.MeshStandardMaterial({
    color: 0xffebb3,
    emissive: 0xffaf38,
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf0b22e,
    emissive: 0xb36d00,
    emissiveIntensity: 0.28,
    roughness: 0.22,
    metalness: 0.86,
  });
  const cocoaCeramic = new THREE.MeshStandardMaterial({ color: 0xba3f28, roughness: 0.3, metalness: 0.05 });
  const cocoaLiquid = new THREE.MeshStandardMaterial({ color: 0x452616, roughness: 0.22, metalness: 0.0 });
  const scarf = new THREE.MeshStandardMaterial({ color: 0xc2382b, roughness: 0.85 });
  const carrot = new THREE.MeshStandardMaterial({ color: 0xe06918, roughness: 0.65 });
  const clockFace = new THREE.MeshStandardMaterial({
    map: clockTex,
    emissive: 0xffd27d,
    emissiveIntensity: 0.34,
    roughness: 0.35,
  });

  const all = [
    snowCap,
    trimCream,
    woodDark,
    brickChimney,
    windowLit,
    pineDark,
    pineLight,
    iron,
    stone,
    awningRed,
    awningCream,
    lampGlow,
    gold,
    cocoaCeramic,
    cocoaLiquid,
    scarf,
    carrot,
    clockFace,
  ];

  return {
    snowCap,
    trimCream,
    woodDark,
    brickChimney,
    windowLit,
    pineDark,
    pineLight,
    iron,
    stone,
    awningRed,
    awningCream,
    lampGlow,
    gold,
    cocoaCeramic,
    cocoaLiquid,
    scarf,
    carrot,
    clockFace,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

/**
 * Composite multi-part vintage Nordic snowplow truck.
 * Faces +Z in local space so rotation.y = spawnAngle maps cleanly with (sin(a), cos(a)).
 */
export function buildSnowplowTruck(shadowTex: THREE.CanvasTexture): PlowRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const paintRed = new THREE.MeshStandardMaterial({ color: 0xb63925, roughness: 0.36, metalness: 0.14 });
  const paintCream = new THREE.MeshStandardMaterial({ color: 0xeee4d2, roughness: 0.48, metalness: 0.04, envMapIntensity: 0.4 });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x202730, roughness: 0.68, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x191d23, roughness: 0.92, metalness: 0.0 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xd99b2d, roughness: 0.28, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e8, roughness: 0.18, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182738,
    roughness: 0.12,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const bladeAmber = new THREE.MeshStandardMaterial({ color: 0xe89417, roughness: 0.32, metalness: 0.25 });
  const bladeSteel = new THREE.MeshStandardMaterial({ color: 0x5d6978, roughness: 0.38, metalness: 0.78 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff6d1,
    emissive: 0xffd778,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xd93529,
    emissive: 0xb81a10,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffb326,
    emissive: 0xff9d00,
    emissiveIntensity: 1.6,
    roughness: 0.18,
  });

  // Soft contact shadow grounded right below tires
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 5.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.78 }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(0, 0.025, 0.25);
  root.add(shadowDisc);

  // Chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.34, 3.15), chassisMat);
  chassis.position.set(0, 0.56, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyTilt.add(chassis);

  // Rear flatbed cargo hopper with warm sand/salt mound
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.64, 1.55), paintRed);
  bed.position.set(0, 0.98, -0.82);
  bed.castShadow = true;
  bed.receiveShadow = true;
  bodyTilt.add(bed);

  // Salt hopper mound inside bed
  const saltMound = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.32, 1.24),
    new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.9 }),
  );
  saltMound.position.set(0, 1.32, -0.82);
  bodyTilt.add(saltMound);

  // Wood/metal side rails on bed
  const railGeo = new THREE.BoxGeometry(0.08, 0.22, 1.48);
  for (const sx of [-0.84, 0.84]) {
    const rail = new THREE.Mesh(railGeo, paintCream);
    rail.position.set(sx, 1.38, -0.82);
    rail.castShadow = true;
    bodyTilt.add(rail);
  }

  // Forward cab lower body (red)
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 1.35), paintRed);
  cabLower.position.set(0, 1.02, 0.58);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  bodyTilt.add(cabLower);

  // Engine hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.56, 0.88), paintRed);
  hood.position.set(0, 0.95, 1.22);
  hood.castShadow = true;
  bodyTilt.add(hood);

  // Cream upper cabin & roof bevel
  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, 1.15), paintCream);
  cabUpper.position.set(0, 1.66, 0.45);
  cabUpper.castShadow = true;
  bodyTilt.add(cabUpper);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.24), paintCream);
  roofCap.position.set(0, 2.06, 0.45);
  roofCap.castShadow = true;
  bodyTilt.add(roofCap);

  // Glossy windshield & side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.08), glassMat);
  windshield.position.set(0, 1.68, 1.02);
  bodyTilt.add(windshield);

  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.08), glassMat);
  rearWin.position.set(0, 1.7, -0.13);
  bodyTilt.add(rearWin);

  const sideWinGeo = new THREE.BoxGeometry(0.08, 0.46, 0.78);
  for (const sx of [-0.8, 0.8]) {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(sx, 1.68, 0.48);
    bodyTilt.add(sw);
  }

  // Front grille & twin warm round headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.08), chromeMat);
  grille.position.set(0, 0.94, 1.66);
  bodyTilt.add(grille);

  const hlGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 14);
  hlGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(sx, 0.96, 1.67);
    bodyTilt.add(hl);
  }

  // Taillights
  const tlGeo = new THREE.BoxGeometry(0.28, 0.14, 0.08);
  for (const sx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(tlGeo, brakeMat);
    tl.position.set(sx, 0.88, -1.61);
    bodyTilt.add(tl);
  }

  // Vertical chrome exhaust stack
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 1.25, 10), chromeMat);
  exhaust.position.set(0.84, 1.68, -0.02);
  exhaust.castShadow = true;
  bodyTilt.add(exhaust);

  // Rotating roof amber beacon
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 2.22, 0.48);
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12), chassisMat);
  const beaconDome = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 12), beaconMat);
  beaconDome.position.y = 0.16;
  const beaconVisor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.06), chromeMat);
  beaconVisor.position.set(0, 0.16, 0.15);
  beaconGroup.add(beaconBase, beaconDome, beaconVisor);
  bodyTilt.add(beaconGroup);

  // 4 chunky treaded winter wheels with front steering pivots
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.38, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.42, 12);
  hubGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const wheelPositions: Array<[number, number, boolean]> = [
    [-0.92, 0.96, true],
    [0.92, 0.96, true],
    [-0.92, -0.92, false],
    [0.92, -0.92, false],
  ];

  for (const [wx, wz, isFront] of wheelPositions) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    tire.add(hub);
    tire.castShadow = true;
    wheels.push(tire);
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.46, wz);
      pivot.add(tire);
      root.add(pivot);
      frontWheelPivots.push(pivot);
    } else {
      tire.position.set(wx, 0.46, wz);
      root.add(tire);
    }
  }

  // Heavy angled front snowplow blade pivot (scales X smoothly with Wide Blade upgrade!)
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0, 0.48, 2.02);
  root.add(bladePivot);

  // Twin hydraulic mount arms
  const armGeo = new THREE.BoxGeometry(0.14, 0.16, 0.65);
  for (const sx of [-0.55, 0.55]) {
    const arm = new THREE.Mesh(armGeo, bladeSteel);
    arm.position.set(sx, 0.04, -0.25);
    arm.castShadow = true;
    bladePivot.add(arm);
  }

  // Curved moldboard profile extruded horizontally
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.38);
  bladeShape.quadraticCurveTo(0.28, -0.1, 0.12, 0.46);
  bladeShape.lineTo(-0.04, 0.44);
  bladeShape.quadraticCurveTo(0.08, -0.05, -0.16, -0.38);
  bladeShape.closePath();

  const moldGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 3.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  moldGeo.center();
  moldGeo.rotateY(Math.PI / 2);

  const bladeHolder = new THREE.Group();
  bladeHolder.rotation.y = 0.12; // subtle authentic angled throw
  bladePivot.add(bladeHolder);

  const moldboard = new THREE.Mesh(moldGeo, bladeAmber);
  moldboard.castShadow = true;
  moldboard.receiveShadow = true;
  bladeHolder.add(moldboard);

  // Steel bottom scraper edge
  const scraper = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.14, 0.12), bladeSteel);
  scraper.position.set(0, -0.36, 0.08);
  bladeHolder.add(scraper);

  // Orange side marker flags on blade tips so player reads exact plow width!
  const flagPoleGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff6f2c, emissive: 0xd94800, emissiveIntensity: 0.35, roughness: 0.4 });
  for (const sx of [-1.52, 1.52]) {
    const pole = new THREE.Mesh(flagPoleGeo, flagMat);
    pole.position.set(sx, 0.64, 0.02);
    bladeHolder.add(pole);
  }

  return {
    root,
    bodyTilt,
    bladePivot,
    beaconGroup,
    wheels,
    frontWheelPivots,
    brakeMat,
    exhaustWorldOffset: new THREE.Vector3(0.84, 2.35, -0.02),
    shadowDisc,
  };
}

/**
 * Builds composite cozy Alpine cottages, bakeries, clocktowers, pines, snowmen, lamps, stalls, and fountains.
 */
export function buildObstacleMesh(
  o: BlockObstacle,
  mats: WorldMaterials & { clockFace: THREE.MeshStandardMaterial },
  shadowTex?: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  g.rotation.y = o.rotY;

  // Soft radial contact shadow beneath every solid structure & prop for crisp grounding
  if (shadowTex && o.kind !== 'lamp') {
    const sw = o.isCircle ? (o.collisionRadius ?? 1) * 2.8 : o.halfW * 2.65;
    const sd = o.isCircle ? (o.collisionRadius ?? 1) * 2.8 : o.halfD * 2.65;
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sd),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.42 }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    g.add(sh);
  }

  switch (o.kind) {
    case 'cottage_red':
    case 'cottage_blue':
    case 'cottage_ochre':
    case 'bakery': {
      const wallHex =
        o.kind === 'cottage_red'
          ? 0xa94232
          : o.kind === 'cottage_blue'
            ? 0x426485
            : o.kind === 'cottage_ochre'
              ? 0xc49043
              : 0xdccdb3;
      const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.82, envMapIntensity: 0.3 });
      const w = o.halfW * 2 - 0.15;
      const d = o.halfD * 2 - 0.15;
      const h = o.kind === 'bakery' ? 3.0 : 2.6;

      // Stone foundation
      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.46, d + 0.22), mats.stone);
      base.position.y = 0.23;
      base.receiveShadow = true;
      base.castShadow = true;
      g.add(base);

      // Main walls
      const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      walls.position.y = 0.46 + h * 0.5;
      walls.castShadow = true;
      walls.receiveShadow = true;
      g.add(walls);

      // Timber corner pilasters
      const cornerGeo = new THREE.BoxGeometry(0.18, h + 0.08, 0.18);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(cornerGeo, mats.woodDark);
          post.position.set(sx * (w * 0.5), 0.46 + h * 0.5, sz * (d * 0.5));
          g.add(post);
        }
      }

      // Steeply pitched Nordic gable roof with snow blanket
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-d * 0.64, 0);
      roofShape.lineTo(0, 2.05);
      roofShape.lineTo(d * 0.64, 0);
      roofShape.closePath();
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: w + 0.72, bevelEnabled: false });
      roofGeo.center();
      roofGeo.rotateY(Math.PI / 2);

      const roofTimber = new THREE.Mesh(roofGeo, mats.woodDark);
      roofTimber.position.y = 0.46 + h + 0.85;
      roofTimber.castShadow = true;
      g.add(roofTimber);

      // Thick snow cap layer slightly raised above timber roof
      const snowCap = new THREE.Mesh(roofGeo, mats.snowCap);
      snowCap.scale.set(1.03, 0.88, 1.01);
      snowCap.position.y = 0.46 + h + 1.02;
      snowCap.castShadow = true;
      snowCap.receiveShadow = true;
      g.add(snowCap);

      // Brick chimney with dark cap rim
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.9, 0.62), mats.brickChimney);
      chimney.position.set(w * 0.24, 0.46 + h + 1.48, -d * 0.18);
      chimney.castShadow = true;
      const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.76), mats.stone);
      chimCap.position.set(w * 0.24, 0.46 + h + 2.46, -d * 0.18);
      g.add(chimney, chimCap);

      // Warm glowing windows with cross mullions & timber shutters
      const winGeo = new THREE.BoxGeometry(0.68, 0.78, 0.08);
      const frameGeo = new THREE.BoxGeometry(0.84, 0.94, 0.06);
      const mullVGeo = new THREE.BoxGeometry(0.06, 0.82, 0.1);
      const mullHGeo = new THREE.BoxGeometry(0.72, 0.06, 0.1);
      const shutterGeo = new THREE.BoxGeometry(0.22, 0.84, 0.07);
      const winPositions = [-w * 0.27, w * 0.27];
      for (const side of [1, -1]) {
        for (const wx of winPositions) {
          const zBase = side * (d * 0.5 + 0.03);
          const frame = new THREE.Mesh(frameGeo, mats.trimCream);
          frame.position.set(wx, 1.72, zBase);
          const pane = new THREE.Mesh(winGeo, mats.windowLit);
          pane.position.set(wx, 1.72, zBase + side * 0.02);
          const mv = new THREE.Mesh(mullVGeo, mats.woodDark);
          mv.position.set(wx, 1.72, zBase + side * 0.03);
          const mh = new THREE.Mesh(mullHGeo, mats.woodDark);
          mh.position.set(wx, 1.72, zBase + side * 0.03);
          const shL = new THREE.Mesh(shutterGeo, mats.woodDark);
          shL.position.set(wx - 0.52, 1.72, zBase + side * 0.01);
          const shR = new THREE.Mesh(shutterGeo, mats.woodDark);
          shR.position.set(wx + 0.52, 1.72, zBase + side * 0.01);
          g.add(frame, pane, mv, mh, shL, shR);
        }
      }

      // Cozy front door + glowing porch lantern
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.48, 0.08), mats.trimCream);
      doorFrame.position.set(0, 1.15, d * 0.5 + 0.03);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.35, 0.1), mats.woodDark);
      door.position.set(0, 1.1, d * 0.5 + 0.05);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.lampGlow);
      lantern.position.set(0.58, 1.98, d * 0.5 + 0.22);
      g.add(doorFrame, door, lantern);

      // Striped bakery awning
      if (o.kind === 'bakery') {
        for (let i = -2; i <= 2; i++) {
          const stripe = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.14, 0.95),
            i % 2 === 0 ? mats.awningRed : mats.awningCream,
          );
          stripe.position.set(i * 0.55, 2.18, d * 0.5 + 0.48);
          stripe.rotation.x = 0.28;
          stripe.castShadow = true;
          g.add(stripe);
        }
      }
      break;
    }

    case 'clocktower': {
      const w = o.halfW * 2 - 0.35;
      // Stone plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.4, w + 0.4), mats.stone);
      plinth.position.y = 0.7;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      g.add(plinth);

      // Tall cream-stone tower shaft
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, 6.4, w), mats.trimCream);
      shaft.position.y = 4.6;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      g.add(shaft);

      // Timber corner bands
      const bandGeo = new THREE.BoxGeometry(w + 0.28, 0.36, w + 0.28);
      for (const by of [3.5, 6.2, 7.8]) {
        const band = new THREE.Mesh(bandGeo, mats.woodDark);
        band.position.y = by;
        g.add(band);
      }

      // Clockfaces on all 4 sides
      const faceGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.12, 20);
      faceGeo.rotateX(Math.PI / 2);
      const dirs: Array<[number, number, number]> = [
        [0, w * 0.5 + 0.04, 0],
        [0, -w * 0.5 - 0.04, Math.PI],
        [w * 0.5 + 0.04, 0, Math.PI / 2],
        [-w * 0.5 - 0.04, 0, -Math.PI / 2],
      ];
      for (const [fx, fz, rot] of dirs) {
        const face = new THREE.Mesh(faceGeo, mats.clockFace);
        face.position.set(fx, 6.85, fz);
        face.rotation.y = rot;
        g.add(face);
      }

      // Steep pyramidal copper-slate spire + snowy rim
      const spireMat = new THREE.MeshStandardMaterial({ color: 0x3b5968, roughness: 0.45, metalness: 0.35 });
      const spire = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 3.3, 4), spireMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = 9.45;
      spire.castShadow = true;
      g.add(spire);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.55, 1.8, 4), mats.snowCap);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 10.35;
      g.add(cap);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mats.gold);
      finial.position.y = 11.25;
      g.add(finial);
      break;
    }

    case 'pine': {
      const h = o.height;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, h * 0.32, 8), mats.woodDark);
      trunk.position.y = h * 0.16;
      trunk.castShadow = true;
      g.add(trunk);

      const tiers = 3;
      for (let i = 0; i < tiers; i++) {
        const r = 1.48 - i * 0.36;
        const th = h * 0.36 - i * 0.18;
        const y = h * 0.28 + i * (h * 0.23);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, th, 8), i % 2 === 0 ? mats.pineDark : mats.pineLight);
        cone.position.y = y + th * 0.5;
        cone.castShadow = true;
        cone.receiveShadow = true;
        g.add(cone);

        // Snow cap tuft resting on each tier tip
        const snowCone = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, th * 0.42, 8), mats.snowCap);
        snowCone.position.y = y + th * 0.8;
        g.add(snowCone);
      }
      break;
    }

    case 'lamp': {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.2, 8), mats.iron);
      post.position.y = 1.6;
      post.castShadow = true;
      g.add(post);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.35, 8), mats.iron);
      base.position.y = 0.175;
      g.add(base);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mats.lampGlow);
      globe.position.y = 3.35;
      g.add(globe);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 8), mats.iron);
      cap.position.y = 3.65;
      g.add(cap);
      break;
    }

    case 'snowman': {
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), mats.snowCap);
      b1.position.y = 0.48;
      b1.castShadow = true;
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), mats.snowCap);
      b2.position.y = 1.18;
      b2.castShadow = true;
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), mats.snowCap);
      b3.position.y = 1.72;
      b3.castShadow = true;
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.08, 8, 14), mats.scarf);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.48;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), mats.carrot);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 1.72, 0.36);
      const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12), mats.iron);
      hatBrim.position.y = 1.98;
      const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.38, 12), mats.iron);
      hatTop.position.y = 2.18;
      g.add(b1, b2, b3, scarf, nose, hatBrim, hatTop);
      break;
    }

    case 'fountain': {
      const r = o.collisionRadius ?? 1.85;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.12, 0.65, 16), mats.stone);
      rim.position.y = 0.325;
      rim.castShadow = true;
      rim.receiveShadow = true;
      g.add(rim);

      const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xaed4ee, roughness: 0.16, metalness: 0.1, clearcoat: 0.9 });
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.28, r - 0.28, 0.56, 16), iceMat);
      basin.position.y = 0.35;
      g.add(basin);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 1.45, 12), mats.stone);
      pedestal.position.y = 1.05;
      pedestal.castShadow = true;
      g.add(pedestal);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.38, 0.32, 12), mats.stone);
      bowl.position.y = 1.72;
      g.add(bowl);

      const snowTuft = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), mats.snowCap);
      snowTuft.scale.set(1.2, 0.55, 1.2);
      snowTuft.position.y = 1.95;
      g.add(snowTuft);
      break;
    }

    case 'stall': {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 1.15), mats.woodDark);
      counter.position.y = 0.475;
      counter.castShadow = true;
      g.add(counter);

      for (const sx of [-0.96, 0.96]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.45, 8), mats.woodDark);
        post.position.set(sx, 1.6, 0.48);
        g.add(post);
      }

      for (let i = -2; i <= 2; i++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.14, 1.5),
          i % 2 === 0 ? mats.awningRed : mats.awningCream,
        );
        stripe.position.set(i * 0.48, 2.28, 0.05);
        stripe.rotation.x = 0.22;
        stripe.castShadow = true;
        g.add(stripe);
      }
      const snowTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 1.35), mats.snowCap);
      snowTop.position.set(0, 2.4, 0.04);
      snowTop.rotation.x = 0.22;
      g.add(snowTop);
      break;
    }
  }

  return g;
}

/**
 * Builds floating glowing Hot Cocoa mug or Brass Bell pickup.
 */
export function buildPickupMesh(p: PickupDef, mats: WorldMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(p.x, 1.15, p.z);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.72, 20),
    new THREE.MeshBasicMaterial({
      color: p.kind === 'bell' ? 0xffcb4d : 0xff8a5b,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.95;
  g.add(ring);

  if (p.kind === 'bell') {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.44, 0.58, 14), mats.gold);
    bell.castShadow = true;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 12), mats.gold);
    crown.position.y = 0.34;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), mats.iron);
    clapper.position.y = -0.32;
    g.add(bell, crown, clapper);
  } else {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.56, 14), mats.cocoaCeramic);
    mug.castShadow = true;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 12, Math.PI), mats.cocoaCeramic);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.28, 0, 0);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 12), mats.cocoaLiquid);
    liquid.position.y = 0.26;
    const foam = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mats.snowCap);
    foam.position.set(-0.08, 0.32, 0.04);
    const foam2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.snowCap);
    foam2.position.set(0.1, 0.31, -0.06);
    g.add(mug, handle, liquid, foam, foam2);
  }

  return g;
}
