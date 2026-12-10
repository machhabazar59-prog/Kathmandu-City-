import * as THREE from 'three';
import type { VehicleKind } from './types';
import type { WorldTextures } from './textures';

export interface VehicleVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  sirenBar?: THREE.Mesh;
  riderMesh?: THREE.Group;
  propellerMesh?: THREE.Group;
  tailRotorMesh?: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
}

export interface CharacterVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  headGroup: THREE.Group;
  gunMesh: THREE.Group;
  knifeMesh: THREE.Group;
  muzzleFlashMesh: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
}

function addContactShadow(
  parent: THREE.Group,
  shadowMap: THREE.Texture,
  w: number,
  d: number,
): void {
  const geo = new THREE.PlaneGeometry(w, d);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.06;
  parent.add(mesh);
}

function makeDetailedWheel(radius: number, width: number): THREE.Mesh {
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.88,
    metalness: 0.08,
  });
  const wheel = new THREE.Mesh(wheelGeo, tireMat);
  wheel.castShadow = true;

  // Alloy / steel rim with lug hub
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.025, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.25,
    metalness: 0.85,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.045, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x3f3f46,
    roughness: 0.4,
    metalness: 0.7,
  });
  wheel.add(new THREE.Mesh(hubGeo, hubMat));

  return wheel;
}

