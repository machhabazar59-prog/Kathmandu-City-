import type {
  AabbCollider,
  InputState,
  PlayerState,
  VehicleKind,
  VehicleSpec,
  VehicleState,
} from './types';
import { WORLD_HALF_EXTENT } from './worldData';

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  autorickshaw: {
    kind: 'autorickshaw',
    name: 'Kathmandu Tempo',
    nepaliLabel: 'Auto Rickshaw',
    maxSpeed: 24,
    reverseSpeed: 9,
    accel: 22,
    brakeDecel: 26,
    drag: 2.1,
    turnRate: 2.95, // Very agile 3-wheeler turn
    driftGrip: 5.8, // Playful rear-end swing
    mass: 0.85,
    radius: 1.48,
    leanFactor: 0.19, // Signature 3-wheel body roll on turns
    maxHp: 110,
    primaryColor: 0xf4b41a, // Classic saffron-yellow/green tempo
    accentColor: 0x17633b,
  },
  classic_bus: {
    kind: 'classic_bus',
    name: 'Sajha Yatayat Classic',
    nepaliLabel: 'Classic Valley Bus',
    maxSpeed: 21,
    reverseSpeed: 7,
    accel: 12.5,
    brakeDecel: 18,
    drag: 1.5,
    turnRate: 1.55, // Heavy wide-arc bus turning
    driftGrip: 9.2,
    mass: 3.6, // Heavyweight ramming mass
    radius: 2.75,
    leanFactor: 0.11,
    maxHp: 280,
    primaryColor: 0x1b6d3c, // Iconic Sajha Yatayat green & cream
    accentColor: 0xf2e4c9,
  },
  suv: {
    kind: 'suv',
    name: 'Himalayan 4x4',
    nepaliLabel: 'Syndicate SUV',
    maxSpeed: 31,
    reverseSpeed: 12,
    accel: 24,
    brakeDecel: 28,
    drag: 1.9,
    turnRate: 2.3,
    driftGrip: 7.4,
    mass: 1.75,
    radius: 1.92,
    leanFactor: 0.12,
    maxHp: 180,
    primaryColor: 0x8f221b,
    accentColor: 0xd99b26,
  },
  police: {
    kind: 'police',
    name: 'Valley Traffic Patrol',
    nepaliLabel: 'Nepal Police 4x4',
    maxSpeed: 33,
    reverseSpeed: 13,
    accel: 26,
    brakeDecel: 30,
    drag: 1.85,
    turnRate: 2.5,
    driftGrip: 8.0,
    mass: 1.8,
    radius: 1.92,
    leanFactor: 0.11,
    maxHp: 175,
    primaryColor: 0x1f3a60,
    accentColor: 0xe6e9ef,
  },
  bike: {
    kind: 'bike',
    name: 'Himalayan Street 220',
    nepaliLabel: 'Street Motorbike',
    maxSpeed: 35,
    reverseSpeed: 6,
    accel: 30,
    brakeDecel: 32,
    drag: 1.95,
    turnRate: 3.35,
    driftGrip: 7.2,
    mass: 0.55,
    radius: 1.05,
    leanFactor: 0.36, // Deep motorcycle banking lean on corners
    maxHp: 85,
    primaryColor: 0xdc2626,
    accentColor: 0x18181b,
  },
  helicopter: {
    kind: 'helicopter',
    name: 'Himalayan Rescue Chopper',
    nepaliLabel: 'Valley Helicopter',
    maxSpeed: 38,
    reverseSpeed: 14,
    accel: 26,
    brakeDecel: 22,
    drag: 1.4,
    turnRate: 2.35,
    driftGrip: 4.5,
    mass: 2.2,
    radius: 2.4,
    leanFactor: 0.28,
    maxHp: 220,
    primaryColor: 0xdc2626,
    accentColor: 0xfef3c7,
  },
  plane: {
    kind: 'plane',
    name: 'Tara Valley Twin-Prop',
    nepaliLabel: 'Mountain Plane',
    maxSpeed: 54,
    reverseSpeed: 8,
    accel: 22,
    brakeDecel: 24,
    drag: 0.65,
    turnRate: 1.65,
    driftGrip: 6.5,
    mass: 2.6,
    radius: 2.9,
    leanFactor: 0.44,
    maxHp: 200,
    primaryColor: 0xf8fafc,
    accentColor: 0xb91c1c,
  },
};

