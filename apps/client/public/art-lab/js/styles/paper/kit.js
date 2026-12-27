// Paper kit: every object is a flat shape cut from coloured stock. A piece is
// a thin extrusion so its cut edge shows the pale paper core, it carries a
// fibre grain, and it casts a real shadow on the layer behind it.
import * as THREE from 'three';
import { canvasTex, rng } from '../../shared/util.js';

let grain = null;
let edgeMat = null;
const cache = new Map();

export function resetPaper() {
  grain = null;
  edgeMat = null;
  cache.clear();
}

/** Hanji-like fibre grain; near white so it only tints the stock colour. */
export function grainTex() {
  if (grain) return grain;
  const r = rng(31);
  grain = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f7f5ef';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '90,70,40' : '255,255,255'},${0.03 + r() * 0.06})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 1100; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = r() * Math.PI * 2;
      const len = 8 + r() * 46;
      g.strokeStyle = r() < 0.55 ? `rgba(110,85,50,${0.04 + r() * 0.07})` : `rgba(255,255,255,${0.1 + r() * 0.2})`;
      g.lineWidth = 0.6 + r() * 1.1;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 10, y + Math.sin(a) * len * 0.5 + (r() - 0.5) * 10, x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
  }, { repeat: [1.7, 1.7] });
  return grain;
}

/** Paper stock. Options: emissive (vellum lit from behind), opacity (tissue/acetate), foil. */
export function paper(color, o = {}) {
  const key = `${typeof color === 'number' ? color.toString(16) : color}|${o.emissive ?? ''}|${o.emissiveIntensity ?? ''}|${o.opacity ?? ''}|${o.foil ?? ''}|${o.side ?? ''}|${o.plain ?? ''}`;
  let m = cache.get(key);
  if (m) return m;
  const g = grainTex();
  m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.foil ? 0.34 : 1,
    metalness: o.foil ? 0.75 : 0,
    map: o.foil || o.plain ? null : g,
    bumpMap: o.foil ? null : g,
    bumpScale: 0.5,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 1,
    transparent: o.opacity !== undefined,
    opacity: o.opacity ?? 1,
    depthWrite: o.opacity === undefined,
    side: o.side ?? THREE.FrontSide,
  });
  cache.set(key, m);
  return m;
}

export function edge() {
  if (!edgeMat) edgeMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 1 });
  return edgeMat;
}

export const T = 0.009;

/** Cut a shape out of stock: front/back in the stock colour, sides in pale core. */
export function cut(shape, color, o = {}) {
  const t = o.t ?? T;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: o.seg ?? 14 });
  const face = paper(color, o);
  const m = new THREE.Mesh(geo, [face, o.opacity !== undefined || o.emissive ? face : edge()]);
  m.position.z = o.z ?? 0;
  const lit = o.opacity === undefined;
  m.castShadow = o.cast ?? lit;
  m.receiveShadow = o.receive ?? (lit && !o.emissive);
  if (o.x !== undefined) m.position.x = o.x;
  if (o.y !== undefined) m.position.y = o.y;
  if (o.rz) m.rotation.z = o.rz;
  return m;
}

export const V = (x, y) => new THREE.Vector2(x, y);
export const P = (pts) => new THREE.Shape(pts.map(([x, y]) => V(x, y)));

/** Smooth closed outline through points. */
export function spline(pts, n = 72, tension = 0.5) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', tension);
  return new THREE.Shape(c.getPoints(n).map((p) => V(p.x, p.y)));
}

/** Resample an open polyline as a smooth curve. */
export function smoothLine(pts, n = 24, tension = 0.5) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', tension);
  return c.getPoints(n).map((p) => [p.x, p.y]);
}

/** Right-half outline (top to bottom) mirrored into a full closed outline. */
export function mirror(right) {
  const out = right.slice();
  for (let i = right.length - 1; i >= 0; i--) {
    const [x, y] = right[i];
    if (Math.abs(x) > 1e-6) out.push([-x, y]);
  }
  return out;
}

export function circle(r, cx = 0, cy = 0, n = 40) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return P(pts);
}

export function ellipse(rx, ry, cx = 0, cy = 0, n = 40) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return P(pts);
}

export function rrect(w, h, r = 0.02, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2;
  const y = cy - h / 2;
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

export function ringShape(ro, ri, cx = 0, cy = 0) {
  const s = circle(ro, cx, cy, 48);
  const hole = new THREE.Path();
  hole.absarc(cx, cy, ri, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** A sliver of paper along a polyline; `wf` is a width or a function of t in 0..1. */
export function sliver(pts, wf) {
  const n = pts.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const w = (typeof wf === 'function' ? wf(i / (n - 1)) : wf) / 2;
    L.push([pts[i][0] - ty * w, pts[i][1] + tx * w]);
    R.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
  }
  return P([...L, ...R.reverse()]);
}

/** Thread or wire. */
export function wire(points, r, color) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), r, 6, false), paper(color, { plain: 1 }));
  m.castShadow = true;
  return m;
}

/** A brass split pin. */
export function brad(x, y, z, r = 0.013) {
  const g = new THREE.Group();
  g.add(cut(circle(r, 0, 0, 20), '#d6a544', { foil: 1, t: 0.006 }));
  g.add(cut(rrect(r * 1.3, r * 0.22, 0.001), '#8f6a22', { foil: 1, t: 0.002, z: 0.006, cast: false }));
  g.position.set(x, y, z);
  return g;
}

/** Printing on paper: a texture laid flat on a piece. */
export function printed(tex, h, o = {}) {
  const w = h * (tex.userData.aspect || 1);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1, transparent: true, alphaTest: 0.02, emissive: o.emissive ?? 0x000000, emissiveMap: o.emissive ? tex : null, emissiveIntensity: o.emissiveIntensity ?? 1 }),
  );
  m.receiveShadow = !o.emissive;
  return m;
}

/** Darken or lighten a hex colour, returned as a hex string (stable cache key). */
export function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.r = Math.min(1, c.r * k);
  c.g = Math.min(1, c.g * k);
  c.b = Math.min(1, c.b * k);
  return '#' + c.getHexString();
}

/** Free geometries only (materials are shared through the cache). */
export function disposeGeo(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}
