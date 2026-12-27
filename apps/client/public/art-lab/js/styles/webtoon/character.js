// Webtoon heroine: about 6.5 heads tall, slim, long-legged, with a real jaw
// and a painted manhwa face. Everything is a closed solid so ink hulls work.
import * as THREE from 'three';
import { lathe, limb, ellipsoid, thickGrid, revShell, strand, tube, box, weld } from './kit.js';
import { paintFace, FACE_RECT } from './face.js';

const TAU = Math.PI * 2;
const D = Math.PI / 180;
const HEAD_Y = 1.63;
const WAIST_Y = 1.07;
const HIP_Y = 0.905;
const mixc = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ── Head ────────────────────────────────────────────────────
function headGeo() {
  const g = new THREE.SphereGeometry(1, 56, 44);
  g.rotateY(-Math.PI / 2); // seam to the back
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    let X;
    let Y;
    let Z;
    if (y >= 0) {
      X = x * 0.083;
      Y = y * 0.106;
      Z = z * (z > 0 ? 0.094 : 0.1);
    } else {
      const t = -y;
      X = x * 0.083 * (1 - 0.26 * Math.pow(t, 1.7));
      Y = y * 0.11;
      Z = z > 0 ? z * 0.094 * (1 - 0.1 * t * t) + 0.03 * Math.pow(t, 1.6) : z * 0.1 * (1 - 0.5 * t) + 0.03 * Math.pow(t, 1.6) * (1 + z);
    }
    // Flatter face plane and fuller cheeks: a superellipse cross-section in front.
    if (z > 0) {
      const r = Math.hypot(x, z);
      if (r > 1e-5) {
        const c = Math.abs(z) / r;
        const sn = Math.abs(x) / r;
        const n = 2.7;
        const k = 1 / Math.pow(Math.pow(c, n) + Math.pow(sn, n), 1 / n);
        const blend = Math.min(1, z * 3) * (y < 0.55 ? 1 : Math.max(0, 1 - (y - 0.55) / 0.3));
        const f = 1 + (k - 1) * blend;
        X *= f;
        Z = (Z - 0.03 * (y < 0 ? Math.pow(-y, 1.6) : 0)) * f + 0.03 * (y < 0 ? Math.pow(-y, 1.6) : 0);
      }
    }
    p.setXYZ(i, X, Y, Z);
  }
  return weld(g);
}

const HX = 0.091;
const HY = 0.115;
const HZ = 0.106;
/** Point on the hair ellipsoid: yaw from the front, pitch up, both in degrees. */
function hairP(yaw, pitch, k = 1, ky = k) {
  const a = yaw * D;
  const b = pitch * D;
  return [Math.sin(a) * Math.cos(b) * HX * k, Math.sin(b) * HY * ky + 0.004, Math.cos(a) * Math.cos(b) * HZ * k - 0.006];
}

