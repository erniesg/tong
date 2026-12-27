// Lo-fi sets, framed at eye level like handheld footage. Signs are drawn in a
// 12 px Hangul pixel face and sized so each glyph still lands on enough
// low-res pixels to read.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mat, unlit, pix, px, shade, M, box, tbox, cyl, uv, pixText, card, brick, asphalt, woodFloor, tarp, steel, grille, glowTex, streakTex, glow, plain } from './kit.js';
import { buildCharacter } from './character.js';

const lcg = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

function adder(root) {
  return (o, x = 0, y = 0, z = 0, ry = 0) => {
    o.position.set(x, y, z);
    if (ry) o.rotation.y = ry;
    root.add(o);
    return o;
  };
}

/** A lit sign: dark backing, bright pixel text, a glow and a light of the same colour. */
function neon(text, color, h, o = {}) {
  const g = new THREE.Group();
  const tex = pixText(text, { size: 12, bold: true, color: '#ffffff', pad: 2, lineHeight: o.lineHeight || 1.1 });
  const c = card(tex, h, { color });
  const w = h * tex.userData.aspect;
  g.add(M(box(w + 0.16, h + 0.14, 0.08), mat({ color: 0x15122a }), 0, 0, -0.05));
  g.add(M(box(w + 0.2, 0.03, 0.1), unlit({ color }), 0, h / 2 + 0.07, -0.05));
  g.add(M(box(w + 0.2, 0.03, 0.1), unlit({ color }), 0, -h / 2 - 0.07, -0.05));
  g.add(c);
  const core = card(tex, h, { color: 0xffffff });
  core.position.z = 0.004;
  core.material.opacity = 0.55;
  core.material.transparent = true;
  g.add(core);
  const gl = glow(o.glow, color, Math.max(w, h) * 2.4, 0.5);
  gl.position.z = 0.1;
  g.add(gl);
  return g;
}

function stool(color) {
  const g = new THREE.Group();
  g.add(M(cyl(0.15, 0.2, 0.42, 6), mat({ color }), 0, 0.21, 0));
  g.add(M(cyl(0.19, 0.17, 0.05, 6), mat({ color: new THREE.Color(shade(color, 1.25)) }), 0, 0.435, 0));
  return g;
}

function bottle() {
  const g = new THREE.Group();
  const gm = mat({ color: 0x3fbf6a, emissive: 0x0d3a1c });
  g.add(M(cyl(0.035, 0.04, 0.2, 6), gm, 0, 0.1, 0));
  g.add(M(cyl(0.014, 0.03, 0.09, 6), gm, 0, 0.245, 0));
  g.add(M(cyl(0.041, 0.041, 0.07, 6), mat({ color: 0xf4f1ea }), 0, 0.1, 0));
  g.add(M(cyl(0.016, 0.016, 0.02, 6), mat({ color: 0xd9dde2 }), 0, 0.3, 0));
  return g;
}

function cat(color = 0xe39a4c) {
  const g = new THREE.Group();
  const m = mat({ color });
  g.add(M(tbox(0.16, 0.26, 0.2, 0.3, 0.22), m, 0, 0.11, 0));
  g.add(M(box(0.17, 0.14, 0.14), m, 0, 0.28, 0.12));
  for (const s of [-1, 1]) {
    g.add(M(tbox(0.01, 0.01, 0.05, 0.04, 0.06), m, s * 0.055, 0.38, 0.12));
    g.add(M(box(0.02, 0.02, 0.005), unlit({ color: 0xb6ff3a }), s * 0.04, 0.29, 0.192));
  }
  const tail = M(box(0.04, 0.04, 0.26), m, 0.08, 0.05, -0.2);
  tail.rotation.y = 0.5;
  g.add(tail);
  return g;
}

function steamPuffs(tex, n = 3) {
  const g = new THREE.Group();
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const s = glow(tex, 0xfff1e0, 0.3, 0.3);
    g.add(s);
    puffs.push(s);
  }
  return {
    group: g,
    tick(t) {
      puffs.forEach((s, i) => {
        const k = (t * 0.25 + i / n) % 1;
        s.position.set(Math.sin(k * 6 + i) * 0.08, k * 0.8, 0);
        s.scale.setScalar(0.22 + k * 0.4);
        s.material.opacity = 0.34 * (1 - k) * Math.min(1, k * 6);
      });
    },
  };
}

