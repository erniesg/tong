// Low-poly places: open vistas with depth behind the subject. A hand-made
// gradient sky, fog that flattens distance into silhouettes, one low sun.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { textTex, rng } from '../../shared/util.js';
import { flat, shade, mix, mesh, grid, ring, prism, box, ico, rad, wire, sign, skyDome, sunRig, jitter, grad, tint, TAU } from './kit.js';
import { buildCharacter } from './character.js';

const add = (parent, o, x = 0, y = 0, z = 0, ry = 0) => {
  o.position.set(x, y, z);
  if (ry) o.rotation.y = ry;
  parent.add(o);
  return o;
};

/** A faceted tree: tapered trunk and a jittered crown. */
function tree(h = 2.6, crown = 0xe98a6c, seed = 1) {
  const g = new THREE.Group();
  g.add(mesh(prism(0.09, 0.14, h * 0.55, 5, { y0: h * 0.55 }), flat(0x6b4a52)));
  const c = mesh(grad(ico(h * 0.36, 1, h * 0.12, seed), 0.78, 1.12), flat(crown, { vc: true }), 0, h * 0.72, 0);
  c.scale.y = 1.15;
  g.add(c);
  const c2 = mesh(grad(ico(h * 0.22, 0, h * 0.06, seed + 4), 0.8, 1.1), flat(crown, { vc: true }), h * 0.2, h * 0.5, h * 0.08);
  g.add(c2);
  return g;
}

/** Layered silhouettes far away: hills, a slim tower, a low skyline. Fog does the colour. */
function farCity(scene, o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed || 5);
  const hillCol = o.hill ?? 0x6a5488;
  const dir = o.dir ?? 0; // radians, where the tower hill sits (0 = -z)
  const at = (ang, dist) => [Math.sin(ang) * dist, -Math.cos(ang) * dist];
  // tower hill
  const [hx, hz] = at(dir, o.dist ?? 52);
  const hH = o.hillH ?? 11;
  const hill = mesh(jitter(new THREE.ConeGeometry(o.hillR ?? 26, hH, 9, 2), 3.2, 3), flat(hillCol), hx, hH / 2 - 1, hz);
  g.add(hill);
  const tower = new THREE.Group();
  tower.add(mesh(prism(0.5, 0.75, 7.5, 6, { y0: 7.5 }), flat(shade(hillCol, 1.25))));
  tower.add(mesh(prism(1.1, 0.8, 1.0, 8, { y0: 8.4 }), flat(shade(hillCol, 1.35))));
  tower.add(mesh(prism(0.12, 0.2, 3.4, 4, { y0: 11.8 }), flat(shade(hillCol, 1.35))));
  const beacon = mesh(ico(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xff8a7a, toneMapped: false }), 0, 11.9, 0);
  tower.add(beacon);
  add(g, tower, hx + 1.5, hH - 2.2, hz);
  // more hills around
  for (let i = 0; i < 9; i++) {
    const ang = dir + (i - 4) * 0.42 + (r() - 0.5) * 0.2;
    if (Math.abs(i - 4) < 1) continue;
    const d = 60 + r() * 30;
    const [x, z] = at(ang, d);
    g.add(mesh(jitter(new THREE.ConeGeometry(20 + r() * 16, 6 + r() * 7, 7, 1), 3, i), flat(shade(hillCol, 0.92 + r() * 0.2)), x, 2.2, z));
  }
  // skyline
  if (o.city === false) {
    g.traverse((m) => {
      m.castShadow = false;
      m.receiveShadow = false;
    });
    scene.add(g);
    return g;
  }
  const lit = new THREE.MeshBasicMaterial({ color: o.window ?? 0xffd39a, toneMapped: false });
  for (let i = 0; i < 34; i++) {
    const ang = dir + (i / 33 - 0.5) * 2.6;
    const d = (o.cityDist ?? 30) + r() * 14;
    const [x, z] = at(ang, d);
    const w = 1.6 + r() * 2.6;
    const h = (2.5 + r() * r() * 11) * (o.cityH ?? 1);
    const b = mesh(box(w, h, w * (0.7 + r() * 0.5)), flat(mix(o.city ?? 0x7a628f, 0xe7b9a8, r() * 0.25)), x, h / 2 - 0.3 + (o.cityY ?? 0), z);
    b.rotation.y = ang + (r() - 0.5) * 0.4;
    g.add(b);
    if (o.windows !== false) {
      for (let k = 0; k < 3; k++) {
        if (r() < 0.45) continue;
        const wq = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), lit);
        wq.position.set((r() - 0.5) * w * 0.6, (r() - 0.3) * h * 0.6, 0);
        const holder = new THREE.Group();
        holder.position.copy(b.position);
        holder.lookAt(0, b.position.y, 0);
        wq.position.z = w * 0.5 + 0.2;
        holder.add(wq);
        g.add(holder);
      }
    }
  }
  g.traverse((m) => {
    m.castShadow = false;
    m.receiveShadow = false;
  });
  scene.add(g);
  return g;
}

function birds(scene, n = 5) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0x5a4a6e, side: THREE.DoubleSide });
  const list = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.Group();
    const wing = (s) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, s * 0.3, 0.05, 0.06, s * 0.14, 0, -0.1], 3));
      const w = new THREE.Mesh(geo, m);
      return w;
    };
    const l = wing(-1);
    const rr = wing(1);
    b.add(l, rr);
    b.position.set(-8 + i * 1.4 + (i % 2) * 0.5, 6.5 + (i % 3) * 0.5, -14 - i * 0.8);
    g.add(b);
    list.push({ b, l, rr, off: i * 0.7 });
  }
  scene.add(g);
  return (t) => {
    for (const o of list) {
      const f = Math.sin(t * 5 + o.off) * 0.5;
      o.l.rotation.z = -f;
      o.rr.rotation.z = f;
      o.b.position.x += 0.004;
      if (o.b.position.x > 14) o.b.position.x = -14;
    }
  };
}