export function createVehicleMesh(
  kind: VehicleKind,
  textures: WorldTextures,
  customColor?: number,
): VehicleVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  if (kind === 'helicopter') {
    addContactShadow(root, textures.contactShadowMap, 4.6, 7.6);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: customColor ?? 0xdc2626,
      roughness: 0.26,
      metalness: 0.38,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.36,
      metalness: 0.16,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.44,
      metalness: 0.72,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.9,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.55,
      transparent: true,
      opacity: 0.72,
    });
    const beaconRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
    });
    const searchLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.7,
    });

    // 1. Tubular Landing Skids flush at y = 0
    for (const sx of [-1.08, 1.08]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.6, 10), darkMetalMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.055, 0.1);
      skid.castShadow = true;
      bodyGroup.add(skid);

      const skidTip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 8), darkMetalMat);
      skidTip.rotation.x = Math.PI / 4;
      skidTip.position.set(sx, 0.16, -1.78);
      bodyGroup.add(skidTip);

      for (const sz of [-0.8, 0.85]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.82, 8), darkMetalMat);
        strut.position.set(sx * 0.82, 0.42, sz);
        strut.rotation.z = sx > 0 ? 0.38 : -0.38;
        bodyGroup.add(strut);
      }
    }

    // 2. Sculpted Fuselage Cabin + Nose Canopy + Cream Rescue Livery
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.32, 3.15), bodyMat);
    hull.position.set(0, 1.34, 0.05);
    hull.castShadow = true;
    bodyGroup.add(hull);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 3.18), creamMat);
    stripe.position.set(0, 1.18, 0.05);
    bodyGroup.add(stripe);

    const noseLower = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), bodyMat);
    noseLower.scale.set(0.95, 0.65, 1.25);
    noseLower.position.set(0, 1.08, -1.48);
    noseLower.castShadow = true;
    bodyGroup.add(noseLower);

    const canopyGlass = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 12), glassMat);
    canopyGlass.scale.set(0.94, 0.8, 1.22);
    canopyGlass.position.set(0, 1.48, -1.42);
    bodyGroup.add(canopyGlass);

    for (const wx of [-0.9, 0.9]) {
      const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.35), glassMat);
      sideWindow.position.set(wx, 1.54, -0.15);
      bodyGroup.add(sideWindow);
    }

    // 3. Top Twin-Turbine Cowling & Exhausts
    const cowling = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.48, 2.2), bodyMat);
    cowling.position.set(0, 2.2, 0.28);
    cowling.castShadow = true;
    bodyGroup.add(cowling);

    for (const ex of [-0.36, 0.36]) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 10), darkMetalMat);
      exhaust.rotation.x = Math.PI / 2 - 0.15;
      exhaust.position.set(ex, 2.22, 1.45);
      bodyGroup.add(exhaust);
    }

    // 4. Tail Boom + Horizontal Stabilizer + Vertical Tail Fin
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 3.4, 12), bodyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 1.62, 3.1);
    tailBoom.castShadow = true;
    bodyGroup.add(tailBoom);

    const tailStabilizer = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.46), creamMat);
    tailStabilizer.position.set(0, 1.66, 4.1);
    bodyGroup.add(tailStabilizer);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.65), bodyMat);
    tailFin.position.set(0, 2.18, 4.65);
    tailFin.rotation.x = -0.35;
    bodyGroup.add(tailFin);

    const tailBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), beaconRedMat);
    tailBeacon.position.set(0, 2.75, 4.82);
    const searchLight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), searchLightMat);
    searchLight.position.set(0, 0.72, -2.05);
    bodyGroup.add(tailBeacon, searchLight);

    // 5. Spinning 4-Blade Main Rotor
    const propellerMesh = new THREE.Group();
    propellerMesh.position.set(0, 2.66, -0.05);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.42, 10), chromeMat);
    mast.position.y = -0.18;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), darkMetalMat);
    propellerMesh.add(mast, hub);
    for (let b = 0; b < 4; b++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.y = (b * Math.PI) / 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.035, 0.24), darkMetalMat);
      blade.position.x = 1.92;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.038, 0.245), creamMat);
      tip.position.x = 3.68;
      bladePivot.add(blade, tip);
      propellerMesh.add(bladePivot);
    }
    bodyGroup.add(propellerMesh);

    // 6. Spinning Tail Rotor
    const tailRotorMesh = new THREE.Group();
    tailRotorMesh.position.set(0.18, 2.15, 4.72);
    const tHub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 10), chromeMat);
    tHub.rotation.z = Math.PI / 2;
    tailRotorMesh.add(tHub);
    for (let b = 0; b < 2; b++) {
      const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.05, 0.11), creamMat);
      tBlade.rotation.x = b * (Math.PI / 2);
      tailRotorMesh.add(tBlade);
    }
    bodyGroup.add(tailRotorMesh);

    // 7. Seated Helicopter Pilot (visible inside canopy when boarded)
    const riderMesh = new THREE.Group();
    const pHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), creamMat);
    pHelmet.position.set(-0.34, 1.66, -1.05);
    const pVisor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.12), darkMetalMat);
    pVisor.position.set(-0.34, 1.66, -1.18);
    const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.24), darkMetalMat);
    pTorso.position.set(-0.34, 1.32, -1.02);
    riderMesh.add(pHelmet, pVisor, pTorso);
    riderMesh.visible = false;
    bodyGroup.add(riderMesh);

    return { root, bodyGroup, wheels, frontSteerPivots, riderMesh, propellerMesh, tailRotorMesh, bodyMat };
  }

  if (kind === 'plane') {
    addContactShadow(root, textures.contactShadowMap, 7.8, 6.8);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: customColor ?? 0xf8fafc,
      roughness: 0.28,
      metalness: 0.26,
    });
    const liveryMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.32,
      metalness: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.4,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.72,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.9,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.55,
      transparent: true,
      opacity: 0.76,
    });

    // 1. Fuselage Hull + Tapered Nose + Tail Cone + Livery Stripe
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.38, 4.4), bodyMat);
    fuselage.position.set(0, 1.36, -0.1);
    fuselage.castShadow = true;
    bodyGroup.add(fuselage);

    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(1.61, 0.22, 4.45), liveryMat);
    sideStripe.position.set(0, 1.18, -0.1);
    bodyGroup.add(sideStripe);

    const noseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.45, 1.35, 14), bodyMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.set(0, 1.24, -2.9);
    noseCone.castShadow = true;
    bodyGroup.add(noseCone);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), liveryMat);
    noseTip.position.set(0, 1.24, -3.55);
    bodyGroup.add(noseTip);

    const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.86, 2.0, 14), bodyMat);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.set(0, 1.46, 3.05);
    tailCone.castShadow = true;
    bodyGroup.add(tailCone);

    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 0.95), glassMat);
    cockpitGlass.position.set(0, 1.72, -2.02);
    cockpitGlass.rotation.x = 0.35;
    bodyGroup.add(cockpitGlass);

    for (let wi = 0; wi < 4; wi++) {
      for (const wx of [-0.8, 0.8]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.44), glassMat);
        win.position.set(wx, 1.54, -0.9 + wi * 0.72);
        bodyGroup.add(win);
      }
    }

    // 2. High-Mounted Main Wing + Struts + Wingtip Navigation Lights
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.16, 1.55), bodyMat);
    mainWing.position.set(0, 2.08, -0.35);
    mainWing.castShadow = true;
    bodyGroup.add(mainWing);

    const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(9.22, 0.17, 0.24), liveryMat);
    wingStripe.position.set(0, 2.08, 0.28);
    bodyGroup.add(wingStripe);

    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.95, 8), darkMetalMat);
      strut.position.set(sx * 1.48, 1.45, -0.35);
      strut.rotation.z = sx * -0.78;
      bodyGroup.add(strut);

      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        new THREE.MeshStandardMaterial({
          color: sx < 0 ? 0xef4444 : 0x22c55e,
          emissive: sx < 0 ? 0xef4444 : 0x22c55e,
          emissiveIntensity: 1.8,
        }),
      );
      navLight.position.set(sx * 4.62, 2.1, -0.35);
      bodyGroup.add(navLight);
    }

    // 3. Tailplane + Swept Vertical Stabilizer
    const horizTail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.11, 0.85), bodyMat);
    horizTail.position.set(0, 1.72, 3.62);
    bodyGroup.add(horizTail);

    const vertFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 1.15), liveryMat);
    vertFin.position.set(0, 2.48, 3.45);
    vertFin.rotation.x = -0.22;
    vertFin.castShadow = true;
    bodyGroup.add(vertFin);

    const finEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.45), goldMat);
    finEmblem.position.set(0, 2.55, 3.5);
    finEmblem.rotation.x = -0.22;
    bodyGroup.add(finEmblem);

    // 4. Twin Turboprop Engine Nacelles & Spinning Propellers
    const propellerMesh = new THREE.Group();
    for (const ex of [-1.85, 1.85]) {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.45, 12), liveryMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(ex, 1.94, -0.82);
      nacelle.castShadow = true;
      bodyGroup.add(nacelle);

      const propGroup = new THREE.Group();
      propGroup.position.set(ex, 1.94, -1.62);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 12), chromeMat);
      spinner.rotation.x = -Math.PI / 2;
      propGroup.add(spinner);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.38, 0.035), darkMetalMat);
        blade.rotation.z = (b * Math.PI) / 3;
        propGroup.add(blade);
      }
      propellerMesh.add(propGroup);
    }
    bodyGroup.add(propellerMesh);

    // 5. Tricycle Landing Gear flush at y = 0
    const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 8), chromeMat);
    noseStrut.position.set(0, 0.54, -2.55);
    bodyGroup.add(noseStrut);
    const wNose = makeDetailedWheel(0.24, 0.16);
    wNose.position.set(0, 0.24, -2.55);
    wheels.push(wNose);
    bodyGroup.add(wNose);

    for (const wx of [-1.18, 1.18]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 8), chromeMat);
      strut.position.set(wx * 0.85, 0.56, 0.25);
      strut.rotation.z = wx > 0 ? -0.35 : 0.35;
      bodyGroup.add(strut);
      const wMain = makeDetailedWheel(0.3, 0.22);
      wMain.position.set(wx, 0.3, 0.25);
      wheels.push(wMain);
      bodyGroup.add(wMain);
    }

    // 6. Seated Pilot visible inside cockpit when boarded
    const riderMesh = new THREE.Group();
    const pHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), goldMat);
    pHelmet.position.set(-0.3, 1.78, -1.72);
    const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.22), darkMetalMat);
    pTorso.position.set(-0.3, 1.48, -1.7);
    riderMesh.add(pHelmet, pTorso);
    riderMesh.visible = false;
    bodyGroup.add(riderMesh);

    return { root, bodyGroup, wheels, frontSteerPivots, riderMesh, propellerMesh, bodyMat };
  }

  if (kind === 'bike') {
    addContactShadow(root, textures.contactShadowMap, 1.35, 2.95);

    const bikeFrameGroup = new THREE.Group();
    bikeFrameGroup.scale.setScalar(1.18);
    bodyGroup.add(bikeFrameGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: customColor ?? 0xdc2626,
      roughness: 0.25,
      metalness: 0.45,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.5,
      metalness: 0.68,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.92,
    });
    const engineMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      roughness: 0.42,
      metalness: 0.78,
    });
    const seatMat = new THREE.MeshStandardMaterial({
      color: 0x271911,
      roughness: 0.78,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.35,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.6,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.1,
    });

    // 1. Central Steel Frame + Engine Block with Cylinder Cooling Fins
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 1.18), frameMat);
    spine.position.set(0, 0.62, 0.05);
    spine.castShadow = true;
    bikeFrameGroup.add(spine);

    const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 12), engineMat);
    crankcase.rotation.z = Math.PI / 2;
    crankcase.position.set(0, 0.44, -0.05);
    bikeFrameGroup.add(crankcase);

    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.22), engineMat);
      fin.position.set(0, 0.54 + i * 0.045, -0.14);
      bikeFrameGroup.add(fin);
    }

    // Foot pegs & side kickstand
    for (const fx of [-0.22, 0.22]) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), chromeMat);
      peg.rotation.z = Math.PI / 2;
      peg.position.set(fx, 0.36, 0.06);
      bikeFrameGroup.add(peg);
    }

    // 2. Sculpted Teardrop Fuel Tank + Racing Stripe + Chrome Cap
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), bodyMat);
    tank.scale.set(0.76, 0.68, 1.35);
    tank.position.set(0, 0.82, -0.22);
    tank.castShadow = true;
    bikeFrameGroup.add(tank);

    const tankStripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.52), stripeMat);
    tankStripe.position.set(0, 0.96, -0.22);
    bikeFrameGroup.add(tankStripe);

    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), chromeMat);
    fuelCap.position.set(0, 0.98, -0.28);
    bikeFrameGroup.add(fuelCap);

    // 3. Quilted Saddle Seat + Side Tool Covers + Rear Shock Springs
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.68), seatMat);
    seat.position.set(0, 0.77, 0.3);
    seat.rotation.x = 0.05;
    seat.castShadow = true;
    bikeFrameGroup.add(seat);

    for (const sx of [-0.14, 0.14]) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.34), bodyMat);
      sidePanel.position.set(sx, 0.62, 0.22);
      bikeFrameGroup.add(sidePanel);

      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), chromeMat);
      shock.position.set(sx, 0.54, 0.55);
      shock.rotation.x = -0.38;
      bikeFrameGroup.add(shock);
    }

    // 4. Rear Mudguard Fender, Taillight, License Plate & Upswept Chrome Exhaust
    const rearFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.18, 12, 1, false, -Math.PI * 0.1, Math.PI * 0.75),
      frameMat,
    );
    rearFender.rotation.z = Math.PI / 2;
    rearFender.position.set(0, 0.38, 0.68);
    bikeFrameGroup.add(rearFender);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.06), tailMat);
    taillight.position.set(0, 0.69, 0.88);
    bikeFrameGroup.add(taillight);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.03), stripeMat);
    plate.position.set(0, 0.57, 0.94);
    plate.rotation.x = 0.22;
    bikeFrameGroup.add(plate);

    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.84, 10), chromeMat);
    exhaustPipe.rotation.x = Math.PI / 2 - 0.16;
    exhaustPipe.position.set(0.18, 0.42, 0.42);
    bikeFrameGroup.add(exhaustPipe);

    // 5. Front Steering Fork Pivot (Wheel + Brake Disc + Fender + Headlamp + Handlebars + Mirrors)
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.34, -0.72);

    const wFront = makeDetailedWheel(0.34, 0.13);
    frontPivot.add(wFront);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), chromeMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = -0.08;
    frontPivot.add(disc);

    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.15, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.85),
      bodyMat,
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.y = 0.03;
    frontPivot.add(frontFender);

    for (const fx of [-0.1, 0.1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.64, 8), chromeMat);
      fork.position.set(fx, 0.32, 0.06);
      fork.rotation.x = 0.26;
      frontPivot.add(fork);
    }

    const headHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 12), chromeMat);
    headHousing.rotation.x = Math.PI / 2;
    headHousing.position.set(0, 0.54, -0.05);
    frontPivot.add(headHousing);

    const headLens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12), lightMat);
    headLens.rotation.x = Math.PI / 2;
    headLens.position.set(0, 0.54, -0.11);
    frontPivot.add(headLens);

    const gaugePod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), frameMat);
    gaugePod.position.set(0, 0.66, 0.04);
    gaugePod.rotation.x = 0.5;
    frontPivot.add(gaugePod);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.66, 0.12);
    frontPivot.add(handlebar);

    for (const gx of [-0.31, 0.31]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8), frameMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(gx, 0.66, 0.12);
      frontPivot.add(grip);

      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), chromeMat);
      stalk.position.set(gx * 0.78, 0.72, 0.11);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.025), frameMat);
      mir.position.set(gx * 0.88, 0.79, 0.11);
      frontPivot.add(stalk, mir);
    }

    bikeFrameGroup.add(frontPivot);
    frontSteerPivots.push(frontPivot);
    wheels.push(wFront);

    // Rear Wheel + Brake Drum
    const wRear = makeDetailedWheel(0.34, 0.16);
    wRear.position.set(0, 0.34, 0.68);
    wheels.push(wRear);
    bikeFrameGroup.add(wRear);

    // 6. Seated Rider Mesh scaled proportionally to street humans
    const riderMesh = new THREE.Group();
    riderMesh.scale.setScalar(0.92);
    riderMesh.position.set(0, 0.09, 0.04);
    const rSkin = new THREE.MeshStandardMaterial({ color: 0xc98f63, roughness: 0.56 });
    const rJacket = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.5 });
    const rPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.84 });
    const rHair = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.85 });

    const rTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.48, 12), rJacket);
    rTorso.scale.set(1.12, 1, 0.72);
    rTorso.position.set(0, 1.06, 0.24);
    rTorso.rotation.x = -0.26;
    rTorso.castShadow = true;

    const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), rSkin);
    rHead.position.set(0, 1.38, 0.15);
    const rHairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      rHair,
    );
    rHairCap.position.set(0, 1.4, 0.17);
    rHairCap.rotation.x = 0.25;

    for (const sx of [-1, 1]) {
      const rThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.36, 10), rPants);
      rThigh.position.set(sx * 0.15, 0.72, 0.1);
      rThigh.rotation.x = 1.05;
      rThigh.rotation.z = sx * -0.18;

      const rShin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.36, 10), rPants);
      rShin.position.set(sx * 0.2, 0.5, 0.02);
      rShin.rotation.x = -0.15;

      const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.44, 10), rJacket);
      rArm.position.set(sx * 0.23, 1.05, -0.12);
      rArm.rotation.x = 1.15;
      rArm.rotation.z = sx * 0.12;

      riderMesh.add(rThigh, rShin, rArm);
    }
    riderMesh.add(rTorso, rHead, rHairCap);
    riderMesh.visible = false;
    bodyGroup.add(riderMesh);

    return { root, bodyGroup, wheels, frontSteerPivots, riderMesh, bodyMat };
  }

  if (kind === 'autorickshaw') {
    addContactShadow(root, textures.contactShadowMap, 2.5, 3.5);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: customColor ?? 0xf4b41a,
      roughness: 0.3,
      metalness: 0.35,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x17633b,
      roughness: 0.78,
      metalness: 0.05,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.45,
      metalness: 0.65,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.88,
    });
    const seatMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.82,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.58,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.8,
      roughness: 0.3,
    });

    // 1. Extruded curved chassis profile (sloped front apron + rear passenger tub)
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.72, 1.52), bodyMat);
    tub.position.set(0, 0.64, 0.35);
    tub.castShadow = true;
    bodyGroup.add(tub);

    // Side passenger cutouts / cushioned bench inside
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 0.68), seatMat);
    bench.position.set(0, 0.72, 0.55);
    bodyGroup.add(bench);

    const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.44), seatMat);
    driverSeat.position.set(0, 0.7, -0.25);
    bodyGroup.add(driverSeat);

    // 2. Curved front cowl + sloped nose fairing
    const cowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.56, 0.82, 14, 1, false, -Math.PI * 0.5, Math.PI),
      bodyMat,
    );
    cowl.position.set(0, 0.66, -0.78);
    cowl.castShadow = true;
    bodyGroup.add(cowl);

    // Front chrome bumper guard + handlebar stem
    const frontGuard = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 8, 16, Math.PI), chromeMat);
    frontGuard.rotation.x = Math.PI / 2;
    frontGuard.rotation.z = Math.PI;
    frontGuard.position.set(0, 0.38, -0.98);
    bodyGroup.add(frontGuard);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.04, -0.66);
    bodyGroup.add(handlebar);

    // 3. Windshield with black rubber bezel & twin side mirrors
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.64, 0.07), trimMat);
    bezel.position.set(0, 1.28, -0.75);
    bezel.rotation.x = 0.2;
    bodyGroup.add(bezel);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.52, 0.085), glassMat);
    glass.position.set(0, 1.28, -0.75);
    glass.rotation.x = 0.2;
    bodyGroup.add(glass);

    for (const mx of [-0.56, 0.56]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.04), trimMat);
      mirror.position.set(mx, 1.28, -0.74);
      bodyGroup.add(mirror);
    }

    // 4. Rounded arched canvas canopy + tubular frame + striped valance
    const canopyArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.78, 2.02, 14, 1, false, -Math.PI * 0.5, Math.PI),
      canopyMat,
    );
    canopyArch.rotation.x = Math.PI / 2;
    canopyArch.scale.set(1, 1, 0.35);
    canopyArch.position.set(0, 1.62, 0.14);
    canopyArch.castShadow = true;
    bodyGroup.add(canopyArch);

    const canopySides = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 2.04), canopyMat);
    canopySides.position.set(0, 1.61, 0.14);
    bodyGroup.add(canopySides);

    const backCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 0.08), canopyMat);
    backCurtain.position.set(0, 1.26, 1.08);
    bodyGroup.add(backCurtain);

    // Rear window cutout on canvas + canvas seam trim + rear bumper + license plate
    const backWindow = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.3, 0.1), glassMat);
    backWindow.position.set(0, 1.32, 1.08);
    bodyGroup.add(backWindow);

    const valance = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.12), trimMat);
    valance.position.set(0, 0.99, 1.08);
    bodyGroup.add(valance);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.1), chromeMat);
    rearBumper.position.set(0, 0.3, 1.13);
    bodyGroup.add(rearBumper);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.04), trimMat);
    plate.position.set(0, 0.48, 1.12);
    bodyGroup.add(plate);

    for (const px of [-0.68, 0.68]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.76, 8), trimMat);
      post.position.set(px, 1.26, -0.4);
      bodyGroup.add(post);
      const rearPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.76, 8), trimMat);
      rearPost.position.set(px, 1.26, 1.04);
      bodyGroup.add(rearPost);
    }

    // 5. Rear wheel arch fenders + exhaust + tail lamps + turn indicators + cockpit meter & wiper
    for (const sx of [-0.72, 0.72]) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.68), trimMat);
      arch.position.set(sx, 0.42, 0.72);
      bodyGroup.add(arch);

      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.04), trimMat);
      mudflap.position.set(sx * 0.94, 0.22, 1.06);
      bodyGroup.add(mudflap);

      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), chromeMat);
      grab.position.set(sx * 0.98, 1.15, 0.35);
      bodyGroup.add(grab);
    }

    // Cockpit fare meter box + windshield wiper
    const fareMeter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), trimMat);
    fareMeter.position.set(0.26, 1.02, -0.58);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.02), trimMat);
    wiper.position.set(0.05, 1.24, -0.8);
    wiper.rotation.z = -0.52;
    bodyGroup.add(fareMeter, wiper);

    // Chrome headlamp housing + bezel ring
    const headlampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.14, 14), chromeMat);
    headlampHousing.rotation.x = Math.PI / 2;
    headlampHousing.position.set(0, 0.76, -1.22);
    const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 12), lightMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.76, -1.27);
    bodyGroup.add(headlampHousing, headlamp);

    // Roof canvas rib bars + yellow Kathmandu taxi roof band
    for (const rz of [-0.45, 0.2, 0.85]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.06), trimMat);
      rib.position.set(0, 1.72, rz);
      bodyGroup.add(rib);
    }
    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 2.04), bodyMat);
    roofBand.position.set(0, 1.54, 0.14);
    bodyGroup.add(roofBand);

    for (const tx of [-0.52, 0.52]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.06), tailMat);
      tail.position.set(tx, 0.55, 1.13);
      const revLamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.06), amberMat);
      revLamp.position.set(tx * 0.65, 0.55, 1.13);
      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), amberMat);
      blinker.position.set(tx * 1.18, 0.78, -0.98);
      bodyGroup.add(tail, revLamp, blinker);
    }

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.38, 0.25, 1.12);
    bodyGroup.add(exhaust);

    // 6. 3 Wheels (front wheel inside steering fork pivot)
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0.28, -1.08);
    const fender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      bodyMat,
    );
    fender.rotation.z = Math.PI / 2;
    fender.position.y = 0.08;
    frontPivot.add(fender);

    const wFront = makeDetailedWheel(0.28, 0.18);
    frontPivot.add(wFront);
    root.add(frontPivot);
    frontSteerPivots.push(frontPivot);
    wheels.push(wFront);

    const wRL = makeDetailedWheel(0.3, 0.22);
    wRL.position.set(-0.68, 0.3, 0.72);
    const wRR = makeDetailedWheel(0.3, 0.22);
    wRR.position.set(0.68, 0.3, 0.72);
    wheels.push(wRL, wRR);
    root.add(wRL, wRR);

    root.scale.setScalar(1.18);
    return { root, bodyGroup, wheels, frontSteerPivots, bodyMat };
  }

  if (kind === 'classic_bus') {
    addContactShadow(root, textures.contactShadowMap, 3.6, 7.8);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: customColor ?? 0x1b6d3c,
      roughness: 0.38,
      metalness: 0.25,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xf2e4c9,
      roughness: 0.45,
      metalness: 0.1,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.18,
      metalness: 0.9,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.45,
    });
    const sideWinMat = new THREE.MeshStandardMaterial({
      map: textures.busSideWindowMap,
      roughness: 0.14,
      metalness: 0.3,
    });
    const windshieldMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      metalness: 0.45,
    });
    const rackMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.65,
    });
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.85,
    });
    const tarpMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.8,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.5,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
    });

    // 1. Lower hull + cream Sajha waist stripe + decorative Dhaka lower accent
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.3, 6.45), bodyMat);
    lowerHull.position.set(0, 1.12, 0);
    lowerHull.castShadow = true;
    bodyGroup.add(lowerHull);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.41, 0.28, 6.47), creamMat);
    stripe.position.set(0, 1.38, 0);
    bodyGroup.add(stripe);

    // 2. Framed side passenger windows & front split windshield
    const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.92, 6.38), creamMat);
    upperFrame.position.set(0, 2.22, 0);
    bodyGroup.add(upperFrame);

    const sideWins = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.78, 5.9), sideWinMat);
    sideWins.position.set(0, 2.22, 0.1);
    bodyGroup.add(sideWins);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.82, 0.12), windshieldMat);
    frontGlass.position.set(0, 2.18, -3.2);
    bodyGroup.add(frontGlass);

    // Center windshield mullion & twin wiper arms
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.14), darkTrimMat);
    mullion.position.set(0, 2.18, -3.21);
    bodyGroup.add(mullion);
    for (const wx of [-0.55, 0.45]) {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.52, 0.04), darkTrimMat);
      wiper.position.set(wx, 1.98, -3.27);
      wiper.rotation.z = -0.45;
      bodyGroup.add(wiper);
    }

    // 3. Rounded roof cap + Destination board ("RATNA PARK · PATAN") + vents
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.22, 6.36), creamMat);
    roof.position.set(0, 2.78, 0);
    roof.castShadow = true;
    bodyGroup.add(roof);

    const signMat = new THREE.MeshStandardMaterial({
      map: textures.sajhaSignMap,
      emissive: 0x332200,
      emissiveIntensity: 0.4,
      roughness: 0.4,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 0.1), signMat);
    signBoard.position.set(0, 2.66, -3.22);
    bodyGroup.add(signBoard);

    // 4. Tubular roof luggage rack + crossbars + cargo crate + blue tarpaulin bundle + spare tire + rear ladder
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 4.6), rackMat);
    rackBase.position.set(0, 2.94, 0.4);
    bodyGroup.add(rackBase);

    for (const rx of [-1.02, 1.02]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.6, 8), rackMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 3.16, 0.4);
      bodyGroup.add(rail);
    }

    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 1.25), cargoMat);
    crate1.position.set(-0.36, 3.2, 0.95);
    bodyGroup.add(crate1);

    const tarpBundle = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 1.05), tarpMat);
    tarpBundle.position.set(0.15, 3.16, 2.05);
    bodyGroup.add(tarpBundle);

    const spareTire = makeDetailedWheel(0.42, 0.24);
    spareTire.rotation.z = Math.PI / 2;
    spareTire.position.set(0.45, 3.14, -0.65);
    bodyGroup.add(spareTire);

    // Rear climb ladder + rungs + engine louver vents
    for (const lx of [0.68, 0.96]) {
      const ladderRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 8), chromeMat);
      ladderRail.position.set(lx, 1.85, 3.28);
      bodyGroup.add(ladderRail);
    }
    for (let r = 0; r < 6; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), chromeMat);
      rung.rotation.z = Math.PI / 2;
      rung.position.set(0.82, 0.92 + r * 0.36, 3.28);
      bodyGroup.add(rung);
    }
    const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.08), darkTrimMat);
    rearGrille.position.set(-0.22, 1.02, 3.23);
    bodyGroup.add(rearGrille);

    // 5. Front slatted radiator grille, chrome bumpers, side door trim, mudflaps, mirrors & lights
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.46, 0.08), darkTrimMat);
    grille.position.set(0, 0.92, -3.23);
    bodyGroup.add(grille);
    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.04, 0.1), chromeMat);
      slat.position.set(0, 0.78 + s * 0.13, -3.25);
      bodyGroup.add(slat);
    }

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.28, 0.24), chromeMat);
    frontBumper.position.set(0, 0.52, -3.26);
    bodyGroup.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.28, 0.24), chromeMat);
    rearBumper.position.set(0, 0.52, 3.26);
    bodyGroup.add(rearBumper);

    // Boarding passenger door frame on right side & wheel mudflaps
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 0.98), darkTrimMat);
    doorFrame.position.set(1.19, 1.48, -2.05);
    bodyGroup.add(doorFrame);
    for (const [mx, mz] of [
      [-1.12, -1.45],
      [1.12, -1.45],
      [-1.12, 2.55],
      [1.12, 2.55],
    ]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.05), darkTrimMat);
      flap.position.set(mx, 0.32, mz);
      bodyGroup.add(flap);
    }

    for (const mx of [-1.28, 1.28]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), darkTrimMat);
      arm.position.set(mx, 2.25, -3.05);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.14), darkTrimMat);
      mir.position.set(mx + Math.sign(mx) * 0.1, 2.18, -3.05);
      bodyGroup.add(arm, mir);
    }

    for (const hx of [-0.82, 0.82]) {
      const hlRing = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 12), chromeMat);
      hlRing.rotation.x = Math.PI / 2;
      hlRing.position.set(hx, 0.88, -3.23);
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.09, 12), lightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(hx, 0.88, -3.24);
      bodyGroup.add(hlRing, hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailMat);
      tl.position.set(hx, 0.85, 3.24);
      bodyGroup.add(tl);
    }

    // 6. 4 heavy bus wheels (front pair inside steering pivots)
    for (const [wx, wz, isFront, width] of [
      [-1.12, -2.05, true, 0.3],
      [1.12, -2.05, true, 0.3],
      [-1.12, 1.95, false, 0.38],
      [1.12, 1.95, false, 0.38],
    ] as const) {
      const wheel = makeDetailedWheel(0.46, width);
      if (isFront) {
        const piv = new THREE.Group();
        piv.position.set(wx, 0.46, wz);
        piv.add(wheel);
        root.add(piv);
        frontSteerPivots.push(piv);
      } else {
        wheel.position.set(wx, 0.46, wz);
        root.add(wheel);
      }
      wheels.push(wheel);
    }

    root.scale.setScalar(1.12);
    return { root, bodyGroup, wheels, frontSteerPivots, bodyMat };
  }

  // SUV or Nepal Police 4x4
  const isPolice = kind === 'police';
  addContactShadow(root, textures.contactShadowMap, 2.8, 4.7);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: customColor ?? (isPolice ? 0x1f3a60 : 0x8f221b),
    roughness: 0.28,
    metalness: 0.38,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: isPolice ? 0xe6e9ef : 0x262626,
    roughness: 0.28,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.5,
  });
  const bullbarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.82,
  });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 1.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
  });

  // 1. Sculpted body + hood bulge + front radiator grille + side door handles
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.72, 4.1), bodyMat);
  chassis.position.set(0, 0.74, 0);
  chassis.castShadow = true;
  bodyGroup.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 1.35), bodyMat);
  hood.position.set(0, 1.12, -1.28);
  hood.rotation.x = 0.06;
  bodyGroup.add(hood);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.08), bullbarMat);
  grille.position.set(0, 0.84, -2.06);
  bodyGroup.add(grille);

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.9,
  });

  // 2. Cabin + sloped windshield + wipers + side mirrors + door handles + police door livery
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.65, 2.3), cabinMat);
  cabin.position.set(0, 1.42, 0.38);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  const winBand = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 2.1), glassMat);
  winBand.position.set(0, 1.4, 0.38);
  bodyGroup.add(winBand);

  for (const mx of [-0.98, 0.98]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.1), bullbarMat);
    mir.position.set(mx, 1.18, -0.62);
    bodyGroup.add(mir);

    for (const dz of [-0.25, 0.68]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.16), chromeMat);
      handle.position.set(mx, 0.92, dz);
      bodyGroup.add(handle);
    }

    if (isPolice) {
      const doorDecal = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 1.05), cabinMat);
      doorDecal.position.set(mx * 0.99, 0.74, 0.15);
      bodyGroup.add(doorDecal);
    }
  }

  // Wheel arch fender flares
  for (const [fx, fz] of [
    [-0.99, -1.28],
    [0.99, -1.28],
    [-0.99, 1.28],
    [0.99, 1.28],
  ]) {
    const flare = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.78), bullbarMat);
    flare.position.set(fx, 0.66, fz);
    bodyGroup.add(flare);
  }

  // 3. Steel bullbar & push-bar uprights & side running boards
  const bullbar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.36, 0.22), bullbarMat);
  bullbar.position.set(0, 0.62, -2.12);
  bodyGroup.add(bullbar);
  for (const bx of [-0.42, 0.42]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.16), bullbarMat);
    upright.position.set(bx, 0.84, -2.12);
    bodyGroup.add(upright);
  }

  for (const sx of [-1.02, 1.02]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 2.1), bullbarMat);
    step.position.set(sx, 0.38, 0.05);
    bodyGroup.add(step);
  }

  // 4. Spare rear tire + headlights + fog lamps + dual exhausts + tail lights
  const spare = makeDetailedWheel(0.36, 0.22);
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 0.94, 2.12);
  bodyGroup.add(spare);

  for (const hx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), lightMat);
    hl.position.set(hx, 0.84, -2.06);
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), lightMat);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(hx, 0.56, -2.08);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), tailMat);
    tl.position.set(hx, 0.86, 2.06);
    const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8), chromeMat);
    exhaustTip.rotation.x = Math.PI / 2;
    exhaustTip.position.set(hx * 0.8, 0.34, 2.08);
    bodyGroup.add(hl, fog, tl, exhaustTip);
  }

  // 5. Police beacon bar + whip antenna or SUV roof rack rails
  let sirenBar: THREE.Mesh | undefined;
  if (isPolice) {
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    sirenBar = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.28), barMat);
    sirenBar.position.set(0, 1.82, 0.18);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6), bullbarMat);
    antenna.position.set(-0.72, 2.05, 1.25);
    bodyGroup.add(sirenBar, antenna);
  } else {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 1.85), bullbarMat);
    rack.position.set(0, 1.78, 0.38);
    bodyGroup.add(rack);
  }

  // 6. 4 off-road wheels
  for (const [wx, wz, isFront] of [
    [-0.96, -1.28, true],
    [0.96, -1.28, true],
    [-0.96, 1.28, false],
    [0.96, 1.28, false],
  ] as const) {
    const wheel = makeDetailedWheel(0.38, 0.26);
    if (isFront) {
      const piv = new THREE.Group();
      piv.position.set(wx, 0.38, wz);
      piv.add(wheel);
      root.add(piv);
      frontSteerPivots.push(piv);
    } else {
      wheel.position.set(wx, 0.38, wz);
      root.add(wheel);
    }
    wheels.push(wheel);
  }

  root.scale.setScalar(1.18);
  return { root, bodyGroup, wheels, frontSteerPivots, sirenBar, bodyMat };
}

