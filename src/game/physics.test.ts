import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VEHICLE_SPECS,
  resolveCircleVsAabb,
  resolveVehicleVsVehicle,
  stepOnFoot,
  stepVehiclePhysics,
} from './physics';
import { BUILDING_COLLIDERS, PLAYER_SPAWN, getDistrictAt, groundHeightAt } from './worldData';
import type { InputState, PlayerState, VehicleState } from './types';

function emptyInput(): InputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    brake: false,
    boost: false,
    interactJustPressed: false,
    hornJustPressed: false,
  };
}

function makeVehicle(kind: VehicleState['kind'], x = 0, z = 0): VehicleState {
  const spec = VEHICLE_SPECS[kind];
  return {
    id: `test_${kind}`,
    kind,
    x,
    y: 0,
    z,
    yaw: 0,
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
    occupantId: 'p1',
    aiRole: 'parked',
    aiWaypointIdx: 0,
    hitFlash: 0,
  };
}

test('player spawns on clear Kantipath road with no initial collision', () => {
  assert.equal(groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z), 0);
  const res = resolveCircleVsAabb(
    PLAYER_SPAWN.x,
    PLAYER_SPAWN.z,
    0,
    0,
    0.6,
    BUILDING_COLLIDERS,
  );
  assert.equal(res.x, PLAYER_SPAWN.x);
  assert.equal(res.z, PLAYER_SPAWN.z);
  assert.equal(res.impact.hit, false);
});

test('Auto Rickshaw turns tighter and leans more than Classic Sajha Bus', () => {
  const tuk = makeVehicle('autorickshaw', 0, 0);
  const bus = makeVehicle('classic_bus', 0, 0);
  const driveInput: InputState = { ...emptyInput(), forward: true, left: true };

  for (let i = 0; i < 30; i++) {
    stepVehiclePhysics(tuk, driveInput, 0.03, BUILDING_COLLIDERS);
    stepVehiclePhysics(bus, driveInput, 0.03, BUILDING_COLLIDERS);
  }

  assert.ok(Math.abs(tuk.yaw) > Math.abs(bus.yaw), 'Auto Rickshaw should turn tighter than Classic Bus');
  assert.ok(Math.abs(tuk.roll) > Math.abs(bus.roll), 'Auto Rickshaw should lean more on turns');
});

test('Street Motorbike accelerates faster and banks deeper than SUV', () => {
  const bike = makeVehicle('bike', 0, 0);
  const suv = makeVehicle('suv', 0, 0);
  const driveInput: InputState = { ...emptyInput(), forward: true, right: true };

  for (let i = 0; i < 30; i++) {
    stepVehiclePhysics(bike, driveInput, 0.03, BUILDING_COLLIDERS);
    stepVehiclePhysics(suv, driveInput, 0.03, BUILDING_COLLIDERS);
  }

  assert.ok(bike.speed > suv.speed, 'Street Motorbike should accelerate faster than SUV');
  assert.ok(Math.abs(bike.roll) > Math.abs(suv.roll), 'Street Motorbike should lean deeper in corners');
});

test('Classic Bus mass dominates Auto Rickshaw in head-on collision', () => {
  const bus = makeVehicle('classic_bus', 0, 0);
  const tuk = makeVehicle('autorickshaw', 0, -3.5);
  bus.vz = -12;
  tuk.vz = 12;

  const impact = resolveVehicleVsVehicle(bus, tuk);
  assert.ok(impact > 20);
  assert.ok(tuk.vz < 0, 'Lighter Auto Rickshaw should be knocked backward by heavy Classic Bus');
});