function buildHair(K, look, pal, hatOn) {
  const g = new THREE.Group();
  const col = pal.hair[look.hairColor];
  const lum = new THREE.Color(col).getHSL({}).l;
  const band = lum < 0.3 ? mixc(col, '#aebcff', 0.3) : mixc(col, '#ffffff', 0.5);
  const mat = K.toon(col, { edge: 0.12, bandCol: band, bandY: 0.074, rim: 0.8, rimStart: 0.8 });
  const plain = K.toon(col, { edge: 0.12, rim: 0.8, rimStart: 0.8 });
  const add = (geo, m = plain, ink = 1) => {
    const me = K.mesh(geo, m, { ink });
    g.add(me);
    return me;
  };

  // Scalp cap with a hairline that dips at the temples and nape.
  const edge = (yaw) => -1.5 + 43.5 * Math.cos(yaw * D);
  const capS = (k) => (u, v) => {
    const yaw = u * 360;
    return hairP(yaw, lerp(90, edge(yaw), v), k);
  };
  add(thickGrid(64, 16, capS(1.0), capS(0.93), true), mat);

  const tuck = look.earring !== 'none';

  // Fringe
  if (look.bangs === 'full') {
    const half = 60;
    const hem = (yaw) => {
      const t = Math.abs(yaw) / half;
      const base = 10.5 - 30 * t * t * t + 1.4 * Math.sin(yaw * 0.31 + 1);
      const ph = ((yaw + 67) % 15) / 15;
      const slit = Math.max(0, 1 - Math.abs(ph - 0.5) / 0.085);
      return base + 13 * slit * (1 - t * 0.5);
    };
    const fr = (dk) => (u, v) => {
      const yaw = lerp(-half, half, u);
      const k = lerp(0.985, 1.075, Math.pow(v, 0.8)) - dk * lerp(0.4, 1, v);
      return hairP(yaw, lerp(64, hem(yaw), v), k);
    };
    add(thickGrid(160, 12, fr(0), fr(0.05)), mat);
  } else if (look.bangs === 'curtain') {
    for (const s of [-1, 1]) {
      const fr = (dk) => (u, v) => {
        const t = u;
        const yaw = s * lerp(2.5, 68, t);
        const hemP = 46 - 62 * Math.pow(t, 0.75);
        const k = lerp(0.985, 1.08, Math.pow(v, 0.8)) - dk * lerp(0.4, 1, v);
        return hairP(yaw, lerp(66, hemP, v), k);
      };
      add(thickGrid(36, 10, fr(0), fr(0.05)), mat);
    }
  }
  if (look.bangs !== 'full') {
    for (const s of [-1, 1]) {
      if (s === 1 && tuck) continue;
      add(strand([[s * 0.084, 0.012, 0.036], [s * 0.089, -0.04, 0.04], [s * 0.086, -0.09, 0.042], [s * 0.078, -0.128, 0.04]], (v) => [lerp(0.011, 0.002, v), 0.005], [s, 0, 0.4]));
    }
  }

  // Hair swept over the temple and behind the ear on the earring side
  if (tuck && look.hair !== 'buns' && look.hair !== 'ponytail') {
    add(strand([[0.066, 0.05, 0.062], [0.086, 0.022, 0.03], [0.0925, 0.0, -0.012], [0.09, -0.03, -0.05]], (v) => [lerp(0.016, 0.02, v), 0.0055], [1, 0, 0.2]), plain, 0.7);
  } else if (tuck) {
    add(strand([[0.066, 0.05, 0.062], [0.086, 0.03, 0.03], [0.092, 0.03, -0.012], [0.086, 0.04, -0.05]], (v) => [lerp(0.014, 0.012, v), 0.005], [1, 0, 0.2]), plain, 0.7);
  }

  // Back and sides
  const curtain = (o) => {
    const { y0, y1, rx, rz, cz, phi, th, hem } = o;
    const surf = (d) => (u, v) => {
      const y = lerp(y0, y1, v);
      const pL = phi(y, -1);
      const pR = phi(y, 1);
      const p = lerp(-pL, pR, u) * D;
      const dy = hem ? hem(p) * v * v : 0;
      const tp = lerp(1, 0.84, sstep(0.0, y0, y));
      return [Math.sin(p) * (rx(y) * tp - d), y + dy, -Math.cos(p) * (rz(y) * tp - d * 1.1) + cz(y)];
    };
    return thickGrid(o.nu || 48, o.nv || 22, surf(0), surf(th));
  };
  const sidePhi = (full, tucked) => (y, s) => {
    const t = sstep(-0.17, -0.07, y);
    return lerp(o70, s === 1 && tuck ? tucked : full, t);
  };
  const o70 = 68;
  if (look.hair === 'long') {
    add(curtain({
      y0: 0.075, y1: -0.5, th: 0.017,
      rx: (y) => lerp(0.116, 0.0955, sstep(-0.17, -0.07, y)) * (y < -0.36 ? lerp(1, 0.84, (-0.36 - y) / 0.14) : 1),
      rz: (y) => lerp(0.046, 0.11, sstep(-0.17, -0.07, y)),
      cz: (y) => lerp(-0.078, -0.006, sstep(-0.17, -0.07, y)),
      phi: sidePhi(113, 64),
      hem: (p) => 0.035 * Math.abs(((p * 3.2 + 10) % 1) - 0.5),
    }), plain);
    for (const s of [-1, 1]) {
      if (s === 1 && tuck) continue;
      add(strand([[s * 0.084, -0.02, 0.022], [s * 0.089, -0.1, 0.04], [s * 0.092, -0.2, 0.066], [s * 0.088, -0.3, 0.08], [s * 0.08, -0.385, 0.082]], (v) => [lerp(0.018, 0.004, Math.pow(v, 1.7)), lerp(0.009, 0.003, v)], [s * 0.6, 0, 1]));
    }
  } else if (look.hair === 'bob') {
    add(curtain({
      y0: 0.075, y1: -0.128, th: 0.02, nv: 16,
      rx: (y) => lerp(0.0955, 0.104, sstep(0.0, -0.1, y)) * (y < -0.1 ? lerp(1, 0.9, (-0.1 - y) / 0.028) : 1),
      rz: (y) => 0.111 * (y < -0.1 ? lerp(1, 0.92, (-0.1 - y) / 0.028) : 1),
      cz: () => -0.006,
      phi: (y, s) => (s === 1 && tuck ? 66 : 121),
      hem: (p) => 0.012 * Math.abs(((p * 2.2 + 10) % 1) - 0.5),
    }), plain);
  } else if (look.hair === 'short') {
    add(curtain({
      y0: 0.075, y1: -0.082, th: 0.016, nv: 12,
      rx: (y) => 0.0945 * (y < -0.04 ? lerp(1, 0.9, (-0.04 - y) / 0.042) : 1),
      rz: (y) => 0.109 * (y < -0.04 ? lerp(1, 0.88, (-0.04 - y) / 0.042) : 1),
      cz: () => -0.006,
      phi: (y, s) => (s === 1 && tuck ? 66 : 104),
      hem: (p) => 0.03 * Math.abs(((p * 3.4 + 10) % 1) - 0.5),
    }), plain);
  } else if (look.hair === 'ponytail') {
    const pts = hatOn
      ? [[0, -0.02, -0.105], [0, -0.035, -0.155], [0, -0.14, -0.168], [0, -0.26, -0.15], [0, -0.34, -0.135]]
      : [[0, 0.075, -0.09], [0, 0.1, -0.15], [0, 0.02, -0.19], [0, -0.14, -0.17], [0, -0.3, -0.15]];
    add(strand(pts, (v) => [lerp(0.02, 0.042, sstep(0, 0.35, v)) * lerp(1, 0.12, Math.pow(v, 2.2)), lerp(0.018, 0.026, sstep(0, 0.3, v)) * lerp(1, 0.2, Math.pow(v, 2.2))], [0, 0.3, -1], 26, 12));
    const tie = K.mesh(ellipsoid(0.02, 0.012, 0.02, pts[0][0], pts[0][1] + 0.004, pts[0][2] - 0.012), K.toon(0xd8472c), { ink: 0.8 });
    g.add(tie);
  } else if (look.hair === 'buns') {
    for (const s of [-1, 1]) {
      const c = hatOn ? [s * 0.056, -0.062, -0.094] : [s * 0.06, 0.116, -0.02];
      add(ellipsoid(0.043, 0.041, 0.043, ...c));
    }
  }
  return g;
}

