import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioEngine } from './audio';
import { LEVELS } from './config';
import { pickNextChaosEvent } from './events';
import {
  calculateMultiplier,
  calculateWaveIndex,
  calculateZemmingPoints,
  computeRenderResolution,
  createActiveQuestProgress,
  evaluateActiveQuests,
} from './rules';
import {
  createBarricadeSpriteStack,
  createContactShadowTexture,
  createFallbackGiantessTextures,
  createStormSpriteStack,
  createTruckSpriteStack,
  createUfoSpriteStack,
  createZemmingSpriteStack,
  loadArticulatedGiantessTextures,
  loadTitleGiantessTexture,
  type GiantessArticulatedTextures,
} from './textures';
import type {
  ActiveChaosEventSnapshot,
  ActiveQuestProgress,
  ChaosEventConfig,
  ComputedPlayerStats,
  FloatingCallout,
  HazardType,
  LevelConfig,
  PropTheme,
  ResolutionPresetId,
  RunHudSnapshot,
} from './types';

// BASE_URL vaut '/' en dev et '/KNAFOUF/' dans le build GitHub Pages.
const ASSET_BASE_URL = import.meta.env.BASE_URL;
const GIANTESS_IMAGE_URL = `${ASSET_BASE_URL}assets/aistudio/Gemini_Generated_Image_f7ceb327.png`;
const TITLE_GIANTESS_IMAGE_URL = `${ASSET_BASE_URL}src/assets/images/giantess_title_lowangle_1797515274013.jpg`;
const MAX_NORMAL_ZEMMINGS = 360;
const MAX_GOLD_ZEMMINGS = 48;
const MAX_PARTICLES = 260;
const MAX_SHOCKWAVES = 10;
const RUNWAY_HALF_WIDTH = 3.85;
const SPAWN_Z = 9.8;
const SKIRT_Z = -4.05;

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface ZemmingAgent {
  active: boolean;
  isGold: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  targetLaneX: number;
  speedScale: number;
  phase: number;
  boosted: boolean;
  abductedBy: number; // hazard id or -1
  knockedOut: boolean;
  koTimer: number;
  spin: number;
}

interface HazardEntity {
  id: number;
  type: HazardType;
  group: THREE.Group;
  flashMaterials: THREE.MeshBasicMaterial[];
  beamMesh?: THREE.Mesh;
  telegraphMesh?: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  baseX: number;
  age: number;
  telegraphDuration: number;
  hp: number;
  radius: number;
  flung: boolean;
  flungTimer: number;
  spinSpeed: number;
  flashTimer: number;
  pulseTimer: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  maxScale: number;
}

interface BoostGate {
  group: THREE.Group;
  active: boolean;
  x: number;
  z: number;
  width: number;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: RunHudSnapshot) => void;
  onCallout: (callout: FloatingCallout) => void;
  onRunEnd: (victory: boolean, snapshot: RunHudSnapshot, elapsedSeconds: number) => void;
}

