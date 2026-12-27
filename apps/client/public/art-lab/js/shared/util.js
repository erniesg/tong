// Small helpers shared by the art directions. Nothing here decides a look:
// each direction owns its geometry, materials, light and camera.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

/** Deterministic random stream so a scene looks the same on every load. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw into a 2D canvas and wrap it as a colour texture. */
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (opts.pixel) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  } else {
    tex.anisotropy = 4;
  }
  return tex;
}

/**
 * A text sign as a texture. Call only after the font is loaded (the lab preloads
 * every font a direction lists in `fonts`).
 */
export function textTex(text, o = {}) {
  const font = o.font || '700 64px "Noto Sans KR"';
  const pad = o.pad ?? 24;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const lines = String(text).split('\n');
  const size = parseInt(font.match(/(\d+)px/)[1], 10);
  const lh = size * (o.lineHeight || 1.2);
  const w = o.w || Math.ceil(Math.max(...lines.map((l) => probe.measureText(l).width)) + pad * 2);
  const h = o.h || Math.ceil(lh * lines.length + pad * 2);
  const tex = canvasTex(w, h, (g) => {
    if (o.bg) {
      g.fillStyle = o.bg;
      g.fillRect(0, 0, w, h);
    }
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const y = h / 2 + (i - (lines.length - 1) / 2) * lh;
      if (o.stroke) {
        g.lineWidth = o.strokeWidth || 8;
        g.strokeStyle = o.stroke;
        g.lineJoin = 'round';
        g.strokeText(l, w / 2, y);
      }
      g.fillStyle = o.color || '#111';
      g.fillText(l, w / 2, y);
    });
  }, { pixel: o.pixel });
  tex.userData.aspect = w / h;
  return tex;
}

/** Tileable value noise in a canvas: grain, clay bump, paper fibre. */
export function noiseTex(size = 256, o = {}) {
  const seed = o.seed || 7;
  const scale = o.scale || 8;
  const hash = (x, y, k) => {
    let h = (x * 374761393 + y * 668265263 + k * 2147483647 + seed * 144665) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return canvasTex(size, size, (g) => {
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let v = 0;
        let amp = 0.5;
        let period = scale;
        for (let oct = 0; oct < (o.octaves || 4); oct++) {
          const fx = (x / size) * period;
          const fy = (y / size) * period;
          const x0 = Math.floor(fx);
          const y0 = Math.floor(fy);
          const tx = smooth(fx - x0);
          const ty = smooth(fy - y0);
          const x1 = (x0 + 1) % period;
          const y1 = (y0 + 1) % period;
          v += amp * lerp(lerp(hash(x0, y0, oct), hash(x1, y0, oct), tx), lerp(hash(x0, y1, oct), hash(x1, y1, oct), tx), ty);
          amp *= 0.5;
          period *= 2;
        }
        const c = clamp((v - 0.47) * (o.contrast || 1.6) + 0.5, 0, 1) * 255;
        const i = (y * size + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = c;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { data: true, repeat: o.repeat || [1, 1] });
}

/** Free every geometry, material and texture under an object. */
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const k of Object.keys(m)) {
        const v = m[k];
        if (v && v.isTexture) v.dispose();
      }
      if (m.uniforms) {
        for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) u.value.dispose();
      }
      m.dispose();
    }
  });
}

/** Orbit camera with sane limits. Returns the controls; call update() each frame. */
export function makeOrbit(camera, dom, o = {}) {
  const c = new OrbitControls(camera, dom);
  c.enableDamping = true;
  c.dampingFactor = 0.08;
  c.enablePan = false;
  c.target.copy(o.target || new THREE.Vector3(0, 1, 0));
  c.minDistance = o.minDist ?? 1.5;
  c.maxDistance = o.maxDist ?? 12;
  c.minPolarAngle = o.minPolar ?? 0.35;
  c.maxPolarAngle = o.maxPolar ?? 1.62;
  if (o.minAzimuth !== undefined) c.minAzimuthAngle = o.minAzimuth;
  if (o.maxAzimuth !== undefined) c.maxAzimuthAngle = o.maxAzimuth;
  c.autoRotate = !!o.autoRotate;
  c.autoRotateSpeed = o.autoRotateSpeed ?? 1.2;
  c.zoomSpeed = 0.8;
  c.update();
  return c;
}

/**
 * Smooth camera framing for the creator: glide the orbit target and distance
 * towards a named frame ('face' | 'head' | 'body'), and step zoom in or out.
 */
export function makeFramer(camera, controls, frames) {
  let goal = null;
  const dir = new THREE.Vector3();
  return {
    focus(name) {
      const f = frames[name] || frames.body;
      goal = { target: new THREE.Vector3(...f.target), dist: f.dist };
    },
    zoom(sign) {
      const cur = goal ? goal.dist : camera.position.distanceTo(controls.target); // repeated presses add up
      const next = clamp(cur * (sign > 0 ? 0.8 : 1.25), controls.minDistance, controls.maxDistance);
      goal = { target: (goal ? goal.target : controls.target).clone(), dist: next };
    },
    update(dt) {
      if (!goal) return;
      const k = 1 - Math.exp(-dt * 6);
      controls.target.lerp(goal.target, k);
      dir.copy(camera.position).sub(controls.target);
      const d = lerp(dir.length(), goal.dist, k);
      camera.position.copy(controls.target).addScaledVector(dir.normalize(), d);
      if (Math.abs(d - goal.dist) < 0.004 && controls.target.distanceTo(goal.target) < 0.004) goal = null;
    },
    cancel() {
      goal = null;
    },
  };
}

/** Rounded rectangle outline as a THREE.Shape (centred). */
export function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Size a renderer to its canvas box with a capped pixel ratio. */
export function fitRenderer(renderer, w, h, maxDpr = 2) {
  renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
}
