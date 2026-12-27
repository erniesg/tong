// Low-poly character: about 4.5 heads tall, a faceted gem of a head with a
// flat front plane for a minimal face, hair as chunky wedges and slabs,
// clothes as faceted shells. Built from the shared look schema.
import * as THREE from 'three';
import { flat, shade, mix, mesh, grid, ring, prism, box, ico, rad, wire } from './kit.js';
import { colorOf } from '../../shared/look.js';

/** Dusk colour script for the same palette indices: no pure black, no pure white. */
export const PAL = {
  skin: ['#fbdcc8', '#f1c7a6', '#dca783', '#b98360', '#875b43'],
  hair: ['#241e2e', '#4c3631', '#7d5239', '#cda56e', '#e895b2', '#6f83cc', '#e2dcd4'],
  eye: ['#6a3f24', '#96602f', '#30283a', '#6488a6', '#6c8c54'],
  top: ['#2f2a38', '#f5eee3', '#e2634c', '#4f80cf', '#8ec09b', '#efc468', '#c5a7e2'],
  bottom: ['#5a7ca6', '#2f2a38', '#e3d7c5', '#81957f', '#9c4d54'],
  shoe: ['#f5eee3', '#2f2a38', '#e2634c'],
};
const C = (look, key) => colorOf(look, key, PAL);

export const HY = 1.53;
const PROFILE = [[0.207, 0.001], [0.172, 0.105], [0.108, 0.168], [0.045, 0.188], [-0.065, 0.177], [-0.135, 0.126], [-0.188, 0.06], [-0.207, 0.001]];
function headR(y) {
  if (y >= PROFILE[0][0]) return PROFILE[0][1];
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [y0, r0] = PROFILE[i];
    const [y1, r1] = PROFILE[i + 1];
    if (y <= y0 && y >= y1) return r0 + ((r1 - r0) * (y0 - y)) / (y0 - y1);
  }
  return PROFILE[PROFILE.length - 1][1];
}
const A7 = [-35, 35, 80, 130, 180, 230, 280].map(rad);
function headPt(y, a, k = 1, add = 0) {
  const r = headR(y) * k + add;
  const chin = y < -0.065 ? (-0.065 - y) * 0.2 * Math.max(0, Math.cos(a)) : 0;
  return [r * Math.sin(a), y, r * Math.cos(a) * 0.98 + chin];
}
const deg = (a) => Math.abs((((a * 180) / Math.PI + 540) % 360) - 180); // 0 front … 180 back

const silver = () => flat(0xdfe2ea, { rough: 0.35, metal: 0.6 });

/** A tube along centres with given radii: ponytail, cords. */
function tubeAlong(centers, radii, sides = 5) {
  const cs = centers.map((c) => new THREE.Vector3(...c));
  const X = new THREE.Vector3(1, 0, 0);
  return grid(cs.length, ring(sides, 0), (j, a) => {
    const t = (cs[Math.min(cs.length - 1, j + 1)].clone().sub(cs[Math.max(0, j - 1)])).normalize();
    const n = new THREE.Vector3().crossVectors(t, X).normalize();
    const p = cs[j].clone().addScaledVector(X, Math.sin(a) * radii[j]).addScaledVector(n, Math.cos(a) * radii[j]);
    return [p.x, p.y, p.z];
  }, { closed: true, capStart: true, capEnd: true });
}

// ── Face ────────────────────────────────────────────────────
const EYES = {
  almond: { w: 0.037, h: 0.029, pts: [[-1, -0.02], [-0.45, 0.5], [0.35, 0.56], [1, 0.14], [0.45, -0.42], [-0.4, -0.46]] },
  round: { w: 0.031, h: 0.033, pts: [[-1, 0], [-0.62, 0.62], [0, 0.82], [0.62, 0.62], [1, 0], [0.62, -0.62], [0, -0.78], [-0.62, -0.62]] },
  cat: { w: 0.038, h: 0.028, pts: [[-1, -0.16], [-0.4, 0.4], [0.4, 0.62], [1.08, 0.46], [0.5, -0.3], [-0.35, -0.46]] },
  droopy: { w: 0.037, h: 0.029, pts: [[-1, 0.16], [-0.4, 0.58], [0.4, 0.46], [1.05, -0.16], [0.45, -0.5], [-0.4, -0.42]] },
};

