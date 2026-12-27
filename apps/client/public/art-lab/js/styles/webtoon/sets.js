// Webtoon sets: flat graphic colour, layered silhouettes, light as cut shapes.
// Real-scale rooms seen from eye level, framed like panels.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { canvasTex, textTex, rng } from '../../shared/util.js';
import { lathe, limb, ellipsoid, strand, tube, box } from './kit.js';
import { buildCharacter } from './character.js';

const TAU = Math.PI * 2;

function tools(st) {
  const { K, scene } = st;
  // Set dressing takes no rim light: on big flat faces it floods the whole plane.
  const tm = (c, o = {}) => K.toon(c, { rim: 0, ...o });
  const add = (o, x = 0, y = 0, z = 0, ry = 0) => {
    o.position.set(x, y, z);
    if (ry) o.rotation.y = ry;
    scene.add(o);
    return o;
  };
  /** Toon box with a welded ink hull. */
  const B = (w, h, d, color, x, y, z, o = {}) => add(K.mesh(box(w, h, d), typeof color === 'object' && color.isMaterial ? color : tm(color, o.mat), { hard: true, ink: o.ink ?? 1 }), x, y, z, o.ry || 0);
  /** Unlit card: signs, windows, far buildings. */
  const card = (w, h, mat, x, y, z, ry = 0) => add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), x, y, z, ry);
  const sign = (text, o) => {
    const tex = textTex(text, { font: o.font || '400 96px "Black Han Sans"', color: o.color || '#fff', bg: o.bg, pad: o.pad ?? 18, lineHeight: o.lineHeight, stroke: o.stroke, strokeWidth: o.strokeWidth });
    const h = o.h;
    const w = h * tex.userData.aspect;
    const mat = o.lit ? tm(0xffffff, { map: tex, transparent: true, tone: 0, rim: 0 }) : K.flat(0xffffff, { map: tex });
    const m = card(w, h, mat, o.x, o.y, o.z, o.ry || 0);
    m.userData.w = w;
    return m;
  };
  let glowTex = null;
  const glow = (color, size, x, y, z, opacity = 0.9) => {
    if (!glowTex) {
      glowTex = canvasTex(128, 128, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, w);
      });
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity, toneMapped: false }));
    s.scale.setScalar(size);
    return add(s, x, y, z);
  };
  return { K, scene, add, B, card, sign, glow, tm };
}

function skyTex(stops, stars = 0) {
  return canvasTex(512, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    for (const [t, c] of stops) gr.addColorStop(t, c);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const r = rng(5);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < stars; i++) {
      const x = r() * w;
      const y = r() * h * 0.42;
      const s = 1 + r() * 2.2;
      g.fillRect(x, y, s, s);
    }
  });
}

/** A block of flats as one flat card with a grid of lit windows. */
function towerTex(base, lit, seed, cols = 6, rows = 12) {
  const r = rng(seed);
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const cw = w / (cols + 1);
    const ch = h / (rows + 1);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const on = r() < 0.42;
        g.fillStyle = on ? lit[Math.floor(r() * lit.length)] : 'rgba(255,255,255,0.07)';
        g.fillRect(cw * 0.6 + i * cw, ch * 0.7 + j * ch, cw * 0.62, ch * 0.5);
      }
    }
  });
}

function stoolGeo() {
  return lathe([[0, 0], [0.17, 0], [0.172, 0.03], [0.128, 0.41], [0.152, 0.43], [0.152, 0.465], [0, 0.47]], 1, 28);
}
function bottleGeo() {
  return lathe([[0, 0], [0.03, 0], [0.032, 0.02], [0.032, 0.155], [0.014, 0.21], [0.0135, 0.262], [0, 0.265]], 1, 20);
}