export function buildStreet(st, look) {
  const scene = st.scene;
  const bg = document.createElement('canvas');
  bg.width = 4;
  bg.height = 128;
  const g2 = bg.getContext('2d');
  const gr = g2.createLinearGradient(0, 0, 0, 128);
  [[0, '#05061c'], [0.42, '#141a52'], [0.6, '#3a2068'], [0.72, '#7a2a7a'], [1, '#0a0c24']].forEach(([p, c]) => gr.addColorStop(p, c));
  g2.fillStyle = gr;
  g2.fillRect(0, 0, 4, 128);
  scene.background = new THREE.CanvasTexture(bg);
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.Fog(0x161a4c, 9, 34);

  scene.add(new THREE.AmbientLight(0x4a5cc0, 1.55));
  const moonL = new THREE.DirectionalLight(0x7f96ff, 0.9);
  moonL.position.set(-4, 8, -5);
  scene.add(moonL);

  const set = new THREE.Group();
  scene.add(set);
  const add = adder(set);
  const gt = glowTex();
  const stk = streakTex();
  const streak = (color, x, z, w, len, op = 0.55) => {
    const p = M(new THREE.PlaneGeometry(w, len), unlit({ map: stk, color, additive: true, opacity: op }));
    p.rotation.x = -Math.PI / 2;
    add(p, x, 0.012, z + len / 2);
    return p;
  };

  // Wet street
  const ground = M(uv(new THREE.PlaneGeometry(30, 30, 10, 10), 30, 30), mat({ map: asphalt() }));
  ground.rotation.x = -Math.PI / 2;
  add(ground, 0, 0, -2);
  for (let i = 0; i < 6; i++) add(M(box(0.55, 0.012, 1.5), mat({ color: 0xaeb4d0 })), -3.3 + i * 1.15, 0.006, 2.4);
  add(M(box(30, 0.16, 1.2), mat({ color: 0x353a60 })), 0, 0.08, -3.4);

  // Tent
  const CX = -0.4;
  const TZ = -1.3;
  const TW = 4.2;
  const TD = 2.5;
  const pole = mat({ map: steel() });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(M(cyl(0.035, 0.035, 2.3, 5), pole), CX + (sx * TW) / 2, 1.15, TZ + (sz * TD) / 2);
  const tarpT = tarp('#e8622c');
  add(M(uv(tbox(3.3, 1.5, TW + 0.5, TD + 0.5, 0.55), 6, 1), mat({ map: tarpT, emissive: 0x3a1204 })), CX, 2.575, TZ);
  const fz = TZ + TD / 2 + 0.25;
  add(M(uv(box(TW + 0.5, 0.42, 0.05), 8, 1), mat({ map: tarp('#c9401a'), emissive: 0x3a0c04 })), CX, 2.1, fz);
  add(card(pixText('포 장 마 차', { size: 12, bold: true, color: '#fff3df', pad: 1 }), 0.36), CX, 2.1, fz + 0.03);
  add(M(uv(box(TW, 2.3, 0.04), 8, 1), mat({ map: tarp('#f07a3c'), emissive: 0x4a1a06 })), CX, 1.15, TZ - TD / 2);
  // clear vinyl side: only its seams and a couple of glints are visible
  const sheet = pix(32, 32, (g) => {
    px(g, 0, 0, '#9fc4ee', 32, 1);
    px(g, 0, 31, '#9fc4ee', 32, 1);
    px(g, 15, 0, '#7fa4d8', 1, 32);
    for (let i = 0; i < 6; i++) px(g, 5 + i, 12 - i, '#dff0ff');
    for (let i = 0; i < 4; i++) px(g, 22 + i, 24 - i, '#bcd8f4');
  });
  const vinyl = M(new THREE.PlaneGeometry(TD, 2.1), unlit({ map: sheet, alphaTest: 0.5, side: THREE.DoubleSide }));
  vinyl.rotation.y = Math.PI / 2;
  add(vinyl, CX - TW / 2, 1.05, TZ);

  // Counter cart with the food
  const CZ = TZ - 0.55;
  const TOP = 0.8;
  add(M(uv(box(3.3, TOP - 0.05, 0.7), 6, 1), mat({ map: steel() })), CX, (TOP - 0.05) / 2, CZ);
  add(M(box(3.45, 0.05, 0.82), mat({ color: 0xc6d0e0 })), CX, TOP - 0.025, CZ);
  const trayTex = pix(24, 16, (g) => {
    px(g, 0, 0, '#d8341c', 24, 16);
    const r = lcg(4);
    for (let i = 0; i < 26; i++) px(g, Math.floor(r() * 23), Math.floor(r() * 15), r() < 0.5 ? '#ff6a3a' : '#a81e10', 2, 1);
    for (let i = 0; i < 12; i++) {
      const x = 1 + Math.floor(r() * 19);
      const y = 1 + Math.floor(r() * 13);
      if (r() < 0.5) px(g, x, y, '#fff0d8', 4, 2);
      else px(g, x, y, '#fff0d8', 2, 3);
    }
    for (let i = 0; i < 7; i++) px(g, Math.floor(r() * 23), Math.floor(r() * 15), '#7fd34e');
  });
  const steelM = mat({ color: 0x7f8aa0 });
  const trayX = CX - 1.0;
  add(M(box(0.8, 0.08, 0.56), [steelM, steelM, mat({ map: trayTex, emissive: 0x551208 }), steelM, steelM, steelM]), trayX, TOP + 0.04, CZ);
  // rice cakes heaped above the rim so the tray reads from eye level
  const tr = lcg(21);
  for (let i = 0; i < 14; i++) {
    const cake = M(box(0.11, 0.045, 0.045), mat({ color: i % 3 ? 0xe2442a : 0xffe6c8, emissive: 0x3a0c04 }));
    cake.rotation.y = tr() * 3;
    add(cake, trayX - 0.3 + tr() * 0.6, TOP + 0.095 + tr() * 0.03, CZ - 0.2 + tr() * 0.4);
  }
  const potX = CX - 0.05;
  const brothTex = pix(16, 12, (g) => {
    px(g, 0, 0, '#c98a2e', 16, 12);
    for (let i = 0; i < 10; i++) px(g, (i * 5) % 15, (i * 3) % 11, '#e9b85a', 2, 1);
  });
  add(M(box(0.7, 0.24, 0.5), [steelM, steelM, mat({ map: brothTex, emissive: 0x3a2206 }), steelM, steelM, steelM]), potX, TOP + 0.12, CZ);
  const r = lcg(9);
  for (let i = 0; i < 6; i++) {
    const sk = new THREE.Group();
    sk.add(M(box(0.014, 0.5, 0.014), mat({ color: 0xe0c08a }), 0, 0.2, 0));
    for (let k = 0; k < 3; k++) sk.add(M(box(0.085, 0.07, 0.03), mat({ color: k % 2 ? 0xe9c58c : 0xd8a868 }), (k % 2 ? 1 : -1) * 0.012, 0.04 + k * 0.075, 0));
    sk.rotation.set(-0.35 + r() * 0.25, r() * 6.28, 0.2 + r() * 0.25);
    add(sk, potX - 0.24 + i * 0.095, TOP + 0.2, CZ - 0.06 + r() * 0.12);
  }
  add(bottle(), CX + 0.75, TOP, CZ - 0.12);
  add(bottle(), CX + 0.9, TOP, CZ + 0.05);
  add(bottle(), CX + 1.42, TOP, CZ - 0.2);
  for (let i = 0; i < 4; i++) add(M(cyl(0.05, 0.04, 0.035, 6), mat({ color: 0xf4f1ea })), CX + 1.2, TOP + 0.02 + i * 0.03, CZ + 0.18);
  add(M(cyl(0.035, 0.03, 0.07, 6), mat({ color: 0xf4f1ea })), CX - 0.42, TOP + 0.035, CZ + 0.27);
  const st1 = steamPuffs(gt, 3);
  const st2 = steamPuffs(gt, 4);
  add(st1.group, trayX, TOP + 0.1, CZ + 0.05);
  add(st2.group, potX, TOP + 0.3, CZ + 0.05);

  // Stools, Ha-eun and the vendor
  const SZ = CZ + 0.85;
  add(stool(0x3f6fe0), CX - 1.45, 0, SZ + 0.05);
  add(stool(0xe0342c), CX - 0.55, 0, SZ);
  add(stool(0xe0342c), CX + 0.35, 0, SZ + 0.08);
  add(stool(0x3f6fe0), CX + 1.3, 0, SZ + 0.3, 0.5);
  const haeun = buildCharacter(look, { shadow: false });
  haeun.setPose('sit');
  const [hR, hL] = haeun.arms;
  hL.rotation.set(0, 0, 1.0);
  hL.userData.elbow.rotation.set(0, 0, 0.5);
  hR.rotation.set(-0.55, 0, -0.1);
  hR.userData.elbow.rotation.set(-0.95, 0, 0);
  haeun.head.rotation.set(0.02, -0.55, 0.05);
  haeun.setPose = () => {};
  add(haeun.group, CX - 0.55, 0.46 + 0.075 - 0.81, SZ, 1.0);
  const vendor = buildCharacter({ skin: 2, hair: 'bob', bangs: 'curtain', hairColor: 1, eyeShape: 'droopy', eyeSize: 0.95, eyelid: 'mono', eyeColor: 2, liner: false, mouth: 'smile', blush: true, top: 'cardigan', topColor: 2, bottom: 'wide', bottomColor: 1, shoes: 'sneakers', shoeColor: 0, glasses: 'round', hat: 'none', earring: 'none', necklace: false }, { shadow: false });
  vendor.arms[0].rotation.set(-0.7, 0, -0.1);
  vendor.arms[0].userData.elbow.rotation.x = -0.9;
  vendor.setPose = () => {};
  add(vendor.group, CX + 0.55, 0, CZ - 0.62, 0.2);

  // Bulbs under the valance and the tent's warm light
  for (let i = 0; i < 7; i++) {
    const x = CX - TW / 2 + 0.2 + i * ((TW - 0.4) / 6);
    const y = 1.78 - Math.sin((i / 6) * Math.PI) * 0.07;
    add(M(new THREE.OctahedronGeometry(0.055, 0), unlit({ color: 0xfff0c0 })), x, y, fz - 0.05);
    add(glow(gt, 0xffb050, 0.55, 0.75), x, y, fz);
  }
  add(M(box(TW, 0.012, 0.012), mat({ color: 0x15122a })), CX, 1.86, fz - 0.05);
  const warm = new THREE.PointLight(0xffa040, 15, 9, 1.4);
  warm.position.set(CX - 0.2, 1.85, TZ - 0.1);
  set.add(warm);
  const front = new THREE.PointLight(0xffb060, 9, 7, 1.5);
  front.position.set(CX + 0.4, 1.7, fz + 0.9);
  set.add(front);
  streak(0xff9a40, CX, fz + 0.1, 3.4, 3.2, 0.42);

  // Buildings, neon and their smeared reflections
  const winTex = pix(32, 32, (g) => {
    px(g, 0, 0, '#000000', 32, 32);
    const rr = lcg(77);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const lit = rr();
      px(g, 2 + i * 8, 3 + j * 8, lit < 0.3 ? '#ffd88a' : lit < 0.45 ? '#9fd8ff' : '#1b1e3a', 5, 4);
    }
  });
  const building = (w, h, d, x, z, wallT, o = {}) => {
    const wm = mat({ map: wallT });
    const b = M(uv(box(w, h, d), w / 1.6, h / 1.6), wm);
    add(b, x, h / 2, z);
    const win = M(uv(new THREE.PlaneGeometry(w * 0.86, h * 0.5), Math.max(1, Math.round(w / 2.2)), Math.max(1, Math.round(h * 0.5 / 2.2))), unlit({ map: winTex, additive: true }));
    winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
    add(win, x, h * 0.7 + (o.winY || 0), z + d / 2 + 0.01);
    return b;
  };
  const BZ = -4.9;
  building(5.2, 7.5, 2, -4.3, BZ, brick('#8a3f4a', '#2e1a30'));
  building(4.4, 6, 2, 3.7, BZ - 0.2, brick('#3f5a78', '#1c2440'));
  building(3.2, 9, 2, 0.1, BZ - 2.6, brick('#5a4a7a', '#201a3a'));
  const magenta = 0xff3fa8;
  const cyan = 0x4fe8ff;
  const yellow = 0xffd84a;
  const n1 = neon('노래방', magenta, 0.85, { glow: gt });
  add(n1, -3.05, 4.0, BZ + 1.06);
  const n2 = neon('P\nC\n방', cyan, 1.5, { glow: gt });
  add(n2, 2.75, 2.95, BZ + 1.0);
  const n3 = neon('치킨·호프', yellow, 0.4, { glow: gt });
  add(n3, 3.9, 4.3, BZ + 0.86);
  const n4 = neon('24시', 0xb6ff3a, 0.36, { glow: gt });
  add(n4, -5.4, 1.7, BZ + 1.06);
  const pinkL = new THREE.PointLight(magenta, 16, 10, 1.4);
  pinkL.position.set(-3.0, 3.6, BZ + 2.2);
  const cyanL = new THREE.PointLight(cyan, 14, 10, 1.4);
  cyanL.position.set(2.4, 3.0, BZ + 2.0);
  set.add(pinkL, cyanL);
  streak(magenta, -3.2, BZ + 1.3, 1.8, 6.5, 0.6);
  streak(cyan, 2.75, BZ + 1.3, 0.9, 6.5, 0.6);
  streak(yellow, 3.9, BZ + 1.2, 1.2, 4.5, 0.45);
  streak(0xb6ff3a, -5.4, BZ + 1.3, 0.8, 4, 0.4);

  // Vending machine, pole, menu board, cat, cone
  const vmTex = pix(16, 24, (g) => {
    px(g, 0, 0, '#dff2ff', 16, 24);
    const cols = ['#e2463c', '#f2b63c', '#3f8fe0', '#4fae6a', '#ffffff', '#a56cd6'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) px(g, 1 + i * 4, 1 + j * 5, cols[(i + j * 2) % 6], 2, 4);
    px(g, 0, 21, '#1b1e3a', 16, 3);
    px(g, 10, 22, '#ff3a3a', 3, 1);
  });
  const vm = new THREE.Group();
  vm.add(M(box(0.95, 1.8, 0.7), mat({ color: 0x7f8cb8 }), 0, 0.9, 0));
  vm.add(M(new THREE.PlaneGeometry(0.75, 1.2), unlit({ map: vmTex }), 0, 1.05, 0.39));
  vm.add(M(box(0.83, 1.28, 0.04), mat({ color: 0x2a2f52 }), 0, 1.05, 0.36));
  vm.add(glow(gt, 0xbfe2ff, 2.2, 0.35));
  vm.children[3].position.set(0, 1.0, 0.6);
  add(vm, 2.85, 0, -2.9, -0.35);
  const vmL = new THREE.PointLight(0xbfe2ff, 5, 5, 1.6);
  vmL.position.set(2.5, 1.2, -2.0);
  set.add(vmL);
  streak(0xbfe2ff, 2.7, -2.45, 0.9, 2.6, 0.4);
  const poleM = mat({ color: 0x23233a });
  add(M(cyl(0.07, 0.09, 6.4, 6), poleM), 3.45, 3.2, -0.9);
  add(M(box(1.7, 0.08, 0.08), poleM), 3.45, 5.6, -0.9);
  for (const dy of [0, 0.35]) {
    const w = M(box(16, 0.015, 0.015), poleM);
    w.rotation.z = 0.035;
    add(w, -4.2, 5.45 - dy, -0.9 - dy * 0.6);
  }
  add(M(box(0.7, 0.08, 0.2), poleM), 3.12, 4.0, -0.9);
  add(M(box(0.3, 0.06, 0.16), unlit({ color: 0xfff0c0 })), 2.85, 3.94, -0.9);
  add(glow(gt, 0xffe9a0, 1.5, 0.6), 2.85, 3.9, -0.8);
  const lamp = new THREE.PointLight(0xffe2a0, 10, 9, 1.5);
  lamp.position.set(2.7, 3.7, -0.6);
  set.add(lamp);

  const board = new THREE.Group();
  const menu = pixText('떡볶이 3000\n오  뎅 1000\n순  대 4000', { size: 12, color: '#fff6c8', pad: 4, lineHeight: 1.35, bg: '#1f4a38', border: '#e0c08a' });
  const face = card(menu, 0.95, { alphaTest: 0 });
  face.position.set(0, 0.55, 0.13);
  face.rotation.x = -0.2;
  const leg = M(box(face.geometry.parameters.width, 0.95, 0.03), mat({ color: 0x8a5a34 }), 0, 0.55, 0.11);
  leg.rotation.x = -0.2;
  const leg2 = M(box(face.geometry.parameters.width, 0.95, 0.03), mat({ color: 0x8a5a34 }), 0, 0.55, -0.1);
  leg2.rotation.x = 0.2;
  board.add(leg, leg2, face);
  add(board, -2.75, 0, 0.1, 0.4);
  add(M(box(0.55, 0.32, 0.4), mat({ color: 0xe2b23f })), 2.05, 0.16, 0.45, -0.3);
  add(cat(), 2.05, 0.32, 0.45, -1.0);
  const cone = new THREE.Group();
  cone.add(M(cyl(0.03, 0.15, 0.5, 6), mat({ color: 0xff6a22, emissive: 0x2a0a00 }), 0, 0.27, 0));
  cone.add(M(cyl(0.085, 0.11, 0.09, 6), mat({ color: 0xf4f1ea }), 0, 0.26, 0));
  cone.add(M(box(0.36, 0.03, 0.36), mat({ color: 0xff6a22 }), 0, 0.015, 0));
  add(cone, 1.35, 0, 0.75);

  // Moon and a few stars
  const moon = M(new THREE.CircleGeometry(0.9, 8), unlit({ color: 0xfff0b8, fog: false }));
  add(moon, -7, 12, -26);
  add(glow(gt, 0xfff0b8, 5, 0.35), -7, 12, -25.5);
  const sr = lcg(5);
  for (let i = 0; i < 26; i++) add(M(box(0.09, 0.09, 0.01), unlit({ color: sr() < 0.3 ? 0x9fd8ff : 0xffffff, fog: false })), -20 + sr() * 40, 9 + sr() * 12, -27);

  return {
    tick(t) {
      haeun.tick(t);
      vendor.tick(t + 1.7);
      st1.tick(t);
      st2.tick(t + 0.4);
      // a neon tube that never quite settles
      const f = Math.sin(t * 31) > 0.82 && Math.sin(t * 2.3) > 0.6 ? 0.35 : 1;
      n1.children[4].visible = f === 1;
      n1.children[3].material.color.setHex(magenta).multiplyScalar(f);
      pinkL.intensity = 16 * f;
      warm.intensity = 15 + Math.sin(t * 11) * 0.6;
    },
  };
}