function buildFace(look, headMesh, skinHex) {
  const g = new THREE.Group();
  const ray = new THREE.Raycaster();
  const dir = new THREE.Vector3(0, 0, -1);
  headMesh.updateMatrixWorld(true);
  const surfZ = (x, y) => {
    ray.set(new THREE.Vector3(x, y, 1), dir);
    const hit = ray.intersectObject(headMesh, false)[0];
    return hit ? hit.point.z : 0.14;
  };
  /** A flat polygon draped on the face. Geometry is relative to (cx, cy) so it can scale for a blink. */
  const facet = (pts, cx, cy, color, lift, o = {}) => {
    const contour = pts.map(([x, y]) => new THREE.Vector2(x, y));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const cz = surfZ(cx, cy);
    const P = pts.map(([x, y]) => [x, y, surfZ(cx + x, cy + y) - cz + lift]);
    const v = [];
    for (const t of tris) {
      const [a, b, c] = t.map((i) => P[i]);
      const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      for (const q of nz < 0 ? [a, c, b] : [a, b, c]) v.push(...q);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    const mat = o.basic ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }) : flat(color, { opacity: o.opacity, depthWrite: o.opacity === undefined, rough: o.rough });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, cy, cz);
    m.receiveShadow = !o.basic;
    return m;
  };

  const sh = EYES[look.eyeShape] || EYES.almond;
  const s = look.eyeSize || 1;
  const w = sh.w * s;
  const h = sh.h * s;
  const EX = 0.06;
  const EY = -0.014;
  const ink = 0x2c2233;
  const eyes = [];
  for (const side of [-1, 1]) {
    const P = sh.pts.map(([x, y]) => [side * x * w, y * h]);
    if (side < 0) P.reverse();
    const eye = new THREE.Group();
    const base = facet(P, side * EX, EY, ink, 0.004, { basic: true });
    eye.position.copy(base.position);
    base.position.set(0, 0, 0);
    eye.add(base);
    // iris: a lighter gem inside the dark shape, and one glint
    const ir = Math.min(w, h) * 0.52;
    const iris = ring(6, 30).map((a) => [Math.sin(a) * ir, Math.cos(a) * ir + h * 0.02]);
    const im = facet(iris, side * EX, EY, mix(C(look, 'eyeColor'), 0xffe9d0, 0.08), 0.0065, { basic: true });
    im.position.sub(eye.position);
    eye.add(im);
    const gl = facet([[-ir * 0.75, ir * 0.25], [-ir * 0.2, ir * 0.85], [-ir * 0.05, ir * 0.3]], side * EX, EY, 0xfff4e6, 0.009, { basic: true });
    gl.position.sub(eye.position);
    eye.add(gl);
    g.add(eye);
    eyes.push(eye);

    // upper edge of this eye, inner → outer, for lash line, liner and crease
    const top = sh.pts.filter(([, y]) => y > -0.25).sort((a, b) => a[0] - b[0]);
    const band = (off, thick, grow = 0) => {
      const up = top.map(([x, y], i) => [side * x * w * (1 + grow), (y + off + thick * (0.6 + 0.4 * (i / (top.length - 1)))) * h]);
      const lo = top.map(([x, y]) => [side * x * w * (1 + grow), (y + off) * h]).reverse();
      const poly = [...lo, ...up];
      if (side > 0) poly.reverse();
      return poly;
    };
    if (look.liner) {
      g.add(facet(band(-0.06, 0.3), side * EX, EY, ink, 0.0052, { basic: true }));
      const o = top[top.length - 1];
      const flick = [[o[0] * w * 0.72, (o[1] - 0.12) * h], [o[0] * w + 0.024 * s, o[1] * h + 0.02 * s], [o[0] * w * 0.9, (o[1] + 0.3) * h]].map(([x, y]) => [side * x, y]);
      if (side > 0) flick.reverse();
      g.add(facet(flick, side * EX, EY, ink, 0.0056, { basic: true }));
    } else {
      g.add(facet(band(-0.04, 0.14), side * EX, EY, mix(ink, skinHex, 0.25), 0.0052));
    }
    if (look.eyelid === 'double') {
      // The crease repeats the eye's own upper edge, clearly above it.
      g.add(facet(band(0.5, 0.12, 0.04), side * EX, EY, shade(skinHex, 0.76), 0.003));
    }
    const tilt = look.eyeShape === 'droopy' ? -0.22 : look.eyeShape === 'cat' ? 0.2 : 0.06;
    const bw = 0.036;
    const brow = [[-bw, -0.004 - tilt * bw * 0.5], [bw * 0.9, 0.004 + tilt * bw * 0.5], [bw, -0.003 + tilt * bw * 0.5], [-bw * 0.92, -0.012 - tilt * bw * 0.5]].map(([x, y]) => [side * x, y]);
    if (side > 0) brow.reverse();
    g.add(facet(brow, side * EX, EY + h * 0.9 + 0.036, shade(C(look, 'hairColor'), 0.92), 0.004));
    if (look.blush) {
      const br = 0.021;
      g.add(facet(ring(5, 0).map((a) => [Math.sin(a) * br * 1.15, Math.cos(a) * br * 0.7]), side * 0.074, -0.066, 0xf29a8c, 0.0022, { opacity: 0.3 }));
    }
  }
  g.add(facet([[-0.008, 0.004], [0.008, 0.004], [0, -0.01]], 0, -0.064, shade(skinHex, 0.9), 0.003));
  const lip = 0xc8746c;
  const my = -0.112;
  if (look.mouth === 'smile') g.add(facet([[-0.028, 0.006], [-0.012, 0.0], [0.012, 0.0], [0.028, 0.006], [0.013, -0.009], [-0.013, -0.009]], 0, my, lip, 0.004));
  else if (look.mouth === 'pout') g.add(facet([[-0.016, 0], [-0.006, 0.01], [0.006, 0.01], [0.016, 0], [0.008, -0.012], [-0.008, -0.012]], 0, my, lip, 0.004));
  else g.add(facet([[-0.024, 0.003], [0, 0.007], [0.024, 0.003], [0.014, -0.007], [-0.014, -0.007]], 0, my, lip, 0.004));
  g.traverse((o) => (o.castShadow = false));
  return { group: g, eyes, zAt: surfZ };
}

