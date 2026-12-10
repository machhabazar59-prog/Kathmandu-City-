import type {
  AabbCollider,
  DistrictId,
  LandmarkDef,
  RoadSegment,
  Vec2,
  VehicleKind,
} from './types';

export const WORLD_HALF_EXTENT = 136;

export const AIRPORT_BOUNDS = {
  minX: 76,
  maxX: 128,
  minZ: -64,
  maxZ: 64,
  runwayX: 111,
  runwayWidth: 18,
  runwayZMin: -58,
  runwayZMax: 58,
  cityHelipadX: 25.5,
  cityHelipadZ: -12.5,
  airportHelipadX: 88,
  airportHelipadZ: 12,
};

export const DISTRICT_LABELS: Record<DistrictId, string> = {
  ratna_park: 'Ratna Park Central',
  durbar_square: 'Durbar Square Heritage',
  thamel: 'Thamel Bazaar',
  bagmati_ghat: 'Bagmati Riverside',
  airport: 'Tribhuvan Int’l Airport',
};

export const ROAD_SEGMENTS: RoadSegment[] = [
  // Central North-South Boulevard (Ratna Park -> Durbar / Thamel)
  { id: 'kantipath', x1: 0, z1: -72, x2: 0, z2: 72, width: 14, name: 'Kantipath Avenue' },
  // Central East-West Ring (Bagmati -> Ratna Park -> Durbar Square -> Airport Bridge)
  { id: 'new_road', x1: -72, z1: 0, x2: 88, z2: 0, width: 14, name: 'New Road & Airport Link' },
  // Outer Valley Ring Road
  { id: 'ring_north', x1: -64, z1: -56, x2: 64, z2: -56, width: 11, name: 'Thamel Ring North' },
  { id: 'ring_south', x1: -64, z1: 56, x2: 64, z2: 56, width: 11, name: 'Tripureshwor Ring' },
  { id: 'ring_west', x1: -56, z1: -64, x2: -56, z2: 64, width: 11, name: 'Basantapur West Road' },
  { id: 'ring_east', x1: 56, z1: -64, x2: 56, z2: 64, width: 11, name: 'Bagmati Corridor' },
];

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'ghantaghar',
    name: 'Ghantaghar Clock Tower',
    district: 'ratna_park',
    x: 16,
    z: -16,
    kind: 'clock_tower',
  },
  {
    id: 'durbar_pagoda',
    name: 'Taleju Pagoda Temple',
    district: 'durbar_square',
    x: -32,
    z: 28,
    kind: 'pagoda_temple',
  },
  {
    id: 'thamel_arch',
    name: 'Thamel Bazaar Gate',
    district: 'thamel',
    x: -28,
    z: -32,
    kind: 'thamel_gate',
  },
  {
    id: 'swayambhu_shrine',
    name: 'Valley Stupa Shrine',
    district: 'ratna_park',
    x: 30,
    z: -34,
    kind: 'stupa_shrine',
  },
  {
    id: 'bagmati_ghat',
    name: 'Bagmati Stone Ghat',
    district: 'bagmati_ghat',
    x: 42,
    z: 30,
    kind: 'bagmati_ghat',
  },
  {
    id: 'ktm_terminal',
    name: 'Tribhuvan Int’l Terminal',
    district: 'airport',
    x: 82,
    z: -22,
    kind: 'airport_terminal',
  },
  {
    id: 'ktm_atc',
    name: 'Tribhuvan ATC Control Tower',
    district: 'airport',
    x: 82,
    z: -42,
    kind: 'atc_tower',
  },
];