export function buildStudio(st, look) {
  const scene = st.scene;
  scene.background = new THREE.Color(0x1a241e);
  scene.fog = new THREE.Fog(0x2a3a30, 10, 26);
  scene.add(new THREE.AmbientLight(0xa8d8b4, 1.0));
  const tubeL = [];
  for (const [x, z] of [[-2, -1.4], [2, -1.4], [0, 1.8]]) {
    const l = new THREE.PointLight(0xe6ffe0, 6.5, 11, 1.3);
    l.position.set(x, 2.7, z);
    scene.add(l);
    tubeL.push(l);
  }
  const set = new THREE.Group();
  scene.add(set);
  const add = adder(set);
  const gt = glowTex();

  const X0 = -4.2;
  const X1 = 4.2;
  const Z0 = -3.6;
  const Z1 = 6.2;
  const H = 3.05;
  const W = X1 - X0;
  const D = Z1 - Z0;
  const floor = M(uv(new THREE.PlaneGeometry(W, D, 8, 8), W / 3.2, D / 3.2), mat({ map: woodFloor() }));
  floor.rotation.x = -Math.PI / 2;
  add(floor, (X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  const wallT = pix(16, 16, (g) => {
    px(g, 0, 0, '#9fb89c', 16, 16);
    const r = lcg(3);
    for (let i = 0; i < 22; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.5 ? '#93ac90' : '#aac3a6');
  }, { repeat: [1, 1] });
  const wm = mat({ map: wallT, side: THREE.DoubleSide });
  const back = M(uv(new THREE.PlaneGeometry(W, H, 6, 2), 12, 4), wm);
  add(back, 0, H / 2, Z0);
  const left = M(uv(new THREE.PlaneGeometry(D, H, 6, 2), 14, 4), wm);
  add(left, X0, H / 2, (Z0 + Z1) / 2, Math.PI / 2);
  const right = M(uv(new THREE.PlaneGeometry(D, H, 6, 2), 14, 4), wm);
  add(right, X1, H / 2, (Z0 + Z1) / 2, -Math.PI / 2);
  const ceil = M(new THREE.PlaneGeometry(W, D, 4, 4), mat({ color: 0x8fa08c }));
  ceil.rotation.x = Math.PI / 2;
  add(ceil, 0, H, (Z0 + Z1) / 2);
  const trim = mat({ color: 0x3f5a48 });
  add(M(box(W, 0.14, 0.04), trim), 0, 0.07, Z0 + 0.02);
  add(M(box(0.04, 0.14, D), trim), X0 + 0.02, 0.07, (Z0 + Z1) / 2);
  add(M(box(0.04, 0.14, D), trim), X1 - 0.02, 0.07, (Z0 + Z1) / 2);
  // the wall behind the camera, so the mirror has a room to show
  const frontW = M(uv(new THREE.PlaneGeometry(W, H, 6, 2), 12, 4), wm);
  add(frontW, 0, H / 2, Z1, Math.PI);
  const wains = mat({ color: 0x5f8068 });
  add(M(box(0.03, 1.0, D), wains), X0 + 0.015, 0.5, (Z0 + Z1) / 2);
  add(M(box(0.03, 1.0, D), wains), X1 - 0.015, 0.5, (Z0 + Z1) / 2);
  add(M(box(W, 1.0, 0.03), wains), 0, 0.5, Z1 - 0.015);
  const lockerCols = [0xff2e93, 0x4fe8ff, 0xb6ff3a, 0xffd84a, 0x9a7fe0, 0xff7a3a];
  for (let i = 0; i < 6; i++) {
    add(M(box(0.62, 1.9, 0.45), mat({ color: lockerCols[i] })), -1.9 + i * 0.66, 0.95, Z1 - 0.25);
    add(M(box(0.3, 0.05, 0.02), mat({ color: 0x23233a })), -1.9 + i * 0.66, 1.55, Z1 - 0.49);
  }
  const slogan = card(pixText('연습만이 살길', { size: 12, bold: true, color: '#fff6e6', pad: 4, bg: '#23233a', border: '#ff2e93' }), 0.6, { alphaTest: 0 });
  add(slogan, 0, 2.45, Z1 - 0.03, Math.PI);
  for (const [x, z] of [[-2, -1.4], [2, -1.4], [-2, 1.8], [2, 1.8]]) {
    add(M(box(1.5, 0.06, 0.34), mat({ color: 0xd9e2d6 })), x, H - 0.03, z);
    add(M(box(1.4, 0.05, 0.1), unlit({ color: 0xf2fff0 })), x, H - 0.085, z - 0.08);
    add(M(box(1.4, 0.05, 0.1), unlit({ color: 0xf2fff0 })), x, H - 0.085, z + 0.08);
    add(glow(gt, 0xdfffe0, 1.6, 0.25), x, H - 0.2, z);
  }

  // Mirror wall with a barre: a real, deliberately low-resolution reflection
  const MW = 6.0;
  const MH = 2.15;
  const MX = -0.5;
  const mirror = new Reflector(new THREE.PlaneGeometry(MW, MH), { textureWidth: 320, textureHeight: 128, color: 0xa9c6b6, clipBias: 0.003, multisample: 0 });
  mirror.getRenderTarget().texture.magFilter = THREE.NearestFilter;
  mirror.getRenderTarget().texture.minFilter = THREE.NearestFilter;
  add(mirror, MX, 1.2, Z0 + 0.03);
  st.own(mirror);
  const frame = mat({ color: 0x8a939c });
  add(M(box(MW + 0.12, 0.06, 0.05), frame), MX, 1.2 + MH / 2 + 0.03, Z0 + 0.04);
  add(M(box(MW + 0.12, 0.06, 0.05), frame), MX, 1.2 - MH / 2 - 0.03, Z0 + 0.04);
  for (let i = 0; i <= 4; i++) add(M(box(i === 0 || i === 4 ? 0.06 : 0.025, MH, 0.05), frame), MX - MW / 2 + (i * MW) / 4, 1.2, Z0 + 0.04);
  const barre = M(cyl(0.028, 0.028, MW - 0.4, 6), mat({ color: 0xc08a50 }));
  barre.rotation.z = Math.PI / 2;
  add(barre, MX, 0.98, Z0 + 0.32);
  for (const k of [-1, 0, 1]) add(M(box(0.05, 0.05, 0.3), frame), MX + k * (MW / 2 - 0.5), 0.98, Z0 + 0.17);
  add(card(pixText('ONSAE 온새', { size: 12, bold: true, color: '#1d2a22', pad: 1 }), 0.5), MX, 2.68, Z0 + 0.02);
  add(M(box(3.4, 0.03, 0.02), unlit({ color: 0xff2e93 })), MX, 2.37, Z0 + 0.02);

  // Left wall: door with an exit sign, the evaluation poster, a clock
  const doorG = new THREE.Group();
  doorG.add(M(box(1.0, 2.1, 0.06), mat({ color: 0x6a7f8c }), 0, 1.05, 0));
  doorG.add(M(box(0.3, 0.5, 0.07), unlit({ color: 0xcfe6f2 }), 0.2, 1.5, 0));
  doorG.add(M(box(0.05, 0.14, 0.1), mat({ color: 0xd9dde2 }), -0.38, 1.0, 0.02));
  const exit = card(pixText('비상구', { size: 12, bold: true, color: '#ffffff', pad: 2, bg: '#12a84e' }), 0.38, { alphaTest: 0 });
  exit.position.set(0, 2.42, 0.03);
  doorG.add(exit);
  const exitGlow = glow(gt, 0x30ff80, 1.3, 0.4);
  exitGlow.position.set(0, 2.35, 0.2);
  doorG.add(exitGlow);
  add(doorG, X0 + 0.04, 0, -1.9, Math.PI / 2);
  const poster = card(pixText('월말평가\nD-12', { size: 12, bold: true, color: '#fff6e6', pad: 5, lineHeight: 1.3, bg: '#e0242c', border: '#ffd84a' }), 1.0, { alphaTest: 0 });
  add(poster, X0 + 0.03, 1.6, 0.1, Math.PI / 2);
  const sched = pix(24, 16, (g) => {
    px(g, 0, 0, '#f4f1ea', 24, 16);
    px(g, 0, 0, '#3f6fd1', 24, 3);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) px(g, 1 + i * 4, 5 + j * 3, (i * 3 + j) % 5 === 0 ? '#ff2e93' : (i + j) % 3 === 0 ? '#b6ff3a' : '#c9c6bd', 3, 2);
  });
  add(M(new THREE.PlaneGeometry(1.2, 0.8), mat({ map: sched })), X0 + 0.03, 1.55, 1.75, Math.PI / 2);
  const clockTex = pix(16, 16, (g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d < 7.6) px(g, x, y, d > 6.3 ? '#23233a' : '#f4f1ea');
    }
    px(g, 7, 3, '#23233a', 1, 5);
    px(g, 8, 8, '#e0242c', 4, 1);
  });
  add(card(clockTex, 0.5, { lit: true }), 3.2, 2.5, Z0 + 0.03);

  // Speakers, boombox, CRT trolley
  const grilleT = grille();
  const dark = mat({ color: 0x1c1c26 });
  const spk = (x, z, ry) => {
    const s = new THREE.Group();
    s.add(M(box(0.62, 1.15, 0.5), [dark, dark, dark, dark, mat({ map: grilleT }), dark], 0, 0.575, 0));
    add(s, x, 0, z, ry);
  };
  spk(-3.5, Z0 + 0.6, 0.5);
  spk(3.6, Z0 + 0.5, -0.3);
  const boomTex = pix(32, 16, (g) => {
    px(g, 0, 0, '#b9c0cc', 32, 16);
    px(g, 0, 0, '#2a2a36', 32, 2);
    for (const cx of [7, 24]) for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x - 5.5, y - 5.5);
      if (d < 5.6) px(g, cx - 6 + x, 3 + y, d > 4.2 ? '#2a2a36' : (x + y) % 2 ? '#55556a' : '#3a3a4c');
    }
    px(g, 13, 4, '#1b1e3a', 6, 4);
    px(g, 14, 5, '#b6ff3a', 4, 1);
    px(g, 13, 10, '#ff2e93', 2, 2);
    px(g, 17, 10, '#2a2a36', 2, 2);
  });
  const silver = mat({ color: 0x9aa2b0 });
  const boom = new THREE.Group();
  boom.add(M(box(0.74, 0.36, 0.2), [silver, silver, silver, silver, mat({ map: boomTex }), silver], 0, 0.18, 0));
  boom.add(M(box(0.5, 0.03, 0.03), dark, 0, 0.43, 0));
  for (const s of [-1, 1]) boom.add(M(box(0.03, 0.09, 0.03), dark, s * 0.25, 0.4, 0));
  add(boom, -2.35, 0, Z0 + 0.55, 0.25);
  const tvTex = pix(32, 24, (g) => {
    px(g, 0, 0, '#1c2f8a', 32, 24);
    px(g, 0, 16, '#3a2a6a', 32, 8);
    // a paused frame of dance practice: three figures
    for (const [x, c] of [[8, '#ff7ab8'], [16, '#fff0d8'], [24, '#7cf4ff']]) {
      px(g, x - 1, 6, c, 2, 2);
      px(g, x - 2, 8, c, 4, 5);
      px(g, x - 4, 7, c, 2, 1);
      px(g, x + 2, 9, c, 2, 1);
      px(g, x - 2, 13, c, 1, 5);
      px(g, x + 1, 13, c, 1, 4);
    }
    for (let y = 1; y < 24; y += 2) px(g, 0, y, 'rgba(0,0,0,0.28)', 32, 1);
    px(g, 2, 2, '#ffffff', 1, 3);
    px(g, 4, 2, '#ffffff', 1, 3);
    px(g, 24, 20, '#b6ff3a', 6, 1);
  });
  const tv = new THREE.Group();
  const leg = mat({ color: 0x55556a });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tv.add(M(box(0.04, 0.95, 0.04), leg, sx * 0.4, 0.475, sz * 0.28));
  tv.add(M(box(0.9, 0.04, 0.66), leg, 0, 0.95, 0), M(box(0.9, 0.04, 0.66), leg, 0, 0.45, 0));
  tv.add(M(box(0.82, 0.66, 0.6), mat({ color: 0x2c2c38 }), 0, 1.3, 0));
  tv.add(M(new THREE.PlaneGeometry(0.64, 0.48), unlit({ map: tvTex }), 0, 1.32, 0.302));
  tv.add(M(box(0.6, 0.11, 0.4), mat({ color: 0x3a3a48 }), 0, 0.525, 0.05));
  tv.add(M(box(0.12, 0.03, 0.01), unlit({ color: 0xb6ff3a }), 0.15, 0.53, 0.252));
  const tvGlow = glow(gt, 0x6a8cff, 1.8, 0.35);
  tvGlow.position.set(0, 1.3, 0.5);
  tv.add(tvGlow);
  add(tv, 2.75, 0, -2.2, -0.75);
  const tvL = new THREE.PointLight(0x6a8cff, 4, 4.5, 1.5);
  tvL.position.set(2.2, 1.3, -1.7);
  set.add(tvL);

  // Bench with towel, bottle and bag
  const wood = mat({ color: 0xa97340 });
  const bench = new THREE.Group();
  bench.add(M(box(0.45, 0.06, 1.7), wood, 0, 0.45, 0));
  for (const z of [-0.7, 0.7]) bench.add(M(box(0.4, 0.42, 0.06), wood, 0, 0.21, z));
  bench.add(M(box(0.38, 0.04, 0.5), mat({ color: 0xff8fb0 }), 0, 0.5, -0.45));
  bench.add(M(tbox(0.26, 0.5, 0.34, 0.56, 0.26), mat({ color: 0x23233a }), 0, 0.61, 0.35));
  bench.add(M(box(0.3, 0.03, 0.08), mat({ color: 0xff2e93 }), 0, 0.75, 0.35));
  bench.add(M(cyl(0.045, 0.045, 0.22, 6), mat({ color: 0x7cd4ff, emissive: 0x103040 }), 0.05, 0.59, -0.05));
  add(bench, -3.75, 0, 3.0);
  add(M(cyl(0.1, 0.1, 0.62, 6), mat({ color: 0x9a7fe0 })), 2.9, 0.1, 1.4, 0.4).rotation.z = Math.PI / 2;

  const haeun = buildCharacter(look);
  haeun.setPose('dance');
  add(haeun.group, -0.55, 0, -1.25, 0.35);

  return {
    tick(t) {
      haeun.tick(t);
      // one tube flickers now and then
      const f = Math.sin(t * 47) > 0.9 && Math.sin(t * 1.7) > 0.75 ? 0.6 : 1;
      tubeL[1].intensity = 6.5 * f;
    },
  };
}