// ── Hair ────────────────────────────────────────────────────
function buildHair(look, hatOn) {
  const g = new THREE.Group();
  const hex = C(look, 'hairColor');
  const mat = flat(hex, { rough: 0.7 });
  const matD = flat(shade(hex, 0.86), { rough: 0.7 });
  const tuck = look.earring !== 'none'; // left ear (+x) shows the earring
  const sway = new THREE.Group();
  g.add(sway);

  // Skull cap: follows the head, hairline higher at the front.
  const AC = [-35, 0, 35, 80, 130, 180, 230, 280].map(rad);
  const bottom = (a) => (deg(a) < 40 ? 0.12 : deg(a) < 100 ? 0.035 : -0.05);
  const cap = grid(4, AC, (j, a) => {
    if (j === 0) return [0, 0.228, -0.012];
    const lo = bottom(a);
    const y = [0, 0.176, Math.max(0.108, lo + 0.014), lo][j];
    return headPt(y, a, 1.09, 0.012);
  }, { closed: true });
  g.add(mesh(cap, mat));

  // Fringe
  if (look.bangs === 'full') {
    const AF = [-66, -38, -13, 13, 38, 66].map(rad);
    const hem = [-0.03, 0.026, 0.034, 0.03, 0.024, -0.03];
    const fr = grid(3, AF, (j, a, i) => {
      const y = [0.155, 0.095, hem[i]][j];
      return headPt(y, a, 1.1 + j * 0.012, 0.016 + j * 0.004);
    }, { thick: 0.03 });
    g.add(mesh(fr, mat));
  } else if (look.bangs === 'curtain') {
    for (const s of [-1, 1]) {
      const AF = [4, 30, 58, 76].map((d) => rad(d * s));
      const hem = [0.118, 0.07, -0.02, -0.075];
      const fr = grid(3, AF, (j, a, i) => {
        const y = 0.16 - (0.16 - hem[i]) * [0, 0.55, 1][j];
        return headPt(y, a, 1.105 + j * 0.01, 0.016);
      }, { thick: 0.028 });
      g.add(mesh(fr, mat));
    }
  } else {
    for (const s of [-1, 1]) {
      if (s === 1 && tuck) continue;
      const AF = [56, 80].map((d) => rad(d * s));
      const fr = grid(2, AF, (j, a) => headPt([0.06, -0.045][j], a, 1.1, 0.012), { thick: 0.024 });
      g.add(mesh(fr, mat));
    }
  }

  // Back of the head: every style has it; the +x side stops short of a tucked ear.
  const backHead = (yEnd, rMin) => {
    const AB = [tuck ? 102 : 80, 130, 180, 230, 280].map(rad);
    const ys = [0.06, (0.06 + yEnd) / 2, yEnd];
    return grid(3, AB, (j, a) => {
      const y = ys[j];
      const r = Math.max(headR(y) * 1.1 + 0.012, rMin);
      return [r * Math.sin(a), y, r * Math.cos(a) * 0.98];
    }, { thick: 0.034 });
  };

  if (look.hair === 'long') {
    g.add(mesh(backHead(-0.17, 0.165), mat));
    const AS = [100, 140, 180, 220, 260].map(rad);
    const ys = [-0.1, -0.3, -0.5, -0.66];
    const rs = [0.172, 0.19, 0.184, 0.158];
    const hemJ = [0.0, 0.02, 0.008, 0.024, 0.004];
    const slab = grid(4, AS, (j, a, i) => [rs[j] * Math.sin(a), ys[j] - (j === 3 ? hemJ[i] : 0), rs[j] * Math.cos(a) * 0.62 - 0.07], { thick: 0.045, axis: [0, -0.07] });
    const sm = mesh(slab, mat);
    sway.position.set(0, -0.12, -0.1);
    sm.position.set(0, 0.12, 0.1);
    sway.add(sm);
    for (const s of [-1, 1]) {
      if (s === 1 && tuck) continue;
      const lock = mesh(prism([0.032, 0.024], [0.02, 0.013], 0.44, 4, { off: 45, dz: 0.012 }), matD, s * 0.162, 0.035, 0.07);
      lock.rotation.z = s * 0.05;
      g.add(lock);
    }
  } else if (look.hair === 'bob') {
    const AB = [tuck ? 98 : 56, ...(tuck ? [] : [80]), 130, 180, 230, 280, 304].map(rad);
    const ys = [0.06, -0.06, -0.155, -0.19];
    const bob = grid(4, AB, (j, a) => {
      const r = [headR(0.06) * 1.1 + 0.012, 0.212, 0.224, 0.186][j];
      return [r * Math.sin(a), ys[j], r * Math.cos(a) * 0.98];
    }, { thick: 0.036 });
    g.add(mesh(bob, mat));
  } else {
    g.add(mesh(backHead(-0.11, 0.15), mat));
    if (look.hair === 'ponytail') {
      const y0 = hatOn ? -0.03 : 0.12;
      const tail = tubeAlong([[0, y0, -0.17], [0, y0 - 0.01, -0.3], [0, y0 - 0.2, -0.38], [0, y0 - 0.42, -0.34], [0, y0 - 0.5, -0.3]], [0.04, 0.066, 0.056, 0.03, 0.006], 5);
      sway.position.set(0, y0, -0.2);
      const tm = mesh(tail, mat);
      tm.position.set(0, -y0, 0.2);
      sway.add(tm);
      g.add(mesh(prism(0.05, 0.05, 0.03, 6), flat(0xe2634c), 0, y0 + 0.012, -0.215).rotateX(1.2));
    } else if (look.hair === 'short') {
      if (!hatOn) {
        for (const [x, y, z, rz, rx] of [[-0.07, 0.2, 0.07, 0.5, 0.5], [0.05, 0.215, 0.02, -0.4, 0.2], [0.11, 0.17, 0.06, -0.9, 0.4], [-0.02, 0.215, -0.07, 0.1, -0.5]]) {
          const t = mesh(new THREE.ConeGeometry(0.055, 0.075, 4), mat, x, y - 0.012, z);
          t.rotation.set(rx, 0.6, rz);
          g.add(t);
        }
      }
    } else if (look.hair === 'buns') {
      for (const s of [-1, 1]) {
        const b = mesh(ico(0.08, 0, 0.012, s + 3), mat);
        if (hatOn) b.position.set(s * 0.125, -0.075, -0.15);
        else b.position.set(s * 0.125, 0.215, -0.03);
        g.add(b);
      }
    }
  }
  return { group: g, sway };
}