// Carefully placed inside city blocks between roads (roads are at x/z = 0, ±56)
// Every road corridor is >= 11m wide, leaving clean open driving lanes & unobstructed airport runway.
export const BUILDING_COLLIDERS: AabbCollider[] = [
  // NW Quadrant (Thamel Bazaar: x in [-46..-11], z in [-46..-11])
  { id: 'thamel_hotel_1', x: -24, z: -22, halfW: 6.5, halfD: 5.5, height: 11, kind: 'building', label: 'Thamel Guesthouse' },
  { id: 'thamel_bazaar_2', x: -40, z: -24, halfW: 5.5, halfD: 7.0, height: 9, kind: 'building', label: 'Yak & Yeti Market' },
  { id: 'thamel_cafe_3', x: -24, z: -40, halfW: 6.5, halfD: 5.0, height: 8, kind: 'building', label: 'Mandala Club' },
  { id: 'thamel_hub_4', x: -41, z: -41, halfW: 5.0, halfD: 5.0, height: 12, kind: 'building', label: 'Dragon Arcade' },

  // NE Quadrant (Ratna Park / Stupa Precinct: x in [11..46], z in [-46..-11])
  { id: 'ghantaghar_col', x: 16, z: -16, halfW: 3.4, halfD: 3.4, height: 22, kind: 'tower', label: 'Ghantaghar Clock Tower' },
  { id: 'ratna_hall', x: 38, z: -18, halfW: 6.5, halfD: 5.5, height: 10, kind: 'building', label: 'Sajha Depot' },
  { id: 'stupa_col', x: 30, z: -34, halfW: 5.5, halfD: 5.5, height: 13, kind: 'temple', label: 'Valley Stupa Shrine' },
  { id: 'durbarmarg_plaza', x: 18, z: -39, halfW: 5.0, halfD: 5.0, height: 14, kind: 'building', label: 'Royal Darbar Plaza' },

  // SW Quadrant (Durbar Square Heritage: x in [-46..-11], z in [11..46])
  { id: 'durbar_pagoda_col', x: -32, z: 28, halfW: 6.2, halfD: 6.2, height: 18, kind: 'temple', label: 'Taleju Pagoda' },
  { id: 'hanuman_palace', x: -18, z: 18, halfW: 5.0, halfD: 4.5, height: 9, kind: 'building', label: 'Basantapur Palace' },
  { id: 'kumari_courtyard', x: -18, z: 39, halfW: 5.5, halfD: 5.0, height: 8.5, kind: 'building', label: 'Kumari Ghar' },
  { id: 'kasthamandap', x: -42, z: 40, halfW: 5.0, halfD: 5.0, height: 10, kind: 'temple', label: 'Kasthamandap Hall' },

  // SE Quadrant (Bagmati Riverside & Syndicate Yard: x in [11..46], z in [11..46])
  { id: 'bagmati_warehouse', x: 22, z: 22, halfW: 6.5, halfD: 5.5, height: 9.5, kind: 'building', label: 'Bagmati Cargo Yard' },
  { id: 'tripureshwor_mall', x: 22, z: 40, halfW: 6.5, halfD: 4.8, height: 11.5, kind: 'building', label: 'Tripureshwor Arcade' },
  { id: 'pashupati_ghat_col', x: 42, z: 30, halfW: 4.5, halfD: 6.5, height: 7.5, kind: 'temple', label: 'Bagmati Ghat Pavilion' },
  { id: 'syndicate_garage', x: 40, z: 16, halfW: 4.5, halfD: 4.0, height: 7.0, kind: 'building', label: 'Valley Garage' },

  // Tribhuvan International Airport Precinct (East of Bagmati River, clear runway at x=102..120)
  { id: 'airport_terminal_col', x: 82, z: -22, halfW: 5.5, halfD: 11.5, height: 8.5, kind: 'tower', label: 'Tribhuvan Int’l Terminal' },
  { id: 'airport_atc_col', x: 82, z: -42, halfW: 3.2, halfD: 3.2, height: 22, kind: 'tower', label: 'ATC Control Tower' },
  { id: 'airport_hangar_col', x: 83, z: 34, halfW: 6.0, halfD: 8.5, height: 9.0, kind: 'building', label: 'Nepal Airlines Hangar' },

  // Outer Perimeter Blocks (North, South, West city edges; East opens to Tribhuvan Airport)
  { id: 'outer_nw_1', x: -72, z: -28, halfW: 6, halfD: 14, height: 11, kind: 'building' },
  { id: 'outer_sw_1', x: -72, z: 28, halfW: 6, halfD: 14, height: 10, kind: 'building' },
  { id: 'outer_n_1', x: -28, z: -72, halfW: 14, halfD: 6, height: 12, kind: 'building' },
  { id: 'outer_n_2', x: 28, z: -72, halfW: 14, halfD: 6, height: 13, kind: 'building' },
  { id: 'outer_s_1', x: -28, z: 72, halfW: 14, halfD: 6, height: 10, kind: 'building' },
  { id: 'outer_s_2', x: 28, z: 72, halfW: 14, halfD: 6, height: 11, kind: 'building' },
];

export interface VehicleSpawnDef {
  id: string;
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  aiRole: 'parked' | 'traffic';
}