/** Hilltop at golden hour: where the turntable and the creator stand. */
export function buildKnoll(scene) {
  const sunDir = new THREE.Vector3(-0.72, 0.26, 0.64).normalize();
  scene.add(skyDome({ top: '#6f6cab', mid: '#f1a48e', low: '#ffd7a4', sun: sunDir.toArray(), glow: 0.75, midAt: 0.2 }));
  scene.fog = new THREE.Fog('#eaa893', 16, 95);
  sunRig(scene, { from: sunDir.clone().multiplyScalar(24).toArray(), sun: 2.9, sunCol: 0xffd3ab, sky: 0xc9c4f6, ground: 0xdba690, ambient: 1.25, extent: 5, soft: 6 });
  const fill = new THREE.DirectionalLight(0xffe6d6, 0.7);
  fill.position.set(2.5, 2.2, 5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xa9b6ff, 0.9);
  rim.position.set(4, 3, -5);
  scene.add(rim);

  const g = new THREE.Group();
  scene.add(g);
  // ground: a faceted hilltop, sage near the centre, plum where it falls away
  const A = ring(16, 0);
  const R = [0, 1.2, 2.6, 4.4, 7, 11, 17];
  const hill = grid(R.length, A, (j, a, i) => {
    const rr = R[j] * (1 + (j > 1 ? 0.08 * Math.sin(i * 2.3 + j) : 0));
    const y = -0.012 * rr * rr - (j > 1 ? 0.12 * Math.abs(Math.sin(i * 1.7 + j * 2.1)) : 0);
    return [rr * Math.sin(a), y, rr * Math.cos(a)];
  }, { closed: true });
  const near = new THREE.Color('#a9c2a2');
  const far = new THREE.Color('#8a6f8e');
  tint(hill, (x, y, z) => near.clone().lerp(far, Math.min(1, Math.hypot(x, z) / 11)));
  const ground = mesh(hill, flat(0xffffff, { vc: true }));
  ground.castShadow = false;
  g.add(ground);
  // stone tile to stand on
  add(g, mesh(prism(0.78, 0.84, 0.09, 7, { y0: 0.085, off: 12 }), flat(0xf0dcc8)), 0, 0, 0);
  add(g, mesh(prism(0.66, 0.66, 0.012, 7, { y0: 0.097, off: 12 }), flat(0xf7e9d8)), 0, 0, 0);
  const r = rng(3);
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = 1.5 + r() * 3.2;
    const rock = mesh(ico(0.12 + r() * 0.22, 0, 0.06, i), flat(mix(0xd9c2c0, 0x9a86a4, r())), Math.sin(a) * d, 0.02 - 0.012 * d * d, Math.cos(a) * d);
    rock.scale.y = 0.6;
    g.add(rock);
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU;
    const d = 1.1 + r() * 4.2;
    const tuft = mesh(new THREE.ConeGeometry(0.035 + r() * 0.03, 0.14 + r() * 0.14, 3), flat(mix(0x86ab98, 0xd6cf9c, r())), Math.sin(a) * d, 0.05 - 0.012 * d * d, Math.cos(a) * d);
    tuft.rotation.set((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.4);
    tuft.castShadow = false;
    g.add(tuft);
  }
  add(g, tree(3.1, 0xe8907c, 2), 3.4, -0.2, -3.4, 0.4);
  add(g, tree(2.2, 0xefb48a, 6), -3.6, -0.3, -2.6, 1.2);
  farCity(scene, { dir: -0.5, dist: 70, hill: 0x8b6a94, city: false, hillH: 13 });
  const flap = birds(scene, 5);
  return { tick: (t) => flap(t) };
}

/** Unlit colour above 1.0 so it glows through the bloom pass. */
const glow = (hex, k = 1.6) => {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  m.color.set(hex).multiplyScalar(k);
  return m;
};
const noShadow = (o) => {
  o.traverse((m) => {
    m.castShadow = false;
  });
  return o;
};

function stool(hex) {
  const g = new THREE.Group();
  g.add(mesh(prism(0.15, 0.2, 0.4, 6, { y0: 0.4 }), flat(hex)));
  g.add(mesh(prism(0.19, 0.17, 0.035, 6, { y0: 0.43 }), flat(shade(hex, 1.12))));
  return g;
}
function bottle() {
  const g = new THREE.Group();
  const m = flat(0x5fae7c, { rough: 0.35 });
  g.add(mesh(prism(0.046, 0.05, 0.2, 6, { y0: 0.2 }), m));
  g.add(mesh(prism(0.018, 0.042, 0.09, 6, { y0: 0.29 }), m));
  g.add(mesh(prism(0.02, 0.02, 0.025, 6, { y0: 0.315 }), flat(0xe6e2ea)));
  return g;
}
function cat(hex = 0xe9a36a) {
  const g = new THREE.Group();
  const m = flat(hex);
  const body = mesh(ico(0.16, 0, 0.02, 3), m, 0, 0.15, 0);
  body.scale.set(0.9, 0.95, 1.3);
  const head = mesh(ico(0.105, 0, 0.01, 5), m, 0, 0.33, 0.14);
  g.add(body, head);
  for (const s of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.04, 0.08, 3), m, s * 0.06, 0.44, 0.13));
  g.add(wire([[0, 0.08, -0.18], [0.1, 0.07, -0.28], [0.2, 0.16, -0.26], [0.22, 0.28, -0.2]], 0.04, m));
  return g;
}
function plant(scale = 1, leaf = 0x6f9a8c) {
  const g = new THREE.Group();
  g.add(mesh(prism(0.2, 0.14, 0.3, 6, { y0: 0.3 }), flat(0xd9805e)));
  const r = rng(4);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + r() * 0.4;
    const l = mesh(new THREE.ConeGeometry(0.11, 0.5 + r() * 0.3, 3), flat(mix(leaf, 0xb7c79a, r() * 0.5)), Math.sin(a) * 0.12, 0.55, Math.cos(a) * 0.12);
    l.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    g.add(l);
  }
  g.scale.setScalar(scale);
  return g;
}