function buildHat(look) {
  if (look.hat === 'none') return null;
  const g = new THREE.Group();
  const hex = PAL.top[(look.topColor + 2) % PAL.top.length];
  const mat = flat(hex);
  const AC = [-35, 0, 35, 58, 80, 130, 180, 230, 280, 302].map(rad);
  // A crown ring: the head's outline at height yRef, shrunk by k, lifted to y.
  const crown = (y, yRef, a, k, pad) => {
    const p = headPt(yRef, a, 1.17, pad);
    return [p[0] * k, y, p[2] * k];
  };
  if (look.hat === 'cap') {
    const bottom = (a) => (deg(a) < 40 ? 0.112 : deg(a) < 100 ? 0.07 : 0.03);
    const dome = grid(5, AC, (j, a) => {
      if (j === 0) return [0, 0.256, -0.012];
      if (j === 1) return crown(0.243, 0.12, a, 0.42, 0.02);
      if (j === 2) return crown(0.2, 0.12, a, 0.84, 0.02);
      const lo = bottom(a);
      return headPt(j === 3 ? Math.max(0.126, lo + 0.02) : lo, a, 1.17, 0.02);
    }, { closed: true });
    g.add(mesh(dome, mat));
    const AB = [-42, -21, 0, 21, 42].map(rad);
    const brim = grid(2, AB, (j, a) => {
      const p = headPt(0.112, a, 1.17, 0.016 + j * 0.115);
      return [p[0] * (j ? 0.66 : 1), p[1] - j * 0.022, p[2]];
    }, { thick: 0.012 });
    g.add(mesh(brim, flat(shade(hex, 0.78))));
    g.add(mesh(ico(0.015, 0), flat(shade(hex, 0.78)), 0, 0.258, -0.012));
  } else {
    const bottom = (a) => (deg(a) < 40 ? 0.095 : deg(a) < 100 ? 0.045 : -0.005);
    const dome = grid(5, AC, (j, a) => {
      if (j === 0) return [0, 0.282, -0.03];
      if (j === 1) return crown(0.268, 0.12, a, 0.4, 0.022).map((v, i) => (i === 2 ? v - 0.022 : v));
      if (j === 2) return crown(0.215, 0.12, a, 0.84, 0.022).map((v, i) => (i === 2 ? v - 0.012 : v));
      const lo = bottom(a);
      return headPt(j === 3 ? Math.max(0.13, lo + 0.03) : lo, a, 1.17, 0.022);
    }, { closed: true });
    g.add(mesh(dome, mat));
    const cuff = grid(2, AC, (j, a) => headPt(bottom(a) + j * 0.06, a, 1.2, 0.022), { closed: true, thick: 0.02 });
    g.add(mesh(cuff, flat(shade(hex, 0.86))));
    g.add(mesh(ico(0.04, 0, 0.01, 5), flat(0xf5eee3), 0, 0.306, -0.03));
  }
  return g;
}

