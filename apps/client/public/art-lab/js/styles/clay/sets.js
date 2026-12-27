// Clay sets: each location is a miniature on a board, with the paper backdrop
// visible behind it. Lamps in the set do the lighting.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { canvasTex, textTex, rng } from '../../shared/util.js';
import { clay, ball, roll, slab, tube, ring, rope, mesh, signPlane, plankTex, brickTex, pavingTex } from './kit.js';
import { buildCharacter } from './character.js';

const TAU = Math.PI * 2;

function paperBackdrop(scene, top, bottom) {
  scene.background = canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

/** The table the set stands on, fading out so the backdrop reads as a paper sweep. */
function table(scene, hex) {
  const fade = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.5);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(1, '#000');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { data: true });
  const t = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, alphaMap: fade, transparent: true }));
  t.rotation.x = -Math.PI / 2;
  t.position.y = -0.37;
  t.receiveShadow = true;
  scene.add(t);
}

function stool(hex) {
  const g = new THREE.Group();
  const m = clay(hex, { rough: 0.6, bump: 0.5 });
  const body = tube(0.15, 0.2, 0.38, m, 24);
  body.position.y = 0.19;
  const seat = tube(0.19, 0.17, 0.05, m, 24);
  seat.position.y = 0.395;
  g.add(body, seat);
  return g;
}

function bottle() {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x3fa35f, roughness: 0.12, transparent: true, opacity: 0.86 });
  const body = mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.2, 18), glass, 0, 0.1, 0);
  const neck = mesh(new THREE.CylinderGeometry(0.018, 0.04, 0.09, 14), glass, 0, 0.245, 0);
  const cap = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 12), clay(0xdfe3e8, { gloss: 0.8 }), 0, 0.3, 0);
  const label = mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.08, 18, 1, true), clay(0xf3efe6), 0, 0.1, 0);
  g.add(body, neck, cap, label);
  return g;
}

function bulb(hex = 0xffd49a) {
  const b = mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: hex, emissiveIntensity: 2.6, roughness: 0.4 }));
  b.castShadow = false;
  const cap = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 10), clay(0x2b2b30), 0, 0.07, 0);
  b.add(cap);
  return b;
}

function cat(hex = 0xe39a4c) {
  const g = new THREE.Group();
  const m = clay(hex);
  const body = ball(0.16, m, 1, 0.95, 1.25, 0.02);
  body.position.y = 0.15;
  const head = ball(0.115, m, 1.08, 0.95, 1, 0.01);
  head.position.set(0, 0.34, 0.12);
  g.add(body, head);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.04, 0.07, 4), m, s * 0.065, 0.45, 0.11);
    const eye = mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshStandardMaterial({ color: 0x1a1216, roughness: 0.2 }), s * 0.045, 0.35, 0.225);
    g.add(ear, eye);
  }
  const muzzle = ball(0.04, clay(0xf6ead6), 1.3, 0.8, 0.8, 0);
  muzzle.position.set(0, 0.315, 0.215);
  g.add(muzzle);
  g.add(rope([[0, 0.1, -0.17], [0.12, 0.08, -0.26], [0.24, 0.16, -0.2], [0.26, 0.28, -0.14]], 0.03, m, 20));
  return g;
}

function plant(scale = 1) {
  const g = new THREE.Group();
  const pot = tube(0.2, 0.15, 0.3, clay(0xd9774a), 20);
  pot.position.y = 0.15;
  g.add(pot);
  const leaf = clay(0x4f8a56);
  const r = rng(4);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + r() * 0.4;
    const l = ball(0.17, leaf, 0.75, 0.12, 1.25, 0.05);
    const h = 0.5 + r() * 0.5;
    l.position.set(Math.sin(a) * 0.2, h, Math.cos(a) * 0.2);
    l.rotation.set(-0.6 - r() * 0.4, a, 0, 'YXZ');
    g.add(l);
    g.add(rope([[0, 0.3, 0], [Math.sin(a) * 0.08, h * 0.7, Math.cos(a) * 0.08], [Math.sin(a) * 0.17, h, Math.cos(a) * 0.17]], 0.012, clay(0x3c6e44), 8));
  }
  g.scale.setScalar(scale);
  return g;
}

