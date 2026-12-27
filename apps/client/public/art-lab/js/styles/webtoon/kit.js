// Webtoon kit: hard two-tone cel shading with cool shadows, screentone dots at
// the shadow edge, a sharp rim light and tinted ink outlines (inverted hull).
// No PBR and no real lights: one key direction, one optional warm lamp.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Scene-wide light script. Every material of a view shares these uniform objects. */
export function makeEnv(o = {}) {
  return {
    uLightDir: { value: V3(...(o.light || [0.5, 0.8, 0.6])).normalize() },
    uLit: { value: new THREE.Color(...(o.lit || [1, 1, 1])) },
    uShade: { value: new THREE.Color(...(o.shade || [0.66, 0.6, 0.84])) },
    uRimDir: { value: V3(...(o.rimDir || [-0.6, 0.4, -0.7])).normalize() },
    uRimCol: { value: new THREE.Color(o.rimCol ?? 0xffffff) },
    uPointPos: { value: V3(...(o.pointPos || [0, 100, 0])) },
    uPointCol: { value: new THREE.Color(...(o.pointCol || [1, 1, 1])) },
    uPointRange: { value: o.pointRange ?? 0.001 },
    uPointMix: { value: o.pointMix ?? 0 },
    uDot: { value: o.dot ?? 7 },
    uTone: { value: o.tone ?? 1 },
    ink: new THREE.Color(o.ink ?? 0x2a1c3a),
    inkScale: o.inkScale ?? 1,
  };
}

const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying vec2 vUv;
void main() {
  vUv = uv; vObj = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = mv.xyz; vN = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor; uniform vec3 uLightDir; uniform vec3 uLit; uniform vec3 uShade;
uniform vec3 uRimDir; uniform vec3 uRimCol; uniform vec3 uPointPos; uniform vec3 uPointCol;
uniform float uPointRange; uniform float uPointMix; uniform float uDot; uniform float uTone;
uniform float uEdge; uniform float uRim; uniform float uRimStart; uniform float uOpacity; uniform float uToneOn;
uniform sampler2D uMap; uniform float uUseMap;
uniform sampler2D uFace; uniform sampler2D uFace2; uniform float uBlink; uniform vec4 uFaceRect; uniform float uUseFace;
uniform float uBandY; uniform vec3 uBandCol; uniform float uUseBand;
varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying vec2 vUv;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vV);
  vec3 base = uColor;
  float alpha = uOpacity;
  if (uUseMap > 0.5) { vec4 t = texture2D(uMap, vUv); base *= t.rgb; alpha *= t.a; }
  if (uUseFace > 0.5 && vObj.z > 0.0) {
    vec2 f = (vObj.xy - uFaceRect.xy) / uFaceRect.zw;
    if (f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0) {
      vec4 t = mix(texture2D(uFace, f), texture2D(uFace2, f), uBlink);
      base = mix(base, t.rgb, t.a);
    }
  }
  if (uUseBand > 0.5) {
    float a = atan(vObj.x, vObj.z);
    float tooth = abs(fract(a * 5.5 + 0.2) - 0.5) * 2.0;
    float h = 0.002 + 0.011 * tooth * tooth * tooth;
    float d = abs(vObj.y - (uBandY - 0.016 * a * a));
    base = mix(base, uBandCol, (1.0 - smoothstep(h, h + 0.0012, d)) * step(abs(a), 1.9));
  }
  vec3 L = normalize((viewMatrix * vec4(uLightDir, 0.0)).xyz);
  float ndl = dot(N, L);
  float lit = smoothstep(uEdge - 0.012, uEdge + 0.012, ndl);
  float band = clamp((ndl - (uEdge - 0.34)) / 0.34, 0.0, 1.0);
  vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uDot;
  float dd = length(fract(q) - 0.5);
  lit = max(lit, (1.0 - smoothstep(band * 0.5 - 0.06, band * 0.5, dd)) * uTone * uToneOn);
  vec3 col = base * mix(uShade, uLit, lit);
  vec3 P = (viewMatrix * vec4(uPointPos, 1.0)).xyz - vV; float pd = length(P);
  float pa = (1.0 - smoothstep(uPointRange * 0.94, uPointRange, pd)) * smoothstep(0.0, 0.06, dot(N, P / pd) + 0.15);
  col = mix(col, base * uPointCol, pa * uPointMix);
  vec3 R = normalize((viewMatrix * vec4(uRimDir, 0.0)).xyz);
  float fres = 1.0 - max(dot(N, V), 0.0);
  float rim = smoothstep(uRimStart, uRimStart + 0.03, fres) * smoothstep(0.0, 0.06, dot(N, R));
  col = mix(col, uRimCol, rim * uRim);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

