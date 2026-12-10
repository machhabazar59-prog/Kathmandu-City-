import * as THREE from 'three';
import {
  AIRPORT_BOUNDS,
  BUILDING_COLLIDERS,
  LANDMARKS,
  ROAD_SEGMENTS,
  WORLD_HALF_EXTENT,
  groundHeightAt,
  isPointOnRoad,
} from './worldData';
import type { WorldTextures } from './textures';

export interface BuiltWorld {
  group: THREE.Group;
  cameraObstacles: THREE.Object3D[];
  waterTimeUniform: { value: number };
  prayerFlagMeshes: THREE.Mesh[];
}

export function buildKathmanduWorld(textures: WorldTextures): BuiltWorld {
  const group = new THREE.Group();
  const cameraObstacles: THREE.Object3D[] = [];
  const prayerFlagMeshes: THREE.Mesh[] = [];

  // 1. Valley Basin & Terraced Foothills Terrain
  const terrainGeo = new THREE.PlaneGeometry(520, 520, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cFlat = new THREE.Color(0x525e45);
  const cHill = new THREE.Color(0x3a5a32);
  const cUrban = new THREE.Color(0x6e685f);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const h = groundHeightAt(vx, vz);
    pos.setY(i, h);

    if (Math.max(Math.abs(vx), Math.abs(vz)) <= WORLD_HALF_EXTENT) {
      tmpColor.copy(cUrban);
    } else if (h < 8) {
      tmpColor.copy(cFlat).lerp(cHill, h / 8);
    } else {
      tmpColor.copy(cHill);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 1b. Atmospheric Himalayan Sky Dome (Gradient from crisp alpine blue zenith to golden valley haze)
  const skyGeo = new THREE.SphereGeometry(380, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x4b79a1) },
      midColor: { value: new THREE.Color(0xa6bfd4) },
      horizonColor: { value: new THREE.Color(0xd7c4a7) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
        col = mix(col, topColor, smoothstep(0.25, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Sculpted Multi-Ridge Snow-Capped Himalayan Range
  const himalayaGroup = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x3b495e,
    roughness: 0.92,
    flatShading: true,
    fog: false,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.62,
    flatShading: true,
    fog: false,
  });
  const ridgeGeo = new THREE.ConeGeometry(1, 1, 8);
  const peakCount = 28;
  for (let i = 0; i < peakCount; i++) {
    const angle = -Math.PI * 1.08 + (i / (peakCount - 1)) * Math.PI * 1.32;
    const dist = 215 + (i % 4) * 16;
    const height = 56 + ((i * 23) % 34);
    const radius = 40 + ((i * 13) % 16);

    const peak = new THREE.Mesh(ridgeGeo, rockMat);
    peak.scale.set(radius, height, radius * 0.85);
    peak.rotation.y = i * 0.7;
    peak.position.set(Math.cos(angle) * dist, height * 0.36, Math.sin(angle) * dist);
    himalayaGroup.add(peak);

    // Secondary shoulder ridge
    const shoulder = new THREE.Mesh(ridgeGeo, rockMat);
    shoulder.scale.set(radius * 0.78, height * 0.68, radius * 0.7);
    shoulder.rotation.y = i * 1.3 + 0.5;
    shoulder.position.set(
      peak.position.x + Math.cos(angle + 0.3) * (radius * 0.48),
      height * 0.24,
      peak.position.z + Math.sin(angle + 0.3) * (radius * 0.48),
    );
    himalayaGroup.add(shoulder);

    // Crisp glacial snow cap sitting cleanly on upper 38% of main peak
    const cap = new THREE.Mesh(ridgeGeo, snowMat);
    cap.scale.set(radius * 0.41, height * 0.41, radius * 0.35);
    cap.rotation.y = peak.rotation.y;
    cap.position.set(peak.position.x, peak.position.y + height * 0.31, peak.position.z);
    himalayaGroup.add(cap);
  }
  group.add(himalayaGroup);

  // 3. Durbar Square Heritage Stone Courtyard (SW Quadrant + Center Plinth)
  const stonePlazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneMap,
    bumpMap: textures.brickBump,
    bumpScale: 0.04,
    roughness: 0.85,
  });
  const durbarPlaza = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), stonePlazaMat);
  durbarPlaza.rotation.x = -Math.PI / 2;
  durbarPlaza.position.set(-29, 0.025, 29);
  durbarPlaza.receiveShadow = true;
  group.add(durbarPlaza);

  // 4. Asphalt Roads, Raised Stone Sidewalks & Lane Markings
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.04,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x9b9286,
    map: textures.stoneMap,
    roughness: 0.9,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    map: textures.roadStripeMap,
    transparent: true,
    opacity: 0.88,
    roughness: 0.7,
    depthWrite: false,
  });

  for (const r of ROAD_SEGMENTS) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const len = Math.hypot(dx, dz) + r.width * 0.5;
    const cx = (r.x1 + r.x2) * 0.5;
    const cz = (r.z1 + r.z2) * 0.5;
    const isHorizontal = Math.abs(dx) > Math.abs(dz);

    // Sidewalk apron slightly wider and thicker beneath road edges (y=0.02, road at y=0.04, stripes at y=0.06)
    const walkMesh = new THREE.Mesh(new THREE.BoxGeometry(r.width + 3.2, 0.05, len + 2.4), sidewalkMat);
    if (isHorizontal) walkMesh.rotation.y = Math.PI / 2;
    walkMesh.position.set(cx, 0.012, cz);
    walkMesh.receiveShadow = true;
    group.add(walkMesh);

    const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(r.width, len), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    if (isHorizontal) roadMesh.rotation.z = Math.PI / 2;
    roadMesh.position.set(cx, 0.042, cz);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    const stripeMesh = new THREE.Mesh(new THREE.PlaneGeometry(r.width * 0.86, len), stripeMat);
    stripeMesh.rotation.x = -Math.PI / 2;
    if (isHorizontal) stripeMesh.rotation.z = Math.PI / 2;
    stripeMesh.position.set(cx, 0.064, cz);
    group.add(stripeMesh);
  }

  // 5. Bagmati River Strip with Animated Water Shader (East Border)
  const waterTimeUniform = { value: 0 };
  const riverMat = new THREE.MeshStandardMaterial({
    color: 0x2a6f7f,
    roughness: 0.16,
    metalness: 0.35,
  });
  riverMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTimeUniform;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       transformed.z += sin(position.x * 0.6 + uTime * 2.2) * 0.08 + cos(position.y * 0.4 + uTime * 1.7) * 0.06;`,
    );
  };
  const river = new THREE.Mesh(new THREE.PlaneGeometry(16, 150, 12, 32), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(66, 0.02, 0);
  group.add(river);

  // 5b. Bagmati Airport Bridge (connects New Road East into Tribhuvan Airport cleanly over river)
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.16, 14.5), roadMat);
  bridgeDeck.position.set(66, 0.08, 0);
  bridgeDeck.receiveShadow = true;
  group.add(bridgeDeck);
  for (const bz of [-7.45, 7.45]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(22, 0.72, 0.42), sidewalkMat);
    rail.position.set(66, 0.42, bz);
    rail.castShadow = true;
    group.add(rail);
  }

  // 5c. Tribhuvan International Airport Apron, Runway, Hangar & City/Airport Helipads
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x625f58, roughness: 0.88 });
  const runwayAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x242629,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.03,
    roughness: 0.82,
  });
  const paintWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const paintYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });

  const airportApron = new THREE.Mesh(new THREE.PlaneGeometry(54, 128), apronMat);
  airportApron.rotation.x = -Math.PI / 2;
  airportApron.position.set(103, 0.02, 0);
  airportApron.receiveShadow = true;
  group.add(airportApron);

  const runwayLen = AIRPORT_BOUNDS.runwayZMax - AIRPORT_BOUNDS.runwayZMin;
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(AIRPORT_BOUNDS.runwayWidth, runwayLen),
    runwayAsphaltMat,
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(AIRPORT_BOUNDS.runwayX, 0.045, 0);
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  // Runway centerline dashes & threshold piano keys
  for (let rz = -50; rz <= 50; rz += 8) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 4.2), paintWhiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(AIRPORT_BOUNDS.runwayX, 0.055, rz);
    group.add(dash);
  }
  for (const tz of [-54.5, 54.5]) {
    for (let kx = -6; kx <= 6; kx += 2.4) {
      const key = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 3.6), paintWhiteMat);
      key.rotation.x = -Math.PI / 2;
      key.position.set(AIRPORT_BOUNDS.runwayX + kx, 0.055, tz);
      group.add(key);
    }
  }
  // Runway yellow edge lights
  const rwyLightMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 1.6,
  });
  for (let lz = -56; lz <= 56; lz += 14) {
    for (const lx of [AIRPORT_BOUNDS.runwayX - 8.6, AIRPORT_BOUNDS.runwayX + 8.6]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), rwyLightMat);
      bulb.position.set(lx, 0.22, lz);
      group.add(bulb);
    }
  }

  // Painted Helipads ('H') at Ratna Park East & Tribhuvan Airport
  for (const [hx, hz] of [
    [AIRPORT_BOUNDS.cityHelipadX, AIRPORT_BOUNDS.cityHelipadZ],
    [AIRPORT_BOUNDS.airportHelipadX, AIRPORT_BOUNDS.airportHelipadZ],
  ]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.14, 24), apronMat);
    pad.position.set(hx, 0.07, hz);
    pad.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.85, 4.35, 24), paintYellowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hx, 0.15, hz);
    const hLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.2), paintYellowMat);
    hLeft.rotation.x = -Math.PI / 2;
    hLeft.position.set(hx - 0.9, 0.152, hz);
    const hRight = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.2), paintYellowMat);
    hRight.rotation.x = -Math.PI / 2;
    hRight.position.set(hx + 0.9, 0.152, hz);
    const hBar = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), paintYellowMat);
    hBar.rotation.x = -Math.PI / 2;
    hBar.position.set(hx, 0.152, hz);
    group.add(pad, ring, hLeft, hRight, hBar);
  }

  // Nepal Airlines Steel Hangar at Airport South Apron (x=83, z=34)
  const hangarGroup = buildAirportHangar();
  hangarGroup.position.set(83, 0, 34);
  group.add(hangarGroup);
  cameraObstacles.push(hangarGroup);

  // 6. Detailed Urban Kathmandu Buildings (Newari Brick + Ankhi Jhyal Windows + Rooftop Tanks + Shop Shutters)
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.brickMap,
    bumpMap: textures.brickBump,
    bumpScale: 0.055,
    roughness: 0.78,
  });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe6dac6, roughness: 0.82 });
  const ochrePlasterMat = new THREE.MeshStandardMaterial({ color: 0xdec29b, roughness: 0.8 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.74 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.25 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.2, metalness: 0.65 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  const newariWinMat = new THREE.MeshStandardMaterial({
    map: textures.newariWindowMap,
    roughness: 0.55,
    metalness: 0.1,
  });
  const awningColors = [0xd97706, 0xb91c1c, 0x0f766e, 0x1d4ed8];

  BUILDING_COLLIDERS.forEach((col, idx) => {
    if (col.kind === 'tower' || col.kind === 'temple' || col.id === 'airport_hangar_col') return;

    const bGroup = new THREE.Group();
    bGroup.position.set(col.x, 0, col.z);
    const w = col.halfW * 2;
    const d = col.halfD * 2;
    const h = col.height;

    const mainMat = idx % 3 === 0 ? plasterMat : idx % 3 === 1 ? brickMat : ochrePlasterMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);
    cameraObstacles.push(body);

    // Stone plinth foundation
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.55, d + 0.24), sidewalkMat);
    plinth.position.y = 0.275;
    bGroup.add(plinth);

    // Carved timber floor cornices
    for (const frac of [0.34, 0.67]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.3, d + 0.36), timberMat);
      band.position.y = h * frac;
      bGroup.add(band);
    }

    // Sloped terracotta pagoda-style roof cap + parapet
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.15, 0.42, d + 1.15), roofMat);
    roof.position.y = h + 0.2;
    roof.castShadow = true;
    bGroup.add(roof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.75, d * 0.72), roofMat);
    ridge.position.y = h + 0.72;
    bGroup.add(ridge);

    // Iconic Kathmandu black rooftop water tank + solar heater
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.3, 10), tankMat);
    tank.position.set(w * 0.22, h + 1.65, -d * 0.16);
    bGroup.add(tank);

    if (idx % 2 === 0) {
      const solar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.1), solarMat);
      solar.position.set(-w * 0.18, h + 1.25, d * 0.15);
      solar.rotation.x = 0.38;
      bGroup.add(solar);
    }

    // Carved Ankhi Jhyal wooden windows on front/back and left/right facades
    const winGeo = new THREE.PlaneGeometry(1.65, 1.65);
    const colsCount = Math.max(2, Math.floor(w / 3.4));
    for (const floorFrac of [0.5, 0.8]) {
      for (let c = 0; c < colsCount; c++) {
        const wx = -w * 0.35 + (c / Math.max(1, colsCount - 1)) * (w * 0.7);
        const wFront = new THREE.Mesh(winGeo, newariWinMat);
        wFront.position.set(wx, h * floorFrac, d * 0.5 + 0.04);
        const wBack = new THREE.Mesh(winGeo, newariWinMat);
        wBack.position.set(wx, h * floorFrac, -d * 0.5 - 0.04);
        wBack.rotation.y = Math.PI;
        bGroup.add(wFront, wBack);
      }
    }

    // Street-level shopfront shutter & colorful fabric awning
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 2.2, 0.14), shutterMat);
    shutter.position.set(0, 1.25, d * 0.5 + 0.04);
    bGroup.add(shutter);

    const awningMat = new THREE.MeshStandardMaterial({
      color: awningColors[idx % awningColors.length],
      roughness: 0.7,
    });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.16, 1.45), awningMat);
    awning.position.set(0, 2.85, d * 0.5 + 0.68);
    awning.rotation.x = 0.22;
    bGroup.add(awning);

    // Awning support posts
    for (const px of [-w * 0.36, w * 0.36]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), timberMat);
      pole.position.set(px, 1.3, d * 0.5 + 1.25);
      bGroup.add(pole);
    }

    group.add(bGroup);
  });

  // 6b. Streetlights & Roadside Kathmandu Chiya Stalls
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.75 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.6,
  });
  const lampPositions: Array<[number, number]> = [
    [-7.8, 22], [7.8, 22], [-7.8, -22], [7.8, -22],
    [-22, -7.8], [22, -7.8], [-22, 7.8], [22, 7.8],
    [-48, -50], [48, -50], [-48, 50], [48, 50],
  ];
  for (const [lx, lz] of lampPositions) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 8), lampPoleMat);
    pole.position.set(lx, 2.6, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), lampPoleMat);
    arm.position.set(lx - Math.sign(lx) * 0.45, 5.1, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampBulbMat);
    bulb.position.set(lx - Math.sign(lx) * 0.85, 4.95, lz);
    group.add(pole, arm, bulb);
  }

  // Chiya (Tea) Stalls with umbrellas near Ratna Park & Thamel
  const stallPositions: Array<[number, number, number]> = [
    [8.2, 16, 0],
    [-9.2, -16, Math.PI],
    [-12, 16, Math.PI / 2],
  ];
  const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 });
  for (const [sx, sz, ry] of stallPositions) {
    const stall = new THREE.Group();
    stall.position.set(sx, 0, sz);
    stall.rotation.y = ry;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 0.9), timberMat);
    counter.position.y = 0.48;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.45), timberMat);
    bench.position.set(0, 0.21, 0.95);
    const umbrellaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), lampPoleMat);
    umbrellaPole.position.set(0, 1.25, 0);
    const umbrellaCap = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.55, 8), umbrellaMat);
    umbrellaCap.position.set(0, 2.55, 0);
    stall.add(counter, bench, umbrellaPole, umbrellaCap);
    group.add(stall);
  }

  // 7. Hero Kathmandu Landmarks
  for (const lm of LANDMARKS) {
    if (lm.kind === 'clock_tower') {
      const tower = buildClockTower(textures, brickMat, plasterMat);
      tower.position.set(lm.x, 0, lm.z);
      group.add(tower);
      cameraObstacles.push(tower);
    } else if (lm.kind === 'pagoda_temple') {
      const pagoda = buildPagodaTemple(brickMat, timberMat, roofMat);
      pagoda.position.set(lm.x, 0, lm.z);
      group.add(pagoda);
      cameraObstacles.push(pagoda);
    } else if (lm.kind === 'stupa_shrine') {
      const stupa = buildStupaShrine(textures);
      stupa.position.set(lm.x, 0, lm.z);
      group.add(stupa);
      cameraObstacles.push(stupa);
    } else if (lm.kind === 'thamel_gate') {
      const gate = buildThamelGate(textures, timberMat, roofMat);
      gate.position.set(lm.x, 0, lm.z);
      group.add(gate);
    } else if (lm.kind === 'bagmati_ghat') {
      const ghat = buildBagmatiGhat(stonePlazaMat, roofMat, timberMat);
      ghat.position.set(lm.x, 0, lm.z);
      group.add(ghat);
      cameraObstacles.push(ghat);
    } else if (lm.kind === 'airport_terminal') {
      const term = buildAirportTerminal(brickMat, plasterMat);
      term.position.set(lm.x, 0, lm.z);
      group.add(term);
      cameraObstacles.push(term);
    } else if (lm.kind === 'atc_tower') {
      const atc = buildAtcTower(plasterMat);
      atc.position.set(lm.x, 0, lm.z);
      group.add(atc);
      cameraObstacles.push(atc);
    }
  }

  // 8. Nepali Prayer Flag Strings across Thamel & Durbar
  const flagColors = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xeab308];
  const flagGeo = new THREE.PlaneGeometry(0.65, 0.75);
  const flagMats = flagColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.75 }),
  );
  const flagSpans = [
    { x1: -24, z1: -22, x2: -40, z2: -24, y: 8.5 },
    { x1: -24, z1: -40, x2: -41, z2: -41, y: 8.0 },
    { x1: -18, z1: 18, x2: -32, z2: 28, y: 9.0 },
    { x1: 16, z1: -16, x2: 30, z2: -34, y: 11.5 },
  ];
  for (const span of flagSpans) {
    const count = 16;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const fx = THREE.MathUtils.lerp(span.x1, span.x2, t);
      const fz = THREE.MathUtils.lerp(span.z1, span.z2, t);
      const sag = Math.sin(t * Math.PI) * 1.4;
      const flag = new THREE.Mesh(flagGeo, flagMats[i % flagMats.length]);
      flag.position.set(fx, span.y - sag, fz);
      flag.rotation.y = Math.atan2(span.x2 - span.x1, span.z2 - span.z1);
      group.add(flag);
      prayerFlagMeshes.push(flag);
    }
  }

  // 9. Instanced Multi-Tier Himalayan Trees around Foothills & Plazas
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6);
  trunkGeo.translate(0, 1.1, 0);
  const lowCrownGeo = new THREE.ConeGeometry(1.75, 2.5, 7);
  lowCrownGeo.translate(0, 2.8, 0);
  const topCrownGeo = new THREE.ConeGeometry(1.25, 2.4, 7);
  topCrownGeo.translate(0, 4.3, 0);

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    flatShading: true,
  });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, timberMat, treeCount);
  const lowCrownInst = new THREE.InstancedMesh(lowCrownGeo, leafMat, treeCount);
  const topCrownInst = new THREE.InstancedMesh(topCrownGeo, leafMat, treeCount);
  trunkInst.castShadow = true;
  lowCrownInst.castShadow = true;
  topCrownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const leafPalette = [
    new THREE.Color(0x2d5a27),
    new THREE.Color(0x3a6b31),
    new THREE.Color(0x244c20),
    new THREE.Color(0x477337),
  ];

  let placed = 0;
  let attempt = 0;
  while (placed < treeCount && attempt < 400) {
    attempt++;
    const angle = attempt * 2.39996;
    const radius = 18 + (attempt % 75) * 1.15;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;

    if (isPointOnRoad(tx, tz)) continue;
    // Keep trees off the City Helipad & Bagmati River channel
    if (Math.hypot(tx - AIRPORT_BOUNDS.cityHelipadX, tz - AIRPORT_BOUNDS.cityHelipadZ) < 9.0) continue;
    if (Math.abs(tx - 66) < 10.5) continue;
    let blocked = false;
    for (const c of BUILDING_COLLIDERS) {
      if (Math.abs(tx - c.x) < c.halfW + 2.2 && Math.abs(tz - c.z) < c.halfD + 2.2) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const ty = groundHeightAt(tx, tz);
    const scale = 0.85 + ((attempt * 17) % 30) / 100;
    dummy.position.set(tx, ty, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = (attempt * 0.7) % (Math.PI * 2);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);
    lowCrownInst.setMatrixAt(placed, dummy.matrix);
    topCrownInst.setMatrixAt(placed, dummy.matrix);
    const tint = leafPalette[placed % leafPalette.length];
    lowCrownInst.setColorAt(placed, tint);
    topCrownInst.setColorAt(placed, tint);
    placed++;
  }
  trunkInst.count = placed;
  lowCrownInst.count = placed;
  topCrownInst.count = placed;
  trunkInst.computeBoundingSphere();
  lowCrownInst.computeBoundingSphere();
  topCrownInst.computeBoundingSphere();
  group.add(trunkInst, lowCrownInst, topCrownInst);

  return { group, cameraObstacles, waterTimeUniform, prayerFlagMeshes };
}

function buildClockTower(
  textures: WorldTextures,
  brickMat: THREE.Material,
  plasterMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.2, 6.6), brickMat);
  base.position.y = 2.1;
  base.castShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.6, 13.5, 4.6), plasterMat);
  shaft.position.y = 10.9;
  shaft.castShadow = true;
  g.add(shaft);

  // 4 Clock dials
  const dialMat = new THREE.MeshStandardMaterial({ map: textures.clockFaceMap, roughness: 0.4 });
  const dialGeo = new THREE.PlaneGeometry(2.1, 2.1);
  const offsets: Array<[number, number, number, number]> = [
    [0, 15.2, 2.33, 0],
    [0, 15.2, -2.33, Math.PI],
    [2.33, 15.2, 0, Math.PI / 2],
    [-2.33, 15.2, 0, -Math.PI / 2],
  ];
  for (const [x, y, z, ry] of offsets) {
    const dial = new THREE.Mesh(dialGeo, dialMat);
    dial.position.set(x, y, z);
    dial.rotation.y = ry;
    g.add(dial);
  }

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 5.2, 4),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.35, metalness: 0.65 }),
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 20.2;
  g.add(spire);
  return g;
}

function buildPagodaTemple(
  brickMat: THREE.Material,
  timberMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.85,
  });

  // Stepped brick plinth
  for (let i = 0; i < 3; i++) {
    const w = 12.4 - i * 1.6;
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, w), brickMat);
    step.position.y = 0.45 + i * 0.9;
    step.castShadow = true;
    step.receiveShadow = true;
    g.add(step);
  }

  // 3 Pagoda tiers
  const tierWidths = [8.2, 6.2, 4.4];
  const tierHeights = [3.6, 3.0, 2.5];
  let curY = 2.7;
  for (let i = 0; i < 3; i++) {
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(tierWidths[i] * 0.72, tierHeights[i], tierWidths[i] * 0.72),
      timberMat,
    );
    core.position.y = curY + tierHeights[i] * 0.5;
    core.castShadow = true;
    g.add(core);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(tierWidths[i] * 0.82, 1.55, 4),
      i === 2 ? goldMat : roofMat,
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = curY + tierHeights[i] + 0.55;
    roof.castShadow = true;
    g.add(roof);
    curY += tierHeights[i] + 0.8;
  }

  // Golden Gajur pinnacle
  const gajur = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.48, 2.2, 10), goldMat);
  gajur.position.y = curY + 1.2;
  g.add(gajur);

  return g;
}

function buildStupaShrine(textures: WorldTextures): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.85,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.4, 10.8), whiteMat);
  plinth.position.y = 0.7;
  plinth.receiveShadow = true;
  g.add(plinth);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    whiteMat,
  );
  dome.position.y = 1.4;
  dome.castShadow = true;
  g.add(dome);

  const harmikaMat = new THREE.MeshStandardMaterial({
    map: textures.stupaEyesMap,
    roughness: 0.4,
    metalness: 0.55,
  });
  const harmika = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 2.4), harmikaMat);
  harmika.position.y = 6.2;
  g.add(harmika);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.4, 12), goldMat);
  spire.position.y = 9.0;
  g.add(spire);
  return g;
}

function buildThamelGate(
  textures: WorldTextures,
  timberMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (const px of [-6.8, 6.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 6.4, 0.85), timberMat);
    pillar.position.set(px, 3.2, 0);
    pillar.castShadow = true;
    g.add(pillar);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(14.8, 1.4, 1.1), timberMat);
  beam.position.set(0, 6.1, 0);
  g.add(beam);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 1.8, 0.25),
    new THREE.MeshStandardMaterial({ map: textures.bazaarSignMap, roughness: 0.45 }),
  );
  sign.position.set(0, 6.2, 0.58);
  g.add(sign);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.5, 2.2), roofMat);
  cap.position.set(0, 7.1, 0);
  g.add(cap);
  return g;
}

function buildBagmatiGhat(
  stoneMat: THREE.Material,
  roofMat: THREE.Material,
  timberMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const terrace = new THREE.Mesh(
      new THREE.BoxGeometry(8.5 - i * 1.4, 0.7, 12.5 - i * 1.4),
      stoneMat,
    );
    terrace.position.y = 0.35 + i * 0.7;
    terrace.receiveShadow = true;
    g.add(terrace);
  }
  for (const px of [-2.2, 2.2]) {
    for (const pz of [-2.8, 2.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.4, 8), timberMat);
      col.position.set(px, 3.8, pz);
      g.add(col);
    }
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.0, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 6.2;
  g.add(roof);
  return g;
}

function buildAirportTerminal(brickMat: THREE.Material, plasterMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.62,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.6,
  });

  // Main Brick + Glass Concourse Hall
  const baseHall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 6.8, 22.8), brickMat);
  baseHall.position.y = 3.4;
  baseHall.castShadow = true;
  baseHall.receiveShadow = true;
  g.add(baseHall);

  const glassWall = new THREE.Mesh(new THREE.BoxGeometry(11.1, 4.2, 20.4), glassMat);
  glassWall.position.y = 3.2;
  g.add(glassWall);

  // Cantilevered Airside Canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.65, 24.4), plasterMat);
  roof.position.set(0.8, 7.1, 0);
  roof.castShadow = true;
  g.add(roof);

  // Airside Tribhuvan Gate Sign Fascia
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 14.0), signMat);
  fascia.position.set(7.6, 6.6, 0);
  g.add(fascia);

  // Two Jetbridge Piers facing the apron (+X)
  for (const jz of [-6.2, 6.2]) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.8, 2.1), steelMat);
    bridge.position.set(7.2, 3.6, jz);
    bridge.castShadow = true;
    g.add(bridge);
  }
  return g;
}

function buildAtcTower(plasterMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    roughness: 0.1,
    metalness: 0.65,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.78 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 5.6), plasterMat);
  base.position.y = 1.8;
  base.castShadow = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.2, 14.2, 12), plasterMat);
  shaft.position.y = 10.6;
  shaft.castShadow = true;
  const cabFloor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.1, 1.1, 12), steelMat);
  cabFloor.position.y = 18.0;
  const cabGlass = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.2, 2.3, 12), glassMat);
  cabGlass.position.y = 19.6;
  const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.55, 12), plasterMat);
  cabRoof.position.y = 21.0;
  const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2.2, 8), steelMat);
  radarMast.position.y = 22.3;
  const radarDish = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.35), plasterMat);
  radarDish.position.y = 23.1;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), beaconMat);
  beacon.position.y = 23.6;

  g.add(base, shaft, cabFloor, cabGlass, cabRoof, radarMast, radarDish, beacon);
  return g;
}

function buildAirportHangar(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(11.6, 6.8, 16.6), metalMat);
  body.position.y = 3.4;
  body.castShadow = true;
  body.receiveShadow = true;
  const archRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(6.0, 6.0, 16.8, 14, 1, false, -Math.PI / 2, Math.PI),
    metalMat,
  );
  archRoof.rotation.x = Math.PI / 2;
  archRoof.scale.set(1, 1, 0.42);
  archRoof.position.y = 6.8;
  const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 12.6), stripeMat);
  bayDoor.position.set(5.82, 2.7, 0);
  g.add(body, archRoof, bayDoor);
  return g;
}