export interface CollisionImpact {
  hit: boolean;
  impulseSpeed: number;
  nx: number;
  nz: number;
}

export function resolveCircleVsAabb(
  x: number,
  z: number,
  vx: number,
  vz: number,
  radius: number,
  colliders: readonly AabbCollider[],
  worldLimit: number = WORLD_HALF_EXTENT - 2,
): { x: number; z: number; vx: number; vz: number; impact: CollisionImpact } {
  let outX = x;
  let outZ = z;
  let outVx = vx;
  let outVz = vz;
  let maxImpact = 0;
  let hitNx = 0;
  let hitNz = 0;

  // World boundary clamp (natural basin foothills)
  if (outX < -worldLimit + radius) {
    outX = -worldLimit + radius;
    if (outVx < 0) {
      maxImpact = Math.max(maxImpact, Math.abs(outVx));
      outVx = -outVx * 0.25;
      hitNx = 1;
    }
  } else if (outX > worldLimit - radius) {
    outX = worldLimit - radius;
    if (outVx > 0) {
      maxImpact = Math.max(maxImpact, Math.abs(outVx));
      outVx = -outVx * 0.25;
      hitNx = -1;
    }
  }

  if (outZ < -worldLimit + radius) {
    outZ = -worldLimit + radius;
    if (outVz < 0) {
      maxImpact = Math.max(maxImpact, Math.abs(outVz));
      outVz = -outVz * 0.25;
      hitNz = 1;
    }
  } else if (outZ > worldLimit - radius) {
    outZ = worldLimit - radius;
    if (outVz > 0) {
      maxImpact = Math.max(maxImpact, Math.abs(outVz));
      outVz = -outVz * 0.25;
      hitNz = -1;
    }
  }

  // Building AABB resolution
  for (const box of colliders) {
    const minX = box.x - box.halfW;
    const maxX = box.x + box.halfW;
    const minZ = box.z - box.halfD;
    const maxZ = box.z + box.halfD;

    const closestX = Math.max(minX, Math.min(outX, maxX));
    const closestZ = Math.max(minZ, Math.min(outZ, maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      let nx = 0;
      let nz = 0;
      let penetration = 0;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        nz = dz / dist;
        penetration = radius - dist;
      } else {
        // Inside AABB center fallback: push out along shallowest axis
        const penLeft = Math.abs(outX - minX);
        const penRight = Math.abs(maxX - outX);
        const penTop = Math.abs(outZ - minZ);
        const penBottom = Math.abs(maxZ - outZ);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) {
          nx = -1;
          penetration = penLeft + radius;
        } else if (minPen === penRight) {
          nx = 1;
          penetration = penRight + radius;
        } else if (minPen === penTop) {
          nz = -1;
          penetration = penTop + radius;
        } else {
          nz = 1;
          penetration = penBottom + radius;
        }
      }

      outX += nx * penetration;
      outZ += nz * penetration;

      const vn = outVx * nx + outVz * nz;
      if (vn < 0) {
        const impact = -vn;
        if (impact > maxImpact) {
          maxImpact = impact;
          hitNx = nx;
          hitNz = nz;
        }
        // Slide along wall with slight bounce
        outVx -= 1.25 * vn * nx;
        outVz -= 1.25 * vn * nz;
        outVx *= 0.86;
        outVz *= 0.86;
      }
    }
  }

  return {
    x: outX,
    z: outZ,
    vx: outVx,
    vz: outVz,
    impact: {
      hit: maxImpact > 0.5,
      impulseSpeed: maxImpact,
      nx: hitNx,
      nz: hitNz,
    },
  };
}