/** A stacked Seoul villa: a block, a parapet, windows on the faces the camera sees. */
function villa(w, h, d, hex, r, o = {}) {
  const g = new THREE.Group();
  g.add(mesh(grad(box(w, h, d), 0.82, 1.06), flat(hex, { vc: true }), 0, h / 2, 0));
  g.add(mesh(box(w + 0.16, 0.14, d + 0.16), flat(shade(hex, 1.12)), 0, h + 0.07, 0));
  const floors = Math.max(1, Math.round(h / 1.25));
  const cols = Math.max(2, Math.round(w / 1.2));
  const dark = flat(0x4a4468, { rough: 0.4 });
  const lit = glow(0xffcf8c, 1.15);
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      if (r() < 0.12) continue;
      const on = r() < (o.lit ?? 0.42);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), on ? lit : dark);
      q.position.set(-w / 2 + (c + 0.5) * (w / cols), 0.7 + f * (h / floors), d / 2 + 0.012);
      g.add(q);
      const sill = mesh(box(0.6, 0.05, 0.1), flat(shade(hex, 1.18)), q.position.x, q.position.y - 0.31, d / 2 + 0.04);
      sill.castShadow = false;
      g.add(sill);
    }
    for (let c = 0; c < 2; c++) {
      if (r() < 0.3) continue;
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.52), r() < 0.35 ? lit : dark);
      q.position.set(-w / 2 - 0.012, 0.7 + f * (h / floors), -d / 4 + c * (d / 2));
      q.rotation.y = -Math.PI / 2;
      g.add(q);
    }
  }
  if (o.tank) {
    g.add(mesh(prism(0.42, 0.42, 0.62, 8, { y0: h + 0.95 }), flat(0xe8c66a)), mesh(box(0.9, 0.2, 0.9), flat(shade(hex, 0.8)), 0, h + 0.2, 0));
    g.children[g.children.length - 2].position.set(w * 0.2, 0, -d * 0.1);
    g.children[g.children.length - 1].position.set(w * 0.2, h + 0.24, -d * 0.1);
  }
  if (o.hut) g.add(mesh(box(1.2, 1.1, 1.3), flat(shade(hex, 0.9)), -w * 0.2, h + 0.62, -d * 0.15));
  return g;
}

function pole(h) {
  const g = new THREE.Group();
  const m = flat(0x5a4f6e);
  g.add(mesh(prism(0.07, 0.1, h, 6, { y0: h }), m));
  g.add(mesh(box(1.5, 0.08, 0.08), m, 0, h - 0.35, 0));
  g.add(mesh(box(1.0, 0.07, 0.07), m, 0, h - 0.85, 0));
  g.add(mesh(prism(0.17, 0.17, 0.5, 6, { y0: h - 1.05 }), flat(0x7a7090), 0.24, 0, 0));
  return g;
}
/** Sagging wire between two points. */
function sag(a, b, drop, mat, n = 7) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * drop, a[2] + (b[2] - a[2]) * t]);
  }
  return { obj: wire(pts, 0.022, mat), pts };
}

function steam(x, y, z, n = 3) {
  const g = new THREE.Group();
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const m = flat(0xfff3ea, { opacity: 0.5, depthWrite: false });
    const p = mesh(ico(0.07, 0, 0.02, i), m);
    p.castShadow = false;
    p.receiveShadow = false;
    g.add(p);
    puffs.push({ p, m, off: i / n, dx: i % 2 ? 0.05 : -0.05 });
  }
  g.position.set(x, y, z);
  return {
    group: g,
    tick(t) {
      for (const s of puffs) {
        const k = (t * 0.2 + s.off) % 1;
        s.p.position.set(s.dx * Math.sin(k * 5), k * 0.8, 0.03 * Math.cos(k * 4));
        s.p.rotation.y = t * 0.6 + s.off * 5;
        s.p.scale.setScalar(0.6 + k * 1.4);
        s.m.opacity = 0.5 * (1 - k) * Math.min(1, k * 5);
      }
    },
  };
}