function buildHat(K, look, pal) {
  if (look.hat === 'none') return null;
  const g = new THREE.Group();
  const col = pal.top[(look.topColor + 2) % pal.top.length];
  const mat = K.toon(col, { edge: 0.05 });
  if (look.hat === 'cap') {
    const edge = (yaw) => 7 + 20 * Math.cos(yaw * D);
    const dome = (k) => (u, v) => hairP(u * 360, lerp(90, edge(u * 360), v), k);
    g.add(K.mesh(thickGrid(56, 14, dome(1.135), dome(1.09), true), mat));
    const brim = (dy) => (u, v) => {
      const yaw = lerp(-56, 56, u);
      const b = hairP(yaw, edge(yaw) + 1, 1.12);
      const reach = 0.092 * Math.cos(yaw * D * 1.25);
      return [b[0] + Math.sin(yaw * D) * 0.02 * v, b[1] - 0.016 * v - dy, b[2] + reach * v];
    };
    g.add(K.mesh(thickGrid(28, 6, brim(0), brim(0.007)), K.toon(mixc(col, '#000000', 0.18))));
    g.add(K.mesh(ellipsoid(0.011, 0.006, 0.011, ...hairP(0, 90, 1.14)), mat, { ink: 0.6 }));
  } else {
    const edge = (yaw) => 4 + 24 * Math.cos(yaw * D);
    const dome = (k) => (u, v) => hairP(u * 360, lerp(90, edge(u * 360), v), k, k * lerp(1.14, 1, v * v));
    g.add(K.mesh(thickGrid(56, 14, dome(1.125), dome(1.08), true), mat));
    const cuff = (k) => (u, v) => hairP(u * 360, edge(u * 360) + lerp(17, -1.5, v), k);
    g.add(K.mesh(thickGrid(56, 4, cuff(1.175), cuff(1.11), true), K.toon(mixc(col, '#ffffff', 0.14))));
  }
  return g;
}