function buildGlasses(look, zAt) {
  if (look.glasses === 'none') return null;
  const g = new THREE.Group();
  const frame = flat(0x3a3040, { rough: 0.5 });
  const lens = new THREE.MeshBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  const cx = 0.062;
  const cy = -0.014;
  const R = 0.04;
  const zf = zAt(cx, cy) + 0.024;
  for (const s of [-1, 1]) {
    if (look.glasses === 'round') {
      const rim = mesh(new THREE.TorusGeometry(R, 0.0042, 4, 8), frame, s * cx, cy, zf);
      rim.rotation.z = Math.PI / 8;
      const gl = new THREE.Mesh(new THREE.CircleGeometry(R, 8), lens);
      gl.position.set(s * cx, cy, zf);
      gl.rotation.z = Math.PI / 8;
      g.add(rim, gl);
    } else {
      const w = R * 2.05;
      const h = R * 1.45;
      g.add(wire([[-w / 2, h / 2, 0], [w / 2, h / 2, 0], [w / 2, -h / 2, 0], [-w / 2, -h / 2, 0], [-w / 2, h / 2, 0]].map(([x, y]) => [s * cx + x, cy + y, zf]), 0.0075, frame));
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lens);
      gl.position.set(s * cx, cy, zf);
      g.add(gl);
    }
    // Temple arm: bends out past the cheek and stays outside the head to the ear.
    const hx = cx + (look.glasses === 'round' ? R : R * 1.02);
    g.add(wire([[s * hx, cy + 0.004, zf], [s * 0.196, cy + 0.006, 0.062], [s * 0.207, cy + 0.004, -0.035]], 0.0065, frame));
  }
  const inner = cx - (look.glasses === 'round' ? R * 0.94 : R * 1.02);
  g.add(wire([[-inner, cy + 0.008, zf], [inner, cy + 0.008, zf]], 0.0065, frame));
  g.traverse((o) => (o.castShadow = false));
  return g;
}

function buildHead(look) {
  const head = new THREE.Group();
  const skinHex = C(look, 'skin');
  const skin = flat(skinHex, { rough: 0.85 });
  const skull = mesh(grid(PROFILE.length, A7, (j, a) => headPt(PROFILE[j][0], a), { closed: true }), skin);
  head.add(skull);
  const face = buildFace(look, skull, skinHex);
  head.add(face.group);
  for (const s of [-1, 1]) {
    const ear = mesh(box(0.022, 0.058, 0.036), skin, s * 0.186, -0.028, -0.004);
    ear.rotation.set(0, s * 0.25, s * -0.12);
    head.add(ear);
  }
  const hatOn = look.hat !== 'none';
  const hair = buildHair(look, hatOn);
  head.add(hair.group);
  const hat = buildHat(look);
  if (hat) head.add(hat);
  const gl = buildGlasses(look, face.zAt);
  if (gl) head.add(gl);

  let earring = null;
  if (look.earring === 'cross') {
    const sv = silver();
    earring = new THREE.Group();
    earring.add(mesh(new THREE.TorusGeometry(0.011, 0.003, 4, 6), sv, 0, -0.012, 0).rotateY(Math.PI / 2));
    earring.add(mesh(box(0.011, 0.078, 0.011), sv, 0, -0.064, 0));
    earring.add(mesh(box(0.042, 0.011, 0.011), sv, 0, -0.05, 0));
    earring.position.set(0.199, -0.052, 0.002);
    head.add(earring);
    for (const [y, z] of [[0.0, -0.012], [-0.016, -0.02]]) head.add(mesh(ico(0.006, 0), sv, 0.2, y - 0.004, z));
  } else if (look.earring === 'hoop') {
    const gold = flat(0xe6c16a, { rough: 0.35, metal: 0.6 });
    for (const s of [-1, 1]) head.add(mesh(new THREE.TorusGeometry(0.028, 0.0042, 4, 8), gold, s * 0.198, -0.082, 0).rotateY(Math.PI / 2));
  }
  return { group: head, eyes: face.eyes, sway: hair.sway, earring };
}

// ── Body ────────────────────────────────────────────────────
const T8 = ring(8, 22.5);
const loft = (rows, pad = 0, o = {}) => grid(rows.length, o.angles || T8, (j, a) => [(rows[j][1] + pad) * Math.sin(a), rows[j][0], (rows[j][2] + pad) * Math.cos(a)], { closed: !o.angles, capStart: o.capStart, capEnd: o.capEnd ?? true, thick: o.thick });
const SKIN_TORSO = [[0.93, 0.124, 0.086], [1.0, 0.118, 0.082], [1.13, 0.154, 0.106], [1.235, 0.17, 0.092], [1.272, 0.068, 0.058]];