export function buildStreet(scene, look) {
  const glowDir = new THREE.Vector3(0.6, 0.035, -0.8).normalize();
  scene.add(skyDome({ top: '#20244e', mid: '#6b4a86', low: '#f19c7c', sun: glowDir.toArray(), sunCol: '#ffb089', glow: 1.0, midAt: 0.15 }));
  scene.fog = new THREE.Fog('#7a588b', 13, 92);
  scene.add(new THREE.HemisphereLight(0x9296ea, 0x4e3858, 1.15));
  const dusk = new THREE.DirectionalLight(0xff9f88, 1.5);
  dusk.position.set(17, 6.5, -21);
  dusk.target.position.set(0, 0.5, -1);
  dusk.castShadow = true;
  dusk.shadow.mapSize.set(2048, 2048);
  Object.assign(dusk.shadow.camera, { left: -13, right: 13, top: 12, bottom: -8, near: 2, far: 60 });
  dusk.shadow.bias = -0.0005;
  dusk.shadow.normalBias = 0.04;
  dusk.shadow.radius = 5;
  scene.add(dusk, dusk.target);

  const set = new THREE.Group();
  scene.add(set);
  const r = rng(17);

  // Ground: the landing, the road in front, painted dashes
  const ground = mesh(new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2), flat(0x685b78), 0, 0, 6);
  ground.castShadow = false;
  set.add(ground);
  add(set, mesh(box(7.2, 0.07, 4.2), flat(0x83748f)), 0.6, 0.035, -1.0);
  for (let i = 0; i < 7; i++) add(set, noShadow(mesh(box(1.1, 0.012, 0.16), flat(0xe9d6c8))), -8 + i * 2.6, 0.008, 3.4);

  // ── Tent ──
  const TX = 0.5;
  const TZ = -0.8;
  const TW = 3.4;
  const TD = 2.2;
  const steel = flat(0xaeb2c8, { rough: 0.5, metal: 0.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(set, mesh(prism(0.032, 0.032, 2.15, 4, { y0: 2.15 }), steel), TX + (sx * TW) / 2, 0, TZ + (sz * TD) / 2);
  const roofGeo = new THREE.ConeGeometry(1, 0.62, 4, 1).rotateY(Math.PI / 4);
  const roof = mesh(grad(roofGeo, 0.86, 1.12), flat(0xee7a50, { vc: true }));
  roof.scale.set((TW + 0.5) / 1.414, 1, (TD + 0.5) / 1.414);
  add(set, roof, TX, 2.46, TZ);
  add(set, mesh(box(TW + 0.5, 0.06, TD + 0.5), flat(0xd9603c)), TX, 2.13, TZ);
  const valZ = TZ + TD / 2 + 0.25;
  const valX = TX - TW / 2 - 0.25;
  const valM = flat(0xc95030);
  add(set, mesh(box(TW + 0.5, 0.36, 0.04), valM), TX, 1.93, valZ);
  add(set, mesh(box(0.04, 0.36, TD + 0.5), valM), valX, 1.93, TZ);
  const pennants = (n, len) => {
    const v = [];
    for (let i = 0; i < n; i++) {
      const x0 = -len / 2 + (i * len) / n;
      v.push(x0, 0, 0, x0 + len / n, 0, 0, x0 + len / n / 2, -0.17, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    return mesh(geo, flat(0xd9603c));
  };
  add(set, pennants(11, TW + 0.5), TX, 1.75, valZ);
  add(set, pennants(7, TD + 0.5), valX, 1.75, TZ, Math.PI / 2);
  const signTex = textTex('포장마차', { font: '400 120px "Do Hyeon"', color: '#fff1dc', pad: 8 });
  add(set, sign(signTex, 0.25, { lit: true, color: 0xfff0dc }), TX, 1.94, valZ + 0.025);
  add(set, sign(signTex, 0.25, { lit: true, color: 0xfff0dc }), valX - 0.025, 1.94, TZ, -Math.PI / 2);
  add(set, mesh(box(TW, 1.98, 0.04), flat(0xf08c5c)), TX, 1.0, TZ - TD / 2);
  add(set, mesh(box(0.04, 1.98, TD), flat(0xe8804f)), TX + TW / 2, 1.0, TZ);

  // Counter and food
  const CZ = TZ - 0.35;
  add(set, mesh(box(3.0, 0.62, 0.66), flat(0xa7acc6, { rough: 0.6 })), TX, 0.31, CZ);
  add(set, mesh(box(3.12, 0.04, 0.78), flat(0xcdd1e4, { rough: 0.4 })), TX, 0.64, CZ);
  const top = 0.66;
  const pan = flat(0x8b91a8, { rough: 0.5 });
  const trayX = TX - 0.95;
  add(set, mesh(box(0.64, 0.06, 0.46), pan), trayX, top + 0.03, CZ);
  add(set, mesh(box(0.56, 0.04, 0.38), flat(0xe24c30, { rough: 0.5 })), trayX, top + 0.055, CZ);
  for (let i = 0; i < 10; i++) {
    const t = mesh(prism(0.03, 0.03, 0.1, 4), flat(0xfbe9d2));
    t.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.5, r() * TAU, 0, 'YXZ');
    add(set, t, trayX - 0.2 + r() * 0.4, top + 0.095, CZ - 0.12 + r() * 0.24);
  }
  for (let i = 0; i < 5; i++) add(set, noShadow(mesh(box(0.035, 0.012, 0.02), flat(0x7fbf6a))), trayX - 0.2 + r() * 0.4, top + 0.118, CZ - 0.12 + r() * 0.24, r() * 3);
  const potX = TX - 0.1;
  add(set, mesh(box(0.64, 0.2, 0.44), pan), potX, top + 0.1, CZ);
  add(set, mesh(box(0.56, 0.02, 0.36), flat(0xe3a24c, { rough: 0.3 })), potX, top + 0.195, CZ);
  for (let i = 0; i < 5; i++) {
    const sk = new THREE.Group();
    sk.add(mesh(prism(0.008, 0.008, 0.5, 4, { y0: 0.45 }), flat(0xdcb884)));
    for (let k = 0; k < 4; k++) {
      const c = mesh(box(0.1, 0.045, 0.03), flat(0xf1cf96), 0, 0.06 + k * 0.055, 0);
      c.rotation.z = k % 2 ? 0.5 : -0.5;
      sk.add(c);
    }
    sk.rotation.set(-0.28 + r() * 0.2, r() * TAU, 0.22 + r() * 0.2);
    add(set, sk, potX - 0.2 + i * 0.1, top + 0.16, CZ - 0.05 + r() * 0.1);
  }
  add(set, bottle(), TX + 0.62, top, CZ - 0.1);
  add(set, bottle(), TX + 0.77, top, CZ + 0.03);
  for (let i = 0; i < 2; i++) add(set, mesh(prism(0.034, 0.027, 0.06, 6, { y0: 0.06 }), flat(0xeef3f8, { rough: 0.3 })), TX + 0.5 + i * 0.42, top, CZ + 0.24);
  for (let i = 0; i < 4; i++) add(set, mesh(prism(0.05, 0.04, 0.07, 6, { y0: 0.07 }), flat(0xf5eee3)), TX + 1.2, top + i * 0.03, CZ - 0.12);
  const kettle = new THREE.Group();
  kettle.add(mesh(ico(0.115, 0), flat(0xe8bd52, { rough: 0.4 })));
  kettle.add(mesh(prism(0.02, 0.03, 0.14, 4).rotateZ(-1.9), flat(0xe8bd52, { rough: 0.4 }), 0.08, 0.0, 0));
  add(set, kettle, TX + 1.2, top + 0.1, CZ + 0.18);
  const st1 = steam(trayX, top + 0.14, CZ);
  const st2 = steam(potX, top + 0.24, CZ, 4);
  set.add(st1.group, st2.group);

  // Stools and people
  const SZ = TZ + 0.5;
  add(set, stool(0x5f9ea0), TX - 1.3, 0, SZ + 0.05);
  add(set, stool(0xe2634c), TX - 0.45, 0, SZ);
  add(set, stool(0xe2634c), TX + 0.45, 0, SZ + 0.04);
  add(set, stool(0x5f9ea0), TX + 1.25, 0, SZ + 0.32, 0.3);
  const haeun = buildCharacter(look);
  haeun.setPose('sit');
  haeun.arms[0].rotation.set(0, 0, -1.0);
  haeun.elbows[0].rotation.set(-1.25, 0, 0);
  haeun.arms[1].rotation.set(-0.35, 0, 0.1);
  haeun.elbows[1].rotation.set(-1.0, 0, 0);
  haeun.upper.rotation.set(0.04, 0.2, 0);
  haeun.head.rotation.set(0.02, 0.55, 0.04);
  const headBase = haeun.head.rotation.clone();
  add(set, haeun.group, TX - 0.45, -0.325, SZ, -1.25);
  const vendor = buildCharacter({ skin: 2, hair: 'buns', bangs: 'curtain', hairColor: 1, eyeShape: 'droopy', eyeSize: 0.95, eyelid: 'mono', eyeColor: 2, liner: false, mouth: 'smile', blush: true, top: 'cardigan', topColor: 2, bottom: 'wide', bottomColor: 1, shoes: 'sneakers', shoeColor: 0, glasses: 'round', hat: 'none', earring: 'none', necklace: false });
  vendor.arms[0].rotation.set(-0.7, 0, -0.15);
  vendor.elbows[0].rotation.set(-0.8, 0, 0);
  add(set, vendor.group, TX - 0.25, 0, CZ - 0.62, 0.15);
  vendor.group.scale.setScalar(0.94);
  add(set, mesh(box(0.3, 0.42, 0.02), flat(0x5f9ea0)), TX - 0.232, 0.86, CZ - 0.5, 0.15);

  // Bulbs along the eave, on to the pole
  const wireM = flat(0x3c3450);
  const bulbM = glow(0xffd08a, 2.2);
  const s1 = sag([TX - TW / 2 - 0.2, 1.72, valZ + 0.06], [TX + TW / 2 + 0.2, 1.72, valZ + 0.06], 0.12, wireM, 10);
  const s2 = sag([TX - TW / 2 - 0.2, 1.72, valZ + 0.06], [-2.9, 3.2, -2.1], 0.25, wireM, 8);
  set.add(s1.obj, s2.obj);
  const bulbs = [];
  for (const p of [...s1.pts.filter((_, i) => i % 2 === 1), ...s2.pts.filter((_, i) => i % 2 === 1)]) {
    const b = new THREE.Mesh(ico(0.05, 0), bulbM);
    b.position.set(p[0], p[1] - 0.07, p[2]);
    set.add(b);
    bulbs.push(b);
  }
  const warm = new THREE.PointLight(0xffbc7c, 11, 10, 1.7);
  warm.position.set(TX - 0.1, 1.7, TZ + 0.15);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1024, 1024);
  warm.shadow.bias = -0.003;
  warm.shadow.normalBias = 0.04;
  warm.shadow.radius = 5;
  set.add(warm);
  const spill = new THREE.PointLight(0xffa868, 7, 7, 2);
  spill.position.set(TX - 1.2, 1.5, valZ + 0.9);
  set.add(spill);

  // ── Hillside behind: retaining wall, steps, terrace, villas ──
  add(set, mesh(grad(box(30, 1.4, 0.5), 0.8, 1.05), flat(0x8a7c96, { vc: true })), 3, 0.7, -3.05);
  add(set, mesh(box(30, 0.1, 0.7), flat(0xa596ac)), 3, 1.45, -3.05);
  add(set, noShadow(mesh(box(34, 0.1, 16), flat(0x74677f))), 3, 1.35, -11.3);
  for (let i = 0; i < 7; i++) add(set, mesh(box(1.3, 0.2, 0.36), flat(i % 2 ? 0x9a8ba4 : 0x92839c)), 3.75, 0.1 + i * 0.2, -0.55 - i * 0.36);
  add(set, mesh(box(0.14, 1.5, 2.6), flat(0x8a7c96)), 4.48, 0.75, -1.75);
  const rail = flat(0x4f4664);
  for (let i = 0; i < 4; i++) add(set, mesh(prism(0.02, 0.02, 0.9, 4, { y0: 0.9 }), rail), 3.1, 0.2 + i * 0.4, -0.55 - i * 0.72);
  set.add(wire([[3.1, 1.1, -0.55], [3.1, 2.3, -2.71]], 0.03, rail));
  const V = (w, h, d, hex, x, z, o) => add(set, villa(w, h, d, hex, r, o), x, 1.4, z);
  V(3.6, 3.7, 3.2, 0xead5c4, -5.4, -6.2, { tank: true });
  V(3.9, 3.6, 3.4, 0x6f9a9c, -1.0, -7.4, { hut: true, lit: 0.5 });
  V(3.2, 3.0, 3.0, 0xcf7f70, 3.4, -6.4, { tank: true });
  V(3.6, 3.9, 3.2, 0x9d93b8, 7.6, -7.8, { hut: true });
  V(3.2, 2.6, 3.0, 0xe2c4a8, 11.6, -6.6, {});
  for (let i = 0; i < 7; i++) V(3 + r() * 1.5, 2.6 + r() * 2.6, 3, [0x8d7fa6, 0xb98c94, 0x7d8fa8, 0xc7a59a][i % 4], -12 + i * 4.3 + r(), -13 - r() * 2, { lit: 0.3, tank: r() < 0.5 });
  add(set, tree(2.8, 0x4c7480, 2), 1.4, 1.4, -4.3);
  add(set, tree(2.2, 0x5c6c8c, 7), -3.3, 1.4, -4.2, 1);
  add(set, tree(3.2, 0x4c7480, 9), 9.6, 1.4, -4.6, 2);

  // Poles and wires
  add(set, pole(5.4), -2.9, 0, -2.3);
  add(set, pole(4.8), 5.9, 1.4, -4.0, 0.4);
  add(set, pole(5.4), -9.5, 0, 1.2, 0.2);
  for (const dx of [-0.6, 0, 0.6]) {
    set.add(sag([-2.9 + dx, 5.05, -2.3], [5.9 + dx * 0.9, 5.85, -4.0 + dx * 0.3], 0.5, wireM, 8).obj);
    set.add(sag([-2.9 + dx, 5.05, -2.3], [-9.5 + dx, 5.05, 1.2], 0.45, wireM, 8).obj);
    set.add(sag([5.9 + dx, 5.85, -4.0], [17 + dx, 6.6, -7], 0.5, wireM, 6).obj);
  }
  const lamp = new THREE.Mesh(box(0.34, 0.08, 0.16), glow(0xffe6bf, 2.4));
  add(set, mesh(box(0.8, 0.05, 0.05), flat(0x5a4f6e)), -2.5, 4.2, -2.1, -0.5);
  add(set, lamp, -2.15, 4.16, -1.9, -0.5);
  const lampL = new THREE.PointLight(0xffdcae, 9, 9, 1.8);
  lampL.position.set(-2.1, 3.9, -1.7);
  set.add(lampL);

  const lamp2 = new THREE.Mesh(box(0.34, 0.08, 0.16), glow(0xffe6bf, 2.2));
  add(set, mesh(box(0.8, 0.05, 0.05), flat(0x5a4f6e)), 5.55, 5.3, -3.75, 0.9);
  add(set, lamp2, 5.3, 5.26, -3.45, 0.9);
  const lampL2 = new THREE.PointLight(0xffd2a0, 12, 11, 1.7);
  lampL2.position.set(5.2, 4.9, -3.2);
  set.add(lampL2);

  // Street dressing
  const vm = new THREE.Group();
  vm.add(mesh(box(0.8, 1.5, 0.6), flat(0x6f9a9c), 0, 0.75, 0));
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.86), glow(0xbfeeea, 0.85));
  panel.position.set(0, 0.95, 0.305);
  vm.add(panel);
  const cols = [0xe2634c, 0xefc468, 0x4f80cf, 0x8ec09b, 0xf5eee3, 0xc5a7e2];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.17), new THREE.MeshBasicMaterial({ color: cols[(i + j * 2) % cols.length] }));
    c.position.set(-0.21 + i * 0.14, 1.22 - j * 0.26, 0.31);
    vm.add(c);
  }
  add(set, vm, -1.75, 0, -2.45);
  const teal = new THREE.PointLight(0x9fe6e0, 3.5, 4, 2);
  teal.position.set(-1.75, 1.0, -1.7);
  set.add(teal);
  const board = new THREE.Group();
  const menuTex = textTex('떡볶이 3,000\n오뎅 1,000\n순대 4,000', { font: '400 46px "Do Hyeon"', color: '#fdf1e0', pad: 20, lineHeight: 1.3 });
  const face = mesh(box(0.62, 0.86, 0.035), flat(0x3f6f74));
  face.position.set(0, 0.45, 0.1);
  face.rotation.x = -0.22;
  const txt = sign(menuTex, 0.5, { lit: true, color: 0xf2e6da });
  txt.position.set(0, 0.47, 0.123);
  txt.rotation.x = -0.22;
  const leg = mesh(box(0.62, 0.86, 0.035), flat(0xc79a7e));
  leg.position.set(0, 0.45, -0.1);
  leg.rotation.x = 0.22;
  board.add(face, txt, leg);
  add(set, board, -2.45, 0, 0.72, -0.5);
  add(set, mesh(box(0.55, 0.3, 0.4), flat(0xe8c66a)), 2.95, 0.15, 0.85, -0.3);
  add(set, mesh(box(0.5, 0.28, 0.38), flat(0xe2634c)), 2.92, 0.44, 0.83, 0.1);
  add(set, cat(), 2.92, 0.58, 0.83, -2.2);
  const cone = new THREE.Group();
  cone.add(mesh(new THREE.ConeGeometry(0.13, 0.44, 5), flat(0xf07a4a), 0, 0.24, 0));
  cone.add(mesh(box(0.32, 0.04, 0.32), flat(0xf07a4a), 0, 0.02, 0));
  add(set, cone, 2.35, 0, 1.7);
  add(set, plant(0.85), -1.55, 0, 0.0);
  add(set, plant(0.6, 0x86ab98), -1.3, 0, 0.55);

  farCity(scene, { dir: 0.62, dist: 64, hill: 0x58477a, city: 0x64538a, seed: 9, cityDist: 34, cityY: 1.2, hillH: 19, hillR: 34 });
  // first stars
  const sv = [];
  const sr = rng(8);
  for (let i = 0; i < 150; i++) {
    const az = sr() * TAU;
    const el = 0.16 + sr() * sr() * 1.2;
    sv.push(Math.cos(el) * Math.sin(az) * 200, Math.sin(el) * 200, Math.cos(el) * Math.cos(az) * 200);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff2dc, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  stars.frustumCulled = false;
  scene.add(stars);

  return {
    tick(t) {
      haeun.tick(t);
      haeun.head.rotation.y = headBase.y + 0.06 * Math.sin(t * 0.5);
      vendor.tick(t + 1.3);
      st1.tick(t);
      st2.tick(t + 0.4);
      warm.intensity = 11 + Math.sin(t * 7) * 0.3 + Math.sin(t * 13) * 0.2;
    },
  };
}