function buildGlasses(K, look) {
  if (look.glasses === 'none') return null;
  const g = new THREE.Group();
  const frame = K.flat(0x221a2a);
  const ex = 0.0385;
  const ey = -0.017;
  const z = 0.104;
  const lensMat = K.flat(0xdff0ff, { opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const glint = K.flat(0xffffff, { opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    let rim;
    let lens;
    let hw;
    if (look.glasses === 'round') {
      hw = 0.0275;
      rim = new THREE.Mesh(new THREE.TorusGeometry(hw, 0.0021, 8, 40), frame);
      lens = new THREE.Mesh(new THREE.CircleGeometry(hw, 32), lensMat);
    } else {
      hw = 0.0295;
      const hh = 0.02;
      const r = 0.007;
      const pts = [];
      const corner = (ox, oy, a0) => {
        for (let i = 0; i <= 5; i++) {
          const a = a0 + (i / 5) * (Math.PI / 2);
          pts.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r, 0]);
        }
      };
      corner(hw - r, hh - r, 0);
      corner(-hw + r, hh - r, Math.PI / 2);
      corner(-hw + r, -hh + r, Math.PI);
      corner(hw - r, -hh + r, Math.PI * 1.5);
      rim = new THREE.Mesh(tube(pts, 0.0021, 64, true), frame);
      lens = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])))), lensMat);
    }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.5, 0.006), glint);
    gl.rotation.z = 0.8;
    gl.position.set(-hw * 0.25, hw * 0.25, 0.0006);
    const eye = new THREE.Group();
    eye.add(rim, lens, gl);
    eye.position.set(s * ex, ey, z);
    eye.rotation.y = s * 0.16;
    g.add(eye);
    // Temple arm runs outside the skull to the ear, then under the hair.
    const ox = s * (ex + hw * Math.cos(0.16));
    g.add(new THREE.Mesh(tube([[ox, ey + 0.004, z - hw * 0.16], [s * 0.086, ey + 0.004, 0.064], [s * 0.0915, ey + 0.003, 0.02], [s * 0.092, ey - 0.002, -0.02]], 0.0018, 16), frame));
  }
  const hwb = look.glasses === 'round' ? 0.0275 : 0.0295;
  g.add(new THREE.Mesh(tube([[-(ex - hwb), ey + 0.005, z + 0.002], [0, ey + 0.009, z + 0.005], [ex - hwb, ey + 0.005, z + 0.002]], 0.0019, 8), frame));
  return g;
}

function buildHead(K, look, pal) {
  const head = new THREE.Group();
  const skinHex = pal.skin[look.skin];
  const face = paintFace(look, pal, false);
  const face2 = paintFace(look, pal, true);
  const skinMat = K.toon(skinHex, { edge: -0.22, tone: 0, face, face2, faceRect: FACE_RECT, rim: 0.7 });
  head.add(K.mesh(headGeo(), skinMat, { ink: 0.7 }));
  head.userData.faceMat = skinMat;
  const flatSkin = K.toon(skinHex, { edge: -1, tone: 0, rim: 0 });
  const nose = K.mesh(ellipsoid(0.0052, 0.0075, 0.0105), flatSkin, { ink: 0 });
  nose.rotation.x = 0.45;
  nose.position.set(0, -0.046, 0.0925);
  head.add(nose);
  for (const s of [-1, 1]) {
    head.add(K.mesh(ellipsoid(0.009, 0.019, 0.013, s * 0.082, -0.026, -0.006), K.toon(skinHex, { edge: -0.22, tone: 0 }), { ink: 0.5 }));
  }
  const hatOn = look.hat !== 'none';
  head.add(buildHair(K, look, pal, hatOn));
  const hat = buildHat(K, look, pal);
  if (hat) head.add(hat);
  const gl = buildGlasses(K, look);
  if (gl) head.add(gl);

  if (look.earring === 'cross') {
    const silver = K.toon(0xe8edf5, { edge: -0.3, tone: 0, rim: 1 });
    const e = new THREE.Group();
    e.add(new THREE.Mesh(new THREE.TorusGeometry(0.0055, 0.0013, 6, 16), K.flat(0xcfd6e2)));
    e.add(K.mesh(box(0.0052, 0.034, 0.004, 0, -0.026, 0), silver, { ink: 0.6, hard: true }));
    e.add(K.mesh(box(0.019, 0.0052, 0.004, 0, -0.019, 0), silver, { ink: 0.6, hard: true }));
    e.position.set(0.088, -0.05, -0.004);
    e.rotation.y = 0.35;
    head.add(e);
    for (const [y, z] of [[-0.004, -0.016], [-0.014, -0.019]]) head.add(K.mesh(ellipsoid(0.0032, 0.0032, 0.0032, 0.0905, y, z), silver, { ink: 0.5 }));
  } else if (look.earring === 'hoop') {
    for (const s of [-1, 1]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.002, 8, 28), K.flat(0xe9bd58));
      hoop.position.set(s * 0.088, -0.062, -0.004);
      hoop.rotation.y = Math.PI / 2 - s * 0.5;
      head.add(hoop);
    }
  }
  return head;
}