function buildBody(look) {
  const skinHex = C(look, 'skin');
  const skin = flat(skinHex, { rough: 0.85 });
  const topHex = C(look, 'topColor');
  const botHex = C(look, 'bottomColor');
  const white = flat(0xf5eee3);
  const sv = silver();

  const lower = new THREE.Group();
  const upper = new THREE.Group();
  upper.position.y = 0.95;
  const up = new THREE.Group();
  up.position.y = -0.95;
  upper.add(up);

  up.add(mesh(loft(SKIN_TORSO), skin));
  up.add(mesh(prism(0.047, 0.044, 0.12, 6, { y0: 1.37 }), skin));

  let sleeve = null; // { mat, r:[upper0, upper1, fore1], short }
  let shoulderX = 0.2;
  const openShell = (rows, gapDeg, mat, thick = 0.014) => {
    const n = 8;
    const angles = Array.from({ length: n }, (_, i) => rad(gapDeg + (i / (n - 1)) * (360 - gapDeg * 2)));
    return mesh(loft(rows, 0, { angles, thick, capEnd: false }), mat);
  };
  if (look.top === 'leather') {
    const jm = flat(topHex, { rough: 0.5 });
    up.add(mesh(loft([[1.0, 0.124, 0.088], [1.13, 0.16, 0.112], [1.235, 0.174, 0.096], [1.262, 0.09, 0.07]], 0), white));
    const rows = [[1.005, 0.172, 0.124], [1.13, 0.18, 0.128], [1.238, 0.196, 0.112], [1.292, 0.098, 0.088]];
    up.add(openShell(rows, 24, jm));
    for (const s of [-1, 1]) {
      const a = rad(24 * s);
      // lapel: a folded-back triangle, and a silver zip down the front edge
      const edge = rows.map(([y, rx, rz]) => [rx * Math.sin(a) * 1.01, y, rz * Math.cos(a) * 1.01 + 0.004]);
      up.add(wire(edge.slice(0, 3), 0.008, sv));
      const lap = new THREE.BufferGeometry();
      const A = edge[2];
      const B = [edge[2][0] + s * 0.05, 1.19, edge[2][2] + 0.012];
      const Cc = [s * 0.062, 1.275, 0.082];
      lap.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...Cc], 3));
      lap.computeVertexNormals();
      up.add(mesh(lap, flat(shade(topHex, 1.25), { rough: 0.5 })));
      up.add(mesh(ico(0.008, 0), sv, s * 0.178, 1.243, 0.03));
    }
    up.add(mesh(box(0.05, 0.007, 0.007), sv, 0.11, 1.1, 0.123).rotateZ(-0.25));
    sleeve = { mat: jm, r: [0.054, 0.046, 0.038] };
  } else if (look.top === 'hoodie') {
    const hm = flat(topHex);
    shoulderX = 0.214;
    up.add(mesh(loft([[0.83, 0.186, 0.132], [0.88, 0.2, 0.142], [1.02, 0.19, 0.134], [1.14, 0.2, 0.137], [1.24, 0.202, 0.116], [1.29, 0.096, 0.086]], 0, { capStart: true }), hm));
    up.add(mesh(loft([[0.815, 0.178, 0.126], [0.85, 0.19, 0.136]], 0, { capStart: true, capEnd: false }), flat(shade(topHex, 0.88))));
    const hood = mesh(ico(0.115, 0, 0.012, 2), hm, 0, 1.3, -0.1);
    hood.scale.set(1.45, 0.7, 0.95);
    up.add(hood);
    up.add(mesh(box(0.21, 0.09, 0.02), flat(shade(topHex, 0.9)), 0, 0.95, 0.136));
    for (const s of [-1, 1]) up.add(mesh(box(0.008, 0.1, 0.008), white, s * 0.035, 1.19, 0.128));
    sleeve = { mat: hm, r: [0.064, 0.056, 0.05], cuff: flat(shade(topHex, 0.88)) };
  } else if (look.top === 'cardigan') {
    const km = flat(topHex);
    up.add(mesh(loft([[0.9, 0.156, 0.106], [1.0, 0.124, 0.088], [1.13, 0.16, 0.112], [1.235, 0.174, 0.096], [1.262, 0.09, 0.07]], 0), white));
    const rows = [[0.855, 0.186, 0.132], [1.0, 0.16, 0.116], [1.13, 0.182, 0.13], [1.238, 0.196, 0.112], [1.288, 0.1, 0.088]];
    up.add(openShell(rows, 17, km, 0.016));
    for (let i = 0; i < 3; i++) up.add(mesh(prism(0.011, 0.011, 0.008, 6).rotateX(Math.PI / 2), white, 0.052, 0.9 + i * 0.08, 0.125 - (i === 1 ? 0.014 : 0.004)));
    sleeve = { mat: km, r: [0.06, 0.052, 0.046], cuff: flat(shade(topHex, 0.88)) };
  } else {
    const tm = flat(topHex);
    up.add(mesh(loft([[0.87, 0.162, 0.112], [1.0, 0.132, 0.094], [1.13, 0.164, 0.115], [1.236, 0.18, 0.1], [1.268, 0.088, 0.072]], 0, { capStart: true }), tm));
    up.add(mesh(prism(0.03, 0.03, 0.006, 6).rotateX(Math.PI / 2), white, 0, 1.13, 0.117));
    sleeve = { mat: tm, r: [0.052, 0.044, 0.036], short: true };
  }
  if (look.necklace) {
    const n = mesh(new THREE.TorusGeometry(0.062, 0.0038, 4, 10), sv, 0, 1.268, 0.012);
    n.rotation.x = Math.PI / 2 + 0.42;
    up.add(n);
  }

  // Arms: shoulder → elbow → hand
  const arms = [];
  const elbows = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * shoulderX, 1.215, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    if (sleeve.short) {
      arm.add(mesh(prism(0.042, 0.036, 0.27, 5), skin));
      arm.add(mesh(prism(0.054, 0.05, 0.13, 5, { y0: 0.02 }), sleeve.mat));
      elbow.add(mesh(prism(0.036, 0.028, 0.25, 5), skin));
    } else {
      arm.add(mesh(prism(sleeve.r[0], sleeve.r[1], 0.275, 5, { y0: 0.015 }), sleeve.mat));
      elbow.add(mesh(prism(sleeve.r[1], sleeve.r[2], 0.245, 5), sleeve.mat));
      if (sleeve.cuff) elbow.add(mesh(prism(sleeve.r[2] + 0.004, sleeve.r[2] + 0.002, 0.035, 5, { y0: -0.215 }), sleeve.cuff));
    }
    const hand = mesh(ico(0.036, 0), skin, 0, -0.275, 0);
    hand.scale.set(0.75, 1.2, 0.55);
    elbow.add(hand);
    arm.add(elbow);
    up.add(arm);
    arms.push(arm);
    elbows.push(elbow);
  }

  // Bottoms: hips and legs share one material and meet without a band.
  const bm = flat(botHex);
  const legs = [];
  const knees = [];
  const skirt = look.bottom === 'skirt';
  if (skirt) {
    const A12 = ring(12, 15);
    const rows = [[0.93, 0.126, 0.088], [0.86, 0.15, 0.1], [0.63, 0.262, 0.205]];
    const sk = grid(3, A12, (j, a, i) => {
      const k = j > 0 && i % 2 ? 0.9 : 1;
      return [rows[j][1] * k * Math.sin(a), rows[j][0], rows[j][2] * k * Math.cos(a)];
    }, { closed: true });
    lower.add(mesh(sk, bm));
    lower.add(mesh(loft([[0.78, 0.14, 0.095], [0.85, 0.144, 0.096], [0.922, 0.12, 0.083]], 0, { capStart: true }), flat(shade(botHex, 0.72))));
  } else {
    lower.add(mesh(loft([[0.775, 0.146, 0.1], [0.86, 0.164, 0.11], [0.96, 0.129, 0.091]], 0, { capStart: true }), bm));
    lower.add(mesh(ico(0.008, 0), sv, 0, 0.94, 0.094));
  }
  const shoeHex = C(look, 'shoeColor');
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.078, 0.83, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.38;
    if (skirt) {
      leg.add(mesh(prism([0.07, 0.074], [0.054, 0.056], 0.395, 6), skin));
      knee.add(mesh(prism([0.052, 0.054], [0.038, 0.04], 0.37, 6), skin));
      knee.add(mesh(prism(0.044, 0.042, 0.1, 6, { y0: -0.26 }), white));
    } else if (look.bottom === 'wide') {
      leg.add(mesh(prism([0.084, 0.088], [0.088, 0.092], 0.415, 6, { y0: 0.02 }), bm));
      knee.add(mesh(prism([0.086, 0.09], [0.112, 0.118], 0.405, 6), bm));
    } else {
      leg.add(mesh(prism([0.084, 0.088], [0.064, 0.066], 0.415, 6, { y0: 0.02 }), bm));
      knee.add(mesh(prism([0.062, 0.064], [0.054, 0.056], 0.375, 6), bm));
    }
    // Shoe: a faceted wedge with its own sole
    const shoe = new THREE.Group();
    const boots = look.shoes === 'boots';
    const foot = [[-0.046, -0.072], [0.046, -0.072], [0.056, 0.03], [0.04, 0.132], [-0.04, 0.132], [-0.056, 0.03]];
    const topR = [[-0.042, -0.066, 0.085], [0.042, -0.066, 0.085], [0.046, 0.005, 0.085], [0.03, 0.085, 0.048], [-0.03, 0.085, 0.048], [-0.046, 0.005, 0.085]];
    const soleH = boots ? 0.036 : 0.022;
    const sm = flat(shoeHex, { rough: boots ? 0.5 : 0.9 });
    shoe.add(mesh(grid(2, foot, (j, a, i) => (j ? [topR[i][0], topR[i][2] + soleH, topR[i][1]] : [foot[i][0], soleH, foot[i][1]]), { closed: true, capEnd: true }), sm));
    shoe.add(mesh(grid(2, foot, (j, a, i) => [foot[i][0] * 1.04, j * soleH, foot[i][1] * 1.03], { closed: true, capStart: true, capEnd: true }), flat(boots ? shade(shoeHex, 0.6) : 0xf5eee3)));
    if (boots && look.bottom !== 'wide') shoe.add(mesh(prism(0.05, 0.047, 0.1, 6, { y0: 0.2 }), sm));
    shoe.position.y = -0.45;
    knee.add(shoe);
    leg.add(knee);
    lower.add(leg);
    legs.push(leg);
    knees.push(knee);
  }
  return { lower, upper, up, arms, elbows, legs, knees };
}