export const INITIAL_VEHICLE_SPAWNS: VehicleSpawnDef[] = [
  // Spawn right near player at Ratna Park Central!
  { id: 'bike_ratna_1', kind: 'bike', x: -2.2, z: 10.2, yaw: -0.18, aiRole: 'parked' },
  { id: 'tuk_ratna_1', kind: 'autorickshaw', x: 2.8, z: 10.6, yaw: 0.15, aiRole: 'parked' },
  { id: 'bus_sajha_1', kind: 'classic_bus', x: -4.2, z: 4.5, yaw: 0, aiRole: 'parked' },
  { id: 'suv_darbar_1', kind: 'suv', x: 9.5, z: -3.5, yaw: Math.PI / 2, aiRole: 'parked' },
  // City & Airport Helicopters + Runway Planes
  { id: 'heli_city_1', kind: 'helicopter', x: 25.5, z: -12.5, yaw: 0.35, aiRole: 'parked' },
  { id: 'heli_airport_1', kind: 'helicopter', x: 88, z: 12, yaw: -Math.PI / 2, aiRole: 'parked' },
  { id: 'plane_airport_1', kind: 'plane', x: 111, z: 42, yaw: 0, aiRole: 'parked' },
  { id: 'plane_airport_2', kind: 'plane', x: 95, z: 16, yaw: -Math.PI / 4, aiRole: 'parked' },
  // District parked vehicles
  { id: 'bike_thamel_1', kind: 'bike', x: -26.0, z: -53.5, yaw: Math.PI / 2, aiRole: 'parked' },
  { id: 'tuk_thamel_1', kind: 'autorickshaw', x: -13.5, z: -56, yaw: Math.PI / 2, aiRole: 'parked' },
  { id: 'bus_durbar_1', kind: 'classic_bus', x: -56, z: 18, yaw: 0, aiRole: 'parked' },
  { id: 'bike_durbar_1', kind: 'bike', x: -12.5, z: 3.5, yaw: -Math.PI / 2, aiRole: 'parked' },
  { id: 'tuk_bagmati_1', kind: 'autorickshaw', x: 56, z: 22, yaw: Math.PI, aiRole: 'parked' },
  { id: 'suv_bagmati_1', kind: 'suv', x: 32, z: 56, yaw: -Math.PI / 2, aiRole: 'parked' },
  // Moving Valley Traffic on Ring Road
  { id: 'traffic_bike_1', kind: 'bike', x: 56, z: -12, yaw: Math.PI, aiRole: 'traffic' },
  { id: 'traffic_tuk_1', kind: 'autorickshaw', x: 56, z: -40, yaw: Math.PI, aiRole: 'traffic' },
  { id: 'traffic_bus_1', kind: 'classic_bus', x: -56, z: -30, yaw: 0, aiRole: 'traffic' },
  { id: 'traffic_suv_1', kind: 'suv', x: 30, z: 56, yaw: Math.PI / 2, aiRole: 'traffic' },
  { id: 'traffic_police_1', kind: 'police', x: -30, z: -56, yaw: -Math.PI / 2, aiRole: 'traffic' },
];

export const TRAFFIC_LOOP_WAYPOINTS: Vec2[] = [
  { x: 56, z: -56 },
  { x: 56, z: 56 },
  { x: -56, z: 56 },
  { x: -56, z: -56 },
];

export const PLAYER_SPAWN = {
  x: 0,
  z: 14,
  yaw: 0, // Facing North (-Z) along Kantipath Avenue toward Ghantaghar Clock Tower
};

export function groundHeightAt(x: number, z: number): number {
  const distFromCenter = Math.max(Math.abs(x), Math.abs(z));
  if (distFromCenter <= WORLD_HALF_EXTENT) {
    return 0;
  }
  const foothill = Math.min(34, (distFromCenter - WORLD_HALF_EXTENT) * 0.45);
  const ridge = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 3.5;
  return Math.max(0, foothill + ridge);
}

export function getDistrictAt(x: number, z: number): DistrictId {
  if (x >= AIRPORT_BOUNDS.minX - 2) return 'airport';
  if (x < -4 && z < -4) return 'thamel';
  if (x < -4 && z >= -4) return 'durbar_square';
  if (x >= 4 && z > 6) return 'bagmati_ghat';
  return 'ratna_park';
}

export function isPointOnRoad(x: number, z: number): boolean {
  if (
    x >= AIRPORT_BOUNDS.minX - 4 &&
    x <= AIRPORT_BOUNDS.maxX + 4 &&
    z >= AIRPORT_BOUNDS.minZ - 4 &&
    z <= AIRPORT_BOUNDS.maxZ + 4
  ) {
    return true;
  }
  for (const r of ROAD_SEGMENTS) {
    const minX = Math.min(r.x1, r.x2) - r.width * 0.5;
    const maxX = Math.max(r.x1, r.x2) + r.width * 0.5;
    const minZ = Math.min(r.z1, r.z2) - r.width * 0.5;
    const maxZ = Math.max(r.z1, r.z2) + r.width * 0.5;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      return true;
    }
  }
  return false;
}