export class KnafoufEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedTime = 0;
  private resolutionPreset: ResolutionPresetId = '1080p';

  // Mode state
  private mode: 'showcase' | 'playing' | 'paused' | 'ended' = 'showcase';
  private level: LevelConfig = LEVELS[0];
  private stats!: ComputedPlayerStats;
  private runElapsed = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private hudEmitTimer = 0;
  private calloutIdCounter = 1;

  // ShaderGradient world ground & props
  private groundMaterial!: THREE.ShaderMaterial;
  private propGroup = new THREE.Group();
  private sideProps: THREE.Group[] = [];
  private activePropTheme: PropTheme | null = null;
  private targetColorA = new THREE.Color();
  private targetColorB = new THREE.Color();
  private targetColorC = new THREE.Color();
  private targetColorD = new THREE.Color();
  private targetRoadTint = new THREE.Color();

  // Giantess 100% seam-free gameplay rig (unbroken shader body + pixel-exact hands)
  private giantRoot = new THREE.Group();
  private giantBodyMesh!: THREE.Mesh;
  private giantBodyMat!: THREE.ShaderMaterial;
  private giantShadowMesh!: THREE.Mesh;
  private giantLeftArmPivot = new THREE.Group();
  private giantRightArmPivot = new THREE.Group();
  private giantLeftArmMat!: THREE.MeshBasicMaterial;
  private giantRightArmMat!: THREE.MeshBasicMaterial;
  private giantAuraRing!: THREE.Mesh;
  private giantAuraMat!: THREE.MeshBasicMaterial;
  private giantFlashTimer = 0;
  private giantVibeTimer = 0;
  private giantBounce = 0;
  private giantArmPumpPhase = 0;
  private giantArmSlamTimer = 0;
  private giantTextures: GiantessArticulatedTextures;

  // Dedicated Colossal Low-Angle Title Screen Giantess Rig (worm's-eye gigantism!)
  private titleGiantGroup = new THREE.Group();
  private titleGiantMesh!: THREE.Mesh;
  private titleGiantMat!: THREE.ShaderMaterial;
  private titleSkirtBeam!: THREE.Mesh;
  private titleSkirtBeamMat!: THREE.MeshBasicMaterial;

  // Naruto / Dragon Ball Over-the-Top Anime FX (Title Screen Showcase & Fever Surges!)
  private animeFxGroup = new THREE.Group();
  private animeAuraOuter!: THREE.Mesh;
  private animeAuraInner!: THREE.Mesh;
  private animeChakraRings: THREE.Mesh[] = [];
  private animeLightningLines: THREE.Line[] = [];
  private animeLightningTimer = 0;
  private showcaseBurstTimer = 1.4;
  private cameraLookTarget = new THREE.Vector3(0, 5.4, -5.65);

  // 52 Loufoque Chaos Events runtime state
  private activeEvent: ChaosEventConfig | null = null;
  private activeEventTimer = 0;
  private eventCooldown = 6.5;
  private recentEventIds: string[] = [];
  private eventWindDir = 1;
  private eventLureX = 3.6;
  private eventVfxTimer = 0;

  // Instanced Sprite-Stacked Zemmings
  private normalSliceMeshes: THREE.InstancedMesh[] = [];
  private goldSliceMeshes: THREE.InstancedMesh[] = [];
  private shadowInstMesh!: THREE.InstancedMesh;
  private zemmings: ZemmingAgent[] = [];
  private spawnAccumulator = 0;
  private waveSurgeTimer = 0;
  private waveSurgeActive = false;

  // Hazards
  private hazardTextures!: {
    storm: THREE.CanvasTexture[];
    truck: THREE.CanvasTexture[];
    ufo: THREE.CanvasTexture[];
    barricade: THREE.CanvasTexture[];
    plasma: THREE.CanvasTexture[];
    shadow: THREE.CanvasTexture;
  };
  private hazards: HazardEntity[] = [];
  private nextHazardId = 1;
  private hazardSpawnTimer = 3.2;

  // Boost Gate
  private boostGate!: BoostGate;
  private boostGateCooldown = 10;

  // Pooled 3D Particles & Shockwaves
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private shockwaves: ShockwaveRing[] = [];

  // Interactive Swipe Trail
  private swipePoints: THREE.Vector3[] = [];
  private swipeLine!: THREE.Line;
  private swipeLineGeo!: THREE.BufferGeometry;
  private pointerDown = false;
  private activePointerId: number | null = null;
  private lastPointerWorld = new THREE.Vector3();
  private hasLastPointer = false;
  private swipeSoundCooldown = 0;

  // Keyboard fallback wind sweeper
  private keysHeld = new Set<string>();
  private keyboardSweeperX = 0;

  // Live Run Gameplay Metrics
  private score = 0;
  private absorbed = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboDecayTimer = 0;
  private flowHealth = 100;
  private feverMeter = 0;
  private feverActive = false;
  private feverTimeLeft = 0;
  private shockwaveCharge = 0;
  private autoShockwaveCounter = 0;
  private coinsEarned = 0;
  private hazardsFlung = 0;
  private ufosFlung = 0;
  private trucksFlung = 0;
  private goldAbsorbed = 0;
  private feversTriggered = 0;
  private currentWave = 1;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private activeQuests: ActiveQuestProgress[] = [];
  private endDelayTimer = -1;
  private pendingVictory = false;
  private victoryBurstTimer = 0;
  private victoryBurstIndex = 0;

  constructor(
    container: HTMLElement,
    initialLevel: LevelConfig,
    initialStats: ComputedPlayerStats,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.level = initialLevel;
    this.stats = initialStats;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    // Renderer configured strictly per Three.js & Software WebGL guidelines
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 560);
    const initialRes = computeRenderResolution(
      w,
      h,
      this.resolutionPreset,
      window.devicePixelRatio || 1,
      this.isSoftwareGl,
    );
    this.renderer.setPixelRatio(initialRes.pixelRatio);
    this.renderer.setSize(initialRes.width, initialRes.height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    // iOS / Android : le canvas capte le glissement du doigt sans faire défiler la page.
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    this.renderer.domElement.dataset.renderRes = `${this.renderer.domElement.width}x${this.renderer.domElement.height}`;
    container.appendChild(this.renderer.domElement);

    // Scene + Studio Environment + Warm/Cool Lighting + Horizon Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#131126');
    this.scene.fog = new THREE.FogExp2('#131126', 0.022);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xa5c8ff, 0x3b2a52, 0.95);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
    keyLight.position.set(6, 18, 8);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7c3aed, 0.55);
    rimLight.position.set(-7, 10, -10);
    this.scene.add(rimLight);

    // Start on extreme worm's-eye low-angle anime Title Screen camera looking UP at the colossal Giantess!
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.35, 110);
    this.camera.position.set(0, 1.9, 10.6);
    this.cameraLookTarget.set(0, 5.5, -5.65);
    this.camera.lookAt(this.cameraLookTarget);

    // WebGL context-loss resilience
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // Generate procedural pixel-art sprite stacks
    this.hazardTextures = {
      storm: createStormSpriteStack(false),
      truck: createTruckSpriteStack(),
      ufo: createUfoSpriteStack(),
      barricade: createBarricadeSpriteStack(),
      plasma: createStormSpriteStack(true),
      shadow: createContactShadowTexture(),
    };
    this.giantTextures = createFallbackGiantessTextures();

    this.buildShaderGradientGround();
    this.scene.add(this.propGroup);
    this.buildGiantessRig();
    this.buildTitleColossusRig();
    this.buildInstancedZemmings();
    this.buildBoostGate();
    this.buildParticleAndShockwavePools();
    this.buildSwipeTrail();

    // Load the user's real pixel-art Giantess image for gameplay (zero seams!)
    loadArticulatedGiantessTextures(GIANTESS_IMAGE_URL, (loaded) => {
      if (this.disposed) return;
      this.applyGiantessTextures(loaded);
    });

    // Load the dedicated colossal low-angle Giantess sprite for the epic anime Title Screen!
    loadTitleGiantessTexture(TITLE_GIANTESS_IMAGE_URL, (titleTex) => {
      if (this.disposed) return;
      this.titleGiantMat.uniforms.uMap.value = titleTex;
      this.titleGiantMat.needsUpdate = true;
    });

    this.giantRoot.visible = false;
    this.titleGiantGroup.visible = true;
    this.applyLevelVisuals(initialLevel, true);
    this.seedShowcaseCrowd();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind pointer & keyboard input + live ResizeObserver
    this.bindInputListeners();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private buildShaderGradientGround(): void {
    const geo = new THREE.PlaneGeometry(34, 44, 1, 1);
    geo.rotateX(-Math.PI / 2);

    this.groundMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uFever: { value: 0 },
        uColorA: { value: new THREE.Color(this.level.palette[0]) },
        uColorB: { value: new THREE.Color(this.level.palette[1]) },
        uColorC: { value: new THREE.Color(this.level.palette[2]) },
        uColorD: { value: new THREE.Color(this.level.palette[3]) },
        uRoadTint: { value: new THREE.Color(this.level.roadTint) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uScroll;
        uniform float uFever;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        uniform vec3 uColorD;
        uniform vec3 uRoadTint;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          vec2 p = vWorldPos.xz * 0.14;
          float t = uTime * (0.45 + uFever * 0.9);

          // ShaderGradient-inspired flowing multi-color warp
          float w1 = sin(p.x * 2.1 + t + cos(p.y * 1.7 - t * 0.8)) * 0.5 + 0.5;
          float w2 = cos(p.y * 1.9 - t * 1.1 + sin(p.x * 2.3 + t * 0.7)) * 0.5 + 0.5;
          float w3 = sin((p.x + p.y) * 1.6 + t * 0.9) * 0.5 + 0.5;

          vec3 grad1 = mix(uColorA, uColorB, w1);
          vec3 grad2 = mix(uColorC, uColorD, w2);
          vec3 bgCol = mix(grad1, grad2, w3);

          // Quantized pixel-art shimmer bands on outer vibrant world
          vec2 pix = floor(vWorldPos.xz * 4.0) / 4.0;
          float checker = mod(floor(pix.x) + floor(pix.y + uScroll * 2.0), 2.0);
          bgCol *= (0.92 + checker * 0.12);

          // Central vertical arcade runway (narrower so colorful ShaderGradient flanks & 3D props shine!)
          float absX = abs(vWorldPos.x);
          float inRoad = 1.0 - smoothstep(3.65, 3.95, absX);
          float curb = smoothstep(3.48, 3.68, absX) * (1.0 - smoothstep(3.95, 4.18, absX));

          // Scrolling pixel paving & upward flow chevrons on runway
          float scrollZ = vWorldPos.z + uScroll;
          float laneDash = step(0.55, fract(scrollZ * 0.42)) *
            (step(1.18, absX) * (1.0 - step(1.36, absX)));

          // Upward marching chevron arrows pointing toward the Giantess (-Z)
          float chevZ = fract((vWorldPos.z + uScroll * 1.15) * 0.28 + absX * 0.24);
          float chevron = step(0.82, chevZ) * (1.0 - step(0.92, chevZ)) * (1.0 - smoothstep(2.9, 3.35, absX));

          vec3 roadBase = mix(uRoadTint * 1.15, bgCol * 0.92, 0.56 + uFever * 0.28);
          // Subtle vibrant pixel tile shimmer
          float grain = (hash21(floor(vec2(vWorldPos.x * 5.0, scrollZ * 5.0))) - 0.5) * 0.07;
          roadBase += grain;
          roadBase += uColorD * laneDash * 0.42;
          roadBase += mix(uColorA, vec3(1.0, 0.95, 0.55), 0.55 + uFever * 0.45) * chevron * (0.38 + uFever * 0.4);

          // Striped arcade curb border
          float curbStripe = step(0.5, fract(scrollZ * 0.6));
          vec3 curbCol = mix(vec3(0.11, 0.1, 0.18), mix(uColorD, vec3(1.0, 0.95, 0.7), uFever), curbStripe);

          // Glowing target funnel right in front of the Giantess skirt (z ~ -4.15)
          float skirtDist = length(vec2(vWorldPos.x * 0.85, (vWorldPos.z + 4.15) * 1.15));
          float targetRing = smoothstep(2.3, 1.85, skirtDist) * smoothstep(1.25, 1.72, skirtDist);
          float targetCore = smoothstep(1.85, 0.2, skirtDist);
          float pulse = 0.75 + 0.25 * sin(uTime * 7.0);

          vec3 col = mix(bgCol * 1.18, roadBase, inRoad);
          col = mix(col, curbCol, curb);
          col += mix(uColorC, vec3(1.0, 0.88, 0.3), 0.6) * targetRing * (0.65 + uFever * 0.5) * pulse;
          col += vec3(1.0, 0.82, 0.28) * targetCore * (0.28 + uFever * 0.25);

          // Fever rainbow-gold rim glow
          if (uFever > 0.01) {
            float rainbow = sin(vWorldPos.z * 0.6 - uTime * 9.0) * 0.5 + 0.5;
            col += vec3(1.0, 0.75, 0.15) * uFever * 0.18 * (0.5 + rainbow * 0.5);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const ground = new THREE.Mesh(geo, this.groundMaterial);
    ground.position.set(0, 0, 0.5);
    ground.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ground);
  }

  private buildSideProps(theme: PropTheme): void {
    if (this.activePropTheme === theme) return;
    this.activePropTheme = theme;

    while (this.propGroup.children.length > 0) {
      const child = this.propGroup.children[0];
      this.propGroup.remove(child);
    }
    this.sideProps = [];

    // Palette-matched composite 3-5 part 3D props flanking the runway
    const c1 = new THREE.Color(this.level.palette[0]);
    const c2 = new THREE.Color(this.level.palette[2]);
    const c3 = new THREE.Color(this.level.palette[3]);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1a2e, roughness: 0.8, metalness: 0.1 });
    const mainMat = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.55, metalness: 0.15 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: c2,
      roughness: 0.25,
      metalness: 0.45,
      emissive: c2,
      emissiveIntensity: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: c3,
      roughness: 0.2,
      metalness: 0.75,
      emissive: c3,
      emissiveIntensity: 0.25,
    });

    const createCompositeProp = (side: -1 | 1, idx: number): THREE.Group => {
      const g = new THREE.Group();

      // Grounded base plinth (part 1)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 1.15), darkMat);
      base.position.y = 0.175;
      g.add(base);

      if (theme === 'tropical' || theme === 'highway') {
        // Stylized 3D Palm / Neon Palm (4 parts)
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.3, 6), mainMat);
        trunk.position.y = 1.3;
        trunk.rotation.z = side * -0.14;
        g.add(trunk);
        for (let f = 0; f < 4; f++) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.4), f % 2 === 0 ? accentMat : goldMat);
          const ang = (f / 4) * Math.PI * 2 + 0.4;
          leaf.position.set(Math.cos(ang) * 0.55, 2.4, Math.sin(ang) * 0.55);
          leaf.rotation.y = -ang;
          leaf.rotation.z = -0.35;
          g.add(leaf);
        }
      } else if (theme === 'alien' || theme === 'cosmic' || theme === 'cyber') {
        // Glowing Crystal / Holo Pylon (4 parts)
        const pillar = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), accentMat);
        pillar.scale.set(0.75, 2.2, 0.75);
        pillar.position.y = 1.65;
        g.add(pillar);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 6, 12), goldMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.2;
        g.add(ring);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), mainMat);
        cap.position.y = 3.1;
        g.add(cap);
      } else if (theme === 'volcano' || theme === 'factory') {
        // Industrial Stack / Lava Vent (4 parts)
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.62, 2.1, 7), darkMat);
        stack.position.y = 1.25;
        g.add(stack);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.35, 7), goldMat);
        band.position.y = 1.85;
        g.add(band);
        const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.25, 7), accentMat);
        glow.position.y = 2.38;
        g.add(glow);
      } else {
        // Prison Watchtower / Triumphal Column / Parisian Lamp (4 parts)
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.0, 0.62), mainMat);
        shaft.position.y = 1.2;
        g.add(shaft);
        const crown = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.32, 1.02), darkMat);
        crown.position.y = 2.32;
        g.add(crown);
        const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), idx % 2 === 0 ? goldMat : accentMat);
        beacon.position.y = 2.7;
        g.add(beacon);
      }

      const scaleJitter = 0.88 + ((idx * 17) % 10) * 0.028;
      g.scale.setScalar(scaleJitter);
      return g;
    };

    for (let i = 0; i < 14; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const prop = createCompositeProp(side, i);
      const x = side * (4.72 + (row % 2) * 0.42);
      const z = -9.5 + row * 3.4;
      prop.position.set(x, 0, z);
      this.propGroup.add(prop);
      this.sideProps.push(prop);
    }
  }

  private buildGiantessRig(): void {
    this.giantRoot.position.set(0, 0.14, -5.45);

    // Contact shadow beneath Giantess
    const shadowGeo = new THREE.CircleGeometry(3.2, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.giantShadowMesh = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        map: this.hazardTextures.shadow,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    );
    this.giantShadowMesh.position.set(0, -0.09, 0.15);
    this.giantRoot.add(this.giantShadowMesh);

    // Target portal aura ring directly at her skirt edge
    const auraGeo = new THREE.RingGeometry(1.25, 1.78, 28);
    auraGeo.rotateX(-Math.PI / 2);
    this.giantAuraMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.giantAuraRing = new THREE.Mesh(auraGeo, this.giantAuraMat);
    this.giantAuraRing.position.set(0, -0.04, 1.25);
    this.giantRoot.add(this.giantAuraRing);

    // SINGLE UNBROKEN SEAMLESS BODY MESH with smooth ground-pinned shader:
    // uv.y < 0.36 (shoes, calves, knees) stay 100% locked solid -> ZERO leg distortion & ZERO torso-leg seam!
    const bodyGeo = new THREE.PlaneGeometry(5.6, 5.6, 16, 24);
    bodyGeo.rotateX(-Math.PI / 2);
    this.giantBodyMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.giantTextures.bodyTex },
        uTime: { value: 0 },
        uBounce: { value: 0 },
        uVibeX: { value: 0 },
        uVibeZ: { value: 0 },
        uFever: { value: 0 },
        uFlash: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uBounce;
        uniform float uVibeX;
        uniform float uVibeZ;
        uniform float uFever;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Feet/calves/knees (uv.y <= 0.36) stay 100% anchored solid; upper torso smoothly animates
          float upperW = smoothstep(0.36, 0.64, uv.y);
          float breath = sin(uTime * mix(3.2, 8.5, uFever)) * 0.022;
          float expandX = (uBounce * 0.14 + breath) * upperW;
          p.x *= (1.0 + expandX);
          p.x += uVibeX * upperW;
          p.z += (uVibeZ * 0.55 - uBounce * 0.10) * upperW;
          p.y += (uBounce * 0.24 + max(0.0, breath) * 0.8) * upperW;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uFlash;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.25) discard;
          vec3 flashCol = vec3(1.0, 0.94, 0.68);
          vec3 col = mix(tex.rgb, flashCol, clamp(uFlash * 0.68, 0.0, 0.72));
          gl_FragColor = vec4(col, tex.a);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
    });
    this.giantBodyMesh = new THREE.Mesh(bodyGeo, this.giantBodyMat);
    this.giantBodyMesh.position.y = 0.34;
    this.giantRoot.add(this.giantBodyMesh);

    // RAZOR-SHARP PIXEL-SILHOUETTED LEFT & RIGHT HANDS (ZERO square blazer corners, ZERO thigh leaks!)
    const armSize = (64 / 256) * 5.6; // Exact 1:1 pixel density with 256px body sprite
    const armGeo = new THREE.PlaneGeometry(armSize, armSize);
    armGeo.rotateX(-Math.PI / 2);
    // In 64x64 texture, wrist pivot was baked at dstY = 12px (center is 32px => shift +20px/64 = +0.3125 * armSize in +Z)
    armGeo.translate(0, 0, armSize * 0.3125);

    this.giantLeftArmMat = new THREE.MeshBasicMaterial({
      map: this.giantTextures.leftArmTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });
    const leftArmMesh = new THREE.Mesh(armGeo, this.giantLeftArmMat);
    // Exact pixel match for pivot (104, 151) in 256px canvas -> x = -0.525, z = +0.503
    this.giantLeftArmPivot.position.set(-0.525, 0.42, 0.503);
    this.giantLeftArmPivot.add(leftArmMesh);
    this.giantRoot.add(this.giantLeftArmPivot);

    this.giantRightArmMat = new THREE.MeshBasicMaterial({
      map: this.giantTextures.rightArmTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });
    const rightArmMesh = new THREE.Mesh(armGeo, this.giantRightArmMat);
    this.giantRightArmPivot.position.set(0.525, 0.42, 0.503);
    this.giantRightArmPivot.add(rightArmMesh);
    this.giantRoot.add(this.giantRightArmPivot);

    // OVER-THE-TOP ANIME KI AURA + CHAKRA RINGS + SSJ2 LIGHTNING ARCS (for Title Showcase & Fever!)
    this.buildAnimeFxGroup();
    this.scene.add(this.giantRoot);
  }

  private buildTitleColossusRig(): void {
    // Dedicated extreme worm's-eye low-angle Colossal Giantess towering 14.4 units above the tiny Zemmings!
    const colossusGeo = new THREE.PlaneGeometry(10.8, 14.4, 12, 20);
    this.titleGiantMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.giantTextures.fullTex },
        uTime: { value: 0 },
        uBounce: { value: 0 },
        uFlash: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uBounce;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          // Colossal black shoes at uv.y <= 0.18 stay 100% locked to the ground; upper body breathes heroically!
          float upperW = smoothstep(0.18, 0.56, uv.y);
          float breath = sin(uTime * 3.1) * 0.018;
          p.x *= (1.0 + (breath + uBounce * 0.04) * upperW);
          p.y += (sin(uTime * 3.1) * 0.14 + uBounce * 0.22) * upperW;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uFlash;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.25) discard;
          vec3 kiGold = vec3(1.0, 0.92, 0.64);
          vec3 col = mix(tex.rgb, kiGold, clamp(uFlash * 0.5, 0.0, 0.55));
          gl_FragColor = vec4(col, tex.a);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
    });

    this.titleGiantMesh = new THREE.Mesh(colossusGeo, this.titleGiantMat);
    // Feet sit cleanly at y = 0.02 right on the runway floor, head soars to y = 14.42!
    this.titleGiantMesh.position.set(0, 7.22, -5.65);
    this.titleGiantGroup.add(this.titleGiantMesh);

    // Blazing golden anime tractor-beam pouring straight down from under her towering skirt to the runway!
    const beamGeo = new THREE.CylinderGeometry(1.15, 2.55, 8.6, 16, 1, true);
    this.titleSkirtBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.titleSkirtBeam = new THREE.Mesh(beamGeo, this.titleSkirtBeamMat);
    this.titleSkirtBeam.position.set(0, 4.3, -5.45);
    this.titleGiantGroup.add(this.titleSkirtBeam);

    this.scene.add(this.titleGiantGroup);
  }

  private buildAnimeFxGroup(): void {
    // Rising blazing golden-orange Super Saiyan / Kyubi aura cones towering behind the colossal Giantess
    const outerCone = new THREE.ConeGeometry(5.6, 15.6, 14, 1, true);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff9f1c,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.animeAuraOuter = new THREE.Mesh(outerCone, outerMat);
    this.animeAuraOuter.position.set(0, 7.4, -7.2);
    this.animeFxGroup.add(this.animeAuraOuter);

    const innerCone = new THREE.ConeGeometry(4.0, 13.8, 12, 1, true);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.animeAuraInner = new THREE.Mesh(innerCone, innerMat);
    this.animeAuraInner.position.set(0, 6.8, -6.8);
    this.animeFxGroup.add(this.animeAuraInner);

    // 3 Orbiting Rasengan / Dragon Ball Energy Rings circling her colossal stature
    const ringColors = [0xffd166, 0xef4444, 0x38bdf8];
    for (let i = 0; i < 3; i++) {
      const rGeo = new THREE.TorusGeometry(3.6 + i * 1.1, 0.1 + i * 0.02, 6, 32);
      const rMat = new THREE.MeshBasicMaterial({
        color: ringColors[i],
        transparent: true,
        opacity: 0.62 - i * 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.position.set(0, 5.2 + i * 2.2, -5.85);
      ring.rotation.x = Math.PI * 0.42 + i * 0.15;
      ring.rotation.y = i * 0.8;
      this.animeChakraRings.push(ring);
      this.animeFxGroup.add(ring);
    }

    // 6 Crackling Super Saiyan 2 / Chidori Electric Lightning Bolts around her towering silhouette
    for (let i = 0; i < 6; i++) {
      const segs = 8;
      const pos = new Float32Array(segs * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0x7dd3fc : 0xfef08a,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      this.animeLightningLines.push(line);
      this.animeFxGroup.add(line);
    }

    this.scene.add(this.animeFxGroup);
  }

  private applyGiantessTextures(tex: GiantessArticulatedTextures): void {
    this.giantTextures = tex;
    this.giantBodyMat.uniforms.uMap.value = tex.bodyTex;
    this.giantBodyMat.needsUpdate = true;
    this.giantLeftArmMat.map = tex.leftArmTex;
    this.giantLeftArmMat.needsUpdate = true;
    this.giantRightArmMat.map = tex.rightArmTex;
    this.giantRightArmMat.needsUpdate = true;
  }

  private buildInstancedZemmings(): void {
    const stack = createZemmingSpriteStack();
    const sliceGeo = new THREE.PlaneGeometry(1.28, 1.28);
    sliceGeo.rotateX(-Math.PI / 2);

    // 8 stacked pixel slice layers for up to 360 simultaneous normal Zemmings
    for (let s = 0; s < 8; s++) {
      const mat = new THREE.MeshBasicMaterial({
        map: stack.slicesA[s],
        transparent: true,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
      const inst = new THREE.InstancedMesh(sliceGeo, mat, MAX_NORMAL_ZEMMINGS);
      inst.frustumCulled = false;
      inst.count = 0;
      this.normalSliceMeshes.push(inst);
      this.scene.add(inst);
    }

    // 8 stacked pixel slice layers for VIP Gold Zemmings
    for (let s = 0; s < 8; s++) {
      const mat = new THREE.MeshBasicMaterial({
        map: stack.goldSlices[s],
        transparent: true,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
      const inst = new THREE.InstancedMesh(sliceGeo, mat, MAX_GOLD_ZEMMINGS);
      inst.frustumCulled = false;
      inst.count = 0;
      this.goldSliceMeshes.push(inst);
      this.scene.add(inst);
    }

    // Contact shadow instanced pool
    const shGeo = new THREE.CircleGeometry(0.38, 10);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new THREE.MeshBasicMaterial({
      map: this.hazardTextures.shadow,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.shadowInstMesh = new THREE.InstancedMesh(
      shGeo,
      shMat,
      MAX_NORMAL_ZEMMINGS + MAX_GOLD_ZEMMINGS,
    );
    this.shadowInstMesh.frustumCulled = false;
    this.shadowInstMesh.count = 0;
    this.scene.add(this.shadowInstMesh);

    const totalCap = MAX_NORMAL_ZEMMINGS + MAX_GOLD_ZEMMINGS;
    for (let i = 0; i < totalCap; i++) {
      this.zemmings.push({
        active: false,
        isGold: false,
        x: 0,
        y: 0,
        z: SPAWN_Z,
        vx: 0,
        vz: 0,
        targetLaneX: 0,
        speedScale: 1,
        phase: Math.random() * Math.PI * 2,
        boosted: false,
        abductedBy: -1,
        knockedOut: false,
        koTimer: 0,
        spin: 0,
      });
    }
  }

  private buildBoostGate(): void {
    const g = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.5,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8, 0.28), pillarMat);
    leftP.position.set(-1.35, 0.9, 0);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8, 0.28), pillarMat);
    rightP.position.set(1.35, 0.9, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.26, 0.3), pillarMat);
    topBar.position.set(0, 1.82, 0);
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.6), beamMat);
    curtain.position.set(0, 0.85, 0);

    g.add(leftP, rightP, topBar, curtain);
    g.visible = false;
    this.scene.add(g);

    this.boostGate = {
      group: g,
      active: false,
      x: 0,
      z: 1.2,
      width: 2.7,
      life: 0,
    };
  }

  private buildParticleAndShockwavePools(): void {
    const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 1,
        r: 1,
        g: 1,
        b: 1,
      });
    }

    const ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        mesh,
        mat,
        active: false,
        age: 0,
        duration: 0.5,
        maxScale: 5,
      });
    }
  }

  private buildSwipeTrail(): void {
    const maxPts = 14;
    const positions = new Float32Array(maxPts * 3);
    this.swipeLineGeo = new THREE.BufferGeometry();
    this.swipeLineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.swipeLineGeo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.92,
      linewidth: 2,
    });
    this.swipeLine = new THREE.Line(this.swipeLineGeo, mat);
    this.swipeLine.frustumCulled = false;
    this.scene.add(this.swipeLine);
  }

  public applyLevelVisuals(level: LevelConfig, immediate = false): void {
    this.level = level;
    this.targetColorA.set(level.palette[0]);
    this.targetColorB.set(level.palette[1]);
    this.targetColorC.set(level.palette[2]);
    this.targetColorD.set(level.palette[3]);
    this.targetRoadTint.set(level.roadTint);
    if (immediate) {
      this.groundMaterial.uniforms.uColorA.value.copy(this.targetColorA);
      this.groundMaterial.uniforms.uColorB.value.copy(this.targetColorB);
      this.groundMaterial.uniforms.uColorC.value.copy(this.targetColorC);
      this.groundMaterial.uniforms.uColorD.value.copy(this.targetColorD);
      this.groundMaterial.uniforms.uRoadTint.value.copy(this.targetRoadTint);
    }
    this.buildSideProps(level.propTheme);
  }

  public setShowcaseMode(level: LevelConfig): void {
    this.mode = 'showcase';
    audioEngine.stopGameplayMusic();
    this.clearHazards();
    this.activeEvent = null;
    this.activeEventTimer = 0;
    this.boostGate.active = false;
    this.boostGate.group.visible = false;
    this.giantRoot.visible = false;
    this.titleGiantGroup.visible = true;
    this.camera.fov = 55;
    this.camera.updateProjectionMatrix();
    this.applyLevelVisuals(level, false);
    if (this.countActiveZemmings() < 95) {
      this.seedShowcaseCrowd();
    }
  }

  public cycleMusicTrack(): string {
    const track = audioEngine.cycleNextTrack();
    this.emitHudSnapshot();
    return track.name;
  }

  public startRun(
    level: LevelConfig,
    stats: ComputedPlayerStats,
    equippedQuestIds: string[],
    withIntroClip = false,
  ): void {
    this.level = level;
    this.stats = stats;
    this.applyLevelVisuals(level, true);
    this.clearHazards();
    this.clearZemmings();

    // Musique du niveau : clip d'intro knafouf.mp3 (clic sur JOUER) puis OST du niveau.
    audioEngine.startRunMusic(level.id, withIntroClip);

    this.mode = 'playing';
    this.runElapsed = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.score = 0;
    this.absorbed = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboDecayTimer = 0;
    this.flowHealth = 100;
    this.feverMeter = 0;
    this.feverActive = false;
    this.feverTimeLeft = 0;
    this.shockwaveCharge = 15;
    this.autoShockwaveCounter = 0;
    this.coinsEarned = 0;
    this.hazardsFlung = 0;
    this.ufosFlung = 0;
    this.trucksFlung = 0;
    this.goldAbsorbed = 0;
    this.feversTriggered = 0;
    this.currentWave = 1;
    this.waveBanner = `VAGUE 1 / ${level.waves}`;
    this.waveBannerTimer = 2.0;
    this.waveSurgeTimer = 7.5;
    this.waveSurgeActive = false;
    this.hazardSpawnTimer = 1.25;
    this.boostGateCooldown = 9.5;
    this.boostGate.active = false;
    this.boostGate.group.visible = false;
    this.activeEvent = null;
    this.activeEventTimer = 0;
    this.eventCooldown = 3.2; // First loufoque event hits right after opening beat!
    this.recentEventIds = [];
    this.activeQuests = createActiveQuestProgress(equippedQuestIds);
    this.endDelayTimer = -1;
    this.pendingVictory = false;
    this.victoryBurstTimer = 0;
    this.victoryBurstIndex = 0;
    this.keysHeld.clear();
    this.pointerDown = false;
    this.swipePoints = [];

    // Snap camera & Giantess cleanly to crisp vertical arcade gameplay view
    this.titleGiantGroup.visible = false;
    this.giantRoot.visible = true;
    this.camera.fov = 45;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 18.6, 10.1);
    this.cameraLookTarget.set(0, 0, -0.35);
    this.camera.lookAt(this.cameraLookTarget);
    this.giantRoot.rotation.set(0, 0, 0);
    this.giantRoot.scale.set(1, 1, 1);
    this.giantRoot.position.set(0, 0.14, -5.45);
    this.animeFxGroup.visible = false;

    // Spawn an immediate starter pack marching right toward the Giantess so scoring starts fast!
    for (let i = 0; i < 34; i++) {
      this.spawnZemming(-2.4 + Math.random() * 11.4);
    }

    this.emitHudSnapshot();
  }

  public setPaused(paused: boolean): void {
    if (this.mode === 'playing' && paused) {
      this.mode = 'paused';
      this.keysHeld.clear();
      this.pointerDown = false;
      this.activePointerId = null;
      audioEngine.setGameplayMusicPaused(true);
    } else if (this.mode === 'paused' && !paused) {
      this.mode = 'playing';
      this.lastTimeMs = performance.now();
      audioEngine.setGameplayMusicPaused(false);
    }
  }

  public triggerManualShockwave(): boolean {
    if (this.mode !== 'playing' || this.shockwaveCharge < 100) return false;
    this.shockwaveCharge = 0;
    this.fireGiantessShockwave('ONDE DE JUPE !');
    return true;
  }

  private seedShowcaseCrowd(): void {
    this.clearZemmings();
    // Massive anime horde surging from camera foreground all the way to the Giantess's skirt!
    for (let i = 0; i < 125; i++) {
      this.spawnZemming(-3.9 + Math.random() * 14.2, i % 15 === 0);
    }
  }

  private clearZemmings(): void {
    for (const z of this.zemmings) {
      z.active = false;
    }
  }

  private clearHazards(): void {
    for (const h of this.hazards) {
      this.scene.remove(h.group);
    }
    this.hazards = [];
  }

  private countActiveZemmings(): number {
    let n = 0;
    for (const z of this.zemmings) {
      if (z.active && !z.knockedOut) n++;
    }
    return n;
  }

  private spawnZemming(customZ?: number, forceGold = false): void {
    const isGold = forceGold || (this.mode === 'playing' && Math.random() < this.stats.goldChance);
    let slot: ZemmingAgent | null = null;

    if (isGold) {
      for (let i = MAX_NORMAL_ZEMMINGS; i < this.zemmings.length; i++) {
        if (!this.zemmings[i].active) {
          slot = this.zemmings[i];
          break;
        }
      }
    }
    if (!slot) {
      for (let i = 0; i < MAX_NORMAL_ZEMMINGS; i++) {
        if (!this.zemmings[i].active) {
          slot = this.zemmings[i];
          break;
        }
      }
    }
    if (!slot) return;

    const laneX = (Math.random() - 0.5) * (RUNWAY_HALF_WIDTH * 1.78);
    slot.active = true;
    slot.isGold = isGold && this.zemmings.indexOf(slot) >= MAX_NORMAL_ZEMMINGS;
    slot.x = laneX;
    slot.y = 0;
    slot.z = customZ ?? SPAWN_Z + Math.random() * 1.1;
    slot.vx = 0;
    slot.vz = 0;
    slot.targetLaneX = laneX * 0.72;
    slot.speedScale = 0.88 + Math.random() * 0.26;
    slot.phase = Math.random() * Math.PI * 2;
    slot.boosted = false;
    slot.abductedBy = -1;
    slot.knockedOut = false;
    slot.koTimer = 0;
    slot.spin = 0;
  }

  private spawnHazard(forcedType?: HazardType): void {
    const activeCount = this.hazards.filter((h) => !h.flung).length;
    if (!forcedType && activeCount >= this.level.maxConcurrentHazards) return;
    if (forcedType && activeCount >= this.level.maxConcurrentHazards + 2) return;

    const types = this.level.hazards;
    const type = forcedType ?? types[Math.floor(Math.random() * types.length)];
    const group = new THREE.Group();
    const flashMaterials: THREE.MeshBasicMaterial[] = [];

    let textures: THREE.CanvasTexture[];
    let size = 2.2;
    let sliceGap = 0.16;
    let radius = 1.35;
    let hp = 1;
    let telegraphDuration = 0.55;
    let startX = (Math.random() - 0.5) * 6.4;
    let startY = 0.14;
    let startZ = -1.6 + Math.random() * 6.8;
    let vx = 0;
    let vz = 0;
    let beamMesh: THREE.Mesh | undefined;
    let telegraphMesh: THREE.Mesh | undefined;

    if (type === 'truck') {
      textures = this.hazardTextures.truck;
      size = 2.85;
      sliceGap = 0.18;
      radius = 1.65;
      telegraphDuration = 0.65;
      const fromLeft = Math.random() > 0.5;
      startX = fromLeft ? -5.8 : 5.8;
      startZ = -1.8 + Math.random() * 7.2;
      vx = (fromLeft ? 1 : -1) * (4.1 * this.level.hazardSpeedScale);
      vz = 0;
      audioEngine.playTruckHorn();

      // Ground danger lane strip telegraph
      const stripGeo = new THREE.PlaneGeometry(11.5, 1.5);
      stripGeo.rotateX(-Math.PI / 2);
      telegraphMesh = new THREE.Mesh(
        stripGeo,
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        }),
      );
      telegraphMesh.position.set(fromLeft ? 5.6 : -5.6, -0.1, 0);
      group.add(telegraphMesh);
    } else if (type === 'ufo') {
      textures = this.hazardTextures.ufo;
      size = 2.45;
      sliceGap = 0.16;
      radius = 1.5;
      startY = 2.35;
      startX = (Math.random() - 0.5) * 6.2;
      startZ = -2.2 + Math.random() * 6.2;
      vx = (Math.random() > 0.5 ? 1 : -1) * 1.45 * this.level.hazardSpeedScale;
      vz = 0.35;
      telegraphDuration = 0.5;
      audioEngine.playUfoWarble();

      // Tractor beam cone reaching down to ground
      const coneGeo = new THREE.ConeGeometry(1.45, 2.35, 14, 1, true);
      beamMesh = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beamMesh.position.y = -1.15;
      group.add(beamMesh);

      const ringGeo = new THREE.RingGeometry(0.9, 1.35, 18);
      ringGeo.rotateX(-Math.PI / 2);
      telegraphMesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      telegraphMesh.position.y = -2.28;
      group.add(telegraphMesh);
    } else if (type === 'barricade') {
      textures = this.hazardTextures.barricade;
      size = 2.75;
      sliceGap = 0.17;
      radius = 1.55;
      hp = this.stats.barricadeOneShot ? 1 : 2;
      startX = (Math.random() - 0.5) * 5.6;
      startZ = -2.2 + Math.random() * 6.4;
      vz = 0.45 * this.level.hazardSpeedScale;
      telegraphDuration = 0.35;
    } else if (type === 'plasma') {
      textures = this.hazardTextures.plasma;
      size = 2.5;
      sliceGap = 0.2;
      radius = 1.65;
      startX = (Math.random() - 0.5) * 5.8;
      startZ = -2.4 + Math.random() * 6.8;
      vx = (Math.random() > 0.5 ? 1 : -1) * 2.0 * this.level.hazardSpeedScale;
      vz = 0.65 * this.level.hazardSpeedScale;
      telegraphDuration = 0.45;
    } else {
      // Storm Tornado
      textures = this.hazardTextures.storm;
      size = 2.35;
      sliceGap = 0.21;
      radius = 1.48;
      startX = (Math.random() - 0.5) * 6.2;
      startZ = -2.8 + Math.random() * 6.5;
      vx = (Math.random() > 0.5 ? 1 : -1) * 1.9 * this.level.hazardSpeedScale;
      vz = 0.72 * this.level.hazardSpeedScale;
      telegraphDuration = 0.35;
    }

    // Contact shadow disc grounded at y = 0.02
    const shGeo = new THREE.CircleGeometry(radius * 0.85, 14);
    shGeo.rotateX(-Math.PI / 2);
    const shMesh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        map: this.hazardTextures.shadow,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    shMesh.position.y = -startY + 0.03;
    group.add(shMesh);

    // Build sprite-stacked layers for the hazard
    const planeGeo = new THREE.PlaneGeometry(size, size);
    planeGeo.rotateX(-Math.PI / 2);
    const sliceHolder = new THREE.Group();
    if (type === 'truck' && vx < 0) {
      sliceHolder.rotation.y = Math.PI;
    }
    textures.forEach((tex, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
      });
      flashMaterials.push(mat);
      const m = new THREE.Mesh(planeGeo, mat);
      m.position.y = idx * sliceGap;
      sliceHolder.add(m);
    });
    group.add(sliceHolder);
    group.position.set(startX, startY, startZ);
    this.scene.add(group);

    this.hazards.push({
      id: this.nextHazardId++,
      type,
      group,
      flashMaterials,
      beamMesh,
      telegraphMesh,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vz,
      baseX: startX,
      age: 0,
      telegraphDuration,
      hp,
      radius,
      flung: false,
      flungTimer: 0,
      spinSpeed: 0,
      flashTimer: 0,
      pulseTimer: 1.3,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed = 4.5,
  ): void {
    _color.setHex(hexColor);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.9);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.4;
      p.y = y + Math.random() * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.4;
      p.vx = Math.cos(ang) * spd;
      p.vy = 2.5 + Math.random() * 4.5;
      p.vz = Math.sin(ang) * spd;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.size = 0.65 + Math.random() * 0.9;
      p.r = _color.r;
      p.g = _color.g;
      p.b = _color.b;
    }
  }

  private spawnShockwave(x: number, z: number, hexColor: number, maxScale = 5.5): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.age = 0;
    slot.duration = 0.48;
    slot.maxScale = maxScale;
    slot.mat.color.setHex(hexColor);
    slot.mat.opacity = 0.85;
    slot.mesh.position.set(x, 0.08, z);
    slot.mesh.scale.setScalar(0.5);
    slot.mesh.visible = true;
  }

  private emitWorldCallout(
    text: string,
    worldX: number,
    worldY: number,
    worldZ: number,
    color: string,
    scale = 1,
    subtext?: string,
  ): void {
    _projVec.set(worldX, worldY, worldZ).project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;
    const xPct = Math.min(88, Math.max(12, (_projVec.x * 0.5 + 0.5) * 100));
    const yPct = Math.min(88, Math.max(14, (-_projVec.y * 0.5 + 0.5) * 100));
    this.callbacks.onCallout({
      id: this.calloutIdCounter++,
      text,
      subtext,
      xPct,
      yPct,
      color,
      scale,
      createdAt: performance.now(),
    });
  }

  private fireGiantessShockwave(bannerText: string): void {
    this.giantArmSlamTimer = 0.55;
    this.giantFlashTimer = 0.22;
    this.giantVibeTimer = 0.35;
    this.giantBounce = 0.28;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstopTimer = 0.04;

    audioEngine.playWaveSlam();
    this.triggerHaptic(22);
    this.spawnShockwave(0, SKIRT_Z, 0xffd166, 9.5);
    this.spawnParticles(0, 0.6, SKIRT_Z, 28, 0xffd166, 7.5);
    this.emitWorldCallout(bannerText, 0, 1.8, SKIRT_Z + 1.1, '#ffd166', 1.35);

    // Blast all hazards currently on screen away!
    for (const h of this.hazards) {
      if (h.flung) continue;
      const dirX = h.x >= 0 ? 1 : -1;
      this.flingHazard(h, dirX * 22, 10);
    }
  }

  private triggerHaptic(ms: number): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported environments
    }
  }

  private flingHazard(h: HazardEntity, impulseX: number, impulseZ: number): void {
    h.hp -= 1;
    h.flashTimer = 0.12;
    if (h.hp > 0) {
      // Barricade cracked on first swipe
      h.x += Math.sign(impulseX || 1) * 0.6;
      this.spawnParticles(h.x, h.y + 0.6, h.z, 10, 0xfacc15, 5);
      audioEngine.playSwipeWhoosh(1.4);
      this.emitWorldCallout('FISSURÉ !', h.x, 1.4, h.z, '#facc15', 0.95);
      return;
    }

    h.flung = true;
    h.flungTimer = 0.48;
    const mag = Math.hypot(impulseX, impulseZ);
    const dirX = mag > 0.2 ? impulseX / mag : h.x >= 0 ? 1 : -1;
    const dirZ = mag > 0.2 ? impulseZ / mag : -0.25;
    const force = 18.5 * this.stats.flingForceMult;
    h.vx = dirX * force;
    h.vz = dirZ * force * 0.65;
    h.spinSpeed = (dirX >= 0 ? 1 : -1) * 14;
    if (h.telegraphMesh) h.telegraphMesh.visible = false;
    if (h.beamMesh) h.beamMesh.visible = false;

    // Rescue any abducted Zemmings!
    let rescued = 0;
    for (const z of this.zemmings) {
      if (z.active && z.abductedBy === h.id) {
        z.abductedBy = -1;
        z.y = 0;
        rescued++;
      }
    }

    // Dopamine rewards
    this.hazardsFlung++;
    if (h.type === 'ufo') this.ufosFlung++;
    if (h.type === 'truck') this.trucksFlung++;

    const bonusCoins = Math.round(this.stats.hazardFlingBonusCoins * this.stats.coinGainMult);
    if (bonusCoins > 0) {
      this.coinsEarned += bonusCoins;
    }
    const mult = calculateMultiplier(this.combo, this.stats.maxMultiplierCap, this.feverActive);
    const pts = Math.round(120 * mult + rescued * 45);
    this.score += pts;
    this.feverMeter = Math.min(100, this.feverMeter + 7 * this.stats.feverChargeMult);
    this.shockwaveCharge = Math.min(100, this.shockwaveCharge + 9);
    this.flowHealth = Math.min(100, this.flowHealth + 1.6);
    this.trauma = Math.min(1, this.trauma + 0.36);
    this.hitstopTimer = 0.032;

    audioEngine.playHazardFling(h.type);
    this.triggerHaptic(15);
    this.spawnParticles(h.x, h.y + 0.5, h.z, 18, h.type === 'ufo' ? 0x34d399 : 0xffd166, 6.5);
    this.spawnShockwave(h.x, h.z, h.type === 'ufo' ? 0x34d399 : 0xff6b6b, 3.2);

    const label =
      h.type === 'ufo'
        ? rescued > 0
          ? `OVNI ÉJECTÉ ! +${rescued}`
          : 'OVNI ÉJECTÉ !'
        : h.type === 'truck'
          ? 'CAMION BALANCÉ !'
          : h.type === 'barricade'
            ? 'BARRAGE BRISÉ !'
            : 'TEMPÊTE ÉCARTÉE !';
    this.emitWorldCallout(
      label,
      h.x,
      1.3,
      h.z,
      '#fef08a',
      1.05,
      bonusCoins > 0 ? `+${bonusCoins} RC` : `+${pts} PTS`,
    );
    this.checkFeverAndQuests();
  }

  private applySwipeSegment(x0: number, z0: number, x1: number, z1: number): void {
    if (this.mode !== 'playing') return;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);

    if (segLen > 0.35 && this.swipeSoundCooldown <= 0) {
      audioEngine.playSwipeWhoosh(Math.min(1.6, 0.7 + segLen * 0.25));
      this.swipeSoundCooldown = 0.14;
    }

    const hitRadius = this.stats.swipeRadius;
    for (const h of this.hazards) {
      if (h.flung) continue;
      // Closest point on segment (x0,z0)-(x1,z1) to hazard (h.x, h.z)
      let t = 0;
      if (segLen > 0.001) {
        t = ((h.x - x0) * dx + (h.z - z0) * dz) / (segLen * segLen);
        t = Math.max(0, Math.min(1, t));
      }
      const cx = x0 + dx * t;
      const cz = z0 + dz * t;
      const dist = Math.hypot(h.x - cx, h.z - cz);
      if (dist <= h.radius + hitRadius) {
        const pushX = segLen > 0.12 ? dx * 8 : h.x >= 0 ? 12 : -12;
        const pushZ = segLen > 0.12 ? dz * 6 : -3;
        this.flingHazard(h, pushX, pushZ);
      }
    }

    // Gently herd stray edge Zemmings back toward the center runway when swiping!
    if (segLen > 0.25) {
      for (const z of this.zemmings) {
        if (!z.active || z.knockedOut || z.abductedBy !== -1) continue;
        const d = Math.hypot(z.x - x1, z.z - z1);
        if (d < 1.9) {
          z.vx += Math.max(-4.5, Math.min(4.5, dx * 2.2)) * 0.45;
          z.targetLaneX *= 0.85;
        }
      }
    }
  }

  private checkFeverAndQuests(): void {
    // Activate Hyper-Fever at 100%
    if (!this.feverActive && this.feverMeter >= 100) {
      this.feverActive = true;
      this.feverTimeLeft = this.stats.feverDurationSec;
      this.feversTriggered++;
      this.giantArmSlamTimer = 0.65;
      this.giantFlashTimer = 0.28;
      this.trauma = Math.min(1, this.trauma + 0.5);
      audioEngine.playFeverStart();
      this.triggerHaptic(30);
      this.spawnShockwave(0, SKIRT_Z, 0xfacc15, 11);
      this.emitWorldCallout('HYPER-FEVER ×2 !', 0, 2.0, -1.0, '#ffd166', 1.45);
    }

    // Evaluate active ReconCOIN Quests
    if (this.activeQuests.length > 0) {
      const { updated, newlyCompleted } = evaluateActiveQuests(this.activeQuests, {
        absorbed: this.absorbed,
        hazardsFlung: this.hazardsFlung,
        ufosFlung: this.ufosFlung,
        trucksFlung: this.trucksFlung,
        maxCombo: this.maxCombo,
        feversTriggered: this.feversTriggered,
        goldAbsorbed: this.goldAbsorbed,
      });
      this.activeQuests = updated;
      for (const done of newlyCompleted) {
        audioEngine.playQuestCompleteFanfare();
        this.emitWorldCallout(
          `QUÊTE RÉUSSIE !`,
          0,
          2.0,
          1.2,
          '#4ade80',
          1.2,
          `${done.title} (+${done.reward} RC)`,
        );
      }
    }
  }

  private onZemmingAbsorbed(z: ZemmingAgent): void {
    const isGold = z.isGold;
    z.active = false;

    // Trigger Giantess arms, hit flash, vibration, and particles!
    this.giantArmPumpPhase += 0.95;
    this.giantFlashTimer = Math.max(this.giantFlashTimer, isGold ? 0.14 : 0.065);
    this.giantVibeTimer = Math.max(this.giantVibeTimer, isGold ? 0.18 : 0.09);
    this.giantBounce = Math.min(0.24, this.giantBounce + (isGold ? 0.14 : 0.045));

    if (this.mode === 'showcase') {
      this.spawnParticles(z.x * 0.5, 0.45, SKIRT_Z, isGold ? 10 : 3, isGold ? 0xffd166 : 0xf43f5e, 3.2);
      return;
    }

    this.absorbed++;
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboDecayTimer = this.stats.comboWindowSeconds;
    this.flowHealth = Math.min(100, this.flowHealth + (isGold ? 0.9 : 0.12));

    const mult = calculateMultiplier(this.combo, this.stats.maxMultiplierCap, this.feverActive);
    const pts = calculateZemmingPoints(mult, isGold, this.waveSurgeActive);
    this.score += pts;

    if (isGold) {
      this.goldAbsorbed++;
      const goldCoins = Math.max(1, Math.round(3 * this.stats.coinGainMult));
      this.coinsEarned += goldCoins;
      this.spawnParticles(z.x * 0.4, 0.5, SKIRT_Z, 16, 0xffd166, 6.0);
      this.emitWorldCallout(`VIP OR +${pts}`, z.x * 0.5, 1.1, SKIRT_Z + 0.5, '#fde047', 1.15, `+${goldCoins} RC`);
    } else {
      if (this.absorbed % 15 === 0) {
        this.coinsEarned += Math.max(1, Math.round(1 * this.stats.coinGainMult));
      }
      this.spawnParticles(z.x * 0.45, 0.42, SKIRT_Z, 4, this.feverActive ? 0xfacc15 : 0xff6b6b, 3.6);
      if (this.combo % 15 === 0) {
        this.emitWorldCallout(`×${mult} FLOW !`, z.x * 0.4, 1.15, SKIRT_Z + 0.7, '#38bdf8', 1.05, `${this.combo} COMBO`);
      }
    }

    audioEngine.playAbsorb(this.combo, isGold);

    // Charge Fever & Shockwave
    if (!this.feverActive) {
      this.feverMeter = Math.min(100, this.feverMeter + (isGold ? 4.5 : 0.72) * this.stats.feverChargeMult);
    }
    this.shockwaveCharge = Math.min(100, this.shockwaveCharge + (isGold ? 3.5 : 0.7));

    // Auto-shockwave skill check
    if (this.stats.autoShockwaveEvery > 0) {
      this.autoShockwaveCounter++;
      if (this.autoShockwaveCounter >= this.stats.autoShockwaveEvery) {
        this.autoShockwaveCounter = 0;
        this.fireGiantessShockwave('ONDE AUTO !');
      }
    }

    // Every 50 Zemmings -> MEGA WAVE SLAM!
    if (this.absorbed % 50 === 0 && this.absorbed < this.level.quota) {
      const waveBonus = Math.max(2, Math.round(5 * this.stats.coinGainMult));
      this.coinsEarned += waveBonus;
      this.giantArmSlamTimer = 0.52;
      this.giantFlashTimer = 0.22;
      this.giantVibeTimer = 0.3;
      this.trauma = Math.min(1, this.trauma + 0.42);
      audioEngine.playWaveSlam();
      this.triggerHaptic(20);
      this.spawnShockwave(0, SKIRT_Z, 0xffd166, 6.8);
      this.emitWorldCallout(
        `${this.absorbed} ENCAISSÉS !`,
        0,
        1.6,
        SKIRT_Z + 1.0,
        '#ffd166',
        1.3,
        `+${waveBonus} RC`,
      );
    }

    // Wave progression banner
    const nextWave = calculateWaveIndex(this.absorbed, this.level.quota, this.level.waves);
    if (nextWave > this.currentWave) {
      this.currentWave = nextWave;
      this.waveBanner = `VAGUE ${this.currentWave} / ${this.level.waves} — ACCÉLÉRATION !`;
      this.waveBannerTimer = 2.4;
      this.waveSurgeActive = true;
      this.waveSurgeTimer = 4.2;
      audioEngine.playWaveSlam();
    }

    this.checkFeverAndQuests();

    // Victory check! Célébration épique avant l'écran de résultat.
    if (this.absorbed >= this.level.quota && this.endDelayTimer < 0) {
      this.pendingVictory = true;
      this.endDelayTimer = 1.55;
      this.victoryBurstTimer = 0;
      this.victoryBurstIndex = 0;
      this.giantArmSlamTimer = 0.9;
      this.giantFlashTimer = 0.4;
      this.giantBounce = 0.34;
      this.trauma = Math.min(1, this.trauma + 0.45);
      this.spawnShockwave(0, SKIRT_Z, 0xffd166, 13);
      this.spawnParticles(0, 0.9, SKIRT_Z, 42, 0xffd166, 8.5);
      this.emitWorldCallout('SECTEUR CONQUIS !', 0, 2.1, -1.0, '#ffd166', 1.55);
      audioEngine.fadeOutGameplayMusic(1450);
      audioEngine.playVictoryFanfare();
      this.triggerHaptic(45);
    }
  }

  private stepSimulation(dt: number): void {
    // Update ShaderGradient uniforms smoothly
    this.elapsedTime += dt;
    const colorBlend = 1 - Math.exp(-4 * dt);
    this.groundMaterial.uniforms.uTime.value = this.elapsedTime;
    this.groundMaterial.uniforms.uColorA.value.lerp(this.targetColorA, colorBlend);
    this.groundMaterial.uniforms.uColorB.value.lerp(this.targetColorB, colorBlend);
    this.groundMaterial.uniforms.uColorC.value.lerp(this.targetColorC, colorBlend);
    this.groundMaterial.uniforms.uColorD.value.lerp(this.targetColorD, colorBlend);
    this.groundMaterial.uniforms.uRoadTint.value.lerp(this.targetRoadTint, colorBlend);

    const feverTarget = this.feverActive ? 1 : 0;
    this.groundMaterial.uniforms.uFever.value = THREE.MathUtils.damp(
      this.groundMaterial.uniforms.uFever.value,
      feverTarget,
      6,
      dt,
    );

    if (this.mode === 'paused' || this.mode === 'ended') {
      return;
    }

    // Hitstop freezes physics briefly while shake & hit flashes still animate!
    const simDt = this.hitstopTimer > 0 ? 0 : dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }

    const scrollSpeed = this.feverActive ? 5.2 : 3.2;
    this.groundMaterial.uniforms.uScroll.value += simDt * scrollSpeed;

    // Scroll side environment props
    for (const prop of this.sideProps) {
      prop.position.z += simDt * scrollSpeed;
      if (prop.position.z > 12.5) {
        prop.position.z -= 23.8;
      }
      if (this.level.propTheme === 'alien' || this.level.propTheme === 'cyber') {
        prop.rotation.y += simDt * 0.6;
      }
    }

    // Rafales de célébration pendant le beat de victoire (anneaux, particules, éclats dorés)
    if (this.pendingVictory && this.endDelayTimer > 0) {
      this.victoryBurstTimer -= dt;
      if (this.victoryBurstTimer <= 0) {
        this.victoryBurstTimer = 0.2;
        const colors = [0xffd166, 0x4ade80, 0xf87171, 0xfacc15, 0x60a5fa, 0xffffff];
        const color = colors[this.victoryBurstIndex % colors.length];
        const x = -2.8 + ((this.victoryBurstIndex * 1.37) % 5.6);
        this.spawnShockwave(x, SKIRT_Z - 0.5, color, 7 + (this.victoryBurstIndex % 4));
        this.spawnParticles(x, 1.2, SKIRT_Z - 0.3, 20, color, 8);
        this.giantFlashTimer = Math.max(this.giantFlashTimer, 0.2);
        this.giantArmSlamTimer = Math.max(this.giantArmSlamTimer, 0.45);
        this.trauma = Math.min(0.55, this.trauma + 0.14);
        this.victoryBurstIndex++;
      }
    }

    // Pending victory / defeat end beat
    if (this.endDelayTimer >= 0) {
      this.endDelayTimer -= dt;
      if (this.endDelayTimer <= 0) {
        this.mode = 'ended';
        // La musique de jeu a déjà été fondue (fadeOutGameplayMusic) : pas de coupure sèche.
        const snap = this.buildHudSnapshot();
        this.callbacks.onHudUpdate(snap);
        this.callbacks.onRunEnd(this.pendingVictory, snap, this.runElapsed);
        return;
      }
    }

    // Swipe sound cooldown
    if (this.swipeSoundCooldown > 0) this.swipeSoundCooldown -= dt;

    // Playing timers
    if (this.mode === 'playing') {
      this.runElapsed += simDt;

      // Keyboard fallback sweeper (ArrowLeft / ArrowRight / A / D)
      const moveDir =
        (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD') ? 1 : 0) -
        (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA') ? 1 : 0);
      if (moveDir !== 0) {
        const prevX = this.keyboardSweeperX;
        this.keyboardSweeperX = Math.max(-4.5, Math.min(4.5, this.keyboardSweeperX + moveDir * 11 * dt));
        this.applySwipeSegment(prevX, 0.8, this.keyboardSweeperX, 0.8);
      }

      if (this.waveBannerTimer > 0) {
        this.waveBannerTimer -= dt;
        if (this.waveBannerTimer <= 0) this.waveBanner = null;
      }

      if (this.combo > 0) {
        this.comboDecayTimer -= simDt;
        if (this.comboDecayTimer <= 0) {
          this.combo = 0;
        }
      }

      if (this.feverActive) {
        this.feverTimeLeft -= simDt;
        this.feverMeter = Math.max(0, (this.feverTimeLeft / this.stats.feverDurationSec) * 100);
        if (this.feverTimeLeft <= 0) {
          this.feverActive = false;
          this.feverMeter = 0;
        }
      }

      // Wave surges (periodic packs of dozens!)
      this.waveSurgeTimer -= simDt;
      if (this.waveSurgeTimer <= 0) {
        this.waveSurgeActive = !this.waveSurgeActive;
        this.waveSurgeTimer = this.waveSurgeActive ? 3.8 : 6.2;
        if (this.waveSurgeActive) {
          this.emitWorldCallout('RUSH DE BAGNARDS !', 0, 1.4, 5.5, '#fb923c', 1.15);
        }
      }

      // Spawn Zemmings
      const surgeMult = this.waveSurgeActive ? 1.85 : 1.0;
      const feverSpawnMult = this.feverActive ? 1.4 : 1.0;
      const rate = this.level.baseSpawnRate * this.stats.spawnRateMult * surgeMult * feverSpawnMult;
      this.spawnAccumulator += simDt * rate;
      while (this.spawnAccumulator >= 1) {
        this.spawnAccumulator -= 1;
        this.spawnZemming();
      }

      // 52 Loufoque Chaos Events scheduler!
      if (this.activeEvent) {
        this.activeEventTimer -= simDt;
        this.eventVfxTimer -= simDt;
        if (this.eventVfxTimer <= 0) {
          this.eventVfxTimer = 0.24;
          const cat = this.activeEvent.category;
          const colorHex = Number.parseInt(this.activeEvent.accentColor.replace('#', ''), 16) || 0xffd166;
          if (cat === 'crosswind' || cat === 'headwind') {
            this.spawnParticles(
              (Math.random() - 0.5) * 6.5,
              0.7,
              (Math.random() - 0.5) * 8,
              5,
              colorHex,
              6.5,
            );
          } else if (cat === 'slippery_chaos' || cat === 'distraction_lure') {
            const px = cat === 'distraction_lure' ? this.eventLureX : (Math.random() - 0.5) * 5.8;
            this.spawnParticles(px, 0.5, 1.5 + (Math.random() - 0.5) * 5, 5, colorHex, 4.2);
          }
        }
        if (this.activeEventTimer <= 0) {
          this.activeEvent = null;
          this.eventCooldown = 5.5 + Math.random() * 3.5;
        }
      } else if (this.endDelayTimer < 0) {
        this.eventCooldown -= simDt;
        if (this.eventCooldown <= 0) {
          this.triggerChaosEvent();
        }
      }

      // Spawn Hazards (steep multi-knob ramp by wave index)
      const waveRamp = 1 - (this.currentWave - 1) * 0.1;
      this.hazardSpawnTimer -= simDt;
      if (this.hazardSpawnTimer <= 0 && this.endDelayTimer < 0) {
        this.spawnHazard();
        this.hazardSpawnTimer = Math.max(0.48, this.level.hazardInterval * waveRamp);
      }

      // Unaddressed hazards exert continuous pressure on the Flow meter after opening 2.5s
      if (this.runElapsed > 2.5 && this.endDelayTimer < 0) {
        const activeHazardCount = this.hazards.reduce(
          (acc, h) => acc + (!h.flung && h.age >= h.telegraphDuration ? 1 : 0),
          0,
        );
        if (activeHazardCount > 0) {
          this.flowHealth = Math.max(
            0,
            this.flowHealth - activeHazardCount * (0.48 + this.level.id * 0.09) * simDt,
          );
        }
      }

      // Spawn Boost Gate
      if (!this.boostGate.active) {
        this.boostGateCooldown -= simDt;
        if (this.boostGateCooldown <= 0) {
          this.boostGate.active = true;
          this.boostGate.life = 7.5;
          this.boostGate.x = (Math.random() - 0.5) * 4.2;
          this.boostGate.z = 0.8 + Math.random() * 2.5;
          this.boostGate.group.position.set(this.boostGate.x, 0, this.boostGate.z);
          this.boostGate.group.visible = true;
          this.boostGateCooldown = 13 + Math.random() * 5;
        }
      } else {
        this.boostGate.life -= simDt;
        this.boostGate.group.scale.y = 0.95 + Math.sin(this.elapsedTime * 8) * 0.08;
        if (this.boostGate.life <= 0) {
          this.boostGate.active = false;
          this.boostGate.group.visible = false;
        }
      }
    } else if (this.mode === 'showcase') {
      // MASSIVE ANIME SHOWCASE HORDE rushing toward the towering Giantess's skirt!
      this.spawnAccumulator += simDt * 24.0;
      while (this.spawnAccumulator >= 1) {
        this.spawnAccumulator -= 1;
        this.spawnZemming(SPAWN_Z + Math.random() * 1.4, Math.random() < 0.09);
      }
      // Periodic Dragon Ball / Naruto energy burst shockwaves on the Title Screen!
      this.showcaseBurstTimer -= dt;
      if (this.showcaseBurstTimer <= 0) {
        this.showcaseBurstTimer = 1.65;
        this.giantFlashTimer = 0.24;
        this.giantArmSlamTimer = 0.45;
        this.giantBounce = 0.22;
        this.trauma = Math.min(0.42, this.trauma + 0.25);
        this.spawnShockwave(0, SKIRT_Z, 0xffd166, 8.8);
        this.spawnParticles(0, 1.4, SKIRT_Z - 0.5, 22, 0xffd166, 8.5);
        audioEngine.playAnimeKiBurst();
      }
    }

    this.updateHazards(simDt);
    this.updateZemmings(simDt);
    this.updateGiantessAnimation(dt);
    this.updateParticlesAndShockwaves(dt);
    this.updateCameraShake(dt);
    this.updateSwipeTrailMesh();

    // Audio ticks: marching boots (title theme and in-game OST play as MP3 loops)
    if (this.mode === 'showcase') {
      audioEngine.tickMarchingBoots(simDt, this.countActiveZemmings(), false, 0.42);
    } else if (this.mode === 'playing') {
      audioEngine.tickMarchingBoots(simDt, this.countActiveZemmings(), this.feverActive, 1.0);

      // Defeat check if flowHealth hits 0
      if (this.flowHealth <= 0 && this.endDelayTimer < 0) {
        this.flowHealth = 0;
        this.pendingVictory = false;
        this.endDelayTimer = 0.7;
        this.trauma = 0.85;
        audioEngine.fadeOutGameplayMusic(650);
        audioEngine.playDefeatSting();
      }

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.1) {
        this.hudEmitTimer = 0;
        this.emitHudSnapshot();
      }
    }
  }

  private triggerChaosEvent(): void {
    const evt = pickNextChaosEvent(this.recentEventIds);
    this.activeEvent = evt;
    this.activeEventTimer = evt.duration;
    this.recentEventIds.push(evt.id);
    if (this.recentEventIds.length > 26) {
      this.recentEventIds.shift();
    }
    this.eventWindDir = Math.random() > 0.5 ? 1 : -1;
    this.eventLureX = this.eventWindDir * 3.85;
    this.eventVfxTimer = 0;

    audioEngine.playChaosEventAlert(evt.category);
    this.trauma = Math.min(1, this.trauma + 0.25);
    this.emitWorldCallout(evt.title.toUpperCase(), 0, 1.8, 0.8, evt.accentColor, 1.12, evt.subtitle);

    // Spawn immediate physical obstacles matching the loufoque event!
    if (evt.category === 'convoy_rush') {
      this.spawnHazard('truck');
      this.spawnHazard('truck');
    } else if (evt.category === 'ufo_raid') {
      this.spawnHazard('ufo');
      this.spawnHazard('ufo');
    } else if (evt.category === 'barricade_wall') {
      this.spawnHazard('barricade');
      this.spawnHazard('barricade');
    } else if (evt.category === 'vortex_chaos') {
      this.spawnHazard('plasma');
      this.spawnHazard('storm');
    } else if (evt.category === 'distraction_lure') {
      this.spawnHazard('storm');
      this.spawnShockwave(this.eventLureX * 0.7, 1.2, 0xf43f5e, 4.2);
    }
    this.emitHudSnapshot();
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.age += dt;

      if (h.flashTimer > 0) {
        h.flashTimer -= dt;
        const flashHex = h.flashTimer > 0 ? 0xffffff : 0xffffff;
        for (const m of h.flashMaterials) {
          m.color.setHex(h.flashTimer > 0 ? 0xffe58f : flashHex);
        }
      }

      if (h.flung) {
        h.flungTimer -= dt;
        h.x += h.vx * dt;
        h.z += h.vz * dt;
        h.y += 6.5 * dt;
        h.group.position.set(h.x, h.y, h.z);
        h.group.rotation.y += h.spinSpeed * dt;
        h.group.rotation.z += h.spinSpeed * 0.45 * dt;
        if (h.flungTimer <= 0) {
          this.scene.remove(h.group);
          this.hazards.splice(i, 1);
        }
        continue;
      }

      const active = h.age >= h.telegraphDuration;
      if (h.telegraphMesh) {
        const mat = h.telegraphMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = active ? 0.15 : 0.25 + 0.35 * Math.abs(Math.sin(h.age * 16));
      }

      if (h.type === 'storm') {
        h.x = h.baseX + Math.sin(h.age * 2.2 * this.level.hazardSpeedScale) * 2.6;
        h.z += h.vz * dt;
        h.group.children[1].rotation.y += dt * 7.5;
      } else if (h.type === 'plasma') {
        h.x += h.vx * dt;
        if (h.x < -3.8 || h.x > 3.8) h.vx *= -1;
        h.z += h.vz * dt;
        h.group.children[1].rotation.y -= dt * 9.5;
        if (active) {
          h.pulseTimer -= dt;
          if (h.pulseTimer <= 0) {
            h.pulseTimer = 1.65;
            this.spawnShockwave(h.x, h.z, 0xc026d3, 3.6);
            // Push nearby Zemmings backward & sideways
            const resist = 1 - this.stats.windResistance;
            for (const z of this.zemmings) {
              if (!z.active || z.knockedOut) continue;
              const d = Math.hypot(z.x - h.x, z.z - h.z);
              if (d < 3.1) {
                z.vz += 5.5 * resist;
                z.vx += (z.x >= h.x ? 1 : -1) * 4.5 * resist;
              }
            }
          }
        }
      } else if (h.type === 'truck') {
        if (active) {
          h.x += h.vx * dt;
          if (h.telegraphMesh) h.telegraphMesh.visible = false;
        }
      } else if (h.type === 'ufo') {
        h.x += h.vx * dt;
        if (h.x < -3.6 || h.x > 3.6) h.vx *= -1;
        h.z += Math.sin(h.age * 1.4) * 0.8 * dt + 0.18 * dt;
        h.group.children[1].rotation.y += dt * 3.0;
        if (h.beamMesh) {
          h.beamMesh.visible = active;
          const bMat = h.beamMesh.material as THREE.MeshBasicMaterial;
          bMat.opacity = 0.24 + 0.14 * Math.sin(h.age * 14);
        }
      } else if (h.type === 'barricade') {
        h.z += h.vz * dt;
      }

      h.group.position.set(h.x, h.y, h.z);

      // Despawn hazards that exit playfield bounds naturally
      if (Math.abs(h.x) > 8.6 || h.z > 11.2 || h.z < -8.0) {
        for (const z of this.zemmings) {
          if (z.active && z.abductedBy === h.id) {
            z.abductedBy = -1;
            z.y = 0;
          }
        }
        this.scene.remove(h.group);
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateZemmings(dt: number): void {
    const baseSpeed =
      this.level.zemmingSpeed *
      (this.mode === 'playing' ? this.stats.zemmingSpeedMult : 1.0) *
      (this.feverActive ? 1.55 : 1.0);
    const funnelHalfW = 2.05 * (this.mode === 'playing' ? this.stats.funnelWidthMult : 1.0);
    const resist = this.mode === 'playing' ? 1 - this.stats.windResistance : 1;

    let normalIdx = 0;
    let goldIdx = 0;
    let shadowIdx = 0;

    for (let i = 0; i < this.zemmings.length; i++) {
      const z = this.zemmings[i];
      if (!z.active) continue;

      if (z.knockedOut) {
        z.koTimer -= dt;
        z.x += z.vx * dt;
        z.z += z.vz * dt;
        z.y = Math.max(0, z.y + dt * 3.2);
        z.spin += dt * 11;
        if (z.koTimer <= 0) {
          z.active = false;
          continue;
        }
      } else if (z.abductedBy !== -1) {
        const ufo = this.hazards.find((h) => h.id === z.abductedBy && !h.flung);
        if (!ufo) {
          z.abductedBy = -1;
          z.y = 0;
        } else {
          z.x = THREE.MathUtils.damp(z.x, ufo.x, 7, dt);
          z.z = THREE.MathUtils.damp(z.z, ufo.z, 7, dt);
          z.y += dt * 1.45;
          z.spin += dt * 9;
          if (z.y >= ufo.y - 0.15) {
            // Abducted! Heavy flow penalty
            z.active = false;
            if (this.mode === 'playing') {
              this.flowHealth = Math.max(0, this.flowHealth - this.level.flowDrainRate * 1.9);
            }
            continue;
          }
        }
      } else {
        // March steadily upward (-Z) toward the Giantess skirt!
        const speed = baseSpeed * z.speedScale * (z.boosted ? 1.42 : 1.0);
        z.z -= speed * dt;
        z.phase += speed * dt * 2.9;

        // Funnel smoothly into her skirt once near the top
        if (z.z < -0.8) {
          const pullStrength = z.z < -2.6 ? 5.2 : 2.1;
          const desiredX = Math.max(-funnelHalfW * 0.48, Math.min(funnelHalfW * 0.48, z.targetLaneX * 0.35));
          z.x = THREE.MathUtils.damp(z.x, desiredX, pullStrength, dt);
        } else {
          z.x = THREE.MathUtils.damp(z.x, z.targetLaneX, 1.4, dt);
        }

        // Apply active loufoque Chaos Event physics (crosswind, headwind, slippery zigzag, distraction lure!)
        if (this.mode === 'playing' && this.activeEvent) {
          const cat = this.activeEvent.category;
          const power = this.activeEvent.intensity * resist;
          if (cat === 'crosswind') {
            z.vx += this.eventWindDir * 6.8 * power * dt;
          } else if (cat === 'headwind') {
            z.vz += 3.1 * power * dt;
          } else if (cat === 'slippery_chaos') {
            z.vx += Math.sin(this.elapsedTime * 7.5 + z.phase) * 10.2 * power * dt;
          } else if (cat === 'distraction_lure' && z.z > -1.8) {
            const pull = Math.sign(this.eventLureX - z.x);
            z.vx += pull * 6.2 * power * dt;
          }
        }

        // Apply residual impulse velocity (wind/pushback) & damp
        z.x += z.vx * dt;
        z.z += z.vz * dt;
        z.vx *= Math.exp(-5.5 * dt);
        z.vz *= Math.exp(-5.5 * dt);

        // Boost Gate pass-through
        if (
          this.boostGate.active &&
          !z.boosted &&
          Math.abs(z.z - this.boostGate.z) < 0.45 &&
          Math.abs(z.x - this.boostGate.x) < this.boostGate.width * 0.55
        ) {
          z.boosted = true;
          this.feverMeter = Math.min(100, this.feverMeter + 0.45);
          this.spawnParticles(z.x, 0.4, z.z, 2, 0x34d399, 2.5);
        }

        // Hazard collisions (only during active playing mode & non-telegraph phase)
        if (this.mode === 'playing') {
          for (const h of this.hazards) {
            if (h.flung || h.age < h.telegraphDuration) continue;
            const dx = z.x - h.x;
            const dz = z.z - h.z;
            const d = Math.hypot(dx, dz);

            if (h.type === 'storm' || h.type === 'plasma') {
              if (d < h.radius * 1.2) {
                const pushDir = dx >= 0 ? 1 : -1;
                z.vx += pushDir * 16.5 * resist * dt * 6;
                z.vz += 6.2 * resist * dt * 5;
                if (d < 0.85 && Math.random() < 0.26 * resist) {
                  z.knockedOut = true;
                  z.koTimer = 0.42;
                  z.vx = pushDir * 11;
                  z.vz = 4;
                  this.flowHealth = Math.max(0, this.flowHealth - this.level.flowDrainRate * 1.35);
                }
              }
            } else if (h.type === 'truck') {
              if (Math.abs(dx) < 1.62 && Math.abs(dz) < 1.05) {
                z.knockedOut = true;
                z.koTimer = 0.45;
                z.vx = Math.sign(h.vx || 1) * 14;
                z.vz = (Math.random() - 0.5) * 6;
                this.flowHealth = Math.max(0, this.flowHealth - this.level.flowDrainRate * 1.55);
                this.spawnParticles(z.x, 0.3, z.z, 3, 0xef4444, 3.5);
                break;
              }
            } else if (h.type === 'ufo') {
              if (d < 1.48 && z.abductedBy === -1) {
                z.abductedBy = h.id;
                break;
              }
            } else if (h.type === 'barricade') {
              if (Math.abs(dx) < 1.6 && Math.abs(dz) < 0.78) {
                z.z = h.z + 0.8;
                z.vx += (dx >= 0 ? 1 : -1) * 10.5 * resist * dt * 4;
                this.flowHealth = Math.max(0, this.flowHealth - this.level.flowDrainRate * 0.34 * dt * 10);
              }
            }
          }
        }

        // Lost off sides of runway?
        if (Math.abs(z.x) > RUNWAY_HALF_WIDTH + 1.35) {
          z.active = false;
          if (this.mode === 'playing') {
            this.flowHealth = Math.max(0, this.flowHealth - this.level.flowDrainRate * 1.45);
          }
          continue;
        }

        // Reached the Giantess Skirt Goal!
        if (this.mode === 'showcase') {
          // On the colossal low-angle Title Screen, Zemmings march straight between her giant black shoes
          // and get lifted UPWARD inside her blazing golden tractor-beam directly into her soaring skirt!
          if (z.z < -2.4) {
            const liftProgress = Math.max(0, (-2.4 - z.z) / 3.0);
            z.x = THREE.MathUtils.damp(z.x, Math.sin(z.phase * 1.4) * 1.05, 5.5, dt);
            z.y = Math.min(7.8, liftProgress * 8.2);
            z.spin += dt * 7.5;
          } else {
            z.y = 0;
          }
          if (z.z <= -5.25 || z.y >= 7.6) {
            this.onZemmingAbsorbed(z);
            this.spawnParticles(z.x, 7.6, -5.2, 4, z.isGold ? 0xffd166 : 0xf43f5e, 5.2);
            continue;
          }
        } else if (z.z <= SKIRT_Z && Math.abs(z.x) <= funnelHalfW) {
          this.onZemmingAbsorbed(z);
          continue;
        } else if (z.z < SKIRT_Z - 1.4) {
          z.active = false;
          continue;
        }
      }

      // Write instanced transforms for all 8 vertical sprite-stacking slices!
      const strideFlip = Math.sin(z.phase) >= 0 ? 1 : -1;
      const bounceY = z.abductedBy !== -1 ? 0 : Math.abs(Math.sin(z.phase)) * 0.08;
      const wobbleRot = z.knockedOut || z.abductedBy !== -1 || z.y > 0.3 ? z.spin : Math.sin(z.phase) * 0.12;
      const targetMeshes = z.isGold ? this.goldSliceMeshes : this.normalSliceMeshes;
      const writeIdx = z.isGold ? goldIdx++ : normalIdx++;

      if ((z.isGold && writeIdx < MAX_GOLD_ZEMMINGS) || (!z.isGold && writeIdx < MAX_NORMAL_ZEMMINGS)) {
        const isShowcase = this.mode === 'showcase';
        const sliceStepY = isShowcase ? 0.12 : 0.09;
        const tiltX = isShowcase ? 0.28 : 0;
        const baseScale = (z.isGold ? 1.18 : 1.0) * (isShowcase ? 0.92 : 1.0);
        for (let s = 0; s < 8; s++) {
          _dummy.position.set(z.x, z.y + 0.05 + bounceY + s * sliceStepY, z.z);
          _dummy.rotation.set(tiltX, wobbleRot, 0);
          // Flipping X on slices 0,1,3 alternates leather boots & swinging convict fists cleanly!
          const sx = s === 0 || s === 1 || s === 3 ? strideFlip : 1;
          _dummy.scale.set(sx * baseScale, baseScale, baseScale);
          _dummy.updateMatrix();
          targetMeshes[s].setMatrixAt(writeIdx, _dummy.matrix);
        }

        // Grounded contact shadow disc
        if (shadowIdx < MAX_NORMAL_ZEMMINGS + MAX_GOLD_ZEMMINGS) {
          const shadowScale = Math.max(0.25, 1 - z.y * 0.12);
          _dummy.position.set(z.x, 0.025, z.z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(shadowScale, shadowScale, shadowScale);
          _dummy.updateMatrix();
          this.shadowInstMesh.setMatrixAt(shadowIdx++, _dummy.matrix);
        }
      }
    }

    for (let s = 0; s < 8; s++) {
      this.normalSliceMeshes[s].count = Math.min(normalIdx, MAX_NORMAL_ZEMMINGS);
      this.normalSliceMeshes[s].instanceMatrix.needsUpdate = true;
      this.goldSliceMeshes[s].count = Math.min(goldIdx, MAX_GOLD_ZEMMINGS);
      this.goldSliceMeshes[s].instanceMatrix.needsUpdate = true;
    }
    this.shadowInstMesh.count = shadowIdx;
    this.shadowInstMesh.instanceMatrix.needsUpdate = true;
  }

  private updateGiantessAnimation(dt: number): void {
    // Decay flash, vibration, squash-bounce, arm slam
    if (this.giantFlashTimer > 0) this.giantFlashTimer = Math.max(0, this.giantFlashTimer - dt);
    if (this.giantVibeTimer > 0) this.giantVibeTimer = Math.max(0, this.giantVibeTimer - dt);
    if (this.giantArmSlamTimer > 0) this.giantArmSlamTimer = Math.max(0, this.giantArmSlamTimer - dt);
    this.giantBounce = THREE.MathUtils.damp(this.giantBounce, 0, 14, dt);

    const isShowcase = this.mode === 'showcase';
    const vibeAmp = this.giantVibeTimer > 0 ? 0.09 : this.feverActive ? 0.03 : 0;
    const vibeX = (Math.random() - 0.5) * 2 * vibeAmp;
    const vibeZ = (Math.random() - 0.5) * 2 * vibeAmp;
    const flashVal =
      this.giantFlashTimer > 0
        ? Math.min(0.85, this.giantFlashTimer * 5.2)
        : this.feverActive || isShowcase
          ? 0.14 + 0.1 * Math.sin(this.elapsedTime * 12)
          : 0;

    if (isShowcase) {
      // COLOSSAL WORM'S-EYE ANIME TITLE SCREEN RIG!
      this.giantRoot.visible = false;
      this.titleGiantGroup.visible = true;
      this.titleGiantMat.uniforms.uTime.value = this.elapsedTime;
      this.titleGiantMat.uniforms.uBounce.value = this.giantBounce;
      this.titleGiantMat.uniforms.uFlash.value = flashVal;
      const beamPulse = 1 + Math.sin(this.elapsedTime * 9) * 0.1 + this.giantBounce * 0.25;
      this.titleSkirtBeam.scale.set(beamPulse, 1, beamPulse);
      this.titleSkirtBeam.rotation.y += dt * 2.4;
      this.titleSkirtBeamMat.opacity = 0.14 + Math.sin(this.elapsedTime * 11) * 0.05 + this.giantBounce * 0.08;
    } else {
      // 100% SEAM-FREE SHADER-DRIVEN GAMEPLAY RIG (zero leg distortion, zero seams!)
      this.titleGiantGroup.visible = false;
      this.giantRoot.visible = true;
      this.giantRoot.position.set(0, 0.14, -5.45);
      this.giantRoot.rotation.set(0, 0, 0);
      this.giantRoot.scale.set(1, 1, 1);
      this.giantShadowMesh.visible = true;

      this.giantBodyMat.uniforms.uTime.value = this.elapsedTime;
      this.giantBodyMat.uniforms.uBounce.value = this.giantBounce;
      this.giantBodyMat.uniforms.uVibeX.value = vibeX;
      this.giantBodyMat.uniforms.uVibeZ.value = vibeZ;
      this.giantBodyMat.uniforms.uFever.value = this.feverActive ? 1 : 0;
      this.giantBodyMat.uniforms.uFlash.value = flashVal;

      // Pixel-exact articulated hands gently riding the exact wrist cuff coordinates (ZERO gaps!)
      const upperLift = this.giantBounce * 0.16;
      if (this.giantArmSlamTimer > 0) {
        const slamWave = Math.sin((this.giantArmSlamTimer / 0.55) * Math.PI);
        this.giantLeftArmPivot.rotation.y = 0.28 * slamWave;
        this.giantRightArmPivot.rotation.y = -0.28 * slamWave;
        this.giantLeftArmPivot.position.set(-0.525 + vibeX * 0.6, 0.42 + upperLift + slamWave * 0.18, 0.503);
        this.giantRightArmPivot.position.set(0.525 + vibeX * 0.6, 0.42 + upperLift + slamWave * 0.18, 0.503);
      } else {
        const idleSwing = Math.sin(this.elapsedTime * (this.feverActive ? 9 : 4.2)) * (this.feverActive ? 0.16 : 0.08);
        const absorbPump = Math.sin(this.giantArmPumpPhase) * 0.14;
        this.giantLeftArmPivot.rotation.y = idleSwing + absorbPump;
        this.giantRightArmPivot.rotation.y = -idleSwing - absorbPump * 0.85;
        this.giantLeftArmPivot.position.set(-0.525 + vibeX * 0.5, 0.42 + upperLift + Math.abs(absorbPump) * 0.05, 0.503);
        this.giantRightArmPivot.position.set(0.525 + vibeX * 0.5, 0.42 + upperLift + Math.abs(absorbPump) * 0.05, 0.503);
      }

      // Target skirt aura pulse
      const auraScale = 1 + Math.sin(this.elapsedTime * 6.5) * 0.12 + this.giantBounce * 0.75;
      this.giantAuraRing.scale.setScalar(auraScale);
      this.giantAuraMat.color.setHex(this.feverActive ? 0x34d399 : 0xffd166);
      this.giantAuraMat.opacity = 0.35 + (this.giantFlashTimer > 0 ? 0.45 : 0.18);
    }

    // Update Over-the-Top Dragon Ball / Naruto 3D Anime FX (Colossal Title Showcase & Hyper-Fever!)
    const showAnimeFx = isShowcase || this.feverActive;
    this.animeFxGroup.visible = showAnimeFx;
    if (showAnimeFx) {
      const t = this.elapsedTime;
      const fxScale = isShowcase ? 1.0 : 0.48;
      this.animeFxGroup.scale.setScalar(fxScale);
      this.animeFxGroup.position.set(0, isShowcase ? 0 : -0.4, isShowcase ? 0 : -2.6);

      const pulse = 1 + Math.sin(t * 18) * 0.14;
      this.animeAuraOuter.scale.set(pulse * 1.15, 1 + Math.sin(t * 14) * 0.18, pulse * 1.15);
      this.animeAuraOuter.rotation.y += dt * 4.2;
      this.animeAuraInner.scale.set(pulse * 0.92, 1 + Math.cos(t * 20) * 0.22, pulse * 0.92);
      this.animeAuraInner.rotation.y -= dt * 6.5;

      this.animeChakraRings.forEach((ring, i) => {
        ring.rotation.z += dt * (i % 2 === 0 ? 3.8 : -4.6);
        ring.rotation.y += dt * (1.2 + i * 0.5);
        const rs = 1 + Math.sin(t * 9 + i * 2) * 0.12;
        ring.scale.setScalar(rs);
      });

      // Crackling jagged SSJ2 / Chidori lightning arcs running all the way up her colossal stature!
      this.animeLightningTimer -= dt;
      if (this.animeLightningTimer <= 0) {
        this.animeLightningTimer = 0.065;
        this.animeLightningLines.forEach((line, idx) => {
          const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
          const side = idx % 2 === 0 ? -1 : 1;
          const baseAngle = (idx / this.animeLightningLines.length) * Math.PI * 2 + t * 2;
          const rad = 3.6 + (idx % 3) * 1.05;
          const startX = Math.cos(baseAngle) * rad * 0.85;
          const startZ = -5.6 + Math.sin(baseAngle) * 1.1;
          for (let s = 0; s < attr.count; s++) {
            const frac = s / (attr.count - 1);
            const jitterX = (Math.random() - 0.5) * 1.15;
            const jitterY = (Math.random() - 0.5) * 0.65;
            attr.setXYZ(
              s,
              startX + side * frac * 1.4 + jitterX,
              0.5 + frac * 13.6 + jitterY,
              startZ + (Math.random() - 0.5) * 0.8,
            );
          }
          attr.needsUpdate = true;
        });
      }
    }
  }

  private updateParticlesAndShockwaves(dt: number): void {
    let pCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const s = p.size * (1 - p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 7, p.life * 5, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(pCount, _dummy.matrix);
      _color.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(pCount, _color);
      pCount++;
    }
    this.particleMesh.count = pCount;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt;
      const t = sw.age / sw.duration;
      if (t >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const eased = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(0.6 + eased * sw.maxScale);
      sw.mat.opacity = (1 - t) * 0.85;
    }
  }

  private updateCameraShake(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const shake = this.trauma * this.trauma;
    const ox = (Math.random() - 0.5) * 0.85 * shake;
    const oy = (Math.random() - 0.5) * 0.55 * shake;
    const oz = (Math.random() - 0.5) * 0.85 * shake;

    if (this.mode === 'showcase') {
      // EXTREME WORM'S-EYE ANIME CAMERA right down among the Zemmings staring straight UP at the colossal Giantess!
      const swayX = Math.sin(this.elapsedTime * 0.58) * 0.72;
      const breathY = 1.9 + Math.sin(this.elapsedTime * 1.2) * 0.12;
      const targetZ = 10.6 + Math.cos(this.elapsedTime * 0.5) * 0.42;
      this.camera.position.set(
        THREE.MathUtils.damp(this.camera.position.x, swayX + ox * 0.45, 7, dt),
        THREE.MathUtils.damp(this.camera.position.y, breathY + oy * 0.35, 7, dt),
        THREE.MathUtils.damp(this.camera.position.z, targetZ + oz * 0.35, 7, dt),
      );
      this.cameraLookTarget.set(
        THREE.MathUtils.damp(this.cameraLookTarget.x, swayX * 0.18 + ox * 0.2, 7, dt),
        THREE.MathUtils.damp(this.cameraLookTarget.y, 5.5, 7, dt),
        THREE.MathUtils.damp(this.cameraLookTarget.z, -5.65, 7, dt),
      );
      this.camera.lookAt(this.cameraLookTarget);
    } else {
      const targetZ = 10.1;
      const targetY = 18.6;
      this.camera.position.set(
        THREE.MathUtils.damp(this.camera.position.x, ox, 18, dt),
        THREE.MathUtils.damp(this.camera.position.y, targetY + oy, 10, dt),
        THREE.MathUtils.damp(this.camera.position.z, targetZ + oz, 10, dt),
      );
      this.cameraLookTarget.set(
        THREE.MathUtils.damp(this.cameraLookTarget.x, ox * 0.25, 16, dt),
        THREE.MathUtils.damp(this.cameraLookTarget.y, 0, 12, dt),
        THREE.MathUtils.damp(this.cameraLookTarget.z, -0.35, 12, dt),
      );
      this.camera.lookAt(this.cameraLookTarget);
    }
  }

  private updateSwipeTrailMesh(): void {
    if (!this.pointerDown && this.swipePoints.length > 0) {
      this.swipePoints.shift();
    }
    const attr = this.swipeLineGeo.getAttribute('position') as THREE.BufferAttribute;
    const count = Math.min(14, this.swipePoints.length);
    for (let i = 0; i < count; i++) {
      const pt = this.swipePoints[this.swipePoints.length - count + i];
      attr.setXYZ(i, pt.x, 0.45, pt.z);
    }
    attr.needsUpdate = true;
    this.swipeLineGeo.setDrawRange(0, count);
  }

  private buildHudSnapshot(): RunHudSnapshot {
    const activeEventSnap: ActiveChaosEventSnapshot | null = this.activeEvent
      ? {
          id: this.activeEvent.id,
          title: this.activeEvent.title,
          subtitle: this.activeEvent.subtitle,
          badge: this.activeEvent.badge,
          accentColor: this.activeEvent.accentColor,
          timeLeft: Math.max(0, Number(this.activeEventTimer.toFixed(1))),
          duration: this.activeEvent.duration,
        }
      : null;

    return {
      score: Math.round(this.score),
      absorbed: this.absorbed,
      quota: this.level.quota,
      wave: this.currentWave,
      totalWaves: this.level.waves,
      combo: this.combo,
      multiplier: calculateMultiplier(this.combo, this.stats.maxMultiplierCap, this.feverActive),
      maxCombo: this.maxCombo,
      flowHealth: Math.round(this.flowHealth),
      feverMeter: Math.round(this.feverMeter),
      feverActive: this.feverActive,
      feverTimeLeft: Number(this.feverTimeLeft.toFixed(1)),
      shockwaveCharge: Math.round(this.shockwaveCharge),
      coinsEarned: Math.round(this.coinsEarned),
      hazardsFlung: this.hazardsFlung,
      ufosFlung: this.ufosFlung,
      trucksFlung: this.trucksFlung,
      goldAbsorbed: this.goldAbsorbed,
      feversTriggered: this.feversTriggered,
      activeZemmingCount: this.countActiveZemmings(),
      activeQuests: this.activeQuests.map((q) => ({ ...q })),
      waveBanner: this.waveBanner,
      activeEvent: activeEventSnap,
      musicTrackName: audioEngine.getActiveTrackName(),
    };
  }

  private emitHudSnapshot(): void {
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  private screenToGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    const hit = _raycaster.ray.intersectPlane(_groundPlane, _hitPoint);
    return hit ? _hitPoint.clone() : null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    audioEngine.unlock();
    if (this.mode !== 'playing') return;
    // Suit un seul doigt (le premier posé) : les autres doigts sont ignorés.
    if (this.activePointerId !== null) return;
    if (!e.isPrimary) return;
    this.activePointerId = e.pointerId;
    this.pointerDown = true;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Capture pointeur indisponible : les écouteurs window suffisent.
    }
    const pt = this.screenToGround(e.clientX, e.clientY);
    if (pt) {
      this.lastPointerWorld.copy(pt);
      this.hasLastPointer = true;
      this.swipePoints = [pt.clone()];
      // Instant tap-fling support on hazards
      this.applySwipeSegment(pt.x, pt.z, pt.x + 0.05, pt.z);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDown || this.mode !== 'playing') return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    const pt = this.screenToGround(e.clientX, e.clientY);
    if (!pt) return;
    if (this.hasLastPointer) {
      this.applySwipeSegment(this.lastPointerWorld.x, this.lastPointerWorld.z, pt.x, pt.z);
    }
    this.lastPointerWorld.copy(pt);
    this.hasLastPointer = true;
    this.swipePoints.push(pt.clone());
    if (this.swipePoints.length > 14) {
      this.swipePoints.shift();
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.pointerDown = false;
    this.hasLastPointer = false;
  };

  private onContextMenu = (e: Event): void => {
    // Pas de menu contextuel ni de loupe iOS sur le canvas de jeu.
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keysHeld.add(e.code);
    if (this.mode === 'playing' && e.code === 'Space') {
      e.preventDefault();
      this.triggerManualShockwave();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.pointerDown = false;
    this.activePointerId = null;
    this.hasLastPointer = false;
  };

  private bindInputListeners(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
  }

  public setResolutionPreset(preset: ResolutionPresetId): { width: number; height: number } {
    this.resolutionPreset = preset;
    return this.handleResize();
  }

  public getRenderBufferSize(): { width: number; height: number } {
    return {
      width: this.renderer.domElement.width,
      height: this.renderer.domElement.height,
    };
  }

  private handleResize(): { width: number; height: number } {
    if (this.disposed) return { width: 0, height: 0 };
    const w = Math.max(this.container.clientWidth, 240);
    const h = Math.max(this.container.clientHeight, 400);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const res = computeRenderResolution(
      w,
      h,
      this.resolutionPreset,
      window.devicePixelRatio || 1,
      this.isSoftwareGl,
    );
    this.renderer.setPixelRatio(res.pixelRatio);
    this.renderer.setSize(res.width, res.height, false);
    this.renderer.domElement.dataset.renderRes = `${this.renderer.domElement.width}x${this.renderer.domElement.height}`;
    return {
      width: this.renderer.domElement.width,
      height: this.renderer.domElement.height,
    };
  }

  // Software-WebGL safe pacing (afterDraw fence sync + 80ms breathe) vs 60fps rAF on GPU
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    // Clamp dt <= 0.05s to avoid tunneling on tab switches or software WebGL pauses
    const dt = Math.min(rawDt, 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  public dispose(): void {
    audioEngine.stopGameplayMusic();
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