export function buildStreet(st, look, PAL) {
  const T = tools(st);
  const { K, scene, add, B, card, sign, glow, tm } = T;
  scene.background = skyTex([[0, '#120d36'], [0.34, '#33258a'], [0.56, '#3c5fb6'], [0.7, '#39b6c2'], [1, '#2a8a9a']], 70);

  // Ground: road, kerb, pavement. The tent lamp cuts a hard warm pool into it.
  add(new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), tm(0x6a628f, { edge: -1, tone: 0, rim: 0 })), 0, 0, -6);
  add(new THREE.Mesh(new THREE.PlaneGeometry(60, 6).rotateX(-Math.PI / 2), tm(0x4b4670, { edge: -1, tone: 0, rim: 0 })), 0, 0.004, 5.2);
  B(60, 0.1, 0.16, 0x8a84ad, 0, 0.05, 2.2, { ink: 0.7 });
  for (let i = 0; i < 7; i++) add(new THREE.Mesh(new THREE.PlaneGeometry(0.55, 2.6).rotateX(-Math.PI / 2), tm(0xdcd6f2, { edge: -1, tone: 0, rim: 0 })), -5.2 + i * 1.05, 0.008, 4.2);

  // ── Tent ──
  const TX = 0.7;
  const TZ = -0.6;
  const TW = 3.4;
  const TD = 2.2;
  const EAVE = 2.12;
  const orange = tm(0xf2742b);
  const steelCol = 0xbcc8da;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(0.05, EAVE, 0.05, 0x8d97ad, TX + (sx * TW) / 2, EAVE / 2, TZ + (sz * TD) / 2, { ink: 0.7 });
  const prof = new THREE.Shape();
  const hd = TD / 2 + 0.22;
  prof.moveTo(-hd, EAVE);
  prof.lineTo(0, EAVE + 0.5);
  prof.lineTo(hd, EAVE);
  prof.lineTo(hd, EAVE - 0.06);
  prof.lineTo(-hd, EAVE - 0.06);
  prof.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(prof, { depth: TW + 0.44, bevelEnabled: false });
  roofGeo.translate(0, 0, -(TW + 0.44) / 2);
  roofGeo.rotateY(Math.PI / 2);
  add(K.mesh(roofGeo, orange, { hard: true }), TX, 0, TZ);
  // Valance with the name
  const valZ = TZ + TD / 2 + 0.22;
  B(TW + 0.44, 0.36, 0.03, 0xff5a3a, TX, EAVE - 0.22, valZ);
  sign('포 장 마 차', { h: 0.28, x: TX, y: EAVE - 0.22, z: valZ + 0.02, color: '#fff3d6' });
  // Back and right tarp walls, with a clear panel
  B(TW, EAVE - 0.06, 0.03, 0xf58a45, TX, (EAVE - 0.06) / 2, TZ - TD / 2);
  B(0.03, EAVE - 0.06, TD, 0xf58a45, TX + TW / 2, (EAVE - 0.06) / 2, TZ);
  card(2.3, 0.72, K.flat(0xbfe6ff, { opacity: 0.3, depthWrite: false }), TX + 0.1, 1.38, TZ - TD / 2 + 0.02);
  card(0.5, 0.05, K.flat(0xffffff, { opacity: 0.7, depthWrite: false }), TX - 0.6, 1.5, TZ - TD / 2 + 0.03).rotation.z = 0.7;
  // Menu on a standing board out on the pavement
  const board = new THREE.Group();
  board.add(K.mesh(box(0.62, 0.92, 0.035, 0, 0.5, 0), tm(0x2f5a47), { hard: true }));
  const menuTex = textTex('떡볶이  3,000\n오뎅  1,000\n순대  4,000\n소주  5,000', { font: '400 60px "Do Hyeon"', color: '#fff6e2', pad: 18, lineHeight: 1.35 });
  const menu = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52 / menuTex.userData.aspect), K.flat(0xffffff, { map: menuTex }));
  menu.position.set(0, 0.52, 0.02);
  board.add(menu);
  board.rotation.x = -0.16;
  const boardPivot = new THREE.Group();
  boardPivot.add(board);
  add(boardPivot, TX + 1.35, 0, TZ + TD / 2 + 0.8, -0.45);

  // Counter
  const CZ = TZ - 0.15;
  const CW = 2.7;
  const CH = 0.84;
  B(CW, CH - 0.04, 0.58, steelCol, TX + 0.1, (CH - 0.04) / 2, CZ);
  B(CW + 0.08, 0.04, 0.68, 0xdfe7f2, TX + 0.1, CH - 0.02, CZ);
  B(CW, 0.16, 0.01, 0xe2492e, TX + 0.1, 0.5, CZ + 0.295, { ink: 0 });
  // Tteokbokki tray
  const trayX = TX - 0.25;
  B(0.56, 0.06, 0.38, 0x8a93a8, trayX, CH + 0.03, CZ + 0.02, { ink: 0.8 });
  B(0.5, 0.03, 0.32, 0xe0391f, trayX, CH + 0.062, CZ + 0.02, { ink: 0 });
  const r = rng(12);
  const tteok = tm(0xfff1dc, { edge: -0.2 });
  for (let i = 0; i < 12; i++) {
    const t = K.mesh(limb(0.017, 0.017, 0.085, 1, 10), tteok, { ink: 0.6 });
    t.rotation.set(Math.PI / 2, 0, r() * TAU, 'ZYX');
    add(t, trayX - 0.2 + r() * 0.4, CH + 0.088, CZ - 0.1 + r() * 0.24);
  }
  for (let i = 0; i < 7; i++) add(K.mesh(ellipsoid(0.014, 0.004, 0.008), tm(0x79c35b), { ink: 0 }), trayX - 0.2 + r() * 0.4, CH + 0.106, CZ - 0.1 + r() * 0.24, r() * 3);
  // Odeng pot and skewers
  const potX = TX + 1.0;
  B(0.6, 0.16, 0.4, 0x97a1b6, potX, CH + 0.08, CZ + 0.02, { ink: 0.8 });
  B(0.54, 0.01, 0.34, 0xe9a94a, potX, CH + 0.162, CZ + 0.02, { ink: 0 });
  const cake = tm(0xf1cc8f, { edge: -0.1 });
  for (let i = 0; i < 6; i++) {
    const sk = new THREE.Group();
    sk.add(K.mesh(box(0.008, 0.42, 0.008, 0, 0.2, 0), tm(0xdcb77c), { ink: 0, hard: true }));
    sk.add(K.mesh(strand([[0, 0.04, 0], [0.035, 0.09, 0], [-0.035, 0.14, 0], [0.035, 0.19, 0], [-0.035, 0.24, 0], [0, 0.29, 0]], () => [0.022, 0.007], [0, 0, 1], 24, 8), cake, { ink: 0.7 }));
    sk.rotation.set(-0.25 + r() * 0.3, r() * TAU, 0.2 + r() * 0.25);
    add(sk, potX - 0.2 + i * 0.08, CH + 0.13, CZ - 0.05 + r() * 0.14);
  }
  // Bottles and cups
  const glass = tm(0x3fae68, { edge: -0.1, rim: 1 });
  for (const [bx, bz] of [[0.42, 0.1], [0.55, 0.18]]) {
    add(K.mesh(bottleGeo(), glass, { ink: 0.8 }), TX + bx, CH, CZ + bz);
    add(K.mesh(lathe([[0.0325, 0.05], [0.033, 0.06], [0.033, 0.12], [0.0325, 0.13]], 1, 16), tm(0xfaf6ee, { edge: -1 }), { ink: 0 }), TX + bx, CH, CZ + bz);
  }
  for (const [cx, cz] of [[-0.72, 0.16], [0.3, 0.22]]) add(K.mesh(lathe([[0, 0], [0.02, 0], [0.027, 0.06], [0, 0.058]], 1, 14), tm(0xe9f4ff, { edge: -0.4 }), { ink: 0.7 }), TX + cx, CH, CZ + cz);
  for (let i = 0; i < 5; i++) add(K.mesh(lathe([[0, 0], [0.032, 0], [0.042, 0.075], [0, 0.07]], 1, 14), tm(0xfaf6ee, { edge: -0.2 }), { ink: 0.7 }), TX - 1.05, CH + i * 0.022, CZ - 0.1);

  // Steam: drawn wisps that drift up and fade
  const wispTex = canvasTex(128, 256, (g, w, h) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9;
    g.lineCap = 'round';
    for (const ox of [40, 82]) {
      g.beginPath();
      g.moveTo(ox, h - 14);
      g.bezierCurveTo(ox - 34, h * 0.7, ox + 36, h * 0.45, ox - 6, 18);
      g.stroke();
    }
  });
  const wisps = [];
  for (const [wx, wy] of [[trayX, CH + 0.12], [potX - 0.05, CH + 0.3], [potX + 0.12, CH + 0.3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.36), K.flat(0xffffff, { map: wispTex, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    add(m, wx, wy, CZ + 0.04);
    wisps.push({ m, y: wy, off: wisps.length * 0.37 });
  }

  // Stools
  const SZ = CZ + 0.72;
  const stoolsAt = [[TX - 0.85, 0xe2492e], [TX + 0.0, 0x3f74e0], [TX + 0.85, 0xe2492e]];
  for (const [sx, c] of stoolsAt) add(K.mesh(stoolGeo(), tm(c), {}), sx, 0, SZ);

  // Ha-eun, seated side-on to the counter, glancing over her shoulder at you
  const haeun = buildCharacter(K, look, PAL);
  haeun.setPose('sit');
  const [aR, aL] = haeun.arms;
  aR.sh.rotation.set(-0.3, 0, -1.02);
  aR.el.rotation.set(-1.2, 0, 0.2);
  aL.sh.rotation.set(-0.42, 0, 0.12);
  aL.el.rotation.set(-0.7, 0, -0.35);
  haeun.torso.rotation.set(0.05, 0.22, 0);
  haeun.head.rotation.set(0.03, 0.62, 0.07);
  haeun.shadow.visible = false;
  add(haeun.group, TX - 0.85, 0.085, SZ, -1.18);
  // Vendor behind the counter
  const vendor = buildCharacter(K, { skin: 2, hair: 'buns', bangs: 'curtain', hairColor: 1, eyeShape: 'droopy', eyeSize: 0.9, eyelid: 'mono', eyeColor: 2, liner: false, mouth: 'smile', blush: true, top: 'cardigan', topColor: 4, bottom: 'wide', bottomColor: 1, shoes: 'sneakers', shoeColor: 0, glasses: 'round', hat: 'none', earring: 'none', necklace: false }, PAL);
  vendor.arms[0].sh.rotation.set(-0.7, 0, -0.2);
  vendor.arms[0].el.rotation.set(-0.9, 0, 0.2);
  vendor.shadow.visible = false;
  add(vendor.group, TX + 0.3, 0, CZ - 0.55, -0.3);

  // Bulbs along the eave
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    pts.push([TX - TW / 2 - 0.2 + k * (TW + 0.4), EAVE - 0.42 - Math.sin(k * Math.PI) * 0.07, valZ + 0.07]);
  }
  add(new THREE.Mesh(tube(pts, 0.006, 40), K.flat(0x170f2b)));
  for (let i = 1; i < 10; i += 2) {
    add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), K.flat(0xfff0c2)), pts[i][0], pts[i][1] - 0.07, pts[i][2]);
    glow(0xffb45a, 0.42, pts[i][0], pts[i][1] - 0.07, pts[i][2] + 0.02, 0.9);
  }
  glow(0xff9a4a, 5.2, TX, 1.35, TZ + 0.2, 0.14);

  // ── The street behind: layered flat silhouettes and neon ──
  const lit = ['#ffd27a', '#ffe9b0', '#7fe7e0', '#ff9ecb'];
  const towers = [[-11, 8, 4.2, -10, '#241a5c', 1], [-6.6, 5.4, 3.4, -9, '#2e2270', 2], [-2.6, 6.8, 3.0, -11, '#211856', 3], [1.2, 4.6, 3.4, -9.5, '#2b2068', 4], [5.4, 7.6, 3.6, -11, '#231a5a', 5], [9.6, 5.8, 4.4, -9.5, '#2e2270', 6], [13.6, 8.4, 3.6, -11, '#211856', 7]];
  for (const [x, h, w, z, c, seed] of towers) card(w, h, K.flat(0xffffff, { map: towerTex(c, lit, seed) }), x, h / 2, z);
  // Namsan and the tower, far away
  const hill = new THREE.Shape();
  hill.moveTo(-9, 0);
  hill.quadraticCurveTo(-1, 4.6, 0, 4.7);
  hill.quadraticCurveTo(2, 4.5, 10, 0);
  add(new THREE.Mesh(new THREE.ShapeGeometry(hill), K.flat(0x2a2f86)), -1.5, 4.2, -24);
  card(0.16, 3.4, K.flat(0x39409c), -1.5, 10.4, -24);
  card(0.7, 0.5, K.flat(0x39409c), -1.5, 10.9, -24);
  glow(0xff6aa8, 1.6, -1.5, 12.2, -23.9, 0.9);
  // Moon
  add(new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), K.flat(0xfff3c9)), 8.5, 12.5, -26);
  glow(0xfff0b8, 7, 8.5, 12.5, -25.9, 0.35);

  // Shopfronts on both sides (toon boxes, so the lamp and the night tint them)
  B(6, 5.2, 3, 0x6b5fa8, -6.4, 2.6, -4.6);
  B(5.6, 0.5, 0.2, 0x39c6c9, -6.4, 2.75, -3.0, { ink: 0.8 });
  card(4.4, 1.9, K.flat(0xd8fff6, { opacity: 0.95 }), -6.2, 1.35, -3.08);
  for (let i = 0; i < 4; i++) B(0.06, 1.9, 0.06, 0x2c2560, -8.1 + i * 1.25, 1.35, -3.06, { ink: 0 });
  sign('편의점 24', { h: 0.36, x: -6.4, y: 2.75, z: -2.88, color: '#ffffff', font: '400 80px "Black Han Sans"' });
  glow(0x7ff5ea, 6, -6.2, 1.4, -2.6, 0.32);
  B(6.5, 6.4, 3, 0x5c4f9c, 6.6, 3.2, -4.4);
  card(1.5, 1.1, K.flat(0xffdc8f), 5.2, 4.2, -2.88);
  card(1.5, 1.1, K.flat(0x4a3f8a), 7.4, 4.2, -2.88);
  card(2.0, 2.3, K.flat(0x2c2560), 6.3, 1.15, -2.88);
  // Neon signs
  const neon = (text, color, glowCol, h, x, y, z, vertical) => {
    const s = sign(vertical ? text.split('').join('\n') : text, { h, x, y, z, color, font: '400 110px "Black Han Sans"', lineHeight: 1.05, pad: 22, bg: '#1d1546' });
    glow(glowCol, Math.max(h, s.userData.w) * 2.1, x, y, z + 0.1, 0.5);
    return s;
  };
  neon('노래방', '#ff7ac0', 0xff3f9e, 1.9, 3.75, 3.6, -2.84, true);
  neon('치킨 · 호프', '#ffe07a', 0xffb840, 0.5, 6.6, 2.75, -2.84, false);
  neon('PC방', '#7ff5ea', 0x35d6e0, 0.55, -3.9, 4.3, -3.05, false);
  // Power pole and cables
  B(0.14, 7.2, 0.14, 0x2a2258, 3.2, 3.6, -2.4, { ink: 0 });
  B(1.6, 0.08, 0.08, 0x2a2258, 3.2, 6.6, -2.4, { ink: 0 });
  for (const [dy, sag] of [[6.62, 0.5], [6.2, 0.7], [5.9, 0.45]]) {
    add(new THREE.Mesh(tube([[-14, dy + 0.4, -3.4], [-5, dy - sag, -2.9], [3.2, dy, -2.4], [9, dy - sag * 0.8, -2.2], [16, dy + 0.3, -2]], 0.012, 60), K.flat(0x1a1340)));
  }
  // A street lamp on the far kerb, with a drawn cone of light
  B(0.09, 4.2, 0.09, 0x2a2258, -3.2, 2.1, -2.2, { ink: 0 });
  B(0.7, 0.07, 0.09, 0x2a2258, -2.9, 4.2, -2.2, { ink: 0 });
  add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), K.flat(0xfff3d0)), -2.6, 4.12, -2.2);
  glow(0xffe2a0, 2.2, -2.6, 4.1, -2.15, 0.7);

  return {
    tick(t) {
      haeun.tick(t);
      vendor.tick(t + 1.7);
      for (const w of wisps) {
        const k = (t * 0.28 + w.off) % 1;
        w.m.position.y = w.y + k * 0.3;
        w.m.material.opacity = 0.55 * Math.sin(k * Math.PI);
        w.m.scale.x = 0.85 + 0.3 * Math.sin(t * 1.3 + w.off * 9);
        w.m.rotation.y = Math.atan2(st.camera.position.x - w.m.position.x, st.camera.position.z - w.m.position.z);
      }
    },
  };
}