export function stepOnFoot(
  player: PlayerState,
  input: InputState,
  dt: number,
  colliders: readonly AabbCollider[],
  cameraYaw?: number,
): void {
  const isSprinting = input.boost && player.stamina > 5;
  const maxWalkSpeed = isSprinting ? 10.5 : 6.8;

  let localX = 0;
  let localZ = 0;
  if (input.forward) localZ -= 1;
  if (input.backward) localZ += 1;
  if (input.left) localX -= 1;
  if (input.right) localX += 1;

  let moveX = localX;
  let moveZ = localZ;
  if (cameraYaw !== undefined && (localX !== 0 || localZ !== 0)) {
    // Rotate input vector by 360 camera orbit yaw so W always walks forward into camera view
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);
    moveX = -localZ * fwdX + localX * rightX;
    moveZ = -localZ * fwdZ + localX * rightZ;
  }

  const len = Math.hypot(moveX, moveZ);
  if (len > 0) {
    moveX /= len;
    moveZ /= len;
    const accel = 42;
    player.vx += moveX * accel * dt;
    player.vz += moveZ * accel * dt;

    const currentSpeed = Math.hypot(player.vx, player.vz);
    if (currentSpeed > maxWalkSpeed) {
      const scale = maxWalkSpeed / currentSpeed;
      player.vx *= scale;
      player.vz *= scale;
    }

    // Smooth yaw toward movement direction (yaw=0 points toward -Z)
    const targetYaw = Math.atan2(-moveX, -moveZ);
    const diff = normalizeAngle(targetYaw - player.yaw);
    player.yaw = normalizeAngle(player.yaw + diff * Math.min(1, 14 * dt));

    player.stridePhase += currentSpeed * dt * 1.4;
    if (isSprinting) {
      player.stamina = Math.max(0, player.stamina - 22 * dt);
    }
  } else {
    const damp = Math.exp(-12 * dt);
    player.vx *= damp;
    player.vz *= damp;
    if (Math.hypot(player.vx, player.vz) < 0.08) {
      player.vx = 0;
      player.vz = 0;
    }
    player.stamina = Math.min(100, player.stamina + 18 * dt);
  }

  const nextX = player.x + player.vx * dt;
  const nextZ = player.z + player.vz * dt;
  const resolved = resolveCircleVsAabb(nextX, nextZ, player.vx, player.vz, 0.55, colliders);
  player.x = resolved.x;
  player.z = resolved.z;
  player.vx = resolved.vx;
  player.vz = resolved.vz;
}