export function createCharacterMesh(
  textures: WorldTextures,
  jacketColor = 0xb45309,
  options: { showTopi?: boolean; showBackpack?: boolean; pantsColor?: number } = {},
): CharacterVisualRig {
  const showTopi = options.showTopi ?? false;
  const showBackpack = options.showBackpack ?? true;

  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadowMap, 1.05, 1.05);

  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(0.82); // Realistic ~1.45m street height compared to full-size Tempo, SUV, and Sajha Bus
  root.add(bodyPivot);

  const torsoMat = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: 0.48,
    metalness: 0.14,
  });
  const innerShirtMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.78,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: options.pantsColor ?? 0x1e293b,
    roughness: 0.86,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x271911,
    roughness: 0.6,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.85,
  });
  const shoeUpperMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.65,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.7,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc98f63,
    roughness: 0.56,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.84,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfafaf9,
    roughness: 0.25,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x1c120c,
    roughness: 0.15,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x9b5a45,
    roughness: 0.65,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.78,
  });
  const topiMat = new THREE.MeshStandardMaterial({
    map: textures.dhakaMap,
    roughness: 0.72,
  });

  // 1. Articulated Pelvis + Belt
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.165, 0.16, 12),
    pantsMat,
  );
  pelvis.scale.set(1.16, 1, 0.78);
  pelvis.position.set(0, 0.86, 0);
  pelvis.castShadow = true;

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.164, 0.045, 12), beltMat);
  belt.scale.set(1.16, 1, 0.8);
  belt.position.set(0, 0.92, 0);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.03), brassMat);
  buckle.position.set(0, 0.92, -0.13);

  // 2. Anatomically Proportioned Legs (Hip -> Thigh -> Knee -> Shin -> Sneaker)
  const makeLeg = (xOffset: number) => {
    const hipGroup = new THREE.Group();
    hipGroup.position.set(xOffset, 0.82, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.072, 0.39, 12),
      pantsMat,
    );
    thigh.position.y = -0.19;
    thigh.castShadow = true;

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.39, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), pantsMat);
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.052, 0.37, 12),
      pantsMat,
    );
    shin.position.y = -0.19;
    shin.castShadow = true;

    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.23), shoeUpperMat);
    shoeUpper.position.set(0, -0.385, -0.04);
    shoeUpper.castShadow = true;

    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.032, 0.255), soleMat);
    shoeSole.position.set(0, -0.415, -0.045);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.045, 0.058), soleMat);
    toeCap.position.set(0, -0.396, -0.145);

    const shoeLace = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.085), soleMat);
    shoeLace.position.set(0, -0.346, -0.068);
    shoeLace.rotation.x = 0.22;

    kneeGroup.add(kneeCap, shin, shoeUpper, shoeSole, toeCap, shoeLace);
    hipGroup.add(thigh, kneeGroup);
    return { hipGroup, kneeGroup };
  };
  const leftLegBuild = makeLeg(-0.105);
  const rightLegBuild = makeLeg(0.105);

  // 3. Sculpted Ribcage / Open Street Bomber Jacket + Inner Shirt + Lapels
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.198, 0.155, 0.5, 14),
    torsoMat,
  );
  torso.scale.set(1.18, 1, 0.72);
  torso.position.set(0, 1.18, 0);
  torso.castShadow = true;

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.43, 0.045), innerShirtMat);
  innerShirt.position.set(0, 1.18, -0.104);

  const jacketCollar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.024, 8, 14), collarMat);
  jacketCollar.rotation.x = Math.PI / 2;
  jacketCollar.position.set(0, 1.432, 0.008);

  for (const lx of [-0.078, 0.078]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.4, 0.04), collarMat);
    lapel.position.set(lx, 1.19, -0.114);
    bodyPivot.add(lapel);
  }

  // Optional Street Backpack with shoulder straps
  if (showBackpack) {
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.39, 0.14), packMat);
    backpack.position.set(0, 1.2, 0.175);
    backpack.castShadow = true;
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.045), collarMat);
    pocket.position.set(0, 1.11, 0.255);
    bodyPivot.add(backpack, pocket);
  }

  // 3b. Smooth flush trapezius slope (never wider than torso top 0.198)
  const shoulderYoke = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.194, 0.075, 14),
    torsoMat,
  );
  shoulderYoke.scale.set(1.16, 1, 0.71);
  shoulderYoke.position.set(0, 1.435, 0);
  shoulderYoke.castShadow = true;

  // 4. Neck & Realistic Sculpted Head (Jawline, Nose, Eyes, Eyebrows, Ears, Smooth Layered Hair)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.064, 0.12, 10), skinMat);
  neck.position.set(0, 1.48, 0);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.615, 0);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), skinMat);
  cranium.scale.set(0.92, 1.05, 0.98);
  cranium.castShadow = true;

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.068, 0.112, 12), skinMat);
  jaw.scale.set(0.95, 1, 0.92);
  jaw.position.set(0, -0.074, -0.014);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), skinMat);
  chin.scale.set(0.95, 0.75, 0.92);
  chin.position.set(0, -0.106, -0.052);

  // Tapered nose bridge & tip
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.017, 0.05, 8), skinMat);
  nose.position.set(0, -0.008, -0.128);
  nose.rotation.x = 0.28;

  // Mouth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.015), lipMat);
  mouth.position.set(0, -0.068, -0.116);

  // Realistic Eyes + Eyebrows + Ears + Sideburns
  for (const side of [-1, 1]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeWhiteMat);
    eyeW.scale.set(1.15, 0.5, 0.5);
    eyeW.position.set(side * 0.043, 0.018, -0.119);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), irisMat);
    iris.position.set(side * 0.043, 0.018, -0.125);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.015), hairMat);
    brow.position.set(side * 0.044, 0.038, -0.122);
    brow.rotation.z = side * -0.04;

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skinMat);
    ear.scale.set(0.42, 1.15, 0.75);
    ear.position.set(side * 0.12, -0.005, 0.006);

    const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.052, 0.026), hairMat);
    sideburn.position.set(side * 0.113, 0.005, -0.032);

    headGroup.add(eyeW, iris, brow, ear, sideburn);
  }

  // Smooth Sculpted Hair (blended crown + natural low-profile front sweep)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.137, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64),
    hairMat,
  );
  hairCrown.scale.set(0.96, 1.02, 1.02);
  hairCrown.position.set(0, 0.016, 0.016);
  hairCrown.rotation.x = 0.28;

  const hairSweep = new THREE.Mesh(new THREE.SphereGeometry(0.096, 14, 10), hairMat);
  hairSweep.scale.set(1.06, 0.36, 0.88);
  hairSweep.position.set(0.008, 0.102, -0.028);
  hairSweep.rotation.x = -0.12;
  hairSweep.rotation.z = -0.06;

  const hairSideWave = new THREE.Mesh(new THREE.SphereGeometry(0.084, 12, 10), hairMat);
  hairSideWave.scale.set(1.04, 0.35, 0.88);
  hairSideWave.position.set(-0.02, 0.092, -0.014);
  hairSideWave.rotation.z = 0.1;

  headGroup.add(cranium, jaw, chin, nose, mouth, hairCrown, hairSweep, hairSideWave);

  if (showTopi) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.14, 0.1, 14), topiMat);
    cap.position.set(0, 0.135, 0.01);
    cap.rotation.x = -0.08;
    headGroup.add(cap);
  }

  // 5. Articulated Arms (Recessed Tailored Shoulder -> Sleeve + Cuff -> Elbow -> Forearm -> Hand)
  const makeArm = (xOffset: number, isRight: boolean) => {
    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(xOffset, 1.36, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), torsoMat);
    shoulderCap.scale.set(0.86, 0.86, 0.88);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.05, 0.245, 12),
      torsoMat,
    );
    upperArm.position.y = -0.122;
    upperArm.castShadow = true;

    const sleeveCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.053, 0.053, 0.036, 12),
      collarMat,
    );
    sleeveCuff.position.y = -0.232;

    const elbowGroup = new THREE.Group();
    elbowGroup.position.set(0, -0.245, 0);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), skinMat);
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.037, 0.225, 10),
      skinMat,
    );
    forearm.position.y = -0.112;
    forearm.castShadow = true;

    const wrist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.043, 0.043, 0.025, 10),
      isRight ? skinMat : brassMat, // Wristwatch on left wrist
    );
    wrist.position.y = -0.215;

    const handPalm = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.08, 0.042), skinMat);
    handPalm.position.set(0, -0.265, -0.005);

    elbowGroup.add(elbowJoint, forearm, wrist, handPalm);
    shoulderGroup.add(shoulderCap, upperArm, sleeveCuff, elbowGroup);
    return { shoulderGroup, elbowGroup };
  };

  const leftArmBuild = makeArm(-0.228, false);
  const rightArmBuild = makeArm(0.228, true);

  // 6. 9mm Street Pistol + Muzzle Flash inside Right Hand
  const gunMesh = new THREE.Group();
  const gunSteelMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.3,
    metalness: 0.85,
  });
  const gunGripMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.8,
  });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.052, 0.24), gunSteelMat);
  slide.position.set(0, 0.02, -0.09);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.18), gunGripMat);
  frame.position.set(0, -0.015, -0.06);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.05), gunGripMat);
  grip.position.set(0, -0.065, 0.005);
  grip.rotation.x = 0.22;
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.95,
  });
  const muzzleFlashMesh = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 6), flashMat);
  muzzleFlashMesh.rotation.x = -Math.PI / 2;
  muzzleFlashMesh.position.set(0, 0.022, -0.31);
  muzzleFlashMesh.visible = false;

  gunMesh.add(slide, frame, grip, muzzleFlashMesh);
  gunMesh.position.set(0, -0.29, -0.02);
  gunMesh.rotation.x = -Math.PI / 2; // Align pistol down forearm at rest, forward when raised (+PI/2)
  gunMesh.visible = false;
  rightArmBuild.elbowGroup.add(gunMesh);

  // 7. Traditional Nepali Khukuri Knife inside Right Hand
  const knifeMesh = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.72,
  });
  const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.13, 8), handleMat);
  knifeHandle.rotation.x = Math.PI / 2;
  const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 8), brassMat);
  bolster.rotation.x = Math.PI / 2;
  bolster.position.z = -0.07;
  // Two-piece angled Khukuri curved blade
  const bladeBase = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.048, 0.16), bladeMat);
  bladeBase.position.set(0, 0.006, -0.155);
  const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.058, 0.18), bladeMat);
  bladeTip.position.set(0, -0.014, -0.3);
  bladeTip.rotation.x = 0.28;

  knifeMesh.add(knifeHandle, bolster, bladeBase, bladeTip);
  knifeMesh.position.set(0, -0.29, -0.03);
  knifeMesh.rotation.x = -Math.PI / 2;
  knifeMesh.visible = false;
  rightArmBuild.elbowGroup.add(knifeMesh);

  bodyPivot.add(
    pelvis,
    belt,
    buckle,
    leftLegBuild.hipGroup,
    rightLegBuild.hipGroup,
    torso,
    shoulderYoke,
    innerShirt,
    jacketCollar,
    neck,
    headGroup,
    leftArmBuild.shoulderGroup,
    rightArmBuild.shoulderGroup,
  );

  return {
    root,
    bodyPivot,
    leftLeg: leftLegBuild.hipGroup,
    rightLeg: rightLegBuild.hipGroup,
    leftKnee: leftLegBuild.kneeGroup,
    rightKnee: rightLegBuild.kneeGroup,
    leftArm: leftArmBuild.shoulderGroup,
    rightArm: rightArmBuild.shoulderGroup,
    leftElbow: leftArmBuild.elbowGroup,
    rightElbow: rightArmBuild.elbowGroup,
    headGroup,
    gunMesh,
    knifeMesh,
    muzzleFlashMesh,
    torsoMat,
  };
}