/** Cotton-wool steam that rises in steps. */
function steam(x, y, z, n = 3) {
  const puffs = [];
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false });
    const p = ball(0.07, m, 1, 1, 1, 0.08);
    p.castShadow = false;
    p.receiveShadow = false;
    g.add(p);
    puffs.push({ p, m, off: i / n, dx: (i % 2 ? 1 : -1) * 0.05 });
  }
  g.position.set(x, y, z);
  return {
    group: g,
    tick(ts) {
      for (const s of puffs) {
        const k = (ts * 0.22 + s.off) % 1;
        s.p.position.set(s.dx * Math.sin(k * 5), k * 0.75, 0.03 * Math.cos(k * 4));
        s.p.scale.setScalar(0.6 + k * 1.3);
        s.m.opacity = 0.62 * (1 - k) * Math.min(1, k * 5);
      }
    },
  };
}

export function buildStreet(scene, look) {
  paperBackdrop(scene, '#0f1433', '#3b2f5c');
  table(scene, 0x241f33);
  scene.add(new THREE.HemisphereLight(0x9fb0ff, 0x3a2f55, 1.25));
  const moon = new THREE.DirectionalLight(0xa9bcff, 1.5);
  moon.position.set(-5, 8, -3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 1, far: 24 });
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  moon.shadow.radius = 5;
  scene.add(moon);

  const set = new THREE.Group();
  scene.add(set);
  const add = (o, x, y, z, ry = 0) => {
    o.position.set(x, y, z);
    if (ry) o.rotation.y = ry;
    set.add(o);
    return o;
  };

  // Board and ground
  add(slab(7.6, 0.36, 5.8, clay(0x8d889c, { map: pavingTex('#6f6b7c', '#565361'), bump: 2 }), 0.14, 0.012), 0, -0.18, 0);
  for (let i = 0; i < 6; i++) add(slab(0.38, 0.02, 0.8, clay(0xbdb7ad), 0.01, 0.004), -3.0 + i * 0.78, 0.008, 2.25);
  add(tube(0.3, 0.3, 0.02, clay(0x3a3844, { gloss: 0.4 }), 24), 2.9, 0.008, 0.9);

  // Tent
  const orange = clay(0xe8622c);
  const steel = clay(0xaab5c0, { gloss: 0.7, metal: 0.35, bump: 0.5 });
  const TX = -0.4;
  const TZ = -0.55;
  const TW = 3.7;
  const TD = 2.3;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(tube(0.035, 0.035, 2.05, steel, 10), TX + (sx * TW) / 2, 1.025, TZ + (sz * TD) / 2);
  const roofGeo = new THREE.ConeGeometry(1, 0.55, 4, 3);
  roofGeo.rotateY(Math.PI / 4);
  const roof = mesh(roofGeo, orange);
  roof.scale.set((TW + 0.45) / 1.414, 1, (TD + 0.45) / 1.414);
  add(roof, TX, 2.32, TZ);
  add(slab(TW + 0.42, 0.07, TD + 0.42, clay(0xd9541f), 0.03, 0.006), TX, 2.05, TZ);
  // Valance with the sign and a scalloped hem
  const valZ = TZ + TD / 2 + 0.2;
  add(slab(TW + 0.42, 0.36, 0.05, clay(0xc9401a), 0.02, 0.006), TX, 1.86, valZ);
  const signTex = textTex('포 장 마 차', { font: '400 120px "Black Han Sans"', color: '#fff3df', pad: 10 });
  add(signPlane(signTex, 0.25, { emissive: 0xffe9c9, emissiveIntensity: 0.55 }), TX, 1.87, valZ + 0.03);
  for (let i = 0; i < 12; i++) add(ball(0.165, clay(0xc9401a), 1, 0.55, 0.16, 0.01), TX - (TW + 0.42) / 2 + 0.17 + i * 0.345, 1.675, valZ);
  // Back tarp and a clear vinyl side
  add(slab(TW, 1.95, 0.05, clay(0xf07a3c), 0.02, 0.012), TX, 1.03, TZ - TD / 2);
  const vinyl = new THREE.Mesh(new THREE.PlaneGeometry(TD, 1.9), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, roughness: 0.08, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  vinyl.rotation.y = Math.PI / 2;
  add(vinyl, TX - TW / 2, 1.05, TZ);

  // Counter cart
  const CZ = TZ - 0.3;
  add(slab(3.0, 0.6, 0.66, steel, 0.04, 0.006), TX, 0.31, CZ);
  add(slab(3.12, 0.05, 0.78, clay(0xc6d0da, { gloss: 0.8, metal: 0.4, bump: 0.4 }), 0.02, 0.004), TX, 0.645, CZ);
  const top = 0.67;
  // Tteokbokki tray
  const trayX = TX - 0.95;
  add(slab(0.66, 0.07, 0.48, clay(0x7f8891, { gloss: 0.7, metal: 0.4 }), 0.03, 0.004), trayX, top + 0.035, CZ);
  add(slab(0.58, 0.05, 0.4, clay(0xd23a1c, { gloss: 0.85, bump: 2.4 }), 0.03, 0.01), trayX, top + 0.065, CZ);
  const r = rng(12);
  const tteok = clay(0xf8e6cf, { gloss: 0.5 });
  for (let i = 0; i < 12; i++) {
    const t = roll(0.03, 0.085, tteok, 0.004);
    t.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.5, r() * TAU, 0, 'YXZ');
    add(t, trayX - 0.22 + r() * 0.44, top + 0.1, CZ - 0.13 + r() * 0.26);
  }
  for (let i = 0; i < 6; i++) add(ball(0.018, clay(0x6fae4e), 1.6, 0.4, 0.8, 0), trayX - 0.2 + r() * 0.4, top + 0.125, CZ - 0.12 + r() * 0.24);
  // Odeng pot with skewers
  const potX = TX - 0.1;
  add(slab(0.66, 0.2, 0.46, clay(0x8a939c, { gloss: 0.7, metal: 0.4 }), 0.04, 0.004), potX, top + 0.1, CZ);
  add(slab(0.58, 0.02, 0.38, clay(0xcf9440, { gloss: 0.95, bump: 0.3 }), 0.01, 0.002), potX, top + 0.195, CZ);
  const cake = clay(0xe9c58c);
  for (let i = 0; i < 5; i++) {
    const sk = new THREE.Group();
    sk.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.5, 6), clay(0xd8b47c), 0, 0.2, 0));
    sk.add(rope([[0, 0.02, 0], [0.04, 0.06, 0], [-0.04, 0.11, 0], [0.04, 0.16, 0], [-0.04, 0.21, 0], [0, 0.25, 0]], 0.024, cake, 20));
    sk.rotation.set(-0.3 + r() * 0.2, r() * TAU, 0.25 + r() * 0.2);
    add(sk, potX - 0.2 + i * 0.1, top + 0.18, CZ - 0.05 + r() * 0.1);
  }
  // Bottles, cups, kettle
  add(bottle(), TX + 0.42, top, CZ + 0.12);
  add(bottle(), TX + 0.55, top, CZ + 0.2);
  for (let i = 0; i < 2; i++) add(tube(0.035, 0.028, 0.06, clay(0xe9f2f7, { gloss: 0.9, opacity: 0.7 }), 12), TX + 0.5 + i * 0.4, top + 0.03, CZ + 0.22);
  for (let i = 0; i < 4; i++) add(tube(0.05, 0.04, 0.07, clay(0xf3efe6), 14), TX + 1.18, top + 0.035 + i * 0.03, CZ - 0.12);
  const kettle = new THREE.Group();
  kettle.add(ball(0.12, clay(0xe2b23f, { gloss: 0.7 }), 1, 0.85, 1, 0.01));
  kettle.add(rope([[0.09, 0, 0], [0.18, 0.03, 0], [0.22, 0.1, 0]], 0.02, clay(0xe2b23f, { gloss: 0.7 }), 8));
  kettle.add(ring(0.08, 0.012, clay(0x2b2b30), Math.PI, 12).translateY(0.08));
  add(kettle, TX + 1.2, top + 0.1, CZ + 0.16);
  const st1 = steam(trayX, top + 0.15, CZ);
  const st2 = steam(potX, top + 0.25, CZ, 4);
  set.add(st1.group, st2.group);

  // Stools and people
  const SZ = TZ + 0.42;
  add(stool(0x3f6fd1), TX - 1.25, 0, SZ + 0.05);
  add(stool(0xd8472c), TX - 0.35, 0, SZ);
  add(stool(0xd8472c), TX + 0.5, 0, SZ + 0.03);
  add(stool(0x3f6fd1), TX + 1.3, 0, SZ + 0.3, 0.3);
  const haeun = buildCharacter(look);
  haeun.setPose('sit');
  haeun.arms[1].rotation.set(0, 0, 1.22);
  haeun.arms[0].rotation.set(-0.75, 0, -0.25);
  haeun.legs[0].rotation.set(-0.95, 0, -0.14);
  haeun.legs[1].rotation.set(-1.15, 0, 0.12);
  haeun.head.rotation.set(0.02, -0.5, 0.06);
  add(haeun.group, TX - 0.35, 0.075, SZ, 1.05);
  haeun.setPose = () => {};
  const vendor = buildCharacter({ skin: 2, hair: 'buns', bangs: 'curtain', hairColor: 1, eyeShape: 'droopy', eyeSize: 0.92, eyelid: 'mono', eyeColor: 2, liner: false, mouth: 'smile', blush: true, top: 'cardigan', topColor: 2, bottom: 'wide', bottomColor: 1, shoes: 'sneakers', shoeColor: 0, glasses: 'round', hat: 'none', earring: 'none', necklace: false });
  vendor.arms[0].rotation.set(-0.9, 0, -0.2);
  add(vendor.group, TX + 0.75, 0, CZ - 0.62, 0.3);
  add(slab(0.3, 0.34, 0.03, clay(0x3f6fd1), 0.02, 0.004), TX + 0.75 + 0.04, 0.6, CZ - 0.47, 0.3);

  // String of bulbs and their light
  const y0 = 1.72;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    pts.push([TX - TW / 2 + k * (TW + 1.75), y0 - Math.sin(k * Math.PI) * 0.16 + k * 0.5, valZ + 0.12 - k * 0.35]);
  }
  set.add(rope(pts, 0.008, clay(0x1e1e24), 40));
  for (let i = 1; i < 12; i += 2) add(bulb(), pts[i][0], pts[i][1] - 0.09, pts[i][2]);
  const warm = new THREE.PointLight(0xffb463, 20, 10, 1.7);
  warm.position.set(TX - 0.2, 1.55, TZ + 0.25);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1024, 1024);
  warm.shadow.bias = -0.002;
  warm.shadow.radius = 6;
  set.add(warm);
  const spill = new THREE.PointLight(0xffd3a1, 6, 8, 1.8); // from the shop opposite, so faces and the sign read
  spill.position.set(1.6, 1.9, 2.6);
  set.add(spill);
  const warm2 = new THREE.PointLight(0xff9a4a, 6, 6, 2);
  warm2.position.set(TX + 1.0, 1.3, CZ - 0.2);
  set.add(warm2);

  // Building at the back with a lit window, neon and a vending machine
  const wall = slab(3.3, 3.2, 0.45, clay(0xb5644a, { map: brickTex(), bump: 2 }), 0.06, 0.01);
  add(wall, 2.1, 1.6, -2.55);
  const win = mesh(new THREE.PlaneGeometry(0.9, 0.8), new THREE.MeshStandardMaterial({ color: 0xffd79a, emissive: 0xffb04f, emissiveIntensity: 0.9 }), 0, 0, 0);
  add(win, 2.55, 2.35, -2.315);
  add(slab(1.02, 0.07, 0.08, clay(0xf3efe6), 0.02), 2.55, 1.92, -2.3);
  add(slab(0.05, 0.84, 0.05, clay(0xf3efe6), 0.02), 2.55, 2.35, -2.3);
  const neonTex = textTex('노래방', { font: '400 110px "Black Han Sans"', color: '#ff7ab8', pad: 14 });
  const neon = signPlane(neonTex, 0.42, { emissive: 0xff4f9e, emissiveIntensity: 2.2 });
  add(neon, 1.35, 2.35, -2.31);
  const pink = new THREE.PointLight(0xff4f9e, 3.5, 4.5, 2);
  pink.position.set(1.35, 2.3, -1.9);
  set.add(pink);
  const vm = new THREE.Group();
  vm.add(slab(0.78, 1.45, 0.55, clay(0x4f8fd6, { gloss: 0.5 }), 0.05, 0.004).translateY(0.725));
  const vmTex = canvasTex(128, 192, (g, w, h) => {
    g.fillStyle = '#eaf6ff';
    g.fillRect(0, 0, w, h);
    const cols = ['#e2463c', '#f2b63c', '#3f8fe0', '#4fae6a', '#f2f2f2', '#a56cd6'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      g.fillStyle = cols[(i + j * 2) % cols.length];
      g.beginPath();
      g.roundRect(12 + i * 27, 12 + j * 42, 20, 32, 5);
      g.fill();
    }
  });
  const panel = mesh(new THREE.PlaneGeometry(0.6, 0.86), new THREE.MeshStandardMaterial({ map: vmTex, emissive: 0xffffff, emissiveMap: vmTex, emissiveIntensity: 0.55 }), 0, 0.92, 0.281);
  panel.castShadow = false;
  vm.add(panel);
  add(vm, 2.95, 0, -1.85, -0.25);
  const cool = new THREE.PointLight(0xbfe2ff, 3, 3.5, 2);
  cool.position.set(2.8, 1.0, -1.2);
  set.add(cool);

  // Lamp post
  const post = new THREE.Group();
  post.add(tube(0.05, 0.07, 3.3, clay(0x3a3a44), 12).translateY(1.65));
  post.add(rope([[0, 3.25, 0], [0.25, 3.42, 0.1], [0.62, 3.36, 0.25]], 0.035, clay(0x3a3a44), 12));
  const lampHead = ball(0.14, clay(0x3a3a44), 1.3, 0.5, 1, 0);
  lampHead.position.set(0.66, 3.32, 0.27);
  post.add(lampHead);
  const lampGlow = mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffe2a8, emissiveIntensity: 3 }), 0.66, 3.27, 0.27);
  lampGlow.castShadow = false;
  post.add(lampGlow);
  add(post, -3.3, 0, -1.9, 0.6);
  const spot = new THREE.SpotLight(0xffe1ad, 26, 9, 0.62, 0.7, 1.6);
  spot.position.set(-2.75, 3.2, -1.3);
  spot.target.position.set(-2.3, 0, 0.6);
  set.add(spot, spot.target);

  // Street dressing
  const board = new THREE.Group();
  const menuTex = textTex('떡볶이 3,000\n오뎅 1,000\n순대 4,000', { font: '700 44px "Gaegu"', color: '#fdf6e3', pad: 20, lineHeight: 1.25 });
  const face = slab(0.62, 0.86, 0.04, clay(0x2f5a45), 0.03, 0.004);
  face.position.set(0, 0.45, 0.1);
  face.rotation.x = -0.22;
  const txt = signPlane(menuTex, 0.52);
  txt.position.set(0, 0.47, 0.128);
  txt.rotation.x = -0.22;
  const backLeg = slab(0.62, 0.86, 0.04, clay(0xc98f5a), 0.03, 0.004);
  backLeg.position.set(0, 0.45, -0.1);
  backLeg.rotation.x = 0.22;
  board.add(face, txt, backLeg);
  add(board, -2.75, 0, 1.15, 0.5);
  const crate = slab(0.52, 0.3, 0.38, clay(0xe2b23f), 0.03, 0.006);
  add(crate, 2.35, 0.15, 1.25, -0.3);
  add(cat(), 2.35, 0.3, 1.25, -0.9);
  const cone = new THREE.Group();
  cone.add(mesh(new THREE.ConeGeometry(0.13, 0.42, 16), clay(0xf0702c), 0, 0.23, 0));
  cone.add(slab(0.32, 0.04, 0.32, clay(0xf0702c), 0.015, 0.003).translateY(0.02));
  cone.add(tube(0.085, 0.1, 0.06, clay(0xf3efe6), 16).translateY(0.2));
  add(cone, 1.75, 0, 0.9);
  add(plant(0.8), -2.95, 0, -0.6);

  // Moon and stars on the backdrop
  const moonDisc = mesh(new THREE.SphereGeometry(0.75, 32, 20), new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffe9a8, emissiveIntensity: 0.9, roughness: 1 }), -4.6, 6.0, -9);
  moonDisc.scale.z = 0.2;
  moonDisc.castShadow = false;
  scene.add(moonDisc);
  const sr = rng(8);
  for (let i = 0; i < 22; i++) {
    const s = mesh(new THREE.SphereGeometry(0.045 + sr() * 0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6dc }), -9 + sr() * 18, 3.6 + sr() * 4.6, -9.5);
    s.castShadow = false;
    scene.add(s);
  }

  return {
    tick(t) {
      const ts = Math.floor(t * 12) / 12;
      haeun.tick(t);
      vendor.tick(t + 1.3);
      st1.tick(ts);
      st2.tick(ts + 0.4);
      warm.intensity = 15 + Math.sin(ts * 9) * 0.5;
    },
  };
}