const INK_VERT = /* glsl */ `
uniform float uW;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  mv.xyz += n * uW * max(0.4, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const INK_FRAG = /* glsl */ `
uniform vec3 uInk;
void main() { gl_FragColor = vec4(uInk, 1.0); 
  #include <colorspace_fragment>
}`;

let whiteTex = null;
const white = () => {
  if (!whiteTex) {
    whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    whiteTex.needsUpdate = true;
  }
  return whiteTex;
};

/** Per-view kit bound to one light script. */
export function makeKit(env) {
  const inkCache = new Map();

  function toon(color, o = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: o.side ?? THREE.FrontSide,
      transparent: o.opacity !== undefined || !!o.transparent,
      depthWrite: o.depthWrite ?? true,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uLightDir: env.uLightDir, uLit: env.uLit, uShade: env.uShade, uRimDir: env.uRimDir, uRimCol: env.uRimCol,
        uPointPos: env.uPointPos, uPointCol: env.uPointCol, uPointRange: env.uPointRange, uPointMix: env.uPointMix,
        uDot: env.uDot, uTone: env.uTone,
        uEdge: { value: o.edge ?? 0.05 },
        uRim: { value: o.rim ?? 0.85 },
        uRimStart: { value: o.rimStart ?? 0.66 },
        uOpacity: { value: o.opacity ?? 1 },
        uToneOn: { value: o.tone ?? 1 },
        uMap: { value: o.map || white() }, uUseMap: { value: o.map ? 1 : 0 },
        uFace: { value: o.face || white() }, uFace2: { value: o.face2 || o.face || white() }, uBlink: { value: 0 },
        uFaceRect: { value: new THREE.Vector4(...(o.faceRect || [0, 0, 1, 1])) }, uUseFace: { value: o.face ? 1 : 0 },
        uBandY: { value: o.bandY ?? 0 }, uBandCol: { value: new THREE.Color(o.bandCol ?? 0xffffff) }, uUseBand: { value: o.bandCol !== undefined ? 1 : 0 },
      },
    });
  }

  function inkMat(w = 1, color) {
    const c = color ? new THREE.Color(color) : env.ink;
    const key = `${w}|${c.getHexString()}`;
    if (!inkCache.has(key)) {
      inkCache.set(key, new THREE.ShaderMaterial({
        vertexShader: INK_VERT, fragmentShader: INK_FRAG, side: THREE.BackSide,
        uniforms: { uW: { value: 0.0021 * w * env.inkScale }, uInk: { value: c } },
      }));
    }
    return inkCache.get(key);
  }

  /** Mesh with an ink hull. `hard` geometries get welded smooth normals for the hull. */
  function mesh(geo, mat, o = {}) {
    const m = new THREE.Mesh(geo, mat);
    if (o.ink !== 0 && o.ink !== false) {
      let g = geo;
      if (o.hard) g = weld(geo.clone());
      const hull = new THREE.Mesh(g, inkMat(o.ink ?? 1, o.inkColor));
      hull.userData.hull = true;
      m.add(hull);
    }
    return m;
  }

  const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, transparent: o.opacity !== undefined || !!o.map || !!o.transparent, opacity: o.opacity ?? 1, map: o.map || null, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });

  return { env, toon, mesh, inkMat, flat };
}

/** Weld duplicate vertices and recompute smooth normals (closes seams for shading and hulls). */
export function weld(geo) {
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const g = mergeVertices(geo, 1e-5);
  g.computeVertexNormals();
  return g;
}

/** Solid of revolution from an [r, y] profile (ascending y), squashed front-to-back by sz. */
export function lathe(pts, sz = 1, seg = 40) {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg);
  g.scale(1, 1, sz);
  return weld(g);
}

/** Tapered limb segment with rounded ends; origin at the top joint, hanging down -y. */
export function limb(r1, r2, len, sz = 1, seg = 20) {
  const pts = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const a = (-Math.PI / 2) + (i / n) * (Math.PI / 2);
    pts.push([Math.cos(a) * r2, -len + Math.sin(a) * r2]);
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
  }
  return lathe(pts, sz, seg);
}

export function ellipsoid(rx, ry, rz, x = 0, y = 0, z = 0, seg = 28) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.scale(rx, ry, rz);
  g.translate(x, y, z);
  return weld(g);
}

/**
 * Closed thick sheet from two surfaces. outer(u,v) and inner(u,v) return [x,y,z].
 * Used for hair sheets, open jackets, skirts: closed solids so ink hulls work.
 */
export function thickGrid(nu, nv, outer, inner, wrapU = false) {
  const cols = nu + 1;
  const rows = nv + 1;
  const pos = [];
  for (const fn of [outer, inner]) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pos.push(...fn(i / nu, j / nv));
  }
  const O = (i, j) => j * cols + i;
  const I = (i, j) => rows * cols + j * cols + i;
  const idx = [];
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      quad(O(i, j), O(i + 1, j), O(i + 1, j + 1), O(i, j + 1));
      quad(I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j));
    }
  }
  for (let i = 0; i < nu; i++) {
    quad(O(i, 0), I(i, 0), I(i + 1, 0), O(i + 1, 0));
    quad(O(i, nv), O(i + 1, nv), I(i + 1, nv), I(i, nv));
  }
  if (!wrapU) {
    for (let j = 0; j < nv; j++) {
      quad(O(0, j), O(0, j + 1), I(0, j + 1), I(0, j));
      quad(O(nu, j), I(nu, j), I(nu, j + 1), O(nu, j + 1));
    }
  }
  // Orient so the outer surface faces away from the inner one.
  const a = V3(pos[0], pos[1], pos[2]);
  const mid = O(Math.floor(nu / 2), Math.floor(nv / 2)) * 3;
  const b = O(Math.floor(nu / 2) + 1, Math.floor(nv / 2)) * 3;
  const c = O(Math.floor(nu / 2), Math.floor(nv / 2) + 1) * 3;
  const p0 = V3(pos[mid], pos[mid + 1], pos[mid + 2]);
  const e1 = V3(pos[b], pos[b + 1], pos[b + 2]).sub(p0);
  const e2 = V3(pos[c], pos[c + 1], pos[c + 2]).sub(p0);
  const im = I(Math.floor(nu / 2), Math.floor(nv / 2)) * 3;
  const out = p0.clone().sub(V3(pos[im], pos[im + 1], pos[im + 2]));
  void a;
  if (e1.cross(e2).dot(out) < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const w = mergeVertices(g, 1e-5);
  w.computeVertexNormals();
  return w;
}

/**
 * Shell of revolution patch: profile [r, y] ascending, angles a0..a1 (0 = front, like
 * LatheGeometry), thickness inward. hem(a) may lower/raise the bottom edge per angle.
 */
export function revShell(profile, a0, a1, th, sz = 1, o = {}) {
  const nv = o.nv || 14;
  const nu = o.nu || 36;
  const at = (v) => {
    const f = v * (profile.length - 1);
    const i = Math.min(profile.length - 2, Math.floor(f));
    const t = f - i;
    return [profile[i][0] + (profile[i + 1][0] - profile[i][0]) * t, profile[i][1] + (profile[i + 1][1] - profile[i][1]) * t];
  };
  const mod = o.mod || (() => 1);
  const surf = (d) => (u, v) => {
    const a = a0 + (a1 - a0) * u;
    const [r, y] = at(v);
    const rr = (r - d) * mod(a, v);
    const dy = o.hem ? o.hem(a) * (1 - v) : 0;
    return [Math.sin(a) * rr, y + dy, Math.cos(a) * rr * sz];
  };
  return thickGrid(nu, nv, surf(0), surf(th), Math.abs(a1 - a0 - Math.PI * 2) < 1e-6);
}

/** Flattened tapering lock of hair along a curve. w(v) -> [halfWidth, halfThickness]; out = thickness direction. */
export function strand(pts, w, out = [0, 0, 1], n = 22, m = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)));
  const o = V3(...out).normalize();
  const pos = [];
  const idx = [];
  for (let j = 0; j <= n; j++) {
    const v = j / n;
    const p = curve.getPoint(v);
    const t = curve.getTangent(v);
    const b = t.clone().cross(o).normalize();
    const nn = b.clone().cross(t).normalize();
    const [hw, ht] = w(v);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2;
      pos.push(p.x + Math.cos(a) * b.x * hw + Math.sin(a) * nn.x * ht, p.y + Math.cos(a) * b.y * hw + Math.sin(a) * nn.y * ht, p.z + Math.cos(a) * b.z * hw + Math.sin(a) * nn.z * ht);
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < m; i++) {
      const a = j * m + i;
      const b2 = j * m + ((i + 1) % m);
      const c = (j + 1) * m + ((i + 1) % m);
      const d = (j + 1) * m + i;
      idx.push(a, b2, c, a, c, d);
    }
  }
  // caps
  const top = pos.length / 3;
  const p0 = curve.getPoint(0);
  const p1 = curve.getPoint(1);
  pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  for (let i = 0; i < m; i++) {
    idx.push(top, (i + 1) % m, i);
    idx.push(top + 1, n * m + i, n * m + ((i + 1) % m));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure faces point outward
  const nrm = g.attributes.normal;
  const c0 = curve.getPoint(0.5);
  const k = Math.floor(n / 2) * m;
  const pv = V3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]).sub(c0);
  if (pv.dot(V3(nrm.getX(k), nrm.getY(k), nrm.getZ(k))) < 0) {
    for (let q = 0; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

/** Round tube along points (cables, straps, drawstrings). */
export function tube(pts, r, seg = 24, closed = false) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), closed), seg, r, 8, closed);
}

export function box(w, h, d, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}
