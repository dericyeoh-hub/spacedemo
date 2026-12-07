import * as THREE from 'three';

const assetModules = import.meta.glob('./assets/textures/*.{jpg,png}', {
  eager: true, query: '?url', import: 'default',
});

export const TEXTURE_URLS = Object.fromEntries(
  Object.entries(assetModules).map(([path, url]) => [path.split('/').pop().replace(/\.(jpg|png)$/, ''), url]),
);

export async function loadTextures(onProgress = () => {}) {
  const loader = new THREE.TextureLoader();
  const entries = Object.entries(TEXTURE_URLS);
  const textures = {};
  let loaded = 0;
  await Promise.all(entries.map(([name, url]) => new Promise((resolve, reject) => {
    loader.load(url, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      if (name === 'saturn-ring') {
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
      }
      textures[name] = texture;
      loaded += 1;
      onProgress(loaded, entries.length);
      resolve();
    }, undefined, () => reject(new Error(`纹理载入失败：${name}`)));
  })));
  return textures;
}

function mulberry32(seed) {
  return function random() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
}

function smooth(t) { return t * t * (3 - 2 * t); }

function noise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = smooth(xf), v = smooth(yf);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, u), THREE.MathUtils.lerp(c, d, u), v);
}

function fbm(x, y, seed) {
  let value = 0, amplitude = 0.55, frequency = 1;
  for (let i = 0; i < 5; i += 1) {
    value += noise(x * frequency, y * frequency, seed + i * 31) * amplitude;
    frequency *= 2.07;
    amplitude *= 0.48;
  }
  return value;
}

const PALETTES = {
  icy: [[72, 77, 82], [157, 161, 160], [211, 214, 208]],
  ice: [[104, 126, 135], [190, 211, 216], [239, 244, 241]],
  dark: [[37, 39, 42], [91, 88, 82], [143, 133, 119]],
  io: [[104, 75, 32], [205, 174, 75], [239, 222, 151]],
  europa: [[116, 91, 75], [196, 179, 148], [231, 226, 205]],
  ganymede: [[57, 58, 60], [125, 121, 112], [177, 169, 153]],
  callisto: [[39, 38, 37], [91, 84, 75], [139, 126, 108]],
  titan: [[111, 65, 27], [193, 126, 52], [226, 173, 91]],
  iapetus: [[32, 30, 29], [112, 105, 95], [190, 185, 174]],
  triton: [[105, 77, 82], [188, 154, 151], [226, 211, 198]],
  charon: [[48, 49, 53], [113, 111, 108], [166, 160, 148]],
};

export function createMoonTexture(id, kind = 'icy', baseColor = '#aaaaaa') {
  const width = 512, height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  const palette = PALETTES[kind] || PALETTES.icy;
  const seed = [...id].reduce((sum, char) => sum + char.charCodeAt(0) * 17, 19);
  const base = new THREE.Color(baseColor);
  const baseRgb = [base.r * 255, base.g * 255, base.b * 255];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x / width, v = y / height;
      const terrain = fbm(u * 9, v * 6, seed);
      const fine = fbm(u * 35, v * 22, seed + 91);
      const t = THREE.MathUtils.clamp((terrain - 0.24) * 1.65 + (fine - 0.5) * 0.23, 0, 1);
      const low = palette[0], mid = palette[1], high = palette[2];
      let r, g, b;
      if (t < 0.52) {
        const k = t / 0.52;
        r = THREE.MathUtils.lerp(low[0], mid[0], k);
        g = THREE.MathUtils.lerp(low[1], mid[1], k);
        b = THREE.MathUtils.lerp(low[2], mid[2], k);
      } else {
        const k = (t - 0.52) / 0.48;
        r = THREE.MathUtils.lerp(mid[0], high[0], k);
        g = THREE.MathUtils.lerp(mid[1], high[1], k);
        b = THREE.MathUtils.lerp(mid[2], high[2], k);
      }
      const colorMix = kind === 'titan' ? 0.75 : 0.22;
      r = THREE.MathUtils.lerp(r, baseRgb[0], colorMix);
      g = THREE.MathUtils.lerp(g, baseRgb[1], colorMix);
      b = THREE.MathUtils.lerp(b, baseRgb[2], colorMix);
      if (kind === 'iapetus' && u < 0.43) { r *= 0.3; g *= 0.3; b *= 0.3; }
      if (kind === 'triton' && v > 0.68) { r += 18; g += 15; b += 16; }
      if (kind === 'europa') {
        const line = Math.abs(Math.sin((u * 18 + fbm(u * 5, v * 8, seed) * 5 + v * 4) * Math.PI));
        if (line > 0.965) { r *= 0.72; g *= 0.72; b *= 0.72; }
      }
      if (kind === 'io') {
        const spot = noise(u * 30, v * 18, seed + 701);
        if (spot > 0.73) { r *= 0.55; g *= 0.48; b *= 0.42; }
      }
      const i = (y * width + x) * 4;
      image.data[i] = r; image.data[i + 1] = g; image.data[i + 2] = b; image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const random = mulberry32(seed);
  const craterCount = kind === 'europa' || kind === 'io' || kind === 'enceladus' ? 18 : 90;
  for (let i = 0; i < craterCount; i += 1) {
    const x = random() * width;
    const y = 16 + random() * (height - 32);
    const radius = 1.2 + Math.pow(random(), 2.5) * (kind === 'callisto' ? 18 : 11);
    const gradient = ctx.createRadialGradient(x - radius * 0.25, y - radius * 0.25, radius * 0.1, x, y, radius);
    gradient.addColorStop(0, 'rgba(20,20,22,0.20)');
    gradient.addColorStop(0.64, 'rgba(25,25,25,0.16)');
    gradient.addColorStop(0.82, 'rgba(245,245,235,0.20)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  }

  // Subtle latitudinal blending hides the seam at the poles.
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,244,210,0.95)');
  gradient.addColorStop(0.12, 'rgba(255,205,116,0.52)');
  gradient.addColorStop(0.32, 'rgba(255,159,54,0.16)');
  gradient.addColorStop(0.68, 'rgba(255,125,28,0.035)');
  gradient.addColorStop(1, 'rgba(255,110,20,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(3,5,10,0.8)');
  gradient.addColorStop(0.55, 'rgba(3,5,10,0.42)');
  gradient.addColorStop(1, 'rgba(3,5,10,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