export function buildStudio(st, look, PAL) {
  const T = tools(st);
  const { K, scene, add, B, card, sign, tm } = T;
  scene.background = new THREE.Color(0xeaf4fb);
  const X0 = -4;
  const X1 = 4;
  const Z0 = -3;
  const Z1 = 5.2;
  const HH = 3.05;
  const wallCol = 0xf6efe4;
  const plain = (c) => tm(c, { edge: -1, tone: 0, rim: 0 });

  // Floor with drawn board lines
  const planks = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,96,60,0.5)';
    g.lineWidth = 3;
    const rr = rng(4);
    for (let i = 0; i <= 8; i++) {
      const x = (i * w) / 8;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
      for (let k = 0; k < 2; k++) {
        const y = rr() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w / 8, y);
        g.stroke();
      }
    }
  }, { repeat: [4, 4] });
  add(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(-Math.PI / 2), tm(0xf0cfa2, { edge: -1, tone: 0, rim: 0, map: planks })), 0, 0, (Z0 + Z1) / 2);
  // Ceiling and light panels
  add(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(Math.PI / 2), plain(0xfbf7ef)), 0, HH, (Z0 + Z1) / 2);
  for (const z of [-1.4, 1.2, 3.6]) for (const x of [-2, 1.2]) add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.34).rotateX(Math.PI / 2), K.flat(0xffffff)), x, HH - 0.01, z);

  // Back wall: mirror, barre, logo
  add(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, HH), plain(wallCol)), 0, HH / 2, Z0);
  const MW = 4.6;
  const MH = 2.25;
  const MX = -1.5;
  const MY = 1.3;
  const mirror = new Reflector(new THREE.PlaneGeometry(MW, MH), { textureWidth: 1536, textureHeight: 768, color: 0xd4deee, clipBias: 0.003 });
  add(mirror, MX, MY, Z0 + 0.03);
  for (const [w, h, x, y] of [[MW + 0.1, 0.05, 0, MH / 2 + 0.025], [MW + 0.1, 0.05, 0, -MH / 2 - 0.025], [0.05, MH, -MW / 2 - 0.025, 0], [0.05, MH, MW / 2 + 0.025, 0]]) B(w, h, 0.05, 0x4a3a5a, MX + x, MY + y, Z0 + 0.04, { ink: 0 });
  for (const k of [-1, 0, 1]) B(0.014, MH, 0.01, 0x9fb0c8, MX + (k * MW) / 4 + (k === 0 ? 0 : 0), MY, Z0 + 0.045, { ink: 0 });
  const rail = K.mesh(limb(0.022, 0.022, MW - 0.4, 1, 12), tm(0xc98a52), { ink: 0.8 });
  rail.rotation.z = Math.PI / 2;
  add(rail, MX - (MW - 0.4) / 2, 0.98, Z0 + 0.3);
  for (const k of [-1, -0.33, 0.33, 1]) B(0.03, 0.03, 0.27, 0x8d97ad, MX + k * (MW / 2 - 0.4), 0.98, Z0 + 0.17, { ink: 0.6 });
  sign('ONSAE  온새', { h: 0.34, x: MX, y: MY + MH / 2 + 0.33, z: Z0 + 0.02, color: '#221a2e', lit: true });
  // Poster and clock right of the mirror
  sign('월말평가\nD-12', { h: 0.8, x: 1.75, y: 1.3, z: Z0 + 0.03, color: '#fff6e2', bg: '#e2492e', pad: 34, lineHeight: 1.2, lit: true });
  add(K.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32).rotateX(Math.PI / 2), tm(0xffffff, { edge: -1 }), {}), 1.75, 2.25, Z0 + 0.03);
  B(0.014, 0.13, 0.01, 0x221a2e, 1.75, 2.31, Z0 + 0.05, { ink: 0 });
  B(0.1, 0.014, 0.01, 0xe2492e, 1.795, 2.25, Z0 + 0.05, { ink: 0 });

  // Left wall with three tall windows; the sun comes through them
  const wins = [[-1.5, 1.5], [0.6, 1.5], [2.7, 1.5]];
  const sill = 0.55;
  const head = 2.6;
  const seg = (z0, z1, y0, y1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0).rotateY(Math.PI / 2), plain(0xefe6d8));
    add(m, X0, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  seg(Z0, Z1, 0, sill);
  seg(Z0, Z1, head, HH);
  let zc = Z0;
  for (const [cz, w] of wins) {
    seg(zc, cz - w / 2, sill, head);
    zc = cz + w / 2;
  }
  seg(zc, Z1, sill, head);
  const outside = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8fd0ff');
    gr.addColorStop(0.65, '#e6f6ff');
    gr.addColorStop(1, '#fff6dc');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(150,170,215,0.75)';
    const rr = rng(3);
    let x = 0;
    while (x < w) {
      const bw = 18 + rr() * 30;
      const bh = 40 + rr() * 90;
      g.fillRect(x, h - bh, bw - 3, bh);
      x += bw;
    }
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.ellipse(70, 60, 46, 14, 0, 0, TAU);
    g.ellipse(100, 50, 30, 14, 0, 0, TAU);
    g.fill();
  });
  for (const [cz, w] of wins) {
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, head - sill).rotateY(Math.PI / 2), K.flat(0xffffff, { map: outside })), X0 - 0.12, (sill + head) / 2, cz);
    B(0.1, 0.05, w + 0.1, 0xffffff, X0 + 0.03, sill, cz, { ink: 0.7 });
    B(0.06, head - sill, 0.05, 0xffffff, X0 - 0.02, (sill + head) / 2, cz, { ink: 0.5 });
    B(0.06, 0.05, w, 0xffffff, X0 - 0.02, 1.7, cz, { ink: 0.5 });
  }
  // Window light as cut shapes on the floor, and soft shafts in the air
  const L = st.env.uLightDir.value;
  const d = new THREE.Vector3(-L.x, -L.y, -L.z);
  const hit = (y, z) => [X0 + (d.x * y) / -d.y, z + (d.z * y) / -d.y];
  for (const [cz, w] of wins) {
    const a = hit(sill, cz - w / 2);
    const b = hit(sill, cz + w / 2);
    const c = hit(head, cz + w / 2);
    const e = hit(head, cz - w / 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a[0], 0.004, a[1], b[0], 0.004, b[1], c[0], 0.004, c[1], e[0], 0.004, e[1]], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    add(new THREE.Mesh(g, K.flat(0xfffbe6, { opacity: 0.62, depthWrite: false, side: THREE.DoubleSide })));
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.Float32BufferAttribute([X0, head, cz - w / 2, X0, head, cz + w / 2, c[0], 0.01, c[1], e[0], 0.01, e[1]], 3));
    s.setIndex([0, 1, 2, 0, 2, 3]);
    add(new THREE.Mesh(s, K.flat(0xfff2c0, { opacity: 0.12, depthWrite: false, add: true, side: THREE.DoubleSide })));
  }

  // Right and front walls (they show in the mirror)
  add(new THREE.Mesh(new THREE.PlaneGeometry(Z1 - Z0, HH).rotateY(-Math.PI / 2), plain(wallCol)), X1, HH / 2, (Z0 + Z1) / 2);
  add(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, HH).rotateY(Math.PI), plain(0xf1e8da)), 0, HH / 2, Z1);
  add(new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 0.5).rotateY(Math.PI), K.flat(0xa9dcd6)), 0, 1.2, Z1 - 0.01);
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.1).rotateY(Math.PI), K.flat(0xd9c9b2)), 2.6, 1.05, Z1 - 0.02);

  // Speakers
  for (const [x, ry] of [[-3.45, 0.5], [3.4, -0.4]]) {
    const sp = new THREE.Group();
    sp.add(K.mesh(box(0.5, 0.95, 0.42, 0, 0.475, 0), tm(0x2a2835), { hard: true }));
    for (const [y, rr] of [[0.68, 0.1], [0.3, 0.17]]) {
      const c = new THREE.Mesh(new THREE.CircleGeometry(rr, 28), K.flat(0x15131c));
      c.position.set(0, y, 0.212);
      const ring = new THREE.Mesh(new THREE.RingGeometry(rr, rr + 0.022, 28), K.flat(0x6b6682));
      ring.position.set(0, y, 0.213);
      sp.add(c, ring);
    }
    add(sp, x, 0, Z0 + 0.75, ry);
  }
  // Bench with towel, bottle and bag
  const bx = 3.45;
  B(0.46, 0.06, 1.9, 0xc98a52, bx, 0.45, -0.3);
  for (const z of [-1.1, 0.5]) B(0.4, 0.42, 0.06, 0xb27845, bx, 0.21, z);
  B(0.4, 0.045, 0.5, 0xff9bb5, bx, 0.505, -0.9, { ry: 0.12 });
  add(K.mesh(limb(0.17, 0.17, 0.44, 1, 16).rotateX(Math.PI / 2), tm(0x2a2835), {}), bx, 0.65, -0.1);
  add(new THREE.Mesh(tube([[bx, 0.8, -0.2], [bx, 0.92, -0.32], [bx, 0.8, -0.44]], 0.014, 12), K.flat(0xe2492e)));
  add(K.mesh(lathe([[0, 0], [0.04, 0], [0.04, 0.2], [0.022, 0.23], [0.022, 0.26], [0, 0.262]], 1, 16), tm(0x7fc8f2, { edge: -0.2, rim: 1 }), { ink: 0.8 }), bx - 0.05, 0.48, 0.3);
  // Plant
  add(K.mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.34], [0, 0.34]], 1, 20), tm(0xe7dccb), {}), -3.5, 0, 4.2);
  const rr = rng(7);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const hgt = 0.9 + rr() * 0.6;
    add(K.mesh(strand([[0, 0.3, 0], [Math.sin(a) * 0.12, hgt * 0.7, Math.cos(a) * 0.12], [Math.sin(a) * 0.36, hgt, Math.cos(a) * 0.36]], (v) => [0.02 + 0.09 * Math.sin(v * Math.PI), 0.006], [Math.sin(a), 0.6, Math.cos(a)], 16, 8), tm(0x4fa46a), { ink: 0.7 }), -3.5, 0, 4.2);
  }

  const haeun = buildCharacter(K, look, PAL);
  haeun.setPose('dance');
  haeun.shadow.scale.set(1.9, 0.6, 1);
  haeun.shadow.rotation.z = Math.atan2(-d.z, d.x);
  haeun.shadow.position.set(0.36, 0.006, -0.17);
  haeun.shadow.material.opacity = 0.22;
  add(haeun.group, -1.4, 0, 0.7, 0.35);

  return {
    tick(t) {
      haeun.tick(t);
    },
    dispose() {
      mirror.dispose();
    },
  };
}