export function stepVehiclePhysics(
  vehicle: VehicleState,
  input: InputState,
  dt: number,
  colliders: readonly AabbCollider[],
): CollisionImpact {
  if (vehicle.kind === 'helicopter' || vehicle.kind === 'plane') {
    return stepAircraftPhysics(vehicle, input, dt, colliders);
  }

  const spec = VEHICLE_SPECS[vehicle.kind];

  // Forward unit vector in Three.js space when yaw=0 points toward -Z
  const fwdX = -Math.sin(vehicle.yaw);
  const fwdZ = -Math.cos(vehicle.yaw);
  const rightX = Math.cos(vehicle.yaw);
  const rightZ = -Math.sin(vehicle.yaw);

  // Project velocity onto vehicle forward & lateral axes
  let fwdSpeed = vehicle.vx * fwdX + vehicle.vz * fwdZ;
  let latSpeed = vehicle.vx * rightX + vehicle.vz * rightZ;

  // Nitro boost check
  const boosting = input.boost && vehicle.nitro > 1 && input.forward;
  const effectiveMaxSpeed = boosting ? spec.maxSpeed * 1.32 : spec.maxSpeed;
  const effectiveAccel = boosting ? spec.accel * 1.65 : spec.accel;
  if (boosting) {
    vehicle.nitro = Math.max(0, vehicle.nitro - 28 * dt);
  } else {
    vehicle.nitro = Math.min(100, vehicle.nitro + 8 * dt);
  }

  // Longitudinal forces
  if (input.forward) {
    fwdSpeed += effectiveAccel * dt;
  } else if (input.backward) {
    if (fwdSpeed > 1.2) {
      fwdSpeed -= spec.brakeDecel * dt;
    } else {
      fwdSpeed -= spec.accel * 0.65 * dt;
    }
  } else {
    fwdSpeed *= Math.exp(-spec.drag * dt);
  }

  if (input.brake) {
    fwdSpeed *= Math.exp(-7.5 * dt);
  }

  fwdSpeed = Math.max(-spec.reverseSpeed, Math.min(effectiveMaxSpeed, fwdSpeed));

  // Steering (speed-dependent Ackermann curve + handbrake drift slip)
  let steerInput = 0;
  if (input.left) steerInput += 1;
  if (input.right) steerInput -= 1;

  const targetSteer = steerInput * 0.65;
  vehicle.steerAngle += (targetSteer - vehicle.steerAngle) * Math.min(1, 10 * dt);

  const absSpeed = Math.abs(fwdSpeed);
  if (absSpeed > 0.35 && Math.abs(steerInput) > 0.01) {
    const speedFactor = Math.min(1, absSpeed / 6.5);
    const reverseSign = fwdSpeed >= 0 ? 1 : -1;
    const handbrakeBonus = input.brake ? 1.35 : 1.0;
    vehicle.yaw = normalizeAngle(
      vehicle.yaw + steerInput * spec.turnRate * speedFactor * reverseSign * handbrakeBonus * dt,
    );
  }

  // Recompute forward/right vectors after yaw update for realistic lateral tire grip
  const newFwdX = -Math.sin(vehicle.yaw);
  const newFwdZ = -Math.cos(vehicle.yaw);
  const newRightX = Math.cos(vehicle.yaw);
  const newRightZ = -Math.sin(vehicle.yaw);

  // Lateral grip damping (lower during handbrake for crisp drift!)
  const grip = input.brake ? spec.driftGrip * 0.32 : spec.driftGrip;
  latSpeed *= Math.exp(-grip * dt);

  vehicle.vx = newFwdX * fwdSpeed + newRightX * latSpeed;
  vehicle.vz = newFwdZ * fwdSpeed + newRightZ * latSpeed;
  vehicle.speed = Math.hypot(vehicle.vx, vehicle.vz);

  // Suspension body roll & pitch based on lateral force and acceleration
  const maxRoll = vehicle.kind === 'bike' ? 0.36 : 0.24;
  const targetRoll = Math.max(
    -maxRoll,
    Math.min(maxRoll, -steerInput * (absSpeed / spec.maxSpeed) * spec.leanFactor),
  );
  const targetPitch = input.forward ? -0.04 : input.brake || input.backward ? 0.05 : 0;
  vehicle.roll += (targetRoll - vehicle.roll) * Math.min(1, 10 * dt);
  vehicle.pitch += (targetPitch - vehicle.pitch) * Math.min(1, 10 * dt);

  // Integrate position + resolve static building colliders
  const nextX = vehicle.x + vehicle.vx * dt;
  const nextZ = vehicle.z + vehicle.vz * dt;
  const resolved = resolveCircleVsAabb(
    nextX,
    nextZ,
    vehicle.vx,
    vehicle.vz,
    spec.radius,
    colliders,
  );

  vehicle.x = resolved.x;
  vehicle.z = resolved.z;
  vehicle.vx = resolved.vx;
  vehicle.vz = resolved.vz;
  vehicle.speed = Math.hypot(vehicle.vx, vehicle.vz);

  if (resolved.impact.hit && resolved.impact.impulseSpeed > 6) {
    const dmg = Math.round((resolved.impact.impulseSpeed - 5) * (1.3 / Math.sqrt(spec.mass)));
    vehicle.hp = Math.max(0, vehicle.hp - dmg);
    vehicle.hitFlash = 0.08;
  }

  return resolved.impact;
}

