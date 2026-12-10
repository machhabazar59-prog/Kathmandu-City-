import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundFx } from './audio';
import { CoopClient } from './coopClient';
import { MISSIONS } from './missions';
import { createCharacterMesh, createVehicleMesh, type CharacterVisualRig, type VehicleVisualRig } from './models';
import {
  VEHICLE_SPECS,
  normalizeAngle,
  resolveCircleVsAabb,
  resolveVehicleVsVehicle,
  stepOnFoot,
  stepVehiclePhysics,
} from './physics';
import { loadWorldTextures } from './textures';
import type {
  ActiveMissionState,
  DecisionOutcome,
  GamePhase,
  HudSnapshot,
  InputState,
  NpcPedestrian,
  PlayerState,
  RemotePlayerSync,
  VehicleKind,
  VehicleState,
  WeaponKind,
} from './types';
import { buildKathmanduWorld } from './worldBuilder';
import {
  BUILDING_COLLIDERS,
  DISTRICT_LABELS,
  INITIAL_VEHICLE_SPAWNS,
  PLAYER_SPAWN,
  TRAFFIC_LOOP_WAYPOINTS,
  getDistrictAt,
  groundHeightAt,
} from './worldData';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

interface ParticleSlot {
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
}

export class KathmanduEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private phase: GamePhase = 'title';
  private outcomeReason: HudSnapshot['outcomeReason'] = null;
  private clock = new THREE.Clock();
  private elapsedSec = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;

  private camPos = new THREE.Vector3(0, 14, 34);
  private camLook = new THREE.Vector3(0, 2, 0);
  private camOrbitYaw = 0;
  private camOrbitPitch = 0.28;
  private camDistance = 6.0;
  private camAutoFollowCooldown = 0;
  private isDraggingCam = false;
  private dragMovedPx = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private raycaster = new THREE.Raycaster();
  private cameraObstacles: THREE.Object3D[] = [];
  private waterTimeUniform = { value: 0 };
  private prayerFlagMeshes: THREE.Mesh[] = [];

  private textures: ReturnType<typeof loadWorldTextures>;
  private player!: PlayerState;
  private playerRig!: CharacterVisualRig;
  private vehicles: VehicleState[] = [];
  private vehicleRigs = new Map<string, VehicleVisualRig>();
  private npcs: NpcPedestrian[] = [];
  private npcRigs = new Map<string, CharacterVisualRig>();

  // Bullet tracers pool
  private tracers: Array<{ mesh: THREE.Mesh; life: number }> = [];
  private muzzleFlashTimer = 0;
  private gunAimTimer = 0;

  // Remote co-op players
  private remoteRigs = new Map<
    string,
    {
      kind: VehicleKind | 'on_foot';
      mesh: THREE.Group;
      smoothX: number;
      smoothY: number;
      smoothZ: number;
      smoothYaw: number;
    }
  >();

  // Mission Beacons
  private targetBeaconMesh: THREE.Group;
  private activeMission: ActiveMissionState | null = null;
  private storyLog: HudSnapshot['storyLog'] = [];
  private score = 0;
  private missionsCompleted = 0;

  // Pooled particle ring buffer
  private readonly PARTICLE_CAP = 64;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Input tracking
  private heldKeys = new Set<string>();
  private virtualHeldKeys = new Set<string>();
  private interactQueued = false;
  private hornQueued = false;
  private attackQueued = false;
  private reloadQueued = false;

  // Multiplayer & HUD callback
  private coopClient: CoopClient;
  private lastCoopSyncAt = 0;
  private lastHudPushAt = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onOpenDecisionModal: () => void;

  constructor(
    container: HTMLElement,
    selfId: string,
    initialRoom: string,
    initialCallsign: string,
    onHudUpdate: (snap: HudSnapshot) => void,
    onOpenDecisionModal: () => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onOpenDecisionModal = onOpenDecisionModal;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xd7c4a7);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xd7c4a7, 0.0032);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Warm Golden-Hour Kathmandu Sun + Cool Himalayan Sky Fill
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
    sun.position.set(55, 75, 40);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 210;
    const d = 80;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const hemi = new THREE.HemisphereLight(0x9ec5eb, 0x6b4f3a, 0.78);
    this.scene.add(hemi);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.3, 450);

    this.textures = loadWorldTextures(this.renderer);
    const built = buildKathmanduWorld(this.textures);
    this.scene.add(built.group);
    this.cameraObstacles = built.cameraObstacles;
    this.waterTimeUniform = built.waterTimeUniform;
    this.prayerFlagMeshes = built.prayerFlagMeshes;

    // Pooled particle mesh
    const pGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xe2c799,
      roughness: 0.9,
      transparent: true,
      opacity: 0.78,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.PARTICLE_CAP);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.PARTICLE_CAP; i++) {
      this.particles.push({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1 });
      _mat4.makeTranslation(0, -50, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.scene.add(this.particleMesh);

    // Target Beacon Ring
    this.targetBeaconMesh = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(2.6, 0.16, 10, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    const pillarGeo = new THREE.CylinderGeometry(0.35, 1.1, 14, 14, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.targetBeaconMesh.add(new THREE.Mesh(ringGeo, ringMat));
    const beam = new THREE.Mesh(pillarGeo, pillarMat);
    beam.position.y = 7;
    this.targetBeaconMesh.add(beam);
    this.targetBeaconMesh.visible = false;
    this.scene.add(this.targetBeaconMesh);

    this.coopClient = new CoopClient(selfId, initialRoom, initialCallsign, () => {
      this.pushHud(true);
    });
    this.coopClient.connect(initialRoom, initialCallsign);

    this.resetWorldState(initialCallsign);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  public resetWorldState(callsign?: string): void {
    // Clear existing vehicles
    for (const rig of this.vehicleRigs.values()) {
      this.scene.remove(rig.root);
    }
    this.vehicleRigs.clear();
    this.vehicles = [];

    // Clear existing NPCs
    for (const rig of this.npcRigs.values()) {
      this.scene.remove(rig.root);
    }
    this.npcRigs.clear();
    this.npcs = [];

    // Clear tracers
    for (const tr of this.tracers) {
      this.scene.remove(tr.mesh);
    }
    this.tracers = [];

    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }

    const prevCallsign = callsign ?? this.player?.callsign ?? 'Kathmandu Runner';
    const prevId = this.player?.id ?? this.coopClient.getState().selfId;

    this.player = {
      id: prevId,
      callsign: prevCallsign,
      x: PLAYER_SPAWN.x,
      z: PLAYER_SPAWN.z,
      yaw: PLAYER_SPAWN.yaw,
      vx: 0,
      vz: 0,
      hp: 100,
      maxHp: 100,
      cash: 2500,
      respect: 15,
      wantedLevel: 0,
      wantedTimer: 0,
      vehicleId: null,
      stamina: 100,
      stridePhase: 0,
      hitFlash: 0,
      activeWeapon: 'gun',
      ammoClip: 12,
      ammoReserve: 72,
      attackCooldown: 0,
      attackAnimTimer: 0,
      reloadTimer: 0,
      factionRep: {
        thamel_dragons: 10,
        patan_artisans: 10,
        bagmati_runners: 10,
      },
    };

    this.camOrbitYaw = PLAYER_SPAWN.yaw;
    this.camOrbitPitch = 0.28;
    this.camDistance = 5.8;
    this.muzzleFlashTimer = 0;

    this.playerRig = createCharacterMesh(this.textures, 0xb45309, {
      showBackpack: true,
      showTopi: false,
      pantsColor: 0x1e293b,
    });
    this.playerRig.root.position.set(this.player.x, 0, this.player.z);
    this.scene.add(this.playerRig.root);

    for (const sp of INITIAL_VEHICLE_SPAWNS) {
      this.spawnVehicle(sp.id, sp.kind, sp.x, sp.z, sp.yaw, sp.aiRole);
    }

    this.spawnStreetNpcs();

    // Start first mission automatically so the player immediately sees a clear valley objective
    const first = MISSIONS[0];
    this.activeMission = {
      missionId: first.id,
      status: 'active',
      timeRemaining: first.timeLimitSec,
      progress: 0,
      targetProgress: 1,
      payoutMultiplier: 1,
    };
    this.storyLog = [
      {
        id: 'intro',
        title: 'Ratna Park Arrival',
        detail: 'Drag or Q/E to look 360°, [1-3] Fist / 9mm / Khukuri, [F] ride bikes & vehicles.',
      },
    ];
    this.score = 0;
    this.missionsCompleted = 0;
    this.elapsedSec = 0;
    this.outcomeReason = null;
    this.cameraTrauma = 0;
    this.hitstopTimer = 0;

    this.pushHud(true);
  }

  public debugTeleport(x: number, z: number, yaw = 0): void {
    this.player.x = x;
    this.player.z = z;
    this.player.yaw = yaw;
    this.camOrbitYaw = yaw;
    this.camPos.set(x + Math.sin(yaw) * 9, 5.5, z + Math.cos(yaw) * 9);
    this.camLook.set(x, 1.5, z - 4);
    this.pushHud(true);
  }

  private spawnStreetNpcs(): void {
    const npcConfigs: Array<{
      id: string;
      x: number;
      z: number;
      role: NpcPedestrian['role'];
      color: number;
      topi: boolean;
    }> = [
      // Bustling Ratna Park & Kantipath road pedestrians (visible right ahead!)
      { id: 'npc_civ_cross_1', x: 2.2, z: 8.8, role: 'civilian', color: 0xea580c, topi: true },
      { id: 'npc_civ_cross_2', x: -3.5, z: 7.4, role: 'civilian', color: 0x059669, topi: false },
      { id: 'npc_civ_1', x: -4.2, z: 3.5, role: 'civilian', color: 0x2563eb, topi: true },
      { id: 'npc_civ_2', x: 4.5, z: 1.5, role: 'civilian', color: 0x0f766e, topi: false },
      { id: 'npc_civ_3', x: 1.8, z: -5.5, role: 'civilian', color: 0xd97706, topi: true },
      { id: 'npc_civ_4', x: -5.4, z: -11.0, role: 'civilian', color: 0x9333ea, topi: false },
      { id: 'npc_civ_5', x: 6.2, z: -14.0, role: 'civilian', color: 0x0284c7, topi: true },
      { id: 'npc_civ_6', x: -15.0, z: 4.8, role: 'civilian', color: 0xca8a04, topi: true },
      { id: 'npc_civ_7', x: 16.5, z: 5.2, role: 'civilian', color: 0x16a34a, topi: false },
      { id: 'npc_civ_8', x: -24.0, z: -4.5, role: 'civilian', color: 0xe11d48, topi: false },
      { id: 'npc_civ_9', x: 26.0, z: -4.0, role: 'civilian', color: 0x4f46e5, topi: true },
      { id: 'npc_civ_10', x: -4.8, z: 26.0, role: 'civilian', color: 0x0891b2, topi: false },
      { id: 'npc_civ_11', x: 5.5, z: 32.0, role: 'civilian', color: 0xb45309, topi: true },
      { id: 'npc_civ_12', x: -34.0, z: 52.0, role: 'civilian', color: 0x7c3aed, topi: false },
      // Rival Street Fighters & Gang Guards
      { id: 'npc_gang_1', x: -18.0, z: -38.0, role: 'gang_guard', color: 0x991b1b, topi: false },
      { id: 'npc_gang_2', x: -34.0, z: -32.0, role: 'gang_guard', color: 0x7f1d1d, topi: false },
      { id: 'npc_gang_3', x: -32.0, z: 34.0, role: 'gang_guard', color: 0x991b1b, topi: false },
      { id: 'npc_gang_4', x: 42.0, z: 32.0, role: 'gang_guard', color: 0x7f1d1d, topi: false },
    ];

    for (const cfg of npcConfigs) {
      const npc: NpcPedestrian = {
        id: cfg.id,
        x: cfg.x,
        z: cfg.z,
        yaw: Math.random() * Math.PI * 2,
        vx: 0,
        vz: 0,
        hp: cfg.role === 'gang_guard' ? 85 : 55,
        maxHp: cfg.role === 'gang_guard' ? 85 : 55,
        role: cfg.role,
        jacketColor: cfg.color,
        patrolYaw: Math.random() * Math.PI * 2,
        patrolTimer: 2 + Math.random() * 4,
        stridePhase: Math.random() * 4,
        hitFlash: 0,
        attackAnimTimer: 0,
        attackCooldown: 0,
        aggroTimer: 0,
        downedTimer: 0,
      };
      this.npcs.push(npc);
      const rig = createCharacterMesh(this.textures, cfg.color, {
        showTopi: cfg.topi,
        showBackpack: cfg.role === 'civilian',
        pantsColor: cfg.role === 'gang_guard' ? 0x111827 : 0x334155,
      });
      if (cfg.role === 'gang_guard') {
        rig.knifeMesh.visible = true;
      }
      rig.root.position.set(npc.x, 0, npc.z);
      this.scene.add(rig.root);
      this.npcRigs.set(npc.id, rig);
    }
  }

  private spawnVehicle(
    id: string,
    kind: VehicleKind,
    x: number,
    z: number,
    yaw: number,
    aiRole: VehicleState['aiRole'],
  ): VehicleState {
    const spec = VEHICLE_SPECS[kind];
    const v: VehicleState = {
      id,
      kind,
      x,
      y: 0,
      z,
      yaw,
      vx: 0,
      vy: 0,
      vz: 0,
      speed: 0,
      steerAngle: 0,
      roll: 0,
      pitch: 0,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      nitro: 100,
      occupantId: null,
      aiRole,
      aiWaypointIdx: 0,
      hitFlash: 0,
    };
    this.vehicles.push(v);
    const rig = createVehicleMesh(kind, this.textures);
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);
    this.vehicleRigs.set(id, rig);
    return v;
  }

  public setPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    document.body.dataset.state = nextPhase;
    this.heldKeys.clear();
    this.virtualHeldKeys.clear();
    if (nextPhase === 'playing') {
      soundFx.unlock();
      // Snap camera behind player cleanly on start
      const yaw = this.player.yaw;
      this.camPos.set(
        this.player.x + Math.sin(yaw) * 9,
        5.5,
        this.player.z + Math.cos(yaw) * 9,
      );
      this.camLook.set(this.player.x, 1.5, this.player.z - 4);
      requestAnimationFrame(() => {
        if (!this.disposed && this.phase === 'playing') {
          this.renderer.domElement.focus({ preventScroll: true });
        }
      });
    } else {
      soundFx.updateContinuous(false, 'on_foot', 0, 0, 0);
    }
    this.pushHud(true);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public joinCoopRoom(roomId: string, callsign: string): void {
    this.player.callsign = callsign.trim() || 'Runner';
    this.coopClient.connect(roomId, this.player.callsign);
  }

  public startMission(missionId: string): void {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    this.activeMission = {
      missionId: def.id,
      status: 'active',
      timeRemaining: def.timeLimitSec,
      progress: 0,
      targetProgress: def.mode === 'coop' ? 2 : 1,
      payoutMultiplier: 1,
    };
    if (def.mode === 'coop') {
      this.coopClient.startCoopMission(def.id);
    }
    this.storyLog = [
      {
        id: `${def.id}_${Date.now()}`,
        title: `Accepted: ${def.title}`,
        detail: def.briefing,
      },
      ...this.storyLog.slice(0, 7),
    ];
    soundFx.playChime(true);
    this.pushHud(true);
  }

  public applyGeminiDecisionOutcome(outcome: DecisionOutcome): void {
    if (!this.activeMission) return;
    const def = MISSIONS.find((m) => m.id === this.activeMission?.missionId);
    if (!def) return;

    this.activeMission.payoutMultiplier = outcome.payoutMultiplier;
    this.activeMission.branchUnlocked = outcome.storyBranch.branch;
    this.activeMission.status = 'completed';

    const cashAward = Math.round(def.rewardCash * outcome.payoutMultiplier) + outcome.bonusCash;
    this.player.cash += cashAward;
    this.player.respect = Math.max(0, this.player.respect + def.rewardRespect + outcome.repDelta);
    this.player.factionRep[def.faction] += Math.round(outcome.syndicateRespect.score * 8);
    this.score += Math.round(cashAward * 0.25 + outcome.syndicateRespect.score * 250);
    this.missionsCompleted += 1;

    if (outcome.riskEscalation.triggered) {
      this.player.wantedLevel = Math.min(5, this.player.wantedLevel + 1);
      this.player.wantedTimer = 28;
    }

    // Spawn live Police / Gang Enforcers into Kathmandu Valley based on Gemini Decision 1!
    for (let i = 0; i < outcome.spawnPoliceCount; i++) {
      const ang = (i + 1) * 1.8;
      const sx = THREE.MathUtils.clamp(this.player.x + Math.cos(ang) * 28, -72, 72);
      const sz = THREE.MathUtils.clamp(this.player.z + Math.sin(ang) * 28, -72, 72);
      this.spawnVehicle(`police_dyn_${Date.now()}_${i}`, 'police', sx, sz, ang, 'police_chaser');
    }
    if (outcome.spawnGangAmbush) {
      const sx = THREE.MathUtils.clamp(this.player.x - 26, -72, 72);
      const sz = THREE.MathUtils.clamp(this.player.z - 22, -72, 72);
      this.spawnVehicle(`gang_dyn_${Date.now()}`, 'suv', sx, sz, 0, 'gang_enforcer');
    }

    this.storyLog = [
      {
        id: `dec_${Date.now()}`,
        title: `${def.title} · +रू ${cashAward}`,
        detail: outcome.summaryText,
        branch: outcome.storyBranch.branch,
      },
      ...this.storyLog.slice(0, 7),
    ];

    if (def.mode === 'coop') {
      this.coopClient.reportCoopCheckpoint(def.id);
    }
    this.coopClient.broadcastDecision(outcome.summaryText);
    soundFx.playChime(true);

    // Queue next mission automatically
    const nextIdx = (MISSIONS.findIndex((m) => m.id === def.id) + 1) % MISSIONS.length;
    const nextDef = MISSIONS[nextIdx];
    this.activeMission = {
      missionId: nextDef.id,
      status: 'active',
      timeRemaining: nextDef.timeLimitSec,
      progress: 0,
      targetProgress: nextDef.mode === 'coop' ? 2 : 1,
      payoutMultiplier: 1,
    };

    this.pushHud(true);
  }

  public setVirtualControl(
    action:
      | 'forward'
      | 'backward'
      | 'left'
      | 'right'
      | 'boost'
      | 'brake'
      | 'ascend'
      | 'descend'
      | 'orbitLeft'
      | 'orbitRight',
    pressed: boolean,
  ): void {
    const map: Record<typeof action, string> = {
      forward: 'KeyW',
      backward: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
      boost: 'ShiftLeft',
      brake: 'Space',
      ascend: 'Space',
      descend: 'KeyX',
      orbitLeft: 'KeyQ',
      orbitRight: 'KeyE',
    };
    const code = map[action];
    if (pressed) {
      soundFx.unlock();
      this.virtualHeldKeys.add(code);
    } else {
      this.virtualHeldKeys.delete(code);
    }
  }

  public triggerInteract(): void {
    soundFx.unlock();
    this.interactQueued = true;
  }

  public triggerHorn(): void {
    soundFx.unlock();
    this.hornQueued = true;
  }

  public triggerAttack(): void {
    soundFx.unlock();
    this.attackQueued = true;
  }

  public triggerReload(): void {
    soundFx.unlock();
    this.reloadQueued = true;
  }

  public selectWeapon(weapon: WeaponKind): void {
    soundFx.unlock();
    this.player.activeWeapon = weapon;
    this.pushHud(true);
  }

  public cycleWeapon(): void {
    const order: WeaponKind[] = ['unarmed', 'gun', 'knife'];
    const idx = order.indexOf(this.player.activeWeapon);
    this.selectWeapon(order[(idx + 1) % order.length]);
  }

  public resetCameraOrbit(): void {
    const activeV = this.vehicles.find((v) => v.id === this.player.vehicleId);
    this.camOrbitYaw = activeV ? activeV.yaw : this.player.yaw;
    this.camOrbitPitch = 0.28;
    this.camAutoFollowCooldown = 0;
  }

  public orbitStep(yawDelta: number): void {
    this.camOrbitYaw = normalizeAngle(this.camOrbitYaw + yawDelta);
    this.camAutoFollowCooldown = 2.6;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onWindowPointerMove);
    window.addEventListener('pointerup', this.onWindowPointerUp);
    window.addEventListener('pointercancel', this.onWindowPointerUp);
    this.renderer.domElement.addEventListener('pointerdown', this.onCanvasPointerDown);
  }

  private onCanvasPointerDown = (e: PointerEvent): void => {
    soundFx.unlock();
    this.renderer.domElement.focus({ preventScroll: true });
    if (this.phase !== 'playing') return;
    this.isDraggingCam = true;
    this.dragMovedPx = 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onWindowPointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingCam || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.dragMovedPx += Math.hypot(dx, dy);
    this.camOrbitYaw = normalizeAngle(this.camOrbitYaw - dx * 0.0075);
    this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * 0.0055, 0.06, 1.12);
    this.camAutoFollowCooldown = 2.6;
  };

  private onWindowPointerUp = (e: PointerEvent): void => {
    if (!this.isDraggingCam) return;
    this.isDraggingCam = false;
    // Short click on world without dragging fires/slashes if on foot
    if (this.phase === 'playing' && this.dragMovedPx < 6 && e.button === 0 && !this.player.vehicleId) {
      this.attackQueued = true;
    }
  };

  private mapKeyEventToCode(e: KeyboardEvent): string {
    if (e.code) return e.code;
    const k = e.key.toLowerCase();
    if (k === 'w') return 'KeyW';
    if (k === 's') return 'KeyS';
    if (k === 'a') return 'KeyA';
    if (k === 'd') return 'KeyD';
    if (k === 'q') return 'KeyQ';
    if (k === 'e') return 'KeyE';
    if (k === 'r') return 'KeyR';
    if (k === 'j') return 'KeyJ';
    if (k === '1') return 'Digit1';
    if (k === '2') return 'Digit2';
    if (k === '3') return 'Digit3';
    if (k === 'tab') return 'Tab';
    if (k === 'arrowup') return 'ArrowUp';
    if (k === 'arrowdown') return 'ArrowDown';
    if (k === 'arrowleft') return 'ArrowLeft';
    if (k === 'arrowright') return 'ArrowRight';
    if (k === ' ') return 'Space';
    if (k === 'shift') return 'ShiftLeft';
    if (k === 'f') return 'KeyF';
    if (k === 'h') return 'KeyH';
    if (k === 'x') return 'KeyX';
    if (k === 'control') return 'ControlLeft';
    return '';
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const code = this.mapKeyEventToCode(e);
    const keyLower = e.key.toLowerCase();
    const normalized =
      keyLower === 'w'
        ? 'KeyW'
        : keyLower === 's'
          ? 'KeyS'
          : keyLower === 'a'
            ? 'KeyA'
            : keyLower === 'd'
              ? 'KeyD'
              : keyLower === 'q'
                ? 'KeyQ'
                : keyLower === 'e'
                  ? 'KeyE'
                  : keyLower === 'r'
                    ? 'KeyR'
                    : keyLower === 'j'
                      ? 'KeyJ'
                      : keyLower === 'f'
                        ? 'KeyF'
                        : keyLower === 'h'
                          ? 'KeyH'
                          : keyLower === 'x'
                            ? 'KeyX'
                            : code;

    if (
      this.phase === 'playing' &&
      (normalized === 'ArrowUp' ||
        normalized === 'ArrowDown' ||
        normalized === 'ArrowLeft' ||
        normalized === 'ArrowRight' ||
        normalized === 'Space' ||
        normalized === 'Tab')
    ) {
      e.preventDefault();
    }

    if (this.phase === 'playing') {
      if (normalized === 'Digit1') this.selectWeapon('unarmed');
      else if (normalized === 'Digit2') this.selectWeapon('gun');
      else if (normalized === 'Digit3') this.selectWeapon('knife');
      else if (normalized === 'Tab' && !this.heldKeys.has('Tab')) this.cycleWeapon();
      else if (normalized === 'KeyC' && !this.heldKeys.has('KeyC')) this.resetCameraOrbit();
    }

    if (!this.heldKeys.has(normalized)) {
      if (normalized === 'KeyF') this.interactQueued = true;
      if (normalized === 'KeyH') this.hornQueued = true;
      if (normalized === 'KeyR') this.reloadQueued = true;
      if (normalized === 'KeyQ' && this.phase === 'playing') this.orbitStep(0.14);
      if (normalized === 'KeyE' && this.phase === 'playing') this.orbitStep(-0.14);
      if (normalized === 'KeyJ' || (normalized === 'Space' && !this.player.vehicleId)) {
        this.attackQueued = true;
      }
    }
    if (normalized) this.heldKeys.add(normalized);
    if (code && code !== normalized) this.heldKeys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = this.mapKeyEventToCode(e);
    const keyLower = e.key.toLowerCase();
    if (code) this.heldKeys.delete(code);
    if (keyLower === 'w') this.heldKeys.delete('KeyW');
    if (keyLower === 's') this.heldKeys.delete('KeyS');
    if (keyLower === 'a') this.heldKeys.delete('KeyA');
    if (keyLower === 'd') this.heldKeys.delete('KeyD');
    if (keyLower === 'q') this.heldKeys.delete('KeyQ');
    if (keyLower === 'e') this.heldKeys.delete('KeyE');
    if (keyLower === 'r') this.heldKeys.delete('KeyR');
    if (keyLower === 'j') this.heldKeys.delete('KeyJ');
    if (keyLower === 'f') this.heldKeys.delete('KeyF');
    if (keyLower === 'h') this.heldKeys.delete('KeyH');
    if (keyLower === 'x') this.heldKeys.delete('KeyX');
  };

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.virtualHeldKeys.clear();
    this.isDraggingCam = false;
  };

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private hasKey(code: string): boolean {
    return this.heldKeys.has(code) || this.virtualHeldKeys.has(code);
  }

  private readInput(): InputState {
    const activeV = this.vehicles.find((v) => v.id === this.player.vehicleId);
    const isAircraft = activeV?.kind === 'plane' || activeV?.kind === 'helicopter';
    const spaceHeld = this.hasKey('Space');
    const descendHeld = this.hasKey('KeyX') || this.hasKey('ControlLeft') || this.hasKey('ControlRight');

    const input: InputState = {
      forward: this.hasKey('KeyW') || this.hasKey('ArrowUp'),
      backward: this.hasKey('KeyS') || this.hasKey('ArrowDown'),
      left: this.hasKey('KeyA') || this.hasKey('ArrowLeft'),
      right: this.hasKey('KeyD') || this.hasKey('ArrowRight'),
      brake: !isAircraft && spaceHeld,
      boost: this.hasKey('ShiftLeft') || this.hasKey('ShiftRight'),
      ascend: isAircraft && spaceHeld,
      descend: isAircraft && descendHeld,
      interactJustPressed: this.interactQueued,
      hornJustPressed: this.hornQueued,
      attackJustPressed: this.attackQueued,
      reloadJustPressed: this.reloadQueued,
    };
    this.interactQueued = false;
    this.hornQueued = false;
    this.attackQueued = false;
    this.reloadQueued = false;
    return input;
  }

  private emitDust(x: number, y: number, z: number, count: number, spread = 2.5): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.PARTICLE_CAP;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.8;
      slot.y = y + 0.25;
      slot.z = z + (Math.random() - 0.5) * 0.8;
      slot.vx = (Math.random() - 0.5) * spread;
      slot.vy = 0.8 + Math.random() * 2.2;
      slot.vz = (Math.random() - 0.5) * spread;
      slot.life = 0;
      slot.maxLife = 0.45 + Math.random() * 0.35;
      slot.size = 0.65 + Math.random() * 0.8;
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      this.updateScene(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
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

  private updateScene(dt: number): void {
    this.waterTimeUniform.value += dt;

    // Gentle prayer flag flutter
    const t = this.clock.elapsedTime;
    for (let i = 0; i < this.prayerFlagMeshes.length; i++) {
      this.prayerFlagMeshes[i].rotation.x = Math.sin(t * 3.2 + i * 0.6) * 0.14;
    }

    if (this.phase === 'title') {
      // Live World Camera Tour panning over Kathmandu Valley
      const angle = t * 0.14;
      this.camera.position.set(Math.sin(angle) * 44, 18 + Math.sin(t * 0.3) * 2.5, Math.cos(angle) * 44);
      this.camera.lookAt(0, 4, -8);
      this.stepTrafficAndAi(dt, false);
      this.syncVisuals(dt);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    this.elapsedSec += dt;

    // Hitstop freeze on heavy impacts while camera shake & particles keep ticking
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      return;
    }

    const input = this.readInput();

    // Handle Enter/Exit Vehicle (`F` / `E`)
    if (input.interactJustPressed) {
      if (this.player.vehicleId) {
        const curV = this.vehicles.find((v) => v.id === this.player.vehicleId);
        if (curV) {
          curV.occupantId = null;
          curV.aiRole = 'parked';
          this.player.x = curV.x - Math.cos(curV.yaw) * (VEHICLE_SPECS[curV.kind].radius + 1.1);
          this.player.z = curV.z + Math.sin(curV.yaw) * (VEHICLE_SPECS[curV.kind].radius + 1.1);
          this.player.yaw = curV.yaw;
          this.player.vx = 0;
          this.player.vz = 0;
        }
        this.player.vehicleId = null;
        soundFx.playChime(true);
      } else {
        const nearest = this.findNearestVehicle(4.2);
        if (nearest) {
          nearest.occupantId = this.player.id;
          nearest.aiRole = 'parked';
          this.player.vehicleId = nearest.id;
          soundFx.playHorn(nearest.kind);
        }
      }
    }

    if (input.hornJustPressed) {
      const activeV = this.vehicles.find((v) => v.id === this.player.vehicleId);
      soundFx.playHorn(activeV ? activeV.kind : 'on_foot');
    }

    // 360 Camera keyboard orbit (Q / E)
    if (this.hasKey('KeyQ')) {
      this.camOrbitYaw = normalizeAngle(this.camOrbitYaw + 2.3 * dt);
      this.camAutoFollowCooldown = 2.6;
    }
    if (this.hasKey('KeyE')) {
      this.camOrbitYaw = normalizeAngle(this.camOrbitYaw - 2.3 * dt);
      this.camAutoFollowCooldown = 2.6;
    }
    if (this.camAutoFollowCooldown > 0) {
      this.camAutoFollowCooldown = Math.max(0, this.camAutoFollowCooldown - dt);
    }

    // Step Player or Active Vehicle
    const activeVehicle = this.vehicles.find((v) => v.id === this.player.vehicleId);
    if (activeVehicle) {
      const impact = stepVehiclePhysics(activeVehicle, input, dt, BUILDING_COLLIDERS);
      this.player.x = activeVehicle.x;
      this.player.z = activeVehicle.z;
      this.player.yaw = activeVehicle.yaw;

      if (this.camAutoFollowCooldown <= 0 && activeVehicle.speed > 2.5) {
        const yawDiff = normalizeAngle(activeVehicle.yaw - this.camOrbitYaw);
        this.camOrbitYaw = normalizeAngle(this.camOrbitYaw + yawDiff * (1 - Math.exp(-2.4 * dt)));
      }

      if (input.boost && activeVehicle.nitro > 4 && activeVehicle.speed > 4) {
        this.emitDust(activeVehicle.x, 0.2, activeVehicle.z, 2, 1.8);
      }
      if (impact.hit && impact.impulseSpeed > 8) {
        this.onHeavyImpact(activeVehicle.x, activeVehicle.z, impact.impulseSpeed);
      }
      if (activeVehicle.hp <= 0) {
        // Vehicle disabled: eject player with minor damage
        activeVehicle.occupantId = null;
        this.player.vehicleId = null;
        this.player.hp = Math.max(0, this.player.hp - 25);
        this.emitDust(activeVehicle.x, 0.6, activeVehicle.z, 18, 6);
        activeVehicle.hp = activeVehicle.maxHp * 0.5;
      }
    } else {
      // Camera-relative GTA movement on foot
      stepOnFoot(this.player, input, dt, BUILDING_COLLIDERS, this.camOrbitYaw);
      this.stepPlayerCombat(input, dt);
    }

    // Step NPC pedestrians & rival gang guards
    this.stepNpcs(dt);

    // Step AI Traffic, Police & Enforcers
    this.stepTrafficAndAi(dt, true);

    // Vehicle-vs-Vehicle collisions
    for (let i = 0; i < this.vehicles.length; i++) {
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const imp = resolveVehicleVsVehicle(this.vehicles[i], this.vehicles[j]);
        if (imp > 7) {
          const involvesPlayer =
            this.vehicles[i].id === this.player.vehicleId ||
            this.vehicles[j].id === this.player.vehicleId;
          if (involvesPlayer) {
            this.onHeavyImpact(this.player.x, this.player.z, imp);
            // Hitting a police vehicle raises wanted level
            if (
              this.vehicles[i].kind === 'police' ||
              this.vehicles[j].kind === 'police'
            ) {
              this.player.wantedLevel = Math.min(5, Math.max(1, this.player.wantedLevel + 1));
              this.player.wantedTimer = 25;
            }
          }
        }
      }
    }

    // Wanted timer decay
    if (this.player.wantedLevel > 0) {
      this.player.wantedTimer -= dt;
      if (this.player.wantedTimer <= 0) {
        this.player.wantedLevel = Math.max(0, this.player.wantedLevel - 1);
        this.player.wantedTimer = this.player.wantedLevel > 0 ? 18 : 0;
      }
    }

    // Check active mission arrival
    if (this.activeMission && this.activeMission.status === 'active') {
      this.activeMission.timeRemaining = Math.max(0, this.activeMission.timeRemaining - dt);
      const def = MISSIONS.find((m) => m.id === this.activeMission?.missionId);
      if (def) {
        const distToTarget = Math.hypot(this.player.x - def.targetX, this.player.z - def.targetZ);
        this.targetBeaconMesh.visible = true;
        this.targetBeaconMesh.position.set(def.targetX, 0.1, def.targetZ);
        this.targetBeaconMesh.rotation.y += dt * 1.4;

        if (distToTarget < 5.5) {
          this.activeMission.status = 'awaiting_decision';
          soundFx.playChime(true);
          this.onOpenDecisionModal();
        } else if (this.activeMission.timeRemaining <= 0) {
          this.activeMission.status = 'failed';
          soundFx.playChime(false);
          this.storyLog = [
            {
              id: `fail_${Date.now()}`,
              title: `Expired: ${def.title}`,
              detail: 'The window closed before reaching the district drop. Re-accept from Missions [N].',
            },
            ...this.storyLog.slice(0, 7),
          ];
        }
      }
    } else {
      this.targetBeaconMesh.visible = false;
    }

    // Loss check (busted / wasted)
    if (this.player.hp <= 0) {
      this.outcomeReason = 'wasted';
      this.setPhase('gameover');
      return;
    }

    // Continuous audio update
    soundFx.updateContinuous(
      true,
      activeVehicle ? activeVehicle.kind : 'on_foot',
      activeVehicle ? activeVehicle.speed : 0,
      this.player.wantedLevel,
      this.elapsedSec,
    );

    this.syncVisuals(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Sync multiplayer position at ~12Hz
    const now = performance.now();
    if (now - this.lastCoopSyncAt > 85) {
      this.lastCoopSyncAt = now;
      this.coopClient.sendPlayerSync(
        this.player.x,
        activeVehicle ? activeVehicle.y : 0,
        this.player.z,
        this.player.yaw,
        activeVehicle ? activeVehicle.kind : 'on_foot',
        this.player.hp,
        this.player.wantedLevel,
      );
    }

    // Throttle React HUD updates to <= 10Hz
    if (now - this.lastHudPushAt > 110) {
      this.lastHudPushAt = now;
      this.pushHud(false);
    }
  }

  private onHeavyImpact(x: number, z: number, impulseSpeed: number): void {
    this.hitstopTimer = Math.min(0.06, 0.025 + impulseSpeed * 0.0015);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + impulseSpeed * 0.035);
    this.emitDust(x, 0.4, z, 14, 4.5);
    soundFx.playCrash(impulseSpeed);
  }

  private stepTrafficAndAi(dt: number, canAttackPlayer: boolean): void {
    for (const v of this.vehicles) {
      if (v.occupantId === this.player.id) continue;

      if (v.aiRole === 'parked') {
        v.vx *= Math.exp(-6 * dt);
        v.vz *= Math.exp(-6 * dt);
        v.speed = Math.hypot(v.vx, v.vz);
        if (v.y > 0) {
          v.vy = -5.5;
          v.y = Math.max(0, v.y + v.vy * dt);
          v.pitch *= Math.exp(-5 * dt);
          v.roll *= Math.exp(-5 * dt);
          if (v.y === 0) v.vy = 0;
        }
        continue;
      }

      let targetX = v.x;
      let targetZ = v.z;
      let desiredThrottle = true;

      if (v.aiRole === 'traffic') {
        const wp = TRAFFIC_LOOP_WAYPOINTS[v.aiWaypointIdx % TRAFFIC_LOOP_WAYPOINTS.length];
        targetX = wp.x;
        targetZ = wp.z;
        if (Math.hypot(targetX - v.x, targetZ - v.z) < 7) {
          v.aiWaypointIdx = (v.aiWaypointIdx + 1) % TRAFFIC_LOOP_WAYPOINTS.length;
        }
      } else if (v.aiRole === 'police_chaser' || v.aiRole === 'gang_enforcer') {
        targetX = this.player.x;
        targetZ = this.player.z;
        const dist = Math.hypot(targetX - v.x, targetZ - v.z);
        if (canAttackPlayer && dist < 3.4 && !this.player.vehicleId) {
          this.player.hp = Math.max(0, this.player.hp - 12 * dt);
        }
        desiredThrottle = dist > 2.4;
      }

      const desiredYaw = Math.atan2(-(targetX - v.x), -(targetZ - v.z));
      const diff = normalizeAngle(desiredYaw - v.yaw);
      const aiInput: InputState = {
        forward: desiredThrottle,
        backward: false,
        left: diff > 0.14,
        right: diff < -0.14,
        brake: false,
        boost: false,
        interactJustPressed: false,
        hornJustPressed: false,
      };
      stepVehiclePhysics(v, aiInput, dt, BUILDING_COLLIDERS);
      // Cap civilian traffic cruising speed gently
      if (v.aiRole === 'traffic' && v.speed > 11) {
        const ratio = 11 / v.speed;
        v.vx *= ratio;
        v.vz *= ratio;
        v.speed = 11;
      }
    }
  }

  private stepPlayerCombat(input: InputState, dt: number): void {
    if (this.player.attackCooldown > 0) {
      this.player.attackCooldown = Math.max(0, this.player.attackCooldown - dt);
    }
    if (this.player.attackAnimTimer > 0) {
      this.player.attackAnimTimer = Math.max(0, this.player.attackAnimTimer - dt);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }
    if (this.player.reloadTimer > 0) {
      this.player.reloadTimer = Math.max(0, this.player.reloadTimer - dt);
      if (this.player.reloadTimer === 0) {
        const needed = 12 - this.player.ammoClip;
        const load = Math.min(needed, this.player.ammoReserve);
        this.player.ammoClip += load;
        this.player.ammoReserve -= load;
      }
    }

    // Manual or auto reload for 9mm Pistol
    if (
      this.player.activeWeapon === 'gun' &&
      this.player.reloadTimer <= 0 &&
      this.player.ammoClip < 12 &&
      this.player.ammoReserve > 0 &&
      (input.reloadJustPressed || (input.attackJustPressed && this.player.ammoClip === 0))
    ) {
      this.player.reloadTimer = 0.85;
      soundFx.playReload();
      this.pushHud(true);
      return;
    }

    if (!input.attackJustPressed || this.player.attackCooldown > 0 || this.player.reloadTimer > 0) {
      return;
    }

    if (this.player.activeWeapon === 'gun') {
      if (this.player.ammoClip <= 0) {
        soundFx.playReload();
        return;
      }
      this.player.ammoClip -= 1;
      this.player.attackCooldown = 0.24;
      this.player.attackAnimTimer = 0.3;
      this.muzzleFlashTimer = 0.065;
      this.gunAimTimer = 1.8;
      // Face 360 camera aim direction when firing
      this.player.yaw = this.camOrbitYaw;
      soundFx.playGunshot();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);

      const dirX = -Math.sin(this.camOrbitYaw);
      const dirZ = -Math.cos(this.camOrbitYaw);
      const startX = this.player.x + dirX * 0.65;
      const startZ = this.player.z + dirZ * 0.65;
      const maxRange = 38;
      let hitDist = maxRange;

      // Check closest NPC along shot ray
      let hitNpc: NpcPedestrian | null = null;
      for (const npc of this.npcs) {
        if (npc.downedTimer > 0) continue;
        const dx = npc.x - startX;
        const dz = npc.z - startZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj < 0 || proj > hitDist) continue;
        const perp = Math.abs(dx * dirZ - dz * dirX);
        if (perp < 0.72) {
          hitDist = proj;
          hitNpc = npc;
        }
      }

      // Check closest Vehicle along shot ray
      let hitVehicle: VehicleState | null = null;
      for (const v of this.vehicles) {
        if (v.id === this.player.vehicleId) continue;
        const spec = VEHICLE_SPECS[v.kind];
        const dx = v.x - startX;
        const dz = v.z - startZ;
        const proj = dx * dirX + dz * dirZ;
        if (proj < 0 || proj > hitDist) continue;
        const perp = Math.abs(dx * dirZ - dz * dirX);
        if (perp < spec.radius * 0.95) {
          hitDist = proj;
          hitVehicle = v;
          hitNpc = null;
        }
      }

      const endX = startX + dirX * hitDist;
      const endZ = startZ + dirZ * hitDist;
      this.spawnTracer(startX, 1.32, startZ, endX, 1.15, endZ);

      if (hitNpc) {
        this.damageNpc(hitNpc, 45, dirX, dirZ);
      } else if (hitVehicle) {
        hitVehicle.hp = Math.max(0, hitVehicle.hp - 24);
        hitVehicle.hitFlash = 0.09;
        this.emitDust(endX, 0.85, endZ, 8, 3.2);
        if (hitVehicle.kind === 'police') {
          this.escalateWanted(1);
        }
      }
      this.pushHud(true);
    } else {
      // Khukuri Knife or Fist Melee Slash
      const isKnife = this.player.activeWeapon === 'knife';
      this.player.attackCooldown = isKnife ? 0.34 : 0.28;
      this.player.attackAnimTimer = 0.32;
      this.player.yaw = this.camOrbitYaw;
      soundFx.playSlash();

      const dirX = -Math.sin(this.player.yaw);
      const dirZ = -Math.cos(this.player.yaw);
      const reach = isKnife ? 3.1 : 2.65;
      const dmg = isKnife ? 42 : 22;

      for (const npc of this.npcs) {
        if (npc.downedTimer > 0) continue;
        const dx = npc.x - this.player.x;
        const dz = npc.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= reach) {
          const dot = dist > 0.01 ? (dx * dirX + dz * dirZ) / dist : 1;
          if (dot > -0.15) {
            this.damageNpc(npc, dmg, dirX, dirZ);
          }
        }
      }

      for (const v of this.vehicles) {
        const spec = VEHICLE_SPECS[v.kind];
        const dist = Math.hypot(v.x - this.player.x, v.z - this.player.z);
        if (dist <= reach + spec.radius) {
          v.hp = Math.max(0, v.hp - (isKnife ? 18 : 8));
          v.hitFlash = 0.08;
          this.emitDust(v.x, 0.7, v.z, 5, 2.2);
          soundFx.playCrash(10);
          if (v.kind === 'police') this.escalateWanted(1);
        }
      }
    }
  }

  private damageNpc(npc: NpcPedestrian, dmg: number, dirX: number, dirZ: number): void {
    npc.hp = Math.max(0, npc.hp - dmg);
    npc.hitFlash = 0.16;
    npc.aggroTimer = 24; // Any street NPC you hit squares up and fights back!
    npc.vx += dirX * 5.8;
    npc.vz += dirZ * 5.8;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.12);
    this.emitDust(npc.x, 1.0, npc.z, 8, 3.0);
    soundFx.playCrash(12);

    if (npc.role === 'civilian') {
      this.escalateWanted(1);
    }
    if (npc.hp <= 0 && npc.downedTimer <= 0) {
      npc.downedTimer = 18;
      if (npc.role === 'gang_guard') {
        this.player.cash += 180;
        this.player.respect += 12;
        this.score += 180;
        soundFx.playChime(true);
      } else {
        this.player.cash += 45;
      }
      this.pushHud(true);
    }
  }

  private escalateWanted(delta: number): void {
    const prev = this.player.wantedLevel;
    this.player.wantedLevel = Math.min(5, Math.max(1, prev + delta));
    this.player.wantedTimer = 28;
    if (this.player.wantedLevel > prev && this.vehicles.filter((v) => v.aiRole === 'police_chaser').length < 3) {
      const ang = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(this.player.x + Math.cos(ang) * 32, -74, 74);
      const sz = THREE.MathUtils.clamp(this.player.z + Math.sin(ang) * 32, -74, 74);
      this.spawnVehicle(`police_w_${Date.now()}`, 'police', sx, sz, ang, 'police_chaser');
    }
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));
    const geo = new THREE.CylinderGeometry(0.025, 0.025, len, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    mesh.lookAt(x2, y2, z2);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.09 });
  }

  private stepNpcs(dt: number): void {
    for (const npc of this.npcs) {
      if (npc.downedTimer > 0) {
        npc.downedTimer = Math.max(0, npc.downedTimer - dt);
        if (npc.downedTimer === 0) {
          npc.hp = npc.maxHp;
          npc.aggroTimer = 0;
          npc.x = (Math.random() - 0.5) * 44;
          npc.z = (Math.random() - 0.5) * 44;
        }
        continue;
      }

      if (npc.hitFlash > 0) npc.hitFlash = Math.max(0, npc.hitFlash - dt);
      if (npc.attackCooldown > 0) npc.attackCooldown = Math.max(0, npc.attackCooldown - dt);
      if (npc.attackAnimTimer > 0) npc.attackAnimTimer = Math.max(0, npc.attackAnimTimer - dt);
      if (npc.aggroTimer > 0) npc.aggroTimer = Math.max(0, npc.aggroTimer - dt);

      const distToPlayer = Math.hypot(this.player.x - npc.x, this.player.z - npc.z);
      const hostile =
        npc.aggroTimer > 0 ||
        npc.hp < npc.maxHp ||
        (npc.role === 'gang_guard' && (this.player.wantedLevel > 0 || distToPlayer < 9.5));

      let desiredVx = 0;
      let desiredVz = 0;
      if (hostile && distToPlayer < 22) {
        const desiredYaw = Math.atan2(-(this.player.x - npc.x), -(this.player.z - npc.z));
        npc.yaw = normalizeAngle(npc.yaw + normalizeAngle(desiredYaw - npc.yaw) * Math.min(1, 9 * dt));
        if (distToPlayer > 1.75) {
          const chaseSpeed = npc.role === 'gang_guard' ? 3.5 : 3.0;
          desiredVx = -Math.sin(npc.yaw) * chaseSpeed;
          desiredVz = -Math.cos(npc.yaw) * chaseSpeed;
        } else if (npc.attackCooldown <= 0 && !this.player.vehicleId) {
          // Street NPCs & gang fighters punch/hit the player back!
          npc.attackCooldown = 1.15;
          npc.attackAnimTimer = 0.34;
          const hitDmg = npc.role === 'gang_guard' ? 9 : 6;
          this.player.hp = Math.max(0, this.player.hp - hitDmg);
          this.player.hitFlash = 0.2;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.16);
          this.emitDust(this.player.x, 1.1, this.player.z, 5, 2.2);
          soundFx.playCrash(9);
          this.pushHud(true);
        }
      } else {
        npc.patrolTimer -= dt;
        if (npc.patrolTimer <= 0) {
          npc.patrolYaw += (Math.random() - 0.5) * 2.4;
          npc.patrolTimer = 2.5 + Math.random() * 4;
        }
        npc.yaw = normalizeAngle(npc.yaw + normalizeAngle(npc.patrolYaw - npc.yaw) * Math.min(1, 5 * dt));
        desiredVx = -Math.sin(npc.yaw) * 1.55;
        desiredVz = -Math.cos(npc.yaw) * 1.55;
      }

      npc.vx += (desiredVx - npc.vx) * Math.min(1, 6 * dt);
      npc.vz += (desiredVz - npc.vz) * Math.min(1, 6 * dt);
      const res = resolveCircleVsAabb(
        npc.x + npc.vx * dt,
        npc.z + npc.vz * dt,
        npc.vx,
        npc.vz,
        0.48,
        BUILDING_COLLIDERS,
      );
      npc.x = res.x;
      npc.z = res.z;
      npc.vx = res.vx;
      npc.vz = res.vz;
      if (res.impact.hit) {
        npc.patrolYaw = normalizeAngle(npc.patrolYaw + Math.PI * 0.7);
      }
      // Keep street NPCs from overlapping the player character
      if (!this.player.vehicleId) {
        const pdx = npc.x - this.player.x;
        const pdz = npc.z - this.player.z;
        const pdist = Math.hypot(pdx, pdz);
        const minSep = 0.92;
        if (pdist > 0.001 && pdist < minSep) {
          const push = minSep - pdist;
          npc.x += (pdx / pdist) * push;
          npc.z += (pdz / pdist) * push;
        }
      }
      npc.stridePhase += Math.hypot(npc.vx, npc.vz) * dt * 1.5;
    }
  }

  private syncVisuals(dt: number): void {
    // Player articulated realistic character animation + weapons
    const inVehicle = Boolean(this.player.vehicleId);
    this.playerRig.root.visible = !inVehicle;
    if (!inVehicle) {
      this.playerRig.root.position.set(this.player.x, 0, this.player.z);
      this.playerRig.root.rotation.y = this.player.yaw;

      const speed = Math.hypot(this.player.vx, this.player.vz);
      const moving = speed > 0.25;
      const swing = moving ? Math.sin(this.player.stridePhase) * 0.58 : 0;

      // Natural hip & knee bending stride
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftKnee.rotation.x = moving ? Math.max(0, -Math.cos(this.player.stridePhase)) * 0.65 : 0;
      this.playerRig.rightKnee.rotation.x = moving ? Math.max(0, Math.cos(this.player.stridePhase)) * 0.65 : 0;

      // Weapon visibility & aiming / slash animation
      const w = this.player.activeWeapon;
      this.playerRig.gunMesh.visible = w === 'gun';
      this.playerRig.knifeMesh.visible = w === 'knife';
      this.playerRig.muzzleFlashMesh.visible = w === 'gun' && this.muzzleFlashTimer > 0;

      if (this.gunAimTimer > 0) {
        this.gunAimTimer = Math.max(0, this.gunAimTimer - dt);
      }

      const idleBreath = Math.sin(this.clock.elapsedTime * 2.6) * 0.012;
      this.playerRig.bodyPivot.position.y = moving
        ? Math.abs(Math.sin(this.player.stridePhase)) * 0.048
        : idleBreath;
      this.playerRig.bodyPivot.rotation.x = moving ? -0.055 : 0;
      this.playerRig.headGroup.rotation.y = moving
        ? 0
        : Math.sin(this.clock.elapsedTime * 0.85) * 0.08;

      this.playerRig.leftArm.rotation.x = -swing * 0.78;
      this.playerRig.leftElbow.rotation.x = moving ? 0.35 : 0.16;

      if (w === 'gun') {
        if (this.gunAimTimer > 0 || this.player.attackAnimTimer > 0) {
          const recoil =
            this.player.attackAnimTimer > 0
              ? Math.sin((this.player.attackAnimTimer / 0.3) * Math.PI) * 0.28
              : 0;
          this.playerRig.rightArm.rotation.x = Math.PI * 0.48 + recoil;
          this.playerRig.rightArm.rotation.z = -0.06;
          this.playerRig.rightElbow.rotation.x = 0.06;
        } else {
          // Relaxed GTA low-ready handgun carry when walking or standing idle
          this.playerRig.rightArm.rotation.x = 0.24 + swing * 0.32;
          this.playerRig.rightArm.rotation.z = -0.08;
          this.playerRig.rightElbow.rotation.x = 0.65;
        }
      } else if (w === 'knife' && this.player.attackAnimTimer > 0) {
        const p = 1 - this.player.attackAnimTimer / 0.32;
        this.playerRig.rightArm.rotation.x = Math.PI * 0.2 + Math.sin(p * Math.PI) * 1.15;
        this.playerRig.rightArm.rotation.z = -0.35 + p * 0.7;
        this.playerRig.rightElbow.rotation.x = 0.45;
      } else if (w === 'unarmed' && this.player.attackAnimTimer > 0) {
        const p = 1 - this.player.attackAnimTimer / 0.32;
        this.playerRig.rightArm.rotation.x = Math.sin(p * Math.PI) * 1.45;
        this.playerRig.rightArm.rotation.z = 0;
        this.playerRig.rightElbow.rotation.x = 0.25;
      } else {
        this.playerRig.rightArm.rotation.x = swing * 0.78;
        this.playerRig.rightArm.rotation.z = 0;
        this.playerRig.rightElbow.rotation.x = moving ? 0.38 : 0.18;
      }
    }

    // Update bullet tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Sync street NPCs & gang guards
    for (const npc of this.npcs) {
      const rig = this.npcRigs.get(npc.id);
      if (!rig) continue;
      rig.root.visible = npc.downedTimer <= 0;
      if (npc.downedTimer > 0) continue;

      rig.root.position.set(npc.x, 0, npc.z);
      rig.root.rotation.y = npc.yaw;
      const moving = Math.hypot(npc.vx, npc.vz) > 0.2;
      const swing = moving ? Math.sin(npc.stridePhase) * 0.5 : 0;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftKnee.rotation.x = moving ? Math.max(0, -Math.cos(npc.stridePhase)) * 0.55 : 0;
      rig.rightKnee.rotation.x = moving ? Math.max(0, Math.cos(npc.stridePhase)) * 0.55 : 0;
      rig.leftArm.rotation.x = -swing * 0.7;
      rig.rightArm.rotation.x =
        npc.attackAnimTimer > 0
          ? Math.PI * 0.5 + Math.sin(npc.attackAnimTimer * 10) * 0.5
          : swing * 0.7;
      if (npc.hitFlash > 0) {
        rig.torsoMat.emissive.setHex(0xffffff);
        rig.torsoMat.emissiveIntensity = 0.7;
      } else {
        rig.torsoMat.emissiveIntensity = 0;
      }
    }

    // Vehicles
    for (const v of this.vehicles) {
      const rig = this.vehicleRigs.get(v.id);
      if (!rig) continue;
      rig.root.position.set(v.x, v.y, v.z);
      rig.root.rotation.y = v.yaw;
      rig.bodyGroup.rotation.z = v.roll;
      rig.bodyGroup.rotation.x = v.pitch;

      for (const w of rig.wheels) {
        w.rotation.x -= v.speed * dt * 1.9;
      }
      for (const piv of rig.frontSteerPivots) {
        piv.rotation.y = v.steerAngle * 0.65;
      }

      const rotorActive = Boolean(v.occupantId || v.y > 0.1 || v.speed > 1.2);
      if (rig.propellerMesh) {
        if (v.kind === 'helicopter') {
          if (rotorActive) rig.propellerMesh.rotation.y += dt * 26;
        } else if (v.kind === 'plane') {
          if (rotorActive) {
            for (const prop of rig.propellerMesh.children) {
              prop.rotation.z += dt * 30;
            }
          }
        }
      }
      if (rig.tailRotorMesh && rotorActive) {
        rig.tailRotorMesh.rotation.x += dt * 32;
      }

      if (v.hitFlash > 0) {
        v.hitFlash = Math.max(0, v.hitFlash - dt);
        rig.bodyMat.emissive.setHex(0xffffff);
        rig.bodyMat.emissiveIntensity = 0.55;
      } else {
        rig.bodyMat.emissiveIntensity = 0;
      }

      if (rig.sirenBar) {
        const mat = rig.sirenBar.material as THREE.MeshStandardMaterial;
        const flashBlue = Math.sin(this.clock.elapsedTime * 14) > 0;
        mat.emissive.setHex(flashBlue ? 0x2563eb : 0xef4444);
      }

      if (rig.riderMesh) {
        rig.riderMesh.visible = Boolean(v.occupantId || v.aiRole === 'traffic');
      }
    }

    // Sync remote co-op players
    const remoteList = this.coopClient.getState().players;
    const activeRemoteIds = new Set(remoteList.map((r) => r.id));
    for (const [id, entry] of this.remoteRigs.entries()) {
      if (!activeRemoteIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.remoteRigs.delete(id);
      }
    }
    for (const rp of remoteList) {
      this.syncRemotePlayerMesh(rp, dt);
    }
  }

  private syncRemotePlayerMesh(rp: RemotePlayerSync, dt: number): void {
    let entry = this.remoteRigs.get(rp.id);
    if (!entry || entry.kind !== rp.vehicleKind) {
      if (entry) this.scene.remove(entry.mesh);
      const colorNum = parseInt(rp.colorHex.replace('#', ''), 16) || 0x38bdf8;
      const mesh =
        rp.vehicleKind === 'on_foot'
          ? createCharacterMesh(this.textures, colorNum).root
          : createVehicleMesh(rp.vehicleKind, this.textures, colorNum).root;
      this.scene.add(mesh);
      entry = {
        kind: rp.vehicleKind,
        mesh,
        smoothX: rp.x,
        smoothY: rp.y ?? 0,
        smoothZ: rp.z,
        smoothYaw: rp.yaw,
      };
      this.remoteRigs.set(rp.id, entry);
    }

    const alpha = 1 - Math.exp(-10 * dt);
    entry.smoothX += (rp.x - entry.smoothX) * alpha;
    entry.smoothY += ((rp.y ?? 0) - entry.smoothY) * alpha;
    entry.smoothZ += (rp.z - entry.smoothZ) * alpha;
    const yawDiff = normalizeAngle(rp.yaw - entry.smoothYaw);
    entry.smoothYaw = normalizeAngle(entry.smoothYaw + yawDiff * alpha);

    entry.mesh.position.set(entry.smoothX, entry.smoothY, entry.smoothZ);
    entry.mesh.rotation.y = entry.smoothYaw;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.PARTICLE_CAP; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeTranslation(0, -50, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 3.5 * dt;
      const s = p.size * (1 - p.life / p.maxLife);
      _scale.set(s, s, s);
      _quat.identity();
      _vec3A.set(p.x, p.y, p.z);
      _mat4.compose(_vec3A, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const activeVehicle = this.vehicles.find((v) => v.id === this.player.vehicleId);
    const isAircraft = activeVehicle?.kind === 'plane' || activeVehicle?.kind === 'helicopter';
    const vehicleExtra = activeVehicle
      ? activeVehicle.kind === 'plane'
        ? 7.2
        : activeVehicle.kind === 'helicopter'
          ? 5.6
          : activeVehicle.kind === 'classic_bus'
            ? 4.6
            : activeVehicle.kind === 'bike'
              ? 0.4
              : 2.0
      : 0;
    const effectiveDist = this.camDistance + vehicleExtra;

    const targetYaw = this.camOrbitYaw;
    // Slight over-the-shoulder offset when on foot with Pistol
    const shoulderOffset =
      !activeVehicle && this.player.activeWeapon === 'gun' ? 0.36 : 0;
    const rightX = Math.cos(targetYaw);
    const rightZ = -Math.sin(targetYaw);

    const targetAnchorX = this.player.x + rightX * shoulderOffset;
    const targetAnchorZ = this.player.z + rightZ * shoulderOffset;
    const targetAnchorY = activeVehicle
      ? activeVehicle.y + (isAircraft ? 1.85 : 1.45)
      : 1.38;

    const horizDist = effectiveDist * Math.cos(this.camOrbitPitch);
    const vertOffset = effectiveDist * Math.sin(this.camOrbitPitch);

    _vec3A.set(targetAnchorX, targetAnchorY, targetAnchorZ);
    _vec3B.set(
      targetAnchorX + Math.sin(targetYaw) * horizDist,
      Math.max(groundHeightAt(targetAnchorX, targetAnchorZ) + 0.85, targetAnchorY + vertOffset),
      targetAnchorZ + Math.cos(targetYaw) * horizDist,
    );

    // Raycast camera pull-in against buildings when below tallest towers (24m)
    if (!activeVehicle || activeVehicle.y < 24) {
      _rayDir.subVectors(_vec3B, _vec3A);
      const maxLen = _rayDir.length();
      if (maxLen > 0.1) {
        _rayDir.normalize();
        this.raycaster.set(_vec3A, _rayDir);
        this.raycaster.far = maxLen;
        const hits = this.raycaster.intersectObjects(this.cameraObstacles, true);
        if (hits.length > 0 && hits[0].distance < maxLen) {
          const safeDist = Math.max(1.8, hits[0].distance - 0.55);
          _vec3B.copy(_vec3A).addScaledVector(_rayDir, safeDist);
        }
      }
    }

    const posAlpha = 1 - Math.exp(-12 * dt);
    this.camPos.lerp(_vec3B, posAlpha);

    const lookAhead = activeVehicle ? (isAircraft ? 6.5 : 3.5) : 2.2;
    const lookAheadX = targetAnchorX - Math.sin(targetYaw) * lookAhead;
    const lookAheadZ = targetAnchorZ - Math.cos(targetYaw) * lookAhead;
    _vec3A.set(lookAheadX, targetAnchorY - 0.15, lookAheadZ);
    this.camLook.lerp(_vec3A, 1 - Math.exp(-14 * dt));

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Dynamic FOV kick with vehicle speed
    const targetFov = activeVehicle ? 58 + Math.min(14, activeVehicle.speed * 0.36) : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma^2 camera shake
    if (this.cameraTrauma > 0) {
      const shake = this.cameraTrauma * this.cameraTrauma;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.08 * shake;
      this.camera.rotation.x += (Math.random() - 0.5) * 0.05 * shake;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - 2.4 * dt);
    }
  }

  private findNearestVehicle(maxDist: number): VehicleState | null {
    let best: VehicleState | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  public getHudSnapshot(): HudSnapshot {
    const activeV = this.vehicles.find((v) => v.id === this.player.vehicleId) ?? null;
    const nearV = !activeV ? this.findNearestVehicle(4.6) : null;
    const district = getDistrictAt(this.player.x, this.player.z);
    const activeDef = this.activeMission
      ? MISSIONS.find((m) => m.id === this.activeMission?.missionId) ?? null
      : null;

    let nearbyPrompt: string | null = null;
    if (activeV) {
      if (activeV.kind === 'helicopter' && activeV.y < 1.2) {
        nearbyPrompt = 'Hold [Space] Climb · [X] Descend · [W/A/S/D] Fly Helicopter';
      } else if (activeV.kind === 'plane' && activeV.y < 1.2) {
        nearbyPrompt = 'Hold [W] Runway Throttle · [Space] Climb Above 50 km/h · [X] Descend';
      } else if (activeDef && this.activeMission?.status === 'active') {
        const dist = Math.hypot(this.player.x - activeDef.targetX, this.player.z - activeDef.targetZ);
        const verb = activeV.kind === 'plane' || activeV.kind === 'helicopter' ? 'Fly' : 'Drive';
        nearbyPrompt = `${verb} to ${DISTRICT_LABELS[activeDef.district]} Drop · ${Math.round(dist)}m`;
      }
    } else if (nearV) {
      nearbyPrompt = `Press [F] to board ${VEHICLE_SPECS[nearV.kind].name}`;
    }

    return {
      phase: this.phase,
      outcomeReason: this.outcomeReason,
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      cash: Math.round(this.player.cash),
      respect: Math.round(this.player.respect),
      wantedLevel: this.player.wantedLevel,
      district,
      districtLabel: DISTRICT_LABELS[district],
      speedKmh: activeV ? Math.round(activeV.speed * 3.6) : Math.round(Math.hypot(this.player.vx, this.player.vz) * 3.6),
      altitudeM: activeV ? Math.round(activeV.y) : 0,
      nitro: activeV ? Math.round(activeV.nitro) : Math.round(this.player.stamina),
      vehicleKind: activeV ? activeV.kind : 'on_foot',
      vehicleLabel: activeV ? VEHICLE_SPECS[activeV.kind].nepaliLabel : 'On Foot',
      vehicleHp: activeV ? Math.round(activeV.hp) : Math.round(this.player.hp),
      vehicleMaxHp: activeV ? activeV.maxHp : this.player.maxHp,
      activeWeapon: this.player.activeWeapon,
      ammoClip: this.player.ammoClip,
      ammoReserve: this.player.ammoReserve,
      reloading: this.player.reloadTimer > 0,
      nearbyPrompt,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      activeMissionDef: activeDef,
      factionRep: { ...this.player.factionRep },
      storyLog: [...this.storyLog],
      score: this.score,
      missionsCompleted: this.missionsCompleted,
      elapsedSec: Math.round(this.elapsedSec),
      coop: this.coopClient.getState(),
    };
  }

  public getMinimapState(): {
    px: number;
    pz: number;
    pyaw: number;
    targetX: number | null;
    targetZ: number | null;
    police: Array<{ x: number; z: number }>;
    coop: Array<{ x: number; z: number; color: string }>;
  } {
    const def =
      this.activeMission && this.activeMission.status === 'active'
        ? MISSIONS.find((m) => m.id === this.activeMission?.missionId)
        : null;
    return {
      px: this.player.x,
      pz: this.player.z,
      pyaw: this.player.yaw,
      targetX: def ? def.targetX : null,
      targetZ: def ? def.targetZ : null,
      police: this.vehicles
        .filter((v) => v.kind === 'police')
        .map((v) => ({ x: v.x, z: v.z })),
      coop: this.coopClient
        .getState()
        .players.map((p) => ({ x: p.x, z: p.z, color: p.colorHex })),
    };
  }

  private pushHud(force: boolean): void {
    if (force) {
      this.lastHudPushAt = performance.now();
    }
    this.onHudUpdate(this.getHudSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    window.removeEventListener('pointercancel', this.onWindowPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onCanvasPointerDown);
    soundFx.updateContinuous(false, 'on_foot', 0, 0, 0);
    this.coopClient.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
