import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { generateBlockLayout } from './levels';
import {
  buildObstacleMesh,
  buildPickupMesh,
  buildSnowplowTruck,
  createWorldMaterials,
  type PlowRig,
  type WorldMaterials,
} from './models';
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
  createClockFaceTexture,
  createContactShadowTexture,
  createGroundTexture,
  createSnowBumpTexture,
} from './textures';
import type {
  BlockLayout,
  DriftComboState,
  GamePhase,
  HudSnapshot,
  UpgradeKey,
  UpgradeLevels,
} from './types';
import {
  computePlowStats,
  DEFAULT_UPGRADES,
  loadSaveData,
  persistSaveData,
  purchaseUpgrade,
} from './upgrades';

interface ParticleItem {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  gravity: number;
  isSmoke: boolean;
}

export interface TouchInputState {
  forward: number; // -1..1
  steer: number; // -1..1
  drift: boolean;
}

// Pre-allocated scratch math helpers (zero GC in loop)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _exhaustPos = new THREE.Vector3();
const _colorTmp = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class DriftplowEngine {
  private mount: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private isSoftwareGl: boolean;
  private sound: SoundEngine;
  private mats: WorldMaterials & { clockFace: THREE.MeshStandardMaterial };
  private snowBumpTex: THREE.CanvasTexture;
  private contactShadowTex: THREE.CanvasTexture;
  private clockTex: THREE.CanvasTexture;
  private groundTex: THREE.CanvasTexture | null = null;
  private groundMesh: THREE.Mesh | null = null;
  private snowMesh: THREE.Mesh | null = null;
  private snowGeo: THREE.BufferGeometry | null = null;
  private snowPosAttr: THREE.BufferAttribute | null = null;
  private snowColorAttr: THREE.BufferAttribute | null = null;
  private blockGroup = new THREE.Group();
  private perimeterGroup = new THREE.Group();
  private pickupMeshes: Array<{ id: string; mesh: THREE.Group; baseY: number; phase: number }> = [];
  private plow: PlowRig;
  private chimneyPositions: THREE.Vector3[] = [];

  // Particle pool (InstancedMesh)
  private readonly maxParticles = 240;
  private particles: ParticleItem[] = [];
  private snowParticleMesh: THREE.InstancedMesh;
  private smokeParticleMesh: THREE.InstancedMesh;
  private snowParticleIdx = 0;
  private smokeParticleIdx = 0;

  // Ambient falling snowfall
  private fallPoints: THREE.Points;
  private fallPositions: Float32Array;
  private readonly fallCount = 420;

  // Game state
  private phase: GamePhase = 'title';
  private layout: BlockLayout;
  private snowGrid: Float32Array = new Float32Array(0);
  private round = 1;
  private upgrades: UpgradeLevels = { ...DEFAULT_UPGRADES };
  private coins = 0;
  private roundCoins = 0;
  private score = 0;
  private bestScore = 0;
  private bestRound = 1;
  private timeRemaining = 70;
  private duration = 70;
  private clearedPercent = 0;
  private combo: DriftComboState = createInitialComboState();
  private endReason: HudSnapshot['endReason'];
  private timeBonus = 0;
  private extraPercentBonus = 0;

  // Plow kinematics
  private px = 0;
  private pz = 15;
  private vx = 0;
  private vz = 0;
  private heading = Math.PI; // 0 = +Z
  private visualYaw = Math.PI;
  private steerAngle = 0;
  private wheelSpin = 0;
  private isDrifting = false;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private bladeBounce = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private bumpCooldown = 0;
  private smokeTimer = 0;
  private chimneyTimer = 0;
  private titleOrbitAngle = 0.6;
  private elapsedTime = 0;

  // Camera smoothing
  private camPosCurrent = new THREE.Vector3(24, 24, 28);
  private camLookCurrent = new THREE.Vector3(0, 0, 2);

  // Input state
  private keys = new Set<string>();
  private touch: TouchInputState = { forward: 0, steer: 0, drift: false };
  private frameId = 0;
  private lastFrameMs = 0;
  private lastHudEmitMs = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private contextLost = false;
  private nextSmokeTime = 0;
  private snowDirtyCount = 0;

  constructor(mount: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void, autostart = false) {
    this.mount = mount;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    const save = loadSaveData();
    this.bestScore = save.bestScore;
    this.bestRound = save.bestRound;

    this.sound = new SoundEngine();
    this.sound.setMuted(save.muted);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.mount.appendChild(this.renderer.domElement);

    // Scene & Camera (low-FOV isometric feel!)
    this.scene = new THREE.Scene();
    const w = Math.max(320, mount.clientWidth || window.innerWidth);
    const h = Math.max(240, mount.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);

    this.camera = new THREE.PerspectiveCamera(28, w / h, 0.5, 220);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    // Procedural RoomEnvironment PMREM reflections (on every device)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Lighting rig: warm golden sun key (angled lower for crisp snow contour relief) + cool winter sky hemisphere
    this.hemiLight = new THREE.HemisphereLight(0x8bbbe8, 0x5c7696, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe2b0, 1.55);
    this.sunLight.position.set(28, 19, 17);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 92;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0xa8d4ff, 0.65);
    rimLight.position.set(-22, 16, -24);
    this.scene.add(rimLight);

    // Shared procedural textures & materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.snowBumpTex = createSnowBumpTexture(maxAniso);
    this.contactShadowTex = createContactShadowTexture();
    this.clockTex = createClockFaceTexture();
    this.mats = createWorldMaterials(this.clockTex);

    // Extended outer snowy countryside ground & gentle rolling horizon hills
    this.buildOuterTerrain();

    // Scene block container
    this.scene.add(this.blockGroup);

    // Hero Snowplow Truck
    this.plow = buildSnowplowTruck(this.contactShadowTex);
    this.scene.add(this.plow.root);

    // Pooled snow spray & smoke InstancedMeshes
    const snowPGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const snowPMat = new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.75 });
    this.snowParticleMesh = new THREE.InstancedMesh(snowPGeo, snowPMat, this.maxParticles);
    this.snowParticleMesh.frustumCulled = false;
    this.snowParticleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const smokePGeo = new THREE.IcosahedronGeometry(0.28, 1);
    const smokePMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf2,
      roughness: 0.95,
      transparent: true,
      opacity: 0.62,
    });
    this.smokeParticleMesh = new THREE.InstancedMesh(smokePGeo, smokePMat, 80);
    this.smokeParticleMesh.frustumCulled = false;
    this.smokeParticleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        gravity: 9.8,
        isSmoke: false,
      });
      this.snowParticleMesh.setMatrixAt(i, _mat4);
    }
    for (let i = 0; i < 80; i++) {
      this.smokeParticleMesh.setMatrixAt(i, _mat4);
    }
    this.scene.add(this.snowParticleMesh);
    this.scene.add(this.smokeParticleMesh);

    // Gentle falling snow particles
    this.fallPositions = new Float32Array(this.fallCount * 3);
    for (let i = 0; i < this.fallCount; i++) {
      this.fallPositions[i * 3] = (Math.random() - 0.5) * 62;
      this.fallPositions[i * 3 + 1] = Math.random() * 24;
      this.fallPositions[i * 3 + 2] = (Math.random() - 0.5) * 62;
    }
    const fallGeo = new THREE.BufferGeometry();
    fallGeo.setAttribute('position', new THREE.BufferAttribute(this.fallPositions, 3));
    const fallMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.fallPoints = new THREE.Points(fallGeo, fallMat);
    this.scene.add(this.fallPoints);

    // Load Block 1 immediately so the Title Screen shows the living village!
    this.layout = generateBlockLayout(1);
    this.loadBlock(1);

    // Events & ResizeObserver
    this.bindEvents();

    if (autostart) {
      this.startNewGame(false);
    } else {
      this.setPhase('title');
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastFrameMs = performance.now();
    this.tick();
  }

  private buildOuterTerrain(): void {
    // Broad surrounding snow plain extending far into horizon fog
    const outerGeo = new THREE.PlaneGeometry(240, 240);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xd0deec,
      roughness: 0.94,
      bumpMap: this.snowBumpTex,
      bumpScale: 0.055,
      envMapIntensity: 0.2,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.y = -0.04;
    outer.receiveShadow = true;
    this.scene.add(outer);
    this.scene.add(this.perimeterGroup);
  }

  private rebuildPerimeter(worldSize: number): void {
    while (this.perimeterGroup.children.length > 0) {
      this.perimeterGroup.remove(this.perimeterGroup.children[0]);
    }

    const fenceHalf = worldSize * 0.5;
    const postGeo = new THREE.BoxGeometry(0.24, 0.95, 0.24);
    const segmentStep = 4.0;
    const spanLen = worldSize;
    const segments = Math.max(4, Math.ceil(spanLen / segmentStep));
    const actualStep = spanLen / segments;
    const railGeoX = new THREE.BoxGeometry(actualStep, 0.14, 0.14);
    const railGeoZ = new THREE.BoxGeometry(0.14, 0.14, actualStep);

    for (let i = 0; i <= segments; i++) {
      const s = -fenceHalf + i * actualStep;
      const postCoords: Array<[number, number]> = [
        [s, -fenceHalf],
        [s, fenceHalf],
        [-fenceHalf, s],
        [fenceHalf, s],
      ];
      for (const [fx, fz] of postCoords) {
        const post = new THREE.Mesh(postGeo, this.mats.woodDark);
        post.position.set(fx, 0.45, fz);
        post.castShadow = true;
        this.perimeterGroup.add(post);
      }
      if (i < segments) {
        const mid = s + actualStep * 0.5;
        for (const edge of [-fenceHalf, fenceHalf]) {
          const rx = new THREE.Mesh(railGeoX, this.mats.woodDark);
          rx.position.set(mid, 0.65, edge);
          const rz = new THREE.Mesh(railGeoZ, this.mats.woodDark);
          rz.position.set(edge, 0.65, mid);
          this.perimeterGroup.add(rx, rz);
        }
      }
    }

    // Dense outer alpine pine forest ring scaling cleanly outside fenceHalf
    const treeCount = Math.min(110, Math.round(56 + worldSize * 0.95));
    const coneGeo = new THREE.ConeGeometry(1.9, 4.6, 7);
    const capGeo = new THREE.ConeGeometry(1.3, 1.9, 7);
    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.36, 1.6, 6);

    const coneInst = new THREE.InstancedMesh(coneGeo, this.mats.pineDark, treeCount);
    const capInst = new THREE.InstancedMesh(capGeo, this.mats.snowCap, treeCount);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, this.mats.woodDark, treeCount);

    const ringMin = fenceHalf + 4.2;
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + Math.sin(i * 3.1) * 0.12;
      // Place trees outside the square fence perimeter (square-aware radial offset)
      const cosA = Math.abs(Math.cos(angle));
      const sinA = Math.abs(Math.sin(angle));
      const squareDist = ringMin / Math.max(cosA, sinA, 0.001);
      const dist = squareDist + (i % 4) * 2.8 + Math.abs(Math.cos(i * 2.7)) * 3.8;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      const s = 0.85 + ((i * 37) % 10) * 0.045;

      _pos.set(tx, 0.8 * s, tz);
      _quat.setFromEuler(new THREE.Euler(0, i * 1.1, 0));
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      trunkInst.setMatrixAt(i, _mat4);

      _pos.set(tx, 3.1 * s, tz);
      _mat4.compose(_pos, _quat, _scale);
      coneInst.setMatrixAt(i, _mat4);
      _colorTmp.setHSL(0.41 + ((i % 7) - 3) * 0.012, 0.32, 0.22 + (i % 4) * 0.03);
      coneInst.setColorAt(i, _colorTmp);

      _pos.set(tx, 4.5 * s, tz);
      _mat4.compose(_pos, _quat, _scale);
      capInst.setMatrixAt(i, _mat4);
    }
    coneInst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    trunkInst.computeBoundingSphere();
    this.perimeterGroup.add(trunkInst, coneInst, capInst);

    // Subtle rolling snow hills framing the horizon beyond the forest ring
    const hillGeo = new THREE.SphereGeometry(12, 14, 10);
    hillGeo.scale(1.8, 0.32, 1.3);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xe6eff6, roughness: 0.94, envMapIntensity: 0.2 });
    const hDist = fenceHalf + 22;
    const hills: Array<[number, number, number]> = [
      [-hDist * 0.85, -2, -hDist],
      [hDist * 0.65, -2.5, -hDist * 1.05],
      [hDist * 1.05, -2, -hDist * 0.2],
      [-hDist * 1.05, -2.2, hDist * 0.35],
      [0, -2.6, hDist * 1.15],
    ];
    for (const [hx, hy, hz] of hills) {
      const m = new THREE.Mesh(hillGeo, hillMat);
      m.position.set(hx, hy, hz);
      this.perimeterGroup.add(m);
    }
  }

  private loadBlock(roundNum: number): void {
    this.round = roundNum;
    this.layout = generateBlockLayout(roundNum);
    this.snowGrid = new Float32Array(this.layout.initialSnow);
    const stats = computePlowStats(this.upgrades);

    this.rebuildPerimeter(this.layout.worldSize);

    // Fit directional shadow frustum cleanly to current random arena size
    const shHalf = this.layout.worldSize * 0.62;
    this.sunLight.shadow.camera.left = -shHalf;
    this.sunLight.shadow.camera.right = shHalf;
    this.sunLight.shadow.camera.top = shHalf;
    this.sunLight.shadow.camera.bottom = -shHalf;
    this.sunLight.shadow.camera.updateProjectionMatrix();

    // Scale fog gently so larger blocks stay clear while fading at the horizon
    const fogDensity = Math.max(0.0052, Math.min(0.0095, 0.36 / this.layout.worldSize));
    this.scene.background = new THREE.Color(this.layout.palette.skyHex);
    this.scene.fog = new THREE.FogExp2(this.layout.palette.fogHex, fogDensity);
    this.sunLight.color.setHex(this.layout.palette.sunHex);
    this.sunLight.intensity = this.layout.palette.sunIntensity;
    this.hemiLight.color.setHex(this.layout.palette.hemiSkyHex);
    this.hemiLight.groundColor.setHex(this.layout.palette.hemiGroundHex);

    // Clear previous block meshes
    while (this.blockGroup.children.length > 0) {
      this.blockGroup.remove(this.blockGroup.children[0]);
    }
    this.pickupMeshes = [];
    this.chimneyPositions = [];

    if (this.groundTex) this.groundTex.dispose();
    this.groundTex = createGroundTexture(this.layout, this.renderer.capabilities.getMaxAnisotropy());

    // Base cobblestone road plane
    const groundGeo = new THREE.PlaneGeometry(this.layout.worldSize, this.layout.worldSize);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.position.y = 0.0;
    this.groundMesh.receiveShadow = true;
    this.blockGroup.add(this.groundMesh);

    // Dynamic 3D volumetric snow blanket mesh (vertices match logical grid 1-to-1!)
    const g = this.layout.gridSize;
    const planeGeo = new THREE.PlaneGeometry(this.layout.worldSize, this.layout.worldSize, g - 1, g - 1);
    planeGeo.rotateX(-Math.PI / 2);
    const count = planeGeo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    planeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.snowGeo = planeGeo;
    this.snowPosAttr = planeGeo.attributes.position as THREE.BufferAttribute;
    this.snowColorAttr = planeGeo.attributes.color as THREE.BufferAttribute;

    const snowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
      bumpMap: this.snowBumpTex,
      bumpScale: 0.085,
      envMapIntensity: 0.22,
    });
    this.snowMesh = new THREE.Mesh(planeGeo, snowMat);
    this.snowMesh.receiveShadow = true;
    this.snowMesh.position.y = 0.0;
    this.blockGroup.add(this.snowMesh);

    this.syncSnowVertices(0, g - 1, 0, g - 1);

    // Obstacles (cottages, clocktower, pines, lamps, snowmen, fountain, stalls)
    for (const obs of this.layout.obstacles) {
      const m = buildObstacleMesh(obs, this.mats, this.contactShadowTex);
      this.blockGroup.add(m);
      if (obs.kind.startsWith('cottage_') || obs.kind === 'bakery') {
        const cx = obs.x + Math.cos(-obs.rotY) * (obs.halfW * 0.45);
        const cz = obs.z + Math.sin(-obs.rotY) * (obs.halfW * 0.45);
        this.chimneyPositions.push(new THREE.Vector3(cx, 6.2, cz));
      }
    }

    // Glowing collectibles (Hot Cocoa & Brass Bells)
    this.layout.pickups.forEach((p, idx) => {
      const m = buildPickupMesh(p, this.mats);
      this.blockGroup.add(m);
      this.pickupMeshes.push({ id: p.id, mesh: m, baseY: 1.12, phase: idx * 0.9 });
    });

    // Reset plow position & kinematics
    this.px = this.layout.spawnX;
    this.pz = this.layout.spawnZ;
    this.vx = 0;
    this.vz = 0;
    this.heading = this.layout.spawnAngle;
    this.visualYaw = this.layout.spawnAngle;
    this.steerAngle = 0;
    this.isDrifting = false;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.bladeBounce = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.roundCoins = 0;
    this.combo = createInitialComboState(stats.comboDecaySeconds);
    this.duration = this.layout.baseDuration + stats.bonusSeconds;
    this.timeRemaining = this.duration;
    this.clearedPercent = countClearedPercent(this.snowGrid, this.layout.snowableMask, this.layout.totalSnowableWeight);
    this.endReason = undefined;
    this.timeBonus = 0;
    this.extraPercentBonus = 0;
    this.sound.resetCountdown();

    // Update visual plow blade width from upgrades!
    this.plow.bladePivot.scale.set(stats.bladeScaleVisual, 1, 1);
    this.syncPlowTransform();

    // Snap camera cleanly to initial vista (full diorama on title, crisp 3/4 follow on gameplay)
    const aspectBoost = this.camera.aspect < 1.35 ? 1.35 / Math.max(0.85, this.camera.aspect) : 1;
    const titleRadius = Math.max(46, this.layout.worldSize * 1.15) * aspectBoost;
    if (this.phase === 'title') {
      this.camLookCurrent.set(0, 2.2, 0);
      this.camPosCurrent.set(Math.sin(this.titleOrbitAngle) * titleRadius, (23.5 + this.layout.worldSize * 0.14) * Math.min(1.22, aspectBoost), Math.cos(this.titleOrbitAngle) * titleRadius);
    } else {
      this.camLookCurrent.set(this.px * 0.6, 0.5, this.pz * 0.55);
      this.camPosCurrent.set(this.px * 0.6 + 19.5, 22.8, this.pz * 0.55 + 20.5);
    }
    this.emitHud(true);
  }

  private syncSnowVertices(minGx: number, maxGx: number, minGz: number, maxGz: number): void {
    if (!this.snowPosAttr || !this.snowColorAttr || !this.snowGeo) return;
    const g = this.layout.gridSize;
    const x0 = Math.max(0, minGx);
    const x1 = Math.min(g - 1, maxGx);
    const z0 = Math.max(0, minGz);
    const z1 = Math.min(g - 1, maxGz);

    for (let gz = z0; gz <= z1; gz++) {
      for (let gx = x0; gx <= x1; gx++) {
        const idx = gz * g + gx;
        const depth = this.snowGrid[idx];
        const onRoad = this.layout.snowableMask[idx] === 1;
        // When cleared, drop vertex cleanly beneath cobblestone road (y = -0.07) so crisp stones appear!
        // Sculpted roads sit slightly recessed in cooler alpine snow; yards/sidewalks form raised warm-cream snowbanks!
        const y =
          depth <= 0.14
            ? -0.075
            : onRoad
              ? 0.05 + depth * 0.25
              : 0.24 + depth * 0.28;
        this.snowPosAttr.setY(idx, y);

        const t = Math.min(1, depth / 1.15);
        if (depth <= 0.14) {
          this.snowColorAttr.setXYZ(idx, 0.72, 0.8, 0.88);
        } else if (onRoad) {
          // Slightly cool slate-blue winter snow on driveable streets for instant map readability!
          this.snowColorAttr.setXYZ(idx, 0.73 + t * 0.11, 0.81 + t * 0.09, 0.9 + t * 0.06);
        } else {
          // Brighter warm-ivory untouched snowbanks along sidewalks & yards
          this.snowColorAttr.setXYZ(idx, 0.88 + t * 0.08, 0.91 + t * 0.06, 0.95 + t * 0.03);
        }
      }
    }
    this.snowPosAttr.needsUpdate = true;
    this.snowColorAttr.needsUpdate = true;
    this.snowDirtyCount++;
    // Throttle expensive full-mesh normal recompute slightly for silky performance
    if (this.snowDirtyCount % 2 === 0 || (x1 - x0) > 20) {
      this.snowGeo.computeVertexNormals();
    }
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    const bodyState =
      phase === 'victory' || phase === 'gameover'
        ? 'gameover'
        : phase;
    document.body.dataset.state = bodyState;
    if (phase !== 'playing') {
      this.sound.updateLoops(false, 0, 0, false);
    }
    this.emitHud(true);
  }

  // --- Public UI Controls ---

  public startNewGame(unlockAudio = true): void {
    this.startAtLevel(1, unlockAudio);
  }

  public startAtLevel(level: number, unlockAudio = true): void {
    if (unlockAudio) this.sound.unlock();
    const maxUnlocked = Math.max(1, this.bestRound);
    const startLvl = Math.min(maxUnlocked, Math.max(1, Math.floor(level)));
    this.upgrades = { ...DEFAULT_UPGRADES };
    this.coins = Math.max(0, (startLvl - 1) * 180);
    this.score = 0;
    this.keys.clear();
    this.loadBlock(startLvl);
    this.setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  public startNextBlock(): void {
    this.sound.unlock();
    this.keys.clear();
    this.loadBlock(this.round + 1);
    this.setPhase('playing');
  }

  public restartCurrentBlock(): void {
    this.sound.unlock();
    this.keys.clear();
    this.loadBlock(this.round);
    this.setPhase('playing');
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.keys.clear();
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.lastFrameMs = performance.now();
      this.setPhase('playing');
    }
  }

  public returnToTitle(): void {
    this.keys.clear();
    this.upgrades = { ...DEFAULT_UPGRADES };
    this.coins = 0;
    this.score = 0;
    this.loadBlock(1);
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.sound.unlock();
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    persistSaveData({ bestScore: this.bestScore, bestRound: this.bestRound, muted: next });
    this.emitHud(true);
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    this.sound.unlock();
    const res = purchaseUpgrade(this.upgrades, this.coins, key);
    if (!res.ok) return false;
    this.upgrades = res.upgrades;
    this.coins = res.coins;
    const stats = computePlowStats(this.upgrades);
    this.plow.bladePivot.scale.set(stats.bladeScaleVisual, 1, 1);
    this.sound.playUpgrade();
    this.emitHud(true);
    return true;
  }

  public setTouchInput(input: Partial<TouchInputState>): void {
    this.sound.unlock();
    if (input.forward !== undefined) this.touch.forward = input.forward;
    if (input.steer !== undefined) this.touch.steer = input.steer;
    if (input.drift !== undefined) this.touch.drift = input.drift;
  }

  // --- Event Binding ---

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    this.sound.unlock();

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startNewGame();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.restartCurrentBlock();
      return;
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.touch.forward = 0;
    this.touch.steer = 0;
    this.touch.drift = false;
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onWindowBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
      }
    });
    this.resizeObserver.observe(this.mount);
  }

  // --- Main Simulation Loop ---

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    if (!this.contextLost) {
      if (this.phase === 'playing') {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        } else {
          this.stepGameplay(dt);
        }
      } else if (this.phase === 'title') {
        this.titleOrbitAngle += dt * 0.14;
      }

      this.stepAmbient(dt);
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
    }

    if (now - this.lastHudEmitMs > 90) {
      this.emitHud(false);
    }

    this.scheduleNext();
  };

  private stepGameplay(dt: number): void {
    const stats = computePlowStats(this.upgrades);

    // Input aggregation
    let fwdInput = this.touch.forward;
    let steerInput = this.touch.steer;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwdInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwdInput -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
    fwdInput = Math.max(-1, Math.min(1, fwdInput));
    steerInput = Math.max(-1, Math.min(1, steerInput));
    const driftHeld =
      this.touch.drift ||
      this.keys.has('Space') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight');

    // Forward & right basis from heading (heading=0 -> +Z)
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    const forwardSpeed = this.vx * fx + this.vz * fz;
    const lateralSpeed = this.vx * rx + this.vz * rz;
    const speed = Math.hypot(this.vx, this.vz);
    const speedRatio = Math.min(1, speed / stats.maxSpeed);

    // Steering response scales nicely with speed and reverses naturally in reverse
    const reverseSign = forwardSpeed >= -0.4 ? 1 : -1;
    const steerStrength = Math.min(1, speed / 2.2 + 0.15);
    const wantDrift = driftHeld && speed > 3.2 && Math.abs(steerInput) > 0.08;
    const turnRate = wantDrift ? stats.driftTurnRate : 2.3;
    this.heading += steerInput * turnRate * steerStrength * reverseSign * dt;

    // Update forward & lateral velocities with crisp arcade grip vs silky drift slide!
    const nfx = Math.sin(this.heading);
    const nfz = Math.cos(this.heading);
    const nrx = Math.cos(this.heading);
    const nrz = -Math.sin(this.heading);

    // Estimate snow drag right under plow blade
    const bladeCenterX = this.px + nfx * 2.15;
    const bladeCenterZ = this.pz + nfz * 2.15;
    const bGx = Math.max(0, Math.min(this.layout.gridSize - 1, Math.floor((bladeCenterX + this.layout.worldSize * 0.5) / (this.layout.worldSize / this.layout.gridSize))));
    const bGz = Math.max(0, Math.min(this.layout.gridSize - 1, Math.floor((bladeCenterZ + this.layout.worldSize * 0.5) / (this.layout.worldSize / this.layout.gridSize))));
    const snowUnderBlade = this.snowGrid[bGz * this.layout.gridSize + bGx] ?? 0;

    let newFwd = forwardSpeed + fwdInput * stats.acceleration * dt;
    // Slight realistic resistance while plowing fresh drifts
    const dragFactor = 1.05 + (snowUnderBlade > 0.2 ? stats.snowDrag * 1.9 : 0);
    if (Math.abs(fwdInput) < 0.05) {
      newFwd *= Math.exp(-3.4 * dt);
    } else {
      newFwd *= Math.exp(-0.55 * dragFactor * dt);
    }
    newFwd = Math.max(-stats.maxSpeed * 0.55, Math.min(stats.maxSpeed, newFwd));

    // Lateral damping: low while drifting so tail kicks out smoothly!
    const latGrip = wantDrift ? 2.15 : 8.8;
    const newLat = lateralSpeed * Math.exp(-latGrip * dt);

    this.vx = nfx * newFwd + nrx * newLat;
    this.vz = nfz * newFwd + nrz * newLat;

    this.px += this.vx * dt;
    this.pz += this.vz * dt;

    // Collisions against buildings, clocktower, fountain, pines, snowmen, world fence
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    const hit = resolvePlowCollisions(this.px, this.pz, 1.25, this.layout.obstacles, this.layout.worldSize);
    if (hit.hit) {
      this.px += hit.pushX;
      this.pz += hit.pushZ;
      const vn = this.vx * hit.normalX + this.vz * hit.normalZ;
      if (vn < 0) {
        const impact = Math.min(1, Math.abs(vn) / 10);
        // Cozy rubbery bounce so you never get stuck in corners
        this.vx -= hit.normalX * vn * 1.38;
        this.vz -= hit.normalZ * vn * 1.38;
        this.vx *= 0.72;
        this.vz *= 0.72;
        if (impact > 0.25 && this.bumpCooldown <= 0) {
          this.bumpCooldown = 0.28;
          this.trauma = Math.min(1, this.trauma + 0.36 + impact * 0.42);
          this.hitstopTimer = impact > 0.55 ? 0.035 : 0;
          this.sound.playBump(impact);
          resetComboOnBump(this.combo);
          this.spawnSnowBurst(this.px - hit.normalX * 1.1, 0.7, this.pz - hit.normalZ * 1.1, 10, 1.2);
        }
      }
    }

    // Track visual drift slip angle for juicy drifting feel
    this.isDrifting = wantDrift || (Math.abs(lateralSpeed) > 2.4 && speed > 3.5);
    const targetSlip = wantDrift ? -steerInput * 0.3 : 0;
    this.visualYaw = THREE.MathUtils.damp(this.visualYaw, this.heading + targetSlip, 12, dt);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.45, 14, dt);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, -steerInput * speedRatio * (this.isDrifting ? 0.14 : 0.08), 10, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, -fwdInput * 0.045, 10, dt);
    this.wheelSpin += newFwd * dt * 2.1;

    // Clear snow right along the angled front blade!
    const bx = this.px + nfx * 2.18;
    const bz = this.pz + nfz * 2.18;
    const clearRes = clearSnowAtBlade(
      this.snowGrid,
      this.layout.snowableMask,
      this.layout.gridSize,
      this.layout.worldSize,
      bx,
      bz,
      nfx,
      nfz,
      stats.bladeWidth,
      1.35,
      true,
    );

    if (clearRes.changed) {
      this.syncSnowVertices(clearRes.minGx, clearRes.maxGx, clearRes.minGz, clearRes.maxGz);
      this.bladeBounce = THREE.MathUtils.damp(this.bladeBounce, 0.08, 16, dt);
    } else {
      this.bladeBounce = THREE.MathUtils.damp(this.bladeBounce, 0, 12, dt);
    }

    if (clearRes.clearedCells > 0) {
      const gainedScore = Math.round(clearRes.clearedCells * 10 * this.combo.multiplier);
      const gainedCoins = Math.round(clearRes.clearedCells * 0.72 * (1 + (this.combo.multiplier - 1) * 0.45));
      this.score += gainedScore;
      this.coins += gainedCoins;
      this.roundCoins += gainedCoins;
      if (this.score > this.bestScore) this.bestScore = this.score;

      // Update cleared %
      this.clearedPercent = countClearedPercent(this.snowGrid, this.layout.snowableMask, this.layout.totalSnowableWeight);
    }

    // Spawn crisp snow spray arcs from the plow blade tips!
    if (clearRes.snowVolume > 0.08 && speed > 0.8) {
      const sprayCount = Math.min(8, 2 + Math.floor(clearRes.snowVolume * (this.isDrifting ? 1.8 : 1.1)));
      const sideSign = steerInput < 0 ? -1 : 1;
      for (let i = 0; i < sprayCount; i++) {
        const edge = (Math.random() - 0.5) * stats.bladeWidth;
        const sx = bx + nrx * edge;
        const sz = bz + nrz * edge;
        this.spawnSnowParticle(
          sx,
          0.35 + Math.random() * 0.35,
          sz,
          nrx * (sideSign * (2.5 + Math.random() * 3.8)) + this.vx * 0.25,
          2.6 + Math.random() * 3.2 + (this.isDrifting ? 1.4 : 0),
          nrz * (sideSign * (2.5 + Math.random() * 3.8)) + this.vz * 0.25,
          0.55 + Math.random() * 0.75,
        );
      }
    }
    if (this.isDrifting && speed > 3.5) {
      // Rooster tails behind rear tires
      for (const sxOff of [-0.9, 0.9]) {
        const tx = this.px - nfx * 1.1 + nrx * sxOff;
        const tz = this.pz - nfz * 1.1 + nrz * sxOff;
        this.spawnSnowParticle(
          tx,
          0.25,
          tz,
          -this.vx * 0.3 + (Math.random() - 0.5) * 1.8,
          1.4 + Math.random() * 1.6,
          -this.vz * 0.3 + (Math.random() - 0.5) * 1.8,
          0.5 + Math.random() * 0.45,
        );
      }
    }

    // Drift combo progression & crisp ascending bell chime
    const comboRes = updateDriftCombo(this.combo, dt, this.isDrifting, clearRes.snowVolume, stats);
    if (comboRes.leveledUp) {
      this.sound.playComboTier(this.combo.multiplier);
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnSnowBurst(this.px, 1.35, this.pz, 10, 1.4);
    }

    // Collectible Hot Cocoa / Brass Bells
    for (const p of this.layout.pickups) {
      if (p.collected) continue;
      const dx = this.px - p.x;
      const dz = this.pz - p.z;
      if (dx * dx + dz * dz < 2.25 * 2.25) {
        p.collected = true;
        const meshEntry = this.pickupMeshes.find((m) => m.id === p.id);
        if (meshEntry) meshEntry.mesh.visible = false;
        const bonusVal = Math.round(p.value * (1 + (this.combo.multiplier - 1) * 0.25));
        this.coins += bonusVal;
        this.roundCoins += bonusVal;
        this.score += bonusVal * 4;
        this.timeRemaining = Math.min(this.duration + 12, this.timeRemaining + (p.kind === 'cocoa' ? 3 : 2));
        if (this.score > this.bestScore) this.bestScore = this.score;
        this.sound.playPickup(p.kind);
        this.spawnSnowBurst(p.x, 1.1, p.z, 12, 1.5);
      }
    }

    // Exhaust steam puff
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.09 + (1 - speedRatio) * 0.09;
      _exhaustPos.copy(this.plow.exhaustWorldOffset);
      _exhaustPos.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.visualYaw);
      this.spawnSmokeParticle(this.px + _exhaustPos.x, _exhaustPos.y, this.pz + _exhaustPos.z, 0.55);
    }

    // Brake glow intensity during drift / reversing
    this.plow.brakeMat.emissiveIntensity = this.isDrifting || fwdInput < -0.1 ? 2.1 : 0.6;

    // Continuous procedural synth sound modulation
    const snowIntensity = Math.min(1, clearRes.snowVolume * 0.45);
    this.sound.updateLoops(true, speedRatio, snowIntensity, this.isDrifting);

    // Timer & end-of-round evaluation
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.sound.playCountdownTick(this.timeRemaining);

    const evalRes = evaluateRoundEnd(this.clearedPercent, this.layout.targetPercent, this.timeRemaining);
    if (evalRes.outcome === 'victory') {
      this.endReason = evalRes.reason;
      this.timeBonus = evalRes.timeBonus;
      this.extraPercentBonus = evalRes.extraPercentBonus;
      const totalBonus = evalRes.timeBonus + evalRes.extraPercentBonus;
      this.coins += totalBonus;
      this.roundCoins += totalBonus;
      this.score += totalBonus * 5;
      if (this.score > this.bestScore) this.bestScore = this.score;
      if (this.round + 1 > this.bestRound) this.bestRound = this.round + 1;
      persistSaveData({ bestScore: this.bestScore, bestRound: this.bestRound, muted: this.sound.isMuted() });
      this.sound.playVictory();
      this.setPhase('victory');
    } else if (evalRes.outcome === 'gameover') {
      this.endReason = evalRes.reason;
      persistSaveData({ bestScore: this.bestScore, bestRound: this.bestRound, muted: this.sound.isMuted() });
      this.sound.playGameOver();
      this.setPhase('gameover');
    }

    this.syncPlowTransform();
  }

  private syncPlowTransform(): void {
    this.plow.root.position.set(this.px, 0, this.pz);
    this.plow.root.rotation.y = this.visualYaw;
    this.plow.bodyTilt.rotation.z = this.bodyRoll;
    this.plow.bodyTilt.rotation.x = this.bodyPitch;
    this.plow.bladePivot.position.y = 0.48 + this.bladeBounce;
    this.plow.beaconGroup.rotation.y = this.elapsedTime * (this.phase === 'playing' ? 7.5 : 3.2);
    for (const w of this.plow.wheels) {
      w.rotation.x = this.wheelSpin;
    }
    for (const pivot of this.plow.frontWheelPivots) {
      pivot.rotation.y = this.steerAngle;
    }
  }

  private stepAmbient(dt: number): void {
    // Rotate pickup mugs & brass bells
    for (const p of this.pickupMeshes) {
      if (!p.mesh.visible) continue;
      p.mesh.position.y = p.baseY + Math.sin(this.elapsedTime * 2.8 + p.phase) * 0.16;
      p.mesh.rotation.y = this.elapsedTime * 1.6 + p.phase;
    }

    // Idle roof beacon rotation even on title screen
    this.plow.beaconGroup.rotation.y = this.elapsedTime * (this.phase === 'playing' ? 7.5 : 3.2);

    // Cottage chimney smoke puffs
    this.chimneyTimer -= dt;
    if (this.chimneyTimer <= 0 && this.chimneyPositions.length > 0 && this.elapsedTime > this.nextSmokeTime) {
      this.chimneyTimer = 0.36;
      this.nextSmokeTime = this.elapsedTime + 0.1;
      const c = this.chimneyPositions[Math.floor(Math.random() * this.chimneyPositions.length)];
      this.spawnSmokeParticle(c.x, c.y, c.z, 0.95);
    }

    // Gentle falling snow
    for (let i = 0; i < this.fallCount; i++) {
      let y = this.fallPositions[i * 3 + 1] - (1.8 + (i % 5) * 0.25) * dt;
      let x = this.fallPositions[i * 3] + Math.sin(this.elapsedTime * 0.6 + i) * 0.45 * dt;
      if (y < 0) {
        y = 22 + Math.random() * 4;
        x = (Math.random() - 0.5) * 62;
      }
      this.fallPositions[i * 3] = x;
      this.fallPositions[i * 3 + 1] = y;
    }
    (this.fallPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Update pooled snow & smoke particles
    let snowUpdated = false;
    let smokeUpdated = false;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        _mat4.makeScale(0, 0, 0);
        if (pt.isSmoke) {
          this.smokeParticleMesh.setMatrixAt(i - this.maxParticles, _mat4);
          smokeUpdated = true;
        } else {
          this.snowParticleMesh.setMatrixAt(i, _mat4);
          snowUpdated = true;
        }
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      const u = pt.life / pt.maxLife;
      const s = pt.isSmoke ? pt.scale * (0.6 + u * 1.15) * (1 - u * 0.85) : pt.scale * (1 - u * 0.72);
      _pos.set(pt.x, Math.max(0.05, pt.y), pt.z);
      _quat.setFromEuler(new THREE.Euler(u * 4, u * 3, 0));
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      if (pt.isSmoke) {
        this.smokeParticleMesh.setMatrixAt(i - this.maxParticles, _mat4);
        smokeUpdated = true;
      } else {
        this.snowParticleMesh.setMatrixAt(i, _mat4);
        snowUpdated = true;
      }
    }
    if (snowUpdated) this.snowParticleMesh.instanceMatrix.needsUpdate = true;
    if (smokeUpdated) this.smokeParticleMesh.instanceMatrix.needsUpdate = true;

    // Decay screen shake trauma smoothly
    this.trauma = Math.max(0, this.trauma - dt * 1.85);
  }

  private spawnSnowParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, scale: number): void {
    const i = this.snowParticleIdx % this.maxParticles;
    this.snowParticleIdx++;
    const p = this.particles[i];
    p.active = true;
    p.life = 0;
    p.maxLife = 0.42 + Math.random() * 0.3;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.scale = scale;
    p.gravity = 11.5;
    p.isSmoke = false;
  }

  private spawnSnowBurst(x: number, y: number, z: number, count: number, power = 1): void {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (1.8 + Math.random() * 3.5) * power;
      this.spawnSnowParticle(x, y, z, Math.cos(a) * spd, (2.2 + Math.random() * 2.5) * power, Math.sin(a) * spd, 0.55 + Math.random() * 0.65);
    }
  }

  private spawnSmokeParticle(x: number, y: number, z: number, scale: number): void {
    const slot = this.smokeParticleIdx % 80;
    this.smokeParticleIdx++;
    const arrIdx = this.maxParticles + slot;
    while (this.particles.length <= arrIdx) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        gravity: -0.5,
        isSmoke: true,
      });
    }
    const p = this.particles[arrIdx];
    p.active = true;
    p.life = 0;
    p.maxLife = 1.45;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = 0.45 + (Math.random() - 0.5) * 0.35;
    p.vy = 1.25 + Math.random() * 0.4;
    p.vz = (Math.random() - 0.5) * 0.35;
    p.scale = scale;
    p.gravity = -0.25;
    p.isSmoke = true;
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      // Cozy elevated diorama orbit centered inside the framed viewport & scaled for narrow/square aspect ratios
      const aspectBoost = this.camera.aspect < 1.35 ? 1.35 / Math.max(0.85, this.camera.aspect) : 1;
      const r = Math.max(46, this.layout.worldSize * 1.15) * aspectBoost;
      _camDesired.set(
        Math.sin(this.titleOrbitAngle) * r,
        (23.5 + this.layout.worldSize * 0.14) * Math.min(1.22, aspectBoost),
        Math.cos(this.titleOrbitAngle) * r,
      );
      _camTarget.set(0, 2.2, 0);
    } else {
      // Classic isometric-feel 3/4 follow camera with subtle velocity look-ahead
      const zoomBoost = this.combo.multiplier >= 4 ? 1.8 : 0;
      _camTarget.set(this.px + this.vx * 0.24, 0.3, this.pz + this.vz * 0.24);
      _camDesired.set(_camTarget.x + 19.5 + zoomBoost, 22.8 + zoomBoost * 0.85, _camTarget.z + 20.5 + zoomBoost);
    }

    const alpha = 1 - Math.exp(-5.4 * dt);
    this.camPosCurrent.lerp(_camDesired, alpha);
    this.camLookCurrent.lerp(_camTarget, alpha);

    const shake = this.trauma * this.trauma * 0.85;
    const sx = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.002 ? (Math.random() - 0.5) * shake * 0.7 : 0;
    const sz = shake > 0.002 ? (Math.random() - 0.5) * shake : 0;

    this.camera.position.set(this.camPosCurrent.x + sx, this.camPosCurrent.y + sy, this.camPosCurrent.z + sz);
    _lookAtPos.set(this.camLookCurrent.x, this.camLookCurrent.y, this.camLookCurrent.z);
    this.camera.lookAt(_lookAtPos);
  }

  private emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmitMs < 85) return;
    this.lastHudEmitMs = now;

    const stats = computePlowStats(this.upgrades);
    const speed = Math.hypot(this.vx, this.vz);
    const pickupsCollected = this.layout.pickups.filter((p) => p.collected).length;

    this.onHudUpdate({
      phase: this.phase,
      round: this.round,
      blockName: this.layout.name,
      worldSize: this.layout.worldSize,
      difficultyLabel: this.layout.difficultyLabel,
      timeRemaining: this.timeRemaining,
      duration: this.duration,
      clearedPercent: this.clearedPercent,
      targetPercent: this.layout.targetPercent,
      score: this.score,
      bestScore: this.bestScore,
      bestRound: this.bestRound,
      coins: this.coins,
      roundCoins: this.roundCoins,
      comboMultiplier: this.combo.multiplier,
      comboDecayRatio: this.combo.maxDecay > 0 ? Math.max(0, Math.min(1, this.combo.decayTimer / this.combo.maxDecay)) : 0,
      comboMeter: this.combo.meter,
      isDrifting: this.isDrifting,
      speedRatio: Math.min(1, speed / stats.maxSpeed),
      muted: this.sound.isMuted(),
      upgrades: { ...this.upgrades },
      endReason: this.endReason,
      timeBonus: this.timeBonus,
      extraPercentBonus: this.extraPercentBonus,
      peakMultiplier: this.combo.peakMultiplier,
      pickupsCollected,
      pickupsTotal: this.layout.pickups.length,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onWindowBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.resizeObserver?.disconnect();
    this.groundTex?.dispose();
    this.snowBumpTex.dispose();
    this.contactShadowTex.dispose();
    this.clockTex.dispose();
    this.mats.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mount) {
      this.mount.removeChild(this.renderer.domElement);
    }
  }
}