export function stepAircraftPhysics(
  vehicle: VehicleState,
  input: InputState,
  dt: number,
  colliders: readonly AabbCollider[],
): CollisionImpact {
  const spec = VEHICLE_SPECS[vehicle.kind];
  const isHeli = vehicle.kind === 'helicopter';

  const fwdX = -Math.sin(vehicle.yaw);
  const fwdZ = -Math.cos(vehicle.yaw);
  const rightX = Math.cos(vehicle.yaw);
  const rightZ = -Math.sin(vehicle.yaw);

  let fwdSpeed = vehicle.vx * fwdX + vehicle.vz * fwdZ;
  let latSpeed = vehicle.vx * rightX + vehicle.vz * rightZ;

  const boosting = input.boost && vehicle.nitro > 1 && input.forward;
  const effectiveMaxSpeed = boosting ? spec.maxSpeed * 1.3 : spec.maxSpeed;
  const effectiveAccel = boosting ? spec.accel * 1.55 : spec.accel;
  if (boosting) {
    vehicle.nitro = Math.max(0, vehicle.nitro - 22 * dt);
  } else {
    vehicle.nitro = Math.min(100, vehicle.nitro + 9 * dt);
  }

  // Horizontal thrust
  if (input.forward) {
    fwdSpeed += effectiveAccel * dt;
  } else if (input.backward) {
    if (isHeli) {
      fwdSpeed -= spec.accel * 0.75 * dt;
    } else if (vehicle.y > 0.2) {
      // Airborne plane throttles down gently without reversing midair
      fwdSpeed = Math.max(10, fwdSpeed - spec.brakeDecel * 0.5 * dt);
    } else {
      fwdSpeed -= spec.brakeDecel * dt;
    }
  } else {
    const dragRate = vehicle.y > 0.2 && !isHeli ? 0.25 : spec.drag;
    fwdSpeed *= Math.exp(-dragRate * dt);
  }

  fwdSpeed = Math.max(isHeli ? -spec.reverseSpeed : -6, Math.min(effectiveMaxSpeed, fwdSpeed));

  let steerInput = 0;
  if (input.left) steerInput += 1;
  if (input.right) steerInput -= 1;

  // Helicopters can yaw in hover; planes turn smoothly once rolling/flying
  const canSteer = isHeli ? vehicle.y > 0.2 || Math.abs(fwdSpeed) > 0.5 : Math.abs(fwdSpeed) > 1.2;
  if (canSteer && Math.abs(steerInput) > 0.01) {
    const turnScale = isHeli ? 1 : Math.min(1, Math.abs(fwdSpeed) / 10);
    vehicle.yaw = normalizeAngle(vehicle.yaw + steerInput * spec.turnRate * turnScale * dt);
  }

  const newFwdX = -Math.sin(vehicle.yaw);
  const newFwdZ = -Math.cos(vehicle.yaw);
  const newRightX = Math.cos(vehicle.yaw);
  const newRightZ = -Math.sin(vehicle.yaw);

  latSpeed *= Math.exp(-spec.driftGrip * dt);
  vehicle.vx = newFwdX * fwdSpeed + newRightX * latSpeed;
  vehicle.vz = newFwdZ * fwdSpeed + newRightZ * latSpeed;
  vehicle.speed = Math.hypot(vehicle.vx, vehicle.vz);

  // Vertical 3D flight lift & altitude
  const ascend = Boolean(input.ascend);
  const descend = Boolean(input.descend);
  let targetPitch = 0;
  let targetRoll = 0;

  if (isHeli) {
    if (ascend) {
      vehicle.vy = Math.min(13, vehicle.vy + 22 * dt);
    } else if (descend) {
      vehicle.vy = Math.max(-12, vehicle.vy - 20 * dt);
    } else if (vehicle.y > 0.05) {
      vehicle.vy *= Math.exp(-5.5 * dt);
    } else {
      vehicle.vy = 0;
    }
    targetPitch = input.forward ? -0.22 : input.backward ? 0.16 : 0;
    targetRoll =
      vehicle.y > 0.2 || Math.abs(fwdSpeed) > 1
        ? THREE_CLAMP(-steerInput * spec.leanFactor, -0.32, 0.32)
        : 0;
  } else {
    // Fixed-wing airplane takeoff, climb, dive & stall glide
    const takeoffSpeed = 14;
    if (fwdSpeed >= takeoffSpeed) {
      if (ascend) {
        vehicle.vy = Math.min(14, vehicle.vy + 18 * dt);
        targetPitch = 0.26;
      } else if (descend && vehicle.y > 0.1) {
        vehicle.vy = Math.max(-14, vehicle.vy - 18 * dt);
        targetPitch = -0.24;
      } else if (vehicle.y > 0.1) {
        vehicle.vy *= Math.exp(-3.5 * dt);
        targetPitch = 0.04;
      } else {
        // Gentle automatic rotation lift if fast enough on runway
        if (fwdSpeed >= 24) {
          vehicle.vy = Math.min(8, vehicle.vy + 10 * dt);
          targetPitch = 0.16;
        } else {
          vehicle.vy = 0;
        }
      }
    } else if (vehicle.y > 0.05) {
      // Below takeoff speed in air -> glide downward
      vehicle.vy = Math.max(-12, vehicle.vy - 9.5 * dt);
      targetPitch = -0.14;
    } else {
      vehicle.vy = 0;
    }

    targetRoll =
      vehicle.y > 0.25
        ? THREE_CLAMP(-steerInput * spec.leanFactor, -0.48, 0.48)
        : -steerInput * 0.08;
  }

  vehicle.y += vehicle.vy * dt;
  if (vehicle.y <= 0) {
    vehicle.y = 0;
    vehicle.vy = 0;
  } else if (vehicle.y > 75) {
    vehicle.y = 75;
    if (vehicle.vy > 0) vehicle.vy = 0;
  }

  vehicle.roll += (targetRoll - vehicle.roll) * Math.min(1, 7 * dt);
  vehicle.pitch += (targetPitch - vehicle.pitch) * Math.min(1, 7 * dt);

  // Only collide with buildings whose height reaches the aircraft altitude
  const heightColliders = colliders.filter((c) => vehicle.y < c.height + 0.4);
  const resolved = resolveCircleVsAabb(
    vehicle.x + vehicle.vx * dt,
    vehicle.z + vehicle.vz * dt,
    vehicle.vx,
    vehicle.vz,
    spec.radius,
    heightColliders,
    WORLD_HALF_EXTENT + 30, // Allow wide aerial flyovers near foothills
  );

  vehicle.x = resolved.x;
  vehicle.z = resolved.z;
  vehicle.vx = resolved.vx;
  vehicle.vz = resolved.vz;
  vehicle.speed = Math.hypot(vehicle.vx, vehicle.vz);

  if (resolved.impact.hit && resolved.impact.impulseSpeed > 7) {
    const dmg = Math.round((resolved.impact.impulseSpeed - 6) * 1.1);
    vehicle.hp = Math.max(0, vehicle.hp - dmg);
    vehicle.hitFlash = 0.08;
  }

  return resolved.impact;
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function resolveVehicleVsVehicle(a: VehicleState, b: VehicleState): number {
  const specA = VEHICLE_SPECS[a.kind];
  const specB = VEHICLE_SPECS[b.kind];
  const minDist = specA.radius + specB.radius;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist || distSq < 1e-6) {
    return 0;
  }

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDist - dist;

  const totalMass = specA.mass + specB.mass;
  const ratioA = specB.mass / totalMass;
  const ratioB = specA.mass / totalMass;

  a.x -= nx * overlap * ratioA;
  a.z -= nz * overlap * ratioA;
  b.x += nx * overlap * ratioB;
  b.z += nz * overlap * ratioB;

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const velAlongNormal = rvx * nx + rvz * nz;

  if (velAlongNormal > 0) return 0;

  const restitution = 0.45;
  const j = (-(1 + restitution) * velAlongNormal) / (1 / specA.mass + 1 / specB.mass);

  a.vx -= (j / specA.mass) * nx;
  a.vz -= (j / specA.mass) * nz;
  b.vx += (j / specB.mass) * nx;
  b.vz += (j / specB.mass) * nz;

  const impactSpeed = Math.abs(velAlongNormal);
  if (impactSpeed > 5.5) {
    a.hp = Math.max(0, a.hp - Math.round((impactSpeed - 4) * ratioA * 2.2));
    b.hp = Math.max(0, b.hp - Math.round((impactSpeed - 4) * ratioB * 2.2));
    a.hitFlash = 0.07;
    b.hitFlash = 0.07;
  }
  return impactSpeed;
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