export function buildStudio(scene, look) {
  const sunDir = new THREE.Vector3(-1, 0.3, -0.3).normalize();
  scene.add(skyDome({ top: '#8d88c8', mid: '#f4aa8f', low: '#ffd8a6', sun: sunDir.toArray(), glow: 1.0, midAt: 0.16 }));
  scene.fog = new THREE.Fog('#f1b79d', 30, 150);
  sunRig(scene, { from: sunDir.clone().multiplyScalar(24).toArray(), target: [0, 0.6, 0.4], sun: 3.7, sunCol: 0xffc89c, sky: 0xcfc9fa, ground: 0xd2a696, ambient: 1.4, extent: 10, far: 60, soft: 4 });
  const fill = new THREE.PointLight(0xd6caff, 7, 14, 1.4);
  fill.position.set(1.0, 2.6, 1.6);
  scene.add(fill);

  const set = new THREE.Group();
  scene.add(set);
  const r = rng(23);
  const wall = flat(0xf3e5dc);
  const trim = flat(0x5e4c68);
  const wood = flat(0xc9a184);

  // Floor boards, ceiling and beams
  for (let i = 0; i < 18; i++) add(set, noShadow(mesh(box(0.39, 0.06, 7.6), flat(mix(0xdcaa7c, 0xc48e64, r())))), -3.6 + 0.2 + i * 0.4, -0.03, 0.5);
  add(set, mesh(box(7.6, 0.16, 7.8), flat(0xeadfd8)), 0, 3.38, 0.5);
  for (const z of [-1.6, 0.6, 2.8]) add(set, mesh(box(7.3, 0.2, 0.22), wood), 0, 3.2, z);
  for (const [x, z] of [[-0.8, -0.5], [1.4, 1.7]]) {
    add(set, noShadow(mesh(prism(0.008, 0.008, 0.5, 4, { y0: 3.1 }), trim)), x, 0, z);
    add(set, noShadow(mesh(new THREE.ConeGeometry(0.22, 0.2, 6, 1, true), flat(0xf5eee3))), x, 2.55, z);
  }

  // Walls: mirror wall at the back, plain right wall, door wall behind the camera
  add(set, mesh(box(7.6, 3.3, 0.2), wall), 0, 1.65, -3.3);
  add(set, mesh(box(0.2, 3.3, 7.8), wall), 3.7, 1.65, 0.5);
  add(set, mesh(box(7.6, 3.3, 0.2), flat(0xf3e2d6)), 0, 1.65, 4.3);
  add(set, mesh(box(0.95, 2.1, 0.06), flat(0x6f9a9c)), 1.6, 1.05, 4.17);
  add(set, mesh(box(1.6, 0.9, 0.04), flat(0xe2634c)), -1.2, 1.7, 4.18);
  add(set, mesh(box(1.5, 0.5, 0.36), wood), -1.2, 0.25, 4.0);
  const back = new THREE.PointLight(0xffe2cc, 5, 7, 1.6);
  back.position.set(0.2, 2.2, 3.2);
  scene.add(back);

  // Right wall: notice board, hooks and a warm lamp, so the mirror shows a lived-in room
  const RX = 3.58;
  add(set, mesh(box(0.04, 1.0, 1.7), flat(0xe6c9a8)), RX, 1.7, 1.6);
  const notes = [0xe2634c, 0xefc468, 0x8ec09b, 0xc5a7e2, 0xf5eee3, 0x6f9a9c, 0xf0a9b6];
  for (let i = 0; i < 9; i++) add(set, noShadow(mesh(box(0.012, 0.2 + (i % 3) * 0.05, 0.2), flat(notes[i % notes.length]))), RX - 0.03, 1.45 + (i % 3) * 0.26, 0.95 + Math.floor(i / 3) * 0.6 + (i % 2) * 0.08);
  for (let i = 0; i < 4; i++) add(set, mesh(box(0.08, 0.04, 0.04), trim), RX - 0.04, 1.75, -1.6 + i * 0.32);
  add(set, mesh(box(0.1, 0.5, 0.3), flat(0x4f80cf)), RX - 0.08, 1.48, -1.6);
  add(set, mesh(box(0.1, 0.42, 0.26), flat(0xefc468)), RX - 0.08, 1.52, -0.96);
  const lampR = new THREE.PointLight(0xffdcc0, 9, 8, 1.5);
  lampR.position.set(2.6, 2.3, 0.4);
  scene.add(lampR);

  // Window wall on the left: sill, lintel, pillars, mullions
  const LX = -3.7;
  const y0 = 0.4;
  const y1 = 2.78;
  add(set, mesh(box(0.22, y0, 7.8), wall), LX, y0 / 2, 0.5);
  add(set, mesh(box(0.22, 3.3 - y1, 7.8), wall), LX, (y1 + 3.3) / 2, 0.5);
  const wins = [[-2.9, -1.6], [-1.2, 0.1], [0.5, 1.8], [2.2, 3.5]];
  const edges = [-3.4, ...wins.flat(), 4.4];
  for (let i = 0; i < edges.length; i += 2) add(set, mesh(box(0.22, y1 - y0, edges[i + 1] - edges[i]), wall), LX, (y0 + y1) / 2, (edges[i] + edges[i + 1]) / 2);
  add(set, mesh(box(0.34, 0.05, 7.4), flat(0xf5e8de)), LX + 0.08, y0 + 0.02, 0.5);
  const L = sunDir.clone().multiplyScalar(-1);
  const shaftM = new THREE.MeshBasicMaterial({ color: 0xffc592, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const [z0, z1] of wins) {
    const zc = (z0 + z1) / 2;
    add(set, mesh(box(0.05, y1 - y0, 0.05), trim), LX, (y0 + y1) / 2, zc);
    add(set, mesh(box(0.05, 0.05, z1 - z0), trim), LX, 1.95, zc);
    // the shaft of light this window throws, down to the floor
    const corners = [[z0, y0], [z1, y0], [z1, y1], [z0, y1]].map(([z, y]) => new THREE.Vector3(LX + 0.12, y, z));
    const far = corners.map((c) => c.clone().addScaledVector(L, Math.min(c.y / -L.y, 7.6)));
    const v = [];
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const c = far[(i + 1) % 4];
      const d = far[i];
      v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const shaft = new THREE.Mesh(geo, shaftM);
    shaft.renderOrder = 5;
    set.add(shaft);
  }

  // Outside: near rooftops, the far city, the sun
  for (let i = 0; i < 9; i++) {
    const w = 3 + r() * 3;
    const h = 2 + r() * 5;
    const b = add(set, noShadow(mesh(grad(box(w, h, 3 + r() * 2), 0.8, 1.08), flat([0xd9a89a, 0x9d93b8, 0x8fa7a8, 0xe6c3a6][i % 4], { vc: true }))), -9 - r() * 9, h / 2 - 6.5 + r() * 1.5, -9 + i * 2.6);
    if (i % 3 === 0) add(set, noShadow(mesh(prism(0.5, 0.5, 0.7, 8, { y0: 0.7 }), flat(0xe8c66a))), b.position.x, b.position.y + h / 2, b.position.z);
  }
  farCity(scene, { dir: -Math.PI / 2 - 0.25, dist: 75, hill: 0x9a7396, city: 0xa27f9c, windows: false, seed: 4, cityDist: 34, cityY: -8, cityH: 1.2 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7, 12), glow(0xffe9c0, 2.4));
  disc.material.fog = false;
  disc.position.copy(sunDir).multiplyScalar(170);
  disc.lookAt(0, 0, 0);
  scene.add(disc);

  // Mirror wall, barre, logo
  const MW = 5.4;
  const MH = 2.25;
  const MX = -0.7;
  const mirror = new Reflector(new THREE.PlaneGeometry(MW, MH), { textureWidth: 1024, textureHeight: 512, color: 0xd5ccd8, clipBias: 0.003 });
  add(set, mirror, MX, 1.3, -3.19);
  for (const [w, h, x, y] of [[MW + 0.14, 0.07, 0, MH / 2 + 0.035], [MW + 0.14, 0.07, 0, -MH / 2 - 0.035], [0.07, MH, -MW / 2 - 0.035, 0], [0.07, MH, MW / 2 + 0.035, 0], [0.03, MH, -MW / 6, 0], [0.03, MH, MW / 6, 0]]) {
    add(set, noShadow(mesh(box(w, h, 0.05), wood)), MX + x, 1.3 + y, -3.17);
  }
  const barre = mesh(prism(0.028, 0.028, MW - 0.4, 6).rotateZ(Math.PI / 2), wood);
  add(set, barre, MX + (MW - 0.4) / 2, 0.98, -2.88);
  for (const k of [-1, 0, 1]) add(set, mesh(box(0.04, 0.04, 0.3), flat(0x9d93b8)), MX + k * (MW / 2 - 0.4), 0.98, -3.03);
  const logoTex = textTex('ONSAE  온새', { font: '400 96px "Do Hyeon"', color: '#5e4c68', pad: 10 });
  add(set, sign(logoTex, 0.3), MX, 2.82, -3.19);
  const posterTex = textTex('월말평가\nD-12', { font: '400 76px "Do Hyeon"', color: '#fff3e6', bg: '#e2634c', pad: 30, lineHeight: 1.25 });
  add(set, sign(posterTex, 0.8), MX - MW / 2 + 0.62, 1.62, -3.165);
  const clock = new THREE.Group();
  clock.add(mesh(prism(0.2, 0.2, 0.04, 10).rotateX(Math.PI / 2), flat(0xf5eee3)));
  clock.add(mesh(box(0.014, 0.12, 0.01), trim, 0, 0.05, 0.03));
  clock.add(mesh(box(0.012, 0.15, 0.01), flat(0xe2634c), 0.05, 0.03, 0.032).rotateZ(-1.1));
  add(set, clock, 2.85, 2.2, -3.17);

  // Speakers, bench, plant, ring light
  for (const [x, z, ry] of [[2.75, -2.75, -0.25], [-3.05, -2.8, 0.5]]) {
    const sp = new THREE.Group();
    sp.add(mesh(box(0.5, 0.9, 0.42), flat(0x3d3449), 0, 0.45, 0));
    for (const [y, rr] of [[0.66, 0.1], [0.32, 0.17]]) sp.add(mesh(prism(rr, rr * 0.7, 0.03, 6).rotateX(Math.PI / 2), flat(0x6a5f80), 0, y, 0.2));
    add(set, sp, x, 0, z, ry);
  }
  const bench = new THREE.Group();
  bench.add(mesh(box(0.5, 0.07, 1.7), wood, 0, 0.43, 0));
  for (const z of [-0.7, 0.7]) bench.add(mesh(box(0.42, 0.4, 0.07), wood, 0, 0.2, z));
  bench.add(mesh(box(0.4, 0.04, 0.52), flat(0xf0a9b6), 0, 0.485, -0.45).rotateY(0.15));
  bench.add(mesh(prism(0.17, 0.17, 0.5, 6).rotateX(Math.PI / 2), flat(0x3d3449), 0, 0.64, 0.6));
  bench.add(mesh(prism(0.05, 0.05, 0.22, 6, { y0: 0.22 }), flat(0x8fd0e6, { opacity: 0.8, rough: 0.2 }), 0.05, 0.465, -0.05));
  add(set, bench, 3.2, 0, 0.2);
  add(set, plant(1.1), -3.15, 0, 0.3);
  const mat = mesh(prism(0.1, 0.1, 0.62, 6).rotateX(Math.PI / 2), flat(0x9d86d6));
  add(set, mat, 2.6, 0.1, -1.55, 0.3);
  const tri = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    tri.add(wire([[0, 0.75, 0], [Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32]], 0.022, trim));
  }
  tri.add(mesh(prism(0.014, 0.014, 0.8, 4, { y0: 1.5 }), trim));
  tri.add(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 4, 10), glow(0xfff0dc, 1.9)).translateY(1.62));
  tri.add(mesh(box(0.11, 0.21, 0.02), flat(0x3d3449), 0, 1.62, 0));
  add(set, tri, -2.45, 0, 1.1, 2.0);
  add(set, mesh(prism(0.05, 0.05, 0.22, 6, { y0: 0.22 }), flat(0x8fd0e6, { opacity: 0.8, rough: 0.2 })), 0.35, 0, -2.35);
  add(set, mesh(prism(0.09, 0.09, 0.18, 6, { y0: 0.18 }), flat(0x4f80cf)), 0.7, 0, -2.5);

  const haeun = buildCharacter(look);
  haeun.setPose('dance');
  add(set, haeun.group, -1.15, 0, -0.65, 0.9);

  return {
    tick(t) {
      haeun.tick(t);
    },
  };
}