test('on-foot walking slides along buildings without tunneling', () => {
  const player: PlayerState = {
    id: 'p1',
    callsign: 'Test',
    x: 11.5,
    z: -16,
    yaw: 0,
    vx: 0,
    vz: 0,
    hp: 100,
    maxHp: 100,
    cash: 1000,
    respect: 0,
    wantedLevel: 0,
    wantedTimer: 0,
    vehicleId: null,
    stamina: 100,
    stridePhase: 0,
    hitFlash: 0,
    activeWeapon: 'unarmed',
    ammoClip: 12,
    ammoReserve: 72,
    attackCooldown: 0,
    attackAnimTimer: 0,
    reloadTimer: 0,
    factionRep: { thamel_dragons: 0, patan_artisans: 0, bagmati_runners: 0 },
  };
  const walkRight = { ...emptyInput(), right: true };
  for (let i = 0; i < 40; i++) {
    stepOnFoot(player, walkRight, 0.03, BUILDING_COLLIDERS);
  }
  // Ghantaghar tower center is x=16, halfW=3.4 -> west wall at 12.6
  assert.ok(player.x <= 12.6 - 0.5, 'Player must not tunnel inside Ghantaghar tower');
});

test('camera-relative walking moves along 360 camera orbit direction', () => {
  const player: PlayerState = {
    id: 'p1',
    callsign: 'Test',
    x: 0,
    z: 14,
    yaw: 0,
    vx: 0,
    vz: 0,
    hp: 100,
    maxHp: 100,
    cash: 1000,
    respect: 0,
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
    factionRep: { thamel_dragons: 0, patan_artisans: 0, bagmati_runners: 0 },
  };
  // Orbit camera 90deg left (yaw = +PI/2 -> forward points toward -X)
  const walkFwd = { ...emptyInput(), forward: true };
  for (let i = 0; i < 20; i++) {
    stepOnFoot(player, walkFwd, 0.03, BUILDING_COLLIDERS, Math.PI / 2);
  }
  assert.ok(player.x < -0.5, 'Forward input with camera rotated 90deg should move player along -X');
});

test('district lookup maps coordinates to Kathmandu neighborhoods including Tribhuvan Airport', () => {
  assert.equal(getDistrictAt(-25, -25), 'thamel');
  assert.equal(getDistrictAt(-30, 30), 'durbar_square');
  assert.equal(getDistrictAt(40, 30), 'bagmati_ghat');
  assert.equal(getDistrictAt(111, 0), 'airport');
  assert.equal(getDistrictAt(0, 0), 'ratna_park');
});

test('Helicopter climbs vertically with Space and descends smoothly with X', () => {
  const heli = makeVehicle('helicopter', 25.5, -12.5);
  const climbInput: InputState = { ...emptyInput(), ascend: true, forward: true };
  for (let i = 0; i < 35; i++) {
    stepVehiclePhysics(heli, climbInput, 0.03, BUILDING_COLLIDERS);
  }
  assert.ok(heli.y > 4, 'Helicopter should lift off above ground when ascend is held');

  const descInput: InputState = { ...emptyInput(), descend: true };
  for (let i = 0; i < 120; i++) {
    stepVehiclePhysics(heli, descInput, 0.03, BUILDING_COLLIDERS);
  }
  assert.equal(heli.y, 0, 'Helicopter should land cleanly on ground at y = 0');
});

test('Plane accelerates down runway, takes off above 14 m/s, and flies over city buildings', () => {
  const plane = makeVehicle('plane', 111, 42);
  const takeoffInput: InputState = { ...emptyInput(), forward: true, ascend: true };
  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(plane, takeoffInput, 0.03, BUILDING_COLLIDERS);
  }
  assert.ok(plane.speed >= 14, 'Plane should reach takeoff speed on runway');
  assert.ok(plane.y > 4, 'Plane should climb off the runway once airborne');

  // Verify high-altitude overflight clears building colliders (e.g. Ghantaghar height = 22)
  plane.x = 16;
  plane.z = -16;
  plane.y = 28;
  const flyOver = stepVehiclePhysics(plane, { ...emptyInput(), forward: true }, 0.03, BUILDING_COLLIDERS);
  assert.equal(flyOver.hit, false, 'High-flying aircraft should pass cleanly above buildings');
});