/**
 * @returns {{ group: THREE.Group, setPose: (name: string) => void, tick: (t: number) => void }}
 */
export function buildCharacter(look) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const body = buildBody(look);
  rig.add(body.lower, body.upper);
  const head = buildHead(look);
  head.group.position.y = HY;
  body.up.add(head.group);

  const [armR, armL] = body.arms; // index 0 is x<0: the character's right
  const [elR, elL] = body.elbows;
  const [legR, legL] = body.legs;
  const [knR, knL] = body.knees;
  const H = head.group;
  const all = [armR, armL, elR, elL, legR, legL, knR, knL, H, body.upper, body.lower, rig];
  let pose = 'idle';
  let base = {};
  function setPose(name) {
    pose = name;
    for (const o of all) o.rotation.set(0, 0, 0);
    rig.position.set(0, 0, 0);
    armR.rotation.z = -0.1;
    armL.rotation.z = 0.1;
    elR.rotation.x = -0.14;
    elL.rotation.x = -0.14;
    if (name === 'hip') {
      armR.rotation.set(0.12, 0, -0.72);
      elR.rotation.set(-0.45, 0, 1.7);
      armL.rotation.z = 0.12;
      body.upper.rotation.z = -0.045;
      body.lower.rotation.z = 0.035;
      legL.rotation.z = 0.07;
      legR.rotation.z = -0.02;
      H.rotation.set(0.02, 0.1, 0.07);
    } else if (name === 'sit') {
      legR.rotation.set(-1.45, 0, -0.06);
      legL.rotation.set(-1.45, 0, 0.06);
      knR.rotation.x = 1.4;
      knL.rotation.x = 1.5;
      armL.rotation.set(-0.5, 0, 0.12);
      elL.rotation.x = -0.9;
      armR.rotation.set(-0.5, 0, -0.12);
      elR.rotation.x = -0.9;
    } else if (name === 'dance') {
      armL.rotation.set(0, 0, 2.35);
      elL.rotation.set(0, 0, 0.55);
      armR.rotation.set(-0.3, 0, -0.85);
      elR.rotation.set(-1.25, 0, 0.3);
      legL.rotation.set(0, 0, 0.24);
      legR.rotation.set(-0.42, 0, -0.05);
      knR.rotation.x = 0.85;
      body.upper.rotation.set(0, 0.12, -0.1);
      body.lower.rotation.z = 0.05;
      H.rotation.set(-0.08, -0.25, 0.1);
    }
    base = { upZ: body.upper.rotation.z, hz: H.rotation.z, hy: H.rotation.y, aLz: armL.rotation.z, aRz: armR.rotation.z };
  }
  setPose('idle');

  function tick(t) {
    const b = Math.sin(t * 1.5);
    body.up.scale.set(1 + 0.006 * b, 1 + 0.007 * b, 1 + 0.012 * b);
    H.rotation.z = base.hz + 0.018 * Math.sin(t * 0.8);
    H.rotation.y = base.hy + 0.05 * Math.sin(t * 0.45);
    head.sway.rotation.x = 0.035 * Math.sin(t * 1.3) + 0.02 * Math.sin(t * 2.9);
    head.sway.rotation.z = 0.02 * Math.sin(t * 0.9);
    if (head.earring) head.earring.rotation.z = 0.12 * Math.sin(t * 2.1);
    const blink = t % 4.2 < 0.12 ? 0.12 : 1;
    for (const e of head.eyes) e.scale.y = blink;
    if (pose === 'dance') {
      const k = Math.sin(t * 2.6);
      armL.rotation.z = base.aLz + 0.14 * k;
      armR.rotation.z = base.aRz - 0.1 * k;
      body.upper.rotation.z = base.upZ + 0.04 * k;
      rig.position.y = 0.012 * Math.abs(k);
    } else if (pose === 'idle' || pose === 'hip') {
      body.upper.rotation.z = base.upZ + 0.012 * Math.sin(t * 0.7);
    }
  }
  return { group: root, rig, head: H, upper: body.upper, arms: body.arms, elbows: body.elbows, legs: body.legs, knees: body.knees, setPose, tick };
}