// ── Body ────────────────────────────────────────────────────
/** Soft chest shaping applied to the torso and every layer over it. */
function bust(geo, amt = 0.017) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (z <= 0) continue;
    const y = p.getY(i);
    const x = p.getX(i);
    const k = Math.exp(-(((y - 1.272) / 0.05) ** 2)) * Math.max(0, 1 - (x / 0.115) ** 2);
    p.setZ(i, z + amt * k * Math.min(1, z / 0.04));
  }
  geo.computeVertexNormals();
  return geo;
}
const move = (geo, y) => {
  geo.translate(0, -y, 0);
  return geo;
};

function buildBody(K, look, pal) {
  const skinHex = pal.skin[look.skin];
  const skin = K.toon(skinHex, { edge: 0.0 });
  const topHex = pal.top[look.topColor];
  const botHex = pal.bottom[look.bottomColor];
  const shoeHex = pal.shoe[look.shoeColor];
  const white = K.toon(0xf7f3ec, { edge: 0.0 });
  const silver = K.toon(0xdfe5ee, { edge: -0.3, tone: 0 });

  const hips = new THREE.Group();
  hips.position.y = HIP_Y;
  const torso = new THREE.Group();
  torso.position.y = WAIST_Y;
  const T = (geo, mat, o) => {
    const m = K.mesh(move(geo, WAIST_Y), mat, o);
    torso.add(m);
    return m;
  };

  // Skin torso and neck
  T(bust(lathe([[0, 1.05], [0.1, 1.05], [0.098, 1.1], [0.108, 1.17], [0.124, 1.25], [0.128, 1.31], [0.122, 1.365], [0.094, 1.405], [0.042, 1.43], [0, 1.435]], 0.62)), skin);
  const neck = K.mesh(limb(0.035, 0.038, 0.15), skin, { ink: 0.8 });
  neck.position.y = 1.545 - WAIST_Y;
  torso.add(neck);

  // Tops
  let up = [0.036, 0.029];
  let fo = [0.029, 0.021];
  let sleeveMat = skin;
  let shortSleeve = null;
  const topMat = K.toon(topHex, { edge: 0.02 });
  const innerTop = (y0) => T(bust(lathe([[0, y0], [0.112, y0], [0.109, Math.max(y0 + 0.01, 1.1)], [0.119, 1.2], [0.131, 1.25], [0.135, 1.31], [0.129, 1.365], [0.103, 1.398], [0, 1.4]].filter((p, i, a) => i === 0 || p[1] > a[i - 1][1] || p[0] !== a[i - 1][0]), 0.64)), white);
  const openShell = (prof, gap, sz, mat) => T(bust(revShell(prof, gap, TAU - gap, 0.012, sz, { nu: 48, nv: 16 }), 0.014), mat);
  if (look.top === 'leather') {
    innerTop(1.165);
    const gap = 0.44;
    const prof = [[0.134, 1.185], [0.146, 1.25], [0.151, 1.31], [0.147, 1.36], [0.118, 1.408], [0.074, 1.438], [0.056, 1.458]];
    openShell(prof, gap, 0.67, topMat);
    for (const s of [-1, 1]) {
      const a0 = s > 0 ? gap - 0.035 : TAU - gap - 0.012;
      T(bust(revShell(prof.map(([r, y]) => [r + 0.0025, y]), a0, a0 + 0.047, 0.006, 0.67, { nu: 3, nv: 16 }), 0.014), silver, { ink: 0 });
      const snap = K.mesh(ellipsoid(0.0045, 0.0045, 0.003, s * 0.03, 1.44 - WAIST_Y, 0.044), silver, { ink: 0.5 });
      torso.add(snap);
    }
    const zip = K.mesh(box(0.05, 0.0045, 0.004), silver, { ink: 0.5, hard: true });
    zip.position.set(0.108, 1.3 - WAIST_Y, 0.079);
    zip.rotation.set(0, 0.85, -0.12);
    torso.add(zip);
    up = [0.044, 0.037];
    fo = [0.037, 0.03];
    sleeveMat = topMat;
  } else if (look.top === 'hoodie') {
    T(bust(lathe([[0, 0.985], [0.14, 0.985], [0.16, 1.0], [0.163, 1.04], [0.157, 1.058], [0.166, 1.15], [0.168, 1.27], [0.16, 1.36], [0.127, 1.415], [0.072, 1.445], [0, 1.45]], 0.72), 0.01), topMat);
    T(ellipsoid(0.118, 0.056, 0.07, 0, 1.432, -0.078), topMat);
    T(bust(revShell([[0.172, 1.035], [0.174, 1.13]], -0.6, 0.6, 0.008, 0.72, { nu: 16, nv: 3 }), 0.01), K.toon(mixc(topHex, '#000000', 0.1)), { ink: 0.7 });
    for (const s of [-1, 1]) torso.add(new THREE.Mesh(tube([[s * 0.03, 1.425 - WAIST_Y, 0.082], [s * 0.034, 1.36 - WAIST_Y, 0.118], [s * 0.036, 1.29 - WAIST_Y, 0.128]], 0.0032, 10), K.flat(0xf7f3ec)));
    up = [0.053, 0.047];
    fo = [0.047, 0.037];
    sleeveMat = topMat;
  } else if (look.top === 'cardigan') {
    innerTop(1.03);
    const gap = 0.3;
    openShell([[0.147, 1.0], [0.151, 1.06], [0.147, 1.12], [0.153, 1.25], [0.156, 1.31], [0.149, 1.365], [0.12, 1.412], [0.084, 1.44]], gap, 0.69, topMat);
    for (let i = 0; i < 3; i++) {
      const y = 1.06 + i * 0.075;
      torso.add(K.mesh(ellipsoid(0.0075, 0.0075, 0.004, Math.sin(gap + 0.06) * 0.151, y - WAIST_Y, Math.cos(gap + 0.06) * 0.151 * 0.69 + 0.003), white, { ink: 0.6 }));
    }
    up = [0.047, 0.04];
    fo = [0.04, 0.034];
    sleeveMat = topMat;
  } else {
    T(bust(lathe([[0, 1.03], [0.119, 1.03], [0.113, 1.1], [0.127, 1.18], [0.14, 1.26], [0.144, 1.31], [0.137, 1.37], [0.101, 1.415], [0.054, 1.431], [0, 1.433]], 0.64)), topMat);
    shortSleeve = topMat;
  }
  if (look.necklace) {
    const pts = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      const f = Math.max(0, Math.cos(a));
      pts.push([Math.sin(a) * 0.052, 1.447 - 0.03 * f * f - WAIST_Y, Math.cos(a) * 0.036 + 0.022 * f * f + 0.004]);
    }
    torso.add(new THREE.Mesh(tube(pts, 0.0022, 56, true), K.flat(0xdfe5ee)));
  }

  // Arms: shoulder → elbow → hand
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * (look.top === 'hoodie' ? 0.142 : 0.135), 1.385 - WAIST_Y, 0);
    if (shortSleeve) {
      sh.add(K.mesh(limb(0.036, 0.029, 0.255), skin));
      sh.add(K.mesh(limb(0.047, 0.045, 0.095), shortSleeve));
    } else {
      sh.add(K.mesh(limb(up[0], up[1], 0.255), sleeveMat));
    }
    const el = new THREE.Group();
    el.position.y = -0.255;
    el.add(K.mesh(limb(fo[0], fo[1], 0.235), shortSleeve ? skin : sleeveMat));
    const hand = new THREE.Group();
    hand.position.y = -0.235;
    hand.add(K.mesh(ellipsoid(0.021, 0.041, 0.0135, 0, -0.034, 0), skin, { ink: 0.8 }));
    hand.add(K.mesh(ellipsoid(0.008, 0.02, 0.008, -s * 0.018, -0.022, 0.008), skin, { ink: 0.7 }));
    el.add(hand);
    sh.add(el);
    torso.add(sh);
    arms.push({ sh, el, hand });
  }

  // Bottoms. Hips and legs share one material and blend without any band.
  const botMat = K.toon(botHex, { edge: 0.02 });
  const skirt = look.bottom === 'skirt';
  const H = (geo, mat, o) => {
    const m = K.mesh(move(geo, HIP_Y), mat, o);
    hips.add(m);
    return m;
  };
  H(lathe([[0, 0.855], [0.05, 0.86], [0.105, 0.885], [0.138, 0.94], [0.137, 0.99], [0.122, 1.04], [0.106, 1.085], [0, 1.09]], 0.66), skirt ? K.toon(mixc(botHex, '#000000', 0.35)) : botMat);
  if (skirt) {
    const pleat = (a) => 1 + 0.05 * (((a / TAU) * 14) % 1);
    H(revShell([[0.205, 0.8], [0.188, 0.9], [0.152, 1.0], [0.114, 1.075], [0.108, 1.098]], 0, TAU, 0.008, 0.8, { nu: 112, nv: 8, mod: (a, v) => lerp(pleat(a), 1, v * v) }), botMat);
  } else {
    hips.add(K.mesh(ellipsoid(0.0055, 0.0055, 0.003, 0, 1.072 - HIP_Y, 0.071), silver, { ink: 0.5 }));
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(s * 0.073, 0, 0);
    const kn = new THREE.Group();
    kn.position.y = -0.41;
    const ft = new THREE.Group();
    ft.position.y = -0.41;
    if (skirt) {
      hip.add(K.mesh(limb(0.066, 0.046, 0.41), skin));
      kn.add(K.mesh(limb(0.046, 0.031, 0.41), skin));
      const sock = K.mesh(limb(0.039, 0.034, 0.15), white, { ink: 0.8 });
      sock.position.y = -0.26;
      kn.add(sock);
    } else if (look.bottom === 'wide') {
      hip.add(K.mesh(limb(0.075, 0.076, 0.41), botMat));
      kn.add(K.mesh(limb(0.076, 0.09, 0.425), botMat));
    } else {
      hip.add(K.mesh(limb(0.071, 0.051, 0.41), botMat));
      kn.add(K.mesh(limb(0.051, 0.04, 0.4), botMat));
    }
    const shoeMat = K.toon(shoeHex, { edge: 0.0 });
    if (look.shoes === 'boots') {
      const dark = K.toon(mixc(shoeHex, '#000000', 0.45));
      if (look.bottom !== 'wide') {
        const shaft = K.mesh(limb(0.045, 0.042, 0.13), shoeMat);
        shaft.position.y = 0.1;
        ft.add(shaft);
      }
      ft.add(K.mesh(ellipsoid(0.044, 0.04, 0.1, 0, -0.045, 0.04), shoeMat));
      ft.add(K.mesh(ellipsoid(0.048, 0.02, 0.108, 0, -0.068, 0.04), dark));
      ft.add(K.mesh(box(0.07, 0.03, 0.06, 0, -0.07, -0.02), dark, { hard: true }));
    } else {
      ft.add(K.mesh(ellipsoid(0.04, 0.036, 0.098, 0, -0.05, 0.042), shoeMat));
      ft.add(K.mesh(ellipsoid(0.043, 0.015, 0.105, 0, -0.071, 0.042), K.toon(0xfaf7f0)));
      ft.add(K.mesh(ellipsoid(0.03, 0.02, 0.034, 0, -0.056, 0.112), K.toon(0xfaf7f0), { ink: 0.7 }));
    }
    kn.add(ft);
    hip.add(kn);
    hips.add(hip);
    legs.push({ hip, kn, ft });
  }
  return { hips, torso, arms, legs };
}

