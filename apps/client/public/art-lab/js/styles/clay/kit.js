// Clay kit: every surface is matte modelling clay with a faint thumb-worked
// bump, every form is rounded and slightly uneven, nothing is perfectly straight.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noiseTex, canvasTex, rng } from '../../shared/util.js';

let bump = null;
let fine = null;
export function clayTextures() {
  if (!bump) {
    bump = noiseTex(256, { scale: 6, octaves: 5, contrast: 1.9, seed: 11, repeat: [2, 2] });
    fine = noiseTex(256, { scale: 24, octaves: 3, contrast: 1.5, seed: 5, repeat: [3, 3] });
  }
  return { bump, fine };
}
export function resetClayTextures() {
  bump = null;
  fine = null;
}

/** Matte clay. `gloss` 0..1 pushes it towards glazed or leather-like. */
export function clay(color, o = {}) {
  const { bump: b } = clayTextures();
  return new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? (o.gloss ? 0.42 - o.gloss * 0.3 : 0.86),
    metalness: o.metal ?? 0,
    bumpMap: b,
    bumpScale: o.bump ?? 1.4,
    transparent: o.opacity !== undefined,
    opacity: o.opacity ?? 1,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
    map: o.map ?? null,
  });
}

/** Push vertices along their normals by smooth noise: the hand-made wobble. */
export function wob(geo, amt = 0.012, f = 3.3, seed = 1) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const d = (Math.sin(x * f + seed) * Math.sin(y * f * 1.31 + seed * 2.1) * Math.sin(z * f * 0.93 + seed * 3.3)
      + 0.5 * Math.sin(x * f * 2.3 + y * f * 1.7 + seed * 5.1) * Math.sin(z * f * 2.1 + seed)) * amt;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  p.needsUpdate = true;
  return geo;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

let seedN = 1;
const nextSeed = () => (seedN = (seedN * 7 + 3) % 97) + 1;

export const ball = (r, mat, sx = 1, sy = 1, sz = 1, w = 0.012) => {
  const m = mesh(wob(new THREE.SphereGeometry(r, 36, 26), w * (r / 0.3), 3.3 / Math.max(0.15, r), nextSeed()), mat);
  m.scale.set(sx, sy, sz);
  return m;
};
export const roll = (r, len, mat, w = 0.008) => mesh(wob(new THREE.CapsuleGeometry(r, len, 8, 20), w, 6, nextSeed()), mat);
export const slab = (w, h, d, mat, rad = 0.05, wb = 0.008) =>
  mesh(wob(new RoundedBoxGeometry(w, h, d, 5, Math.min(rad, w / 2, h / 2, d / 2)), wb, 2.2, nextSeed()), mat);
export const tube = (r1, r2, h, mat, seg = 28, open = false) => mesh(wob(new THREE.CylinderGeometry(r1, r2, h, seg, 4, open), 0.006, 5, nextSeed()), mat);
export const lathe = (pts, mat, seg = 36, phiStart = 0, phiLen = Math.PI * 2, w = 0.008) =>
  mesh(wob(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, phiStart, phiLen), w, 5, nextSeed()), mat);
export const ring = (R, t, mat, arc = Math.PI * 2, seg = 28) => mesh(new THREE.TorusGeometry(R, t, 10, seg, arc), mat);

/** A rope of clay along points. */
export function rope(points, r, mat, seg = 40) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve, seg, r, 10, false), mat);
}

/** Flat sign with text baked in a canvas, on a clay slab. */
export function signPlane(tex, h, o = {}) {
  const w = h * (tex.userData.aspect || 1);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, transparent: true, emissive: o.emissive ?? 0x000000, emissiveMap: o.emissive ? tex : null, emissiveIntensity: o.emissiveIntensity ?? 1, alphaTest: 0.02 }),
  );
  m.receiveShadow = true;
  return m;
}

/** Wood planks, bricks and paving as painted clay, drawn once into canvases. */
export function plankTex() {
  const r = rng(3);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d9a66b';
    g.fillRect(0, 0, w, h);
    const rows = 8;
    for (let i = 0; i < rows; i++) {
      const y = (i * h) / rows;
      let x = -r() * 200;
      while (x < w) {
        const len = 180 + r() * 160;
        const tone = 0.9 + r() * 0.2;
        g.fillStyle = `rgb(${Math.round(217 * tone)},${Math.round(166 * tone)},${Math.round(107 * tone)})`;
        g.fillRect(x + 2, y + 2, len - 4, h / rows - 4);
        x += len;
      }
    }
    g.strokeStyle = 'rgba(120,78,40,0.35)';
    g.lineWidth = 3;
    for (let i = 0; i <= rows; i++) {
      g.beginPath();
      g.moveTo(0, (i * h) / rows);
      g.lineTo(w, (i * h) / rows);
      g.stroke();
    }
  }, { repeat: [2, 2] });
}

export function brickTex(base = '#b5644a', mortar = '#e0c9ad') {
  const r = rng(9);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, w, h);
    const rows = 10;
    const bh = h / rows;
    const bw = w / 5;
    const c = new THREE.Color(base);
    for (let j = 0; j < rows; j++) {
      for (let i = -1; i < 6; i++) {
        const t = 0.86 + r() * 0.28;
        g.fillStyle = `rgb(${Math.round(c.r * 255 * t)},${Math.round(c.g * 255 * t)},${Math.round(c.b * 255 * t)})`;
        const x = i * bw + (j % 2 ? bw / 2 : 0);
        g.beginPath();
        g.roundRect(x + 5, j * bh + 5, bw - 10, bh - 10, 9);
        g.fill();
      }
    }
  }, { repeat: [1, 1] });
}

export function pavingTex(base = '#55525f', line = '#403e4a') {
  const r = rng(21);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = line;
    g.fillRect(0, 0, w, h);
    const n = 6;
    const s = w / n;
    const c = new THREE.Color(base);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const t = 0.88 + r() * 0.24;
        g.fillStyle = `rgb(${Math.round(c.r * 255 * t)},${Math.round(c.g * 255 * t)},${Math.round(c.b * 255 * t)})`;
        g.beginPath();
        g.roundRect(i * s + 4, j * s + 4, s - 8, s - 8, 12);
        g.fill();
      }
    }
  }, { repeat: [3, 3] });
}