export function buildStudio(scene, look) {
  paperBackdrop(scene, '#f7e3cf', '#f2c6a6');
  table(scene, 0xe2b594);
  scene.add(new THREE.HemisphereLight(0xfff3e4, 0xd9a888, 1.0));
  const sun = new THREE.DirectionalLight(0xffd9a6, 4.6);
  sun.position.set(-8.5, 6.0, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -5, near: 1, far: 26 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun);
  const fill = new THREE.PointLight(0xfff0dc, 6, 12, 1.6);
  fill.position.set(0.8, 3.4, 1.2);
  scene.add(fill);

  const set = new THREE.Group();
  scene.add(set);
  const add = (o, x, y, z, ry = 0) => {
    o.position.set(x, y, z);
    if (ry) o.rotation.y = ry;
    set.add(o);
    return o;
  };
  const wood = clay(0xc98f5a, { bump: 2 });
  const wallM = clay(0xbfd6c4, { bump: 1.6 });
  const dark = clay(0x26262c, { gloss: 0.3 });

  add(slab(7.4, 0.36, 5.8, clay(0xb98253, { bump: 2 }), 0.14, 0.012), 0, -0.18, 0);
  add(slab(7.0, 0.05, 5.4, clay(0xffffff, { map: plankTex(), bump: 1.2, gloss: 0.25 }), 0.02, 0.004), 0, 0.005, 0);

  // Back wall with the mirror and barre
  const BZ = -2.72;
  add(slab(7.0, 3.1, 0.3, wallM, 0.06, 0.01), 0, 1.55, BZ);
  const MW = 4.9;
  const MH = 1.95;
  const MX = -0.55;
  const mirror = new Reflector(new THREE.PlaneGeometry(MW, MH), { textureWidth: 1024, textureHeight: 512, color: 0xc9d3d6, clipBias: 0.003 });
  add(mirror, MX, 1.22, BZ + 0.16);
  for (const [w, h, x, y] of [[MW + 0.16, 0.08, 0, MH / 2 + 0.04], [MW + 0.16, 0.08, 0, -MH / 2 - 0.04], [0.08, MH, -MW / 2 - 0.04, 0], [0.08, MH, MW / 2 + 0.04, 0], [0.04, MH, -MW / 6, 0], [0.04, MH, MW / 6, 0]]) {
    add(slab(w, h, 0.06, wood, 0.02, 0.003), MX + x, 1.22 + y, BZ + 0.17);
  }
  const barre = tube(0.03, 0.03, MW - 0.3, wood, 12);
  barre.rotation.z = Math.PI / 2;
  add(barre, MX, 0.8, BZ + 0.42);
  for (const k of [-1, 0, 1]) add(slab(0.05, 0.05, 0.26, clay(0x8a939c, { gloss: 0.7, metal: 0.4 }), 0.01, 0), MX + k * (MW / 2 - 0.4), 0.8, BZ + 0.29);
  const logoTex = textTex('ONSAE  온새', { font: '400 96px "Black Han Sans"', color: '#2b2b30', pad: 12 });
  add(signPlane(logoTex, 0.3), MX, 2.62, BZ + 0.16);
  // Poster and clock
  const posterTex = textTex('월말평가\nD-12', { font: '400 72px "Black Han Sans"', color: '#fff6ea', bg: '#d8472c', pad: 30, lineHeight: 1.25 });
  add(signPlane(posterTex, 0.78), 2.72, 1.45, BZ + 0.16);
  const clock = new THREE.Group();
  clock.add(tube(0.2, 0.2, 0.04, clay(0xf6ead6), 28).rotateX(Math.PI / 2));
  clock.add(ring(0.2, 0.022, dark, TAU, 28));
  clock.add(slab(0.015, 0.12, 0.01, dark, 0.004, 0).translateY(0.05).translateZ(0.025));
  const hand = slab(0.012, 0.15, 0.01, clay(0xd8472c), 0.004, 0);
  hand.position.set(0.05, 0.03, 0.028);
  hand.rotation.z = -1.1;
  clock.add(hand);
  add(clock, 2.72, 2.4, BZ + 0.17);

  // Left wall with a window the sun comes through
  const LX = -3.55;
  const wz0 = -1.7;
  const wz1 = 0.5;
  const wy0 = 0.95;
  const wy1 = 2.45;
  const lw = (len, h, y, z) => add(slab(0.28, h, len, wallM, 0.05, 0.008), LX, y, z);
  lw(5.4, wy0, wy0 / 2, 0);
  lw(5.4, 3.1 - wy1, (3.1 + wy1) / 2, 0);
  lw(wz0 + 2.7, wy1 - wy0, (wy0 + wy1) / 2, (-2.7 + wz0) / 2);
  lw(2.7 - wz1, wy1 - wy0, (wy0 + wy1) / 2, (2.7 + wz1) / 2);
  add(slab(0.1, 0.07, wz1 - wz0, clay(0xf6ead6), 0.02, 0.002), LX + 0.05, (wy0 + wy1) / 2, (wz0 + wz1) / 2);
  add(slab(0.1, wy1 - wy0, 0.07, clay(0xf6ead6), 0.02, 0.002), LX + 0.05, (wy0 + wy1) / 2, (wz0 + wz1) / 2);
  add(slab(0.34, 0.07, wz1 - wz0 + 0.2, clay(0xf6ead6), 0.02, 0.002), LX + 0.06, wy0 - 0.03, (wz0 + wz1) / 2);
  add(plant(0.55), LX + 0.2, wy0, wz1 - 0.35);

  // Speakers
  for (const x of [-3.0, 2.2]) {
    const sp = new THREE.Group();
    sp.add(slab(0.52, 0.86, 0.44, dark, 0.04, 0.004).translateY(0.43));
    for (const [y, rr] of [[0.6, 0.11], [0.3, 0.17]]) {
      const c = ring(rr, 0.022, clay(0x4a4a52, { gloss: 0.5 }), TAU, 24);
      c.position.set(0, y, 0.225);
      const d = mesh(new THREE.CircleGeometry(rr, 24), clay(0x15151a), 0, y, 0.223);
      sp.add(c, d);
    }
    add(sp, x, 0.03, -2.2, x < 0 ? 0.35 : -0.2);
  }

  // Bench with towel, bottle and bag
  const bench = new THREE.Group();
  bench.add(slab(0.5, 0.07, 1.7, wood, 0.03, 0.006).translateY(0.42));
  for (const z of [-0.7, 0.7]) bench.add(slab(0.42, 0.4, 0.07, wood, 0.02, 0.004).translateY(0.2).translateZ(z));
  const towel = slab(0.42, 0.05, 0.5, clay(0xf2a7b5, { bump: 4 }), 0.025, 0.012);
  towel.position.set(0, 0.48, -0.45);
  towel.rotation.y = 0.15;
  bench.add(towel);
  const bag = roll(0.17, 0.42, clay(0x2b2b30, { bump: 2.4 }), 0.01);
  bag.rotation.x = Math.PI / 2;
  bag.position.set(0, 0.62, 0.35);
  bench.add(bag);
  bench.add(ring(0.16, 0.018, clay(0xd8472c), Math.PI, 16).translateY(0.74).translateZ(0.35).rotateY(Math.PI / 2));
  const wb = new THREE.Group();
  wb.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 16), new THREE.MeshPhysicalMaterial({ color: 0x7fc4ee, roughness: 0.1, transparent: true, opacity: 0.75 }), 0, 0.11, 0));
  wb.add(mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 12), clay(0xf3efe6), 0, 0.245, 0));
  wb.position.set(0.05, 0.455, -0.08);
  bench.add(wb);
  add(bench, 2.85, 0.03, 0.55);
  const mat = roll(0.1, 0.62, clay(0x9a7fd1, { bump: 3 }), 0.004);
  mat.rotation.x = Math.PI / 2;
  add(mat, 2.3, 0.13, 1.9, 0.3);
  for (const s of [-1, 1]) {
    const shoe = new THREE.Group();
    shoe.add(ball(0.1, clay(0xf3efe6), 0.86, 0.58, 1.27, 0.01).translateY(0.065));
    shoe.add(slab(0.168, 0.036, 0.262, clay(0xd8472c), 0.017, 0.003).translateY(0.018));
    add(shoe, 2.2 + s * 0.11, 0.03, -0.9 + s * 0.03, 0.4 + s * 0.2);
  }

  // Ring light and phone on a tripod: she films her practice
  const tri = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    tri.add(rope([[0, 0.75, 0], [Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32]], 0.014, dark, 4));
  }
  tri.add(tube(0.016, 0.016, 0.75, dark, 8).translateY(1.1));
  const halo = mesh(new THREE.TorusGeometry(0.27, 0.035, 12, 40), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 2.4 }), 0, 1.62, 0);
  halo.castShadow = false;
  tri.add(halo);
  tri.add(slab(0.11, 0.21, 0.02, dark, 0.012, 0).translateY(1.62));
  add(tri, -1.75, 0.03, 1.85, 2.5);
  const ringLight = new THREE.PointLight(0xfff3dc, 3, 5, 2);
  ringLight.position.set(-1.6, 1.6, 1.65);
  scene.add(ringLight);
  const spk = tube(0.09, 0.09, 0.2, clay(0x3f6fd1, { bump: 3 }), 16);
  add(spk, 0.9, 0.13, -2.0);

  const haeun = buildCharacter(look);
  haeun.setPose('dance');
  add(haeun.group, -0.55, 0.03, -0.35, 0.5);

  return {
    tick(t) {
      haeun.tick(t);
    },
  };
}