export function buildCharacter(K, look, pal) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const body = buildBody(K, look, pal);
  rig.add(body.hips, body.torso);
  const head = buildHead(K, look, pal);
  head.position.y = HEAD_Y - WAIST_Y;
  head.scale.setScalar(1.2);
  body.torso.add(head);

  // Soft contact shadow, a flat ink-violet ellipse.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), new THREE.MeshBasicMaterial({ color: 0x3a2a5a, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1, 0.62, 1);
  shadow.position.y = 0.004;
  root.add(shadow);

  const [aR, aL] = body.arms; // index 0 is x<0: the character's right
  const [lR, lL] = body.legs;
  const { hips, torso } = body;
  let pose = 'idle';
  const all = [rig, hips, torso, head, aR.sh, aR.el, aR.hand, aL.sh, aL.el, aL.hand, lR.hip, lR.kn, lR.ft, lL.hip, lL.kn, lL.ft];
  function setPose(name) {
    pose = name;
    for (const o of all) o.rotation.set(0, 0, 0);
    rig.position.set(0, 0, 0);
    shadow.visible = true;
    aR.sh.rotation.z = -0.1;
    aL.sh.rotation.z = 0.1;
    aR.el.rotation.set(-0.12, 0, 0.1);
    aL.el.rotation.set(-0.12, 0, -0.1);
    if (name === 'hip') {
      hips.rotation.z = 0.05;
      torso.rotation.set(0, -0.08, -0.06);
      head.rotation.set(0.02, 0.14, 0.06);
      aL.sh.rotation.set(0.25, 0, 0.66);
      aL.el.rotation.set(-0.35, 0, -1.42);
      aL.hand.rotation.set(0, 0, -0.5);
      aR.sh.rotation.set(0.05, 0, -0.12);
      aR.el.rotation.set(-0.22, 0, 0.12);
      lL.hip.rotation.set(-0.14, 0, 0.1);
      lL.kn.rotation.x = 0.26;
      lR.hip.rotation.z = -0.04;
      rig.rotation.z = -0.0;
    } else if (name === 'sit') {
      rig.position.y = -0.375;
      for (const l of [lR, lL]) {
        l.hip.rotation.x = -1.5;
        l.kn.rotation.x = 1.42;
      }
      lR.hip.rotation.z = -0.06;
      lL.hip.rotation.z = 0.06;
      torso.rotation.set(0.06, 0, 0);
      aR.sh.rotation.set(-0.45, 0, -0.14);
      aR.el.rotation.set(-0.85, 0, 0.3);
      aL.sh.rotation.set(-0.3, 0, 0.16);
      aL.el.rotation.set(-0.95, 0, -0.3);
    } else if (name === 'dance') {
      hips.rotation.z = -0.09;
      torso.rotation.set(-0.04, 0.18, 0.12);
      head.rotation.set(-0.08, -0.3, -0.08);
      aL.sh.rotation.set(0, 0, 2.55);
      aL.el.rotation.set(0, 0, 0.55);
      aR.sh.rotation.set(-0.2, 0, -1.2);
      aR.el.rotation.set(-0.2, 0, -0.9);
      lL.hip.rotation.set(-0.5, 0, 0.3);
      lL.kn.rotation.x = 0.95;
      lR.hip.rotation.set(0.04, 0, -0.1);
      lR.kn.rotation.x = 0.06;
    }
  }
  setPose('idle');

  const faceMat = head.userData.faceMat;
  function tick(t) {
    const b = Math.sin(t * 1.6);
    torso.scale.y = 1 + 0.004 * b;
    faceMat.uniforms.uBlink.value = t % 4.2 < 0.13 ? 1 : 0;
    if (pose === 'dance') {
      const k = Math.sin(t * 5.4);
      rig.position.y = 0.012 * Math.abs(k);
      aL.sh.rotation.z = 2.55 + 0.1 * k;
      aR.sh.rotation.z = -1.2 - 0.12 * k;
      hips.rotation.z = -0.09 + 0.03 * k;
    }
  }
  return { group: root, rig, hips, torso, head, arms: body.arms, legs: body.legs, shadow, setPose, tick };
}
