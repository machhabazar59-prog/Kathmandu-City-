export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type VehicleKind =
  | 'autorickshaw'
  | 'classic_bus'
  | 'suv'
  | 'police'
  | 'bike'
  | 'plane'
  | 'helicopter';

export type WeaponKind = 'unarmed' | 'gun' | 'knife';

export type DistrictId =
  | 'ratna_park'
  | 'durbar_square'
  | 'thamel'
  | 'bagmati_ghat'
  | 'airport';

export type FactionId = 'thamel_dragons' | 'patan_artisans' | 'bagmati_runners';

export type StoryBranchId =
  | 'bribe_accepted'
  | 'turf_war'
  | 'secret_alliance'
  | 'clean_escape';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AabbCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  kind: 'building' | 'temple' | 'tower' | 'wall' | 'prop';
  label?: string;
}

export interface RoadSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  name: string;
}

export interface LandmarkDef {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  z: number;
  kind:
    | 'pagoda_temple'
    | 'clock_tower'
    | 'thamel_gate'
    | 'bagmati_ghat'
    | 'stupa_shrine'
    | 'airport_terminal'
    | 'atc_tower';
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  nepaliLabel: string;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  brakeDecel: number;
  drag: number;
  turnRate: number;
  driftGrip: number;
  mass: number;
  radius: number;
  leanFactor: number;
  maxHp: number;
  primaryColor: number;
  accentColor: number;
}

export interface VehicleState {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  steerAngle: number;
  roll: number;
  pitch: number;
  hp: number;
  maxHp: number;
  nitro: number;
  occupantId: string | null;
  aiRole: 'parked' | 'traffic' | 'police_chaser' | 'gang_enforcer';
  aiWaypointIdx: number;
  hitFlash: number;
}

export interface PlayerState {
  id: string;
  callsign: string;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  cash: number;
  respect: number;
  wantedLevel: number;
  wantedTimer: number;
  vehicleId: string | null;
  stamina: number;
  stridePhase: number;
  hitFlash: number;
  activeWeapon: WeaponKind;
  ammoClip: number;
  ammoReserve: number;
  attackCooldown: number;
  attackAnimTimer: number;
  reloadTimer: number;
  factionRep: Record<FactionId, number>;
}

export interface NpcPedestrian {
  id: string;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  role: 'civilian' | 'gang_guard';
  jacketColor: number;
  patrolYaw: number;
  patrolTimer: number;
  stridePhase: number;
  hitFlash: number;
  attackAnimTimer: number;
  attackCooldown: number;
  aggroTimer: number;
  downedTimer: number;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  boost: boolean;
  ascend?: boolean;
  descend?: boolean;
  interactJustPressed: boolean;
  hornJustPressed: boolean;
  attackJustPressed?: boolean;
  reloadJustPressed?: boolean;
}

export interface MissionDef {
  id: string;
  title: string;
  district: DistrictId;
  faction: FactionId;
  mode: 'solo' | 'coop';
  recommendedVehicle: VehicleKind;
  briefing: string;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  rewardCash: number;
  rewardRespect: number;
  timeLimitSec: number;
  dilemmaPrompt: string;
  tacticalOptions: Array<{
    id: string;
    label: string;
    stance: string;
  }>;
}

export interface ActiveMissionState {
  missionId: string;
  status: 'active' | 'awaiting_decision' | 'completed' | 'failed';
  timeRemaining: number;
  progress: number;
  targetProgress: number;
  payoutMultiplier: number;
  branchUnlocked?: StoryBranchId;
}

export interface DecisionRequestPayload {
  missionId: string;
  missionTitle: string;
  faction: FactionId;
  district: DistrictId;
  playerChoiceLabel: string;
  playerCustomTactic: string;
  wantedLevel: number;
  vehicleKind: VehicleKind | 'on_foot';
  vehicleHpPercent: number;
  factionRep: Record<FactionId, number>;
  coopPlayersCount: number;
}

export interface DecisionOutcome {
  riskEscalation: {
    probability: number;
    confidence: number;
    triggered: boolean;
  };
  storyBranch: {
    branch: StoryBranchId;
    confidence: number;
    probabilities: Record<string, number>;
  };
  syndicateRespect: {
    score: number;
    normalized: number;
    confidence: number;
    topLabel: string;
  };
  summaryText: string;
  payoutMultiplier: number;
  spawnPoliceCount: number;
  spawnGangAmbush: boolean;
  repDelta: number;
  bonusCash: number;
}

export interface RemotePlayerSync {
  id: string;
  callsign: string;
  x: number;
  y?: number;
  z: number;
  yaw: number;
  vehicleKind: VehicleKind | 'on_foot';
  hp: number;
  wantedLevel: number;
  colorHex: string;
  updatedAt: number;
}

export interface CoopSessionState {
  roomId: string;
  connected: boolean;
  selfId: string;
  players: RemotePlayerSync[];
  activeCoopMissionId: string | null;
  coopCheckpointsCleared: number;
  coopTargetCheckpoints: number;
  lastEventMessage: string | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcomeReason: 'busted' | 'wasted' | 'victory' | null;
  hp: number;
  maxHp: number;
  cash: number;
  respect: number;
  wantedLevel: number;
  district: DistrictId;
  districtLabel: string;
  speedKmh: number;
  altitudeM: number;
  nitro: number;
  vehicleKind: VehicleKind | 'on_foot';
  vehicleLabel: string;
  vehicleHp: number;
  vehicleMaxHp: number;
  activeWeapon: WeaponKind;
  ammoClip: number;
  ammoReserve: number;
  reloading: boolean;
  nearbyPrompt: string | null;
  activeMission: ActiveMissionState | null;
  activeMissionDef: MissionDef | null;
  factionRep: Record<FactionId, number>;
  storyLog: Array<{
    id: string;
    title: string;
    detail: string;
    branch?: StoryBranchId;
  }>;
  score: number;
  missionsCompleted: number;
  elapsedSec: number;
  coop: CoopSessionState;
}
