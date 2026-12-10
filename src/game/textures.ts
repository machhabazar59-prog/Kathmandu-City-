import * as THREE from 'three';

const TEX_BRICK_URL = '/src/assets/images/tex_newari_brick_1796920800089.jpg';
const TEX_STONE_URL = '/src/assets/images/tex_durbar_stone_1796920802721.jpg';
const TEX_ASPHALT_URL = '/src/assets/images/tex_kathmandu_asphalt_1796920799265.jpg';

export interface WorldTextures {
  brickMap: THREE.Texture;
  stoneMap: THREE.Texture;
  asphaltMap: THREE.Texture;
  brickBump: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  roadStripeMap: THREE.CanvasTexture;
  clockFaceMap: THREE.CanvasTexture;
  sajhaSignMap: THREE.CanvasTexture;
  bazaarSignMap: THREE.CanvasTexture;
  stupaEyesMap: THREE.CanvasTexture;
  newariWindowMap: THREE.CanvasTexture;
  busSideWindowMap: THREE.CanvasTexture;
  dhakaMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

function makeNoiseBumpTexture(size = 128, contrast = 32): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + Math.floor((Math.random() - 0.5) * contrast * 2);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeRoadStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Dashed yellow center line & crisp white shoulder stripes
  ctx.fillStyle = '#eab308';
  ctx.fillRect(123, 14, 10, 90);
  ctx.fillRect(123, 142, 10, 90);

  ctx.fillStyle = 'rgba(245, 240, 230, 0.65)';
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(239, 0, 7, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5eedc';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#29221d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(ang);
    ctx.fillStyle = '#1f1a17';
    ctx.fillRect(-4, -100, 8, 20);
    ctx.restore();
  }
  ctx.strokeStyle = '#1f1a17';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 54);
  ctx.moveTo(128, 128);
  ctx.lineTo(180, 145);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSajhaSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f3620';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RATNA PARK  ·  PATAN', 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBazaarSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7c1d18';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THAMEL BAZAAR', 256, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStupaEyesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d99b26';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#1a1512';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  for (const cx of [74, 182]) {
    ctx.beginPath();
    ctx.ellipse(cx, 54, 34, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(cx, 54, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(128, 34, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNewariWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Dark carved timber outer frame
  ctx.fillStyle = '#3b2113';
  ctx.fillRect(0, 0, 256, 256);

  // Carved pediment & sill bevels
  ctx.fillStyle = '#57331d';
  ctx.fillRect(10, 10, 236, 22);
  ctx.fillRect(10, 224, 236, 22);

  // Inner dark room / warm evening glow
  const glow = ctx.createLinearGradient(0, 36, 0, 220);
  glow.addColorStop(0, '#2a1a10');
  glow.addColorStop(0.55, '#4b2d18');
  glow.addColorStop(1, '#92400e');
  ctx.fillStyle = glow;
  ctx.fillRect(26, 38, 204, 180);

  // Traditional Ankhi Jhyal timber lattice grid
  ctx.fillStyle = '#2d180d';
  for (let x = 26; x <= 230; x += 34) {
    ctx.fillRect(x - 3, 38, 6, 180);
  }
  for (let y = 38; y <= 218; y += 36) {
    ctx.fillRect(26, y - 3, 204, 6);
  }

  // Ornate central arch medallion
  ctx.strokeStyle = '#78472a';
  ctx.lineWidth = 4;
  ctx.strokeRect(88, 72, 80, 110);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBusSideWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 512, 128);

  // 6 framed passenger windows with subtle sky reflection
  const winCount = 6;
  const margin = 12;
  const gap = 10;
  const winW = (512 - margin * 2 - gap * (winCount - 1)) / winCount;
  for (let i = 0; i < winCount; i++) {
    const x = margin + i * (winW + gap);
    const grad = ctx.createLinearGradient(x, 12, x, 114);
    grad.addColorStop(0, '#334e68');
    grad.addColorStop(0.45, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 12, winW, 102);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, 12, winW, 102);

    // Sliding top transom bar
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 2, 42, winW - 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDhakaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, 0, 128, 128);
  const colors = ['#f59e0b', '#fef3c7', '#111827', '#dc2626'];
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      ctx.fillStyle = colors[((x + y) / 16) % colors.length];
      ctx.beginPath();
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + 16, y + 8);
      ctx.lineTo(x + 8, y + 16);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  return new THREE.CanvasTexture(canvas);
}

export function loadWorldTextures(renderer: THREE.WebGLRenderer): WorldTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const loader = new THREE.TextureLoader();

  const configureColorMap = (url: string, rx: number, ry: number) => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = maxAniso;
    return tex;
  };

  const brickMap = configureColorMap(TEX_BRICK_URL, 2, 2);
  const stoneMap = configureColorMap(TEX_STONE_URL, 16, 16);
  const asphaltMap = configureColorMap(TEX_ASPHALT_URL, 2, 12);

  const roadStripeMap = makeRoadStripeTexture();
  roadStripeMap.anisotropy = maxAniso;

  const clockFaceMap = makeClockFaceTexture();
  clockFaceMap.anisotropy = maxAniso;

  const sajhaSignMap = makeSajhaSignTexture();
  sajhaSignMap.anisotropy = maxAniso;

  const bazaarSignMap = makeBazaarSignTexture();
  bazaarSignMap.anisotropy = maxAniso;

  const stupaEyesMap = makeStupaEyesTexture();
  stupaEyesMap.anisotropy = maxAniso;

  const newariWindowMap = makeNewariWindowTexture();
  newariWindowMap.anisotropy = maxAniso;

  const busSideWindowMap = makeBusSideWindowTexture();
  busSideWindowMap.anisotropy = maxAniso;

  const dhakaMap = makeDhakaTexture();
  dhakaMap.anisotropy = maxAniso;

  return {
    brickMap,
    stoneMap,
    asphaltMap,
    brickBump: makeNoiseBumpTexture(128, 28),
    asphaltBump: makeNoiseBumpTexture(128, 22),
    roadStripeMap,
    clockFaceMap,
    sajhaSignMap,
    bazaarSignMap,
    stupaEyesMap,
    newariWindowMap,
    busSideWindowMap,
    dhakaMap,
    contactShadowMap: makeContactShadowTexture(),
  };
}
