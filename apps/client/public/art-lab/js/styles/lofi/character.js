// Lo-fi character: about 5.4 heads tall, tapered boxes for limbs, and a
// pixel-art face (32 x 44) drawn from the shared look. Hair is angular slabs.
import * as THREE from 'three';
import { colorOf, PALETTES } from '../../shared/look.js';
import { mat, unlit, pix, px, css, shade, M, box, tbox, uv, denim, leather, knit, plain, hairTex, blob } from './kit.js';

const HEAD_Y = 1.492;
const HEAD_S = 1.2;
const HW = 0.26;
const HH = 0.3;
const HD = 0.25;
const FW = 32;
const FH = 44;

// ── Face ────────────────────────────────────────────────────
const EYE = {
  almond: { h: 4, slant: 0, cut: 1 },
  round: { h: 5, slant: 0, cut: 1 },
  cat: { h: 4, slant: -1, cut: 1 },
  droopy: { h: 4, slant: 1, cut: 1 },
};

function drawFace(g, look, closed) {
  const skin = colorOf(look, 'skin');
  const hair = colorOf(look, 'hairColor');
  const sk = css(skin);
  const sd = shade(skin, 0.84);
  const sdd = shade(skin, 0.7);
  px(g, 0, 0, sk, FW, FH);
  // hairline, side shading and jaw
  px(g, 0, 0, css(hair), FW, 5);
  if (look.bangs === 'none') px(g, 14, 4, sk, 4, 1);
  px(g, 0, 5, sd, FW, 1);
  px(g, 0, 5, sd, 1, FH);
  px(g, FW - 1, 5, sd, 1, FH);
  for (let i = 0; i < 6; i++) {
    px(g, 0, FH - 1 - i, sd, 6 - i, 1);
    px(g, FW - (6 - i), FH - 1 - i, sd, 6 - i, 1);
  }
  px(g, 8, FH - 1, sd, 16, 1);

  const sh = EYE[look.eyeShape] || EYE.almond;
  const size = look.eyeSize || 1;
  const w = Math.max(5, Math.round(7 * size));
  const h = Math.max(3, Math.round(sh.h * (0.55 + 0.45 * size)));
  const ey = 23;
  const iris = css(colorOf(look, 'eyeColor'));
  const lash = '#1a1016';
  for (const dir of [-1, 1]) {
    const cx = dir < 0 ? 9 : 22;
    const X = (i) => Math.round(cx + dir * (i - (w - 1) / 2) + (dir < 0 ? -0.01 : 0.01));
    const off = (i) => Math.round((i / (w - 1) - 0.5) * 2 * sh.slant);
    const top = (i) => ey - Math.floor(h / 2) + off(i) + (i === 0 || i === w - 1 ? sh.cut : 0);
    const bot = (i) => ey + Math.ceil(h / 2) - 1 + off(i) - (i === 0 || i === w - 1 ? sh.cut : 0);
    if (closed) {
      for (let i = 0; i < w; i++) px(g, X(i), ey + off(i) + 1, lash);
      continue;
    }
    for (let i = 0; i < w; i++) {
      for (let y = top(i); y <= bot(i); y++) px(g, X(i), y, y === top(i) ? lash : '#f6f1ea');
      if (i >= w - 3) px(g, X(i), bot(i) + 1, sd);
    }
    // iris, pupil, highlight
    const iw = Math.max(2, Math.round(w * 0.45));
    const i0 = Math.floor((w - iw) / 2);
    for (let i = i0; i < i0 + iw; i++) {
      for (let y = top(i) + 1; y <= bot(i); y++) px(g, X(i), y, y === top(i) + 1 ? shade(iris, 0.6) : iris);
    }
    const pc = i0 + Math.floor(iw / 2);
    px(g, X(pc), Math.min(bot(pc), top(pc) + 2), '#0b0809');
    if (h >= 4) px(g, X(pc), Math.min(bot(pc), top(pc) + 3), '#0b0809');
    px(g, X(i0), top(i0) + 1, '#ffffff');
    // lash line, liner and wing
    const o = w - 1;
    if (look.liner) {
      for (let i = Math.floor(w / 3); i < w; i++) px(g, X(i), top(i) - 1, lash);
      px(g, X(o) + dir, top(o) - 1, lash);
      px(g, X(o) + dir * 2, top(o) - 2, lash);
      px(g, X(o) + dir, top(o), lash);
    } else {
      px(g, X(o) + dir, top(o), '#3a2428');
    }
    // crease: follows the lid, one clear skin row above it
    if (look.eyelid === 'double') {
      const lift = look.liner ? 3 : 2;
      for (let i = 1; i < w - 1; i++) px(g, X(i), top(i) - lift, sdd);
    }
    // brow
    const by = ey - Math.floor(h / 2) - (look.eyelid === 'double' ? 6 : 5) - (look.liner ? 1 : 0);
    const bc = shade(hair, 0.55);
    for (let i = 0; i < w; i++) {
      const t = i / (w - 1);
      const s = look.eyeShape === 'cat' ? -Math.round(t * 1.4) : look.eyeShape === 'droopy' ? Math.round(t * 1.4) : i === w - 1 ? 1 : 0;
      px(g, X(i), by + s + 1, bc);
      if (i >= 1 && i <= Math.floor(w / 2)) px(g, X(i), by + s, bc);
    }
    if (look.blush) {
      for (let y = 28; y < 30; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2 === 0) px(g, cx - 2 + x - dir, y, shade(skin, 0.93).replace(/^#(..)(..)(..)$/, (m, r, gg, b) => '#' + r + Math.max(0, parseInt(gg, 16) - 38).toString(16).padStart(2, '0') + Math.max(0, parseInt(b, 16) - 22).toString(16).padStart(2, '0')));
    }
  }
  // nose and mouth
  px(g, 16, 28, sd, 1, 2);
  px(g, 15, 30, sd, 2, 1);
  const lipD = '#9c4450';
  const lipL = '#e0858a';
  if (look.mouth === 'smile') {
    px(g, 13, 35, lipD, 6, 1);
    px(g, 12, 34, lipD);
    px(g, 19, 34, lipD);
    px(g, 14, 36, lipL, 4, 1);
  } else if (look.mouth === 'pout') {
    px(g, 14, 34, '#b8525e', 4, 1);
    px(g, 14, 35, lipL, 4, 2);
    px(g, 15, 35, '#f4b0b0', 1, 1);
  } else {
    px(g, 13, 35, lipD, 6, 1);
    px(g, 14, 34, '#b8525e', 4, 1);
    px(g, 14, 36, lipL, 4, 1);
  }
}

function faceTex(look, closed = false) {
  return pix(FW, FH, (g) => drawFace(g, look, closed));
}

// ── Head, hair, hats, glasses ───────────────────────────────
function headGeo() {
  const g = new THREE.BoxGeometry(HW, HH, HD, 2, 2, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    const y = p.getY(i);
    let z = p.getZ(i);
    if (Math.abs(z) > HD / 4) x *= 0.82;
    if (y > HH / 4) {
      x *= 0.93;
      z *= 0.95;
    } else if (y < -HH / 4) {
      x *= 0.7;
      z = z * 0.84 + 0.012;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildHair(look, hatBottom) {
  const g = new THREE.Group();
  const col = colorOf(look, 'hairColor');
  const tex = hairTex(col);
  const hm = mat({ map: tex });
  const hatOn = hatBottom !== null;
  const topY = hatOn ? hatBottom : 0.125;
  const tuck = look.earring !== 'none';
  const add = (geo, x, y, z) => {
    const m = M(geo, hm, x, y, z);
    g.add(m);
    return m;
  };
  if (!hatOn) add(tbox(0.235, 0.235, 0.29, 0.285, 0.09), 0, 0.16, 0);
  const backH = topY + 0.125;
  add(box(0.29, backH, 0.05), 0, topY - backH / 2, -0.14);
  for (const s of [-1, 1]) {
    const sh = topY + 0.03;
    add(box(0.035, sh, 0.17), s * 0.138, topY - sh / 2, -0.04);
  }

  // fringe
  const fz = 0.137;
  if (look.bangs === 'full') {
    const fh = topY - 0.047;
    add(box(0.215, fh, 0.022), 0, topY - fh / 2, fz);
    const n = 6;
    const w = 0.215 / n;
    for (let i = 0; i < n; i++) {
      const th = i % 2 ? 0.026 : 0.013;
      add(box(w - 0.004, th, 0.022), -0.1075 + w * (i + 0.5), 0.047 - th / 2, fz);
    }
  } else if (look.bangs === 'curtain') {
    for (const s of [-1, 1]) {
      const a = add(box(0.115, 0.045, 0.022), s * 0.058, Math.min(0.085, topY - 0.02), fz);
      a.rotation.z = -s * 0.5;
      add(box(0.03, 0.1, 0.022), s * 0.103, 0.025, fz - 0.003);
    }
  }

  if (look.hair === 'long') {
    add(tbox(0.29, 0.055, 0.25, 0.04, 0.6), 0, -0.2, -0.15);
    for (const s of [-1, 1]) {
      if (s === 1 && tuck) continue; // tucked behind the ear so the earring shows
      add(box(0.04, 0.34, 0.035), s * 0.118, -0.155, 0.119);
    }
  } else if (look.hair === 'bob') {
    add(box(0.29, 0.17, 0.05), 0, -0.2, -0.14);
    for (const s of [-1, 1]) {
      const short = s === 1 && tuck;
      const h = short ? 0.1 : 0.2;
      add(box(0.04, h, 0.2), s * 0.141, -0.03 - h / 2, -0.02);
    }
  } else if (look.hair === 'ponytail') {
    const tail = new THREE.Group();
    tail.position.set(0, hatOn ? -0.04 : 0.12, -0.165);
    tail.rotation.x = 0.5;
    tail.add(M(tbox(0.085, 0.07, 0.04, 0.035, 0.4), hm, 0, -0.2, 0));
    tail.add(M(box(0.075, 0.03, 0.075), mat({ color: 0xff2e93 }), 0, 0, 0));
    g.add(tail);
    g.userData.tail = tail;
  } else if (look.hair === 'short') {
    if (!hatOn) {
      for (const [x, z, r] of [[-0.06, 0.05, 0.35], [0.05, 0.0, -0.3], [-0.01, -0.07, 0.1]]) {
        const t = add(tbox(0.02, 0.02, 0.07, 0.07, 0.05), x, 0.215, z);
        t.rotation.z = r;
      }
    }
    add(box(0.25, 0.06, 0.045), 0, -0.15, -0.125);
  } else if (look.hair === 'buns') {
    for (const s of [-1, 1]) {
      const b = M(new THREE.IcosahedronGeometry(0.072, 0), hm);
      if (hatOn) b.position.set(s * 0.105, -0.06, -0.165);
      else b.position.set(s * 0.1, 0.24, -0.02);
      g.add(b);
    }
  }
  return g;
}

function buildHat(look) {
  if (look.hat === 'none') return { group: null, bottom: null };
  const g = new THREE.Group();
  const pal = PALETTES.top;
  const col = pal[(look.topColor + 2) % pal.length];
  if (look.hat === 'cap') {
    const m = mat({ map: plain(col) });
    g.add(M(tbox(0.22, 0.22, 0.305, 0.3, 0.1), m, 0, 0.15, 0));
    const brim = M(box(0.2, 0.014, 0.12), mat({ color: new THREE.Color(shade(col, 0.6)) }), 0, 0.106, 0.2);
    brim.rotation.x = 0.14;
    g.add(brim);
    g.add(M(box(0.05, 0.03, 0.004), unlit({ color: 0xb6ff3a }), 0, 0.15, 0.143));
    return { group: g, bottom: 0.1 };
  }
  const m = mat({ map: knit(col) });
  g.add(M(tbox(0.2, 0.2, 0.3, 0.295, 0.15), m, 0, 0.19, 0));
  g.add(M(box(0.315, 0.05, 0.31), mat({ map: knit(shade(col, 0.8)) }), 0, 0.115, 0));
  g.add(M(new THREE.IcosahedronGeometry(0.035, 0), mat({ color: 0xf3efe6 }), 0, 0.285, 0));
  return { group: g, bottom: 0.09 };
}

function buildGlasses(look) {
  if (look.glasses === 'none') return null;
  const g = new THREE.Group();
  const fm = mat({ color: 0x15131a, emissive: 0x0a0a10 });
  const z = 0.142;
  const ex = 0.0433;
  const y = -0.003;
  for (const s of [-1, 1]) {
    if (look.glasses === 'round') {
      const r = M(new THREE.TorusGeometry(0.037, 0.0036, 4, 8), fm, s * ex, y, z);
      r.rotation.z = Math.PI / 8;
      g.add(r);
    } else {
      const hw = 0.039;
      const hh = 0.03;
      const t = 0.0048;
      g.add(M(box(hw * 2 + t, t, t), fm, s * ex, y + hh, z), M(box(hw * 2 + t, t, t), fm, s * ex, y - hh, z));
      g.add(M(box(t, hh * 2, t), fm, s * ex - hw, y, z), M(box(t, hh * 2, t), fm, s * ex + hw, y, z));
    }
    g.add(M(box(0.012, 0.004, 0.002), unlit({ color: 0xffffff }), s * ex - 0.02, y + 0.02, z + 0.001));
    // end piece out to the temple, then an arm that stays outside the head
    const x0 = s * (ex + 0.038);
    const hx = s * 0.119;
    g.add(M(box(Math.abs(hx - x0) + 0.005, 0.005, 0.005), fm, (x0 + hx) / 2, y + 0.006, z));
    const ax = s * 0.146;
    const az = -0.01;
    const len = Math.hypot(ax - hx, az - z);
    const arm = M(box(0.005, 0.005, len), fm, (hx + ax) / 2, y + 0.006, (z + az) / 2);
    arm.rotation.y = Math.atan2(ax - hx, az - z);
    g.add(arm);
  }
  g.add(M(box(0.014, 0.005, 0.005), fm, 0, y + 0.008, z));
  return g;
}

function buildHead(look) {
  const head = new THREE.Group();
  const skin = colorOf(look, 'skin');
  const sm = mat({ color: skin });
  const open = faceTex(look, false);
  const shut = faceTex(look, true);
  const fm = mat({ map: open });
  const skull = M(headGeo(), [sm, sm, sm, sm, fm, sm]);
  head.add(skull);
  for (const s of [-1, 1]) head.add(M(box(0.03, 0.06, 0.04), mat({ color: new THREE.Color(shade(skin, 0.9)) }), s * 0.135, -0.012, -0.012));
  const hat = buildHat(look);
  head.add(buildHair(look, hat.bottom));
  if (hat.group) head.add(hat.group);
  const gl = buildGlasses(look);
  if (gl) head.add(gl);
  if (look.earring === 'cross') {
    const sv = unlit({ color: 0xe6edf7 });
    head.add(M(box(0.007, 0.02, 0.007), sv, 0.153, -0.05, -0.012));
    head.add(M(box(0.008, 0.052, 0.008), sv, 0.153, -0.084, -0.012));
    head.add(M(box(0.03, 0.008, 0.008), sv, 0.153, -0.072, -0.012));
    head.add(M(box(0.008, 0.008, 0.008), sv, 0.153, 0.012, -0.03));
    head.add(M(box(0.008, 0.008, 0.008), sv, 0.153, -0.004, -0.036));
  } else if (look.earring === 'hoop') {
    for (const s of [-1, 1]) {
      const h = M(new THREE.TorusGeometry(0.024, 0.0045, 4, 8), unlit({ color: 0xffd45a }), s * 0.153, -0.066, -0.012);
      h.rotation.y = s * 0.5;
      head.add(h);
    }
  }
  // a second texture for blinking, freed with the head
  head.userData.blink = (on) => {
    fm.map = on ? shut : open;
  };
  head.userData.keep = shut;
  for (const t of [open, shut]) head.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: t, visible: false })));
  return head;
}

// ── Garment fronts ──────────────────────────────────────────
function jacketFront(c) {
  return pix(32, 24, (g) => {
    px(g, 0, 0, css(c), 32, 24);
    const hi = shade(c, 2.3);
    const lo = shade(c, 0.6);
    for (let i = 0; i < 3; i++) px(g, 3 + i, 11 - i, hi);
    for (let i = 0; i < 3; i++) px(g, 26 + i, 8 - i, hi);
    px(g, 0, 23, lo, 32, 1);
    px(g, 0, 21, shade(c, 1.5), 32, 1);
    // open front: collar wide at the top, a steady gap below
    for (let y = 0; y < 24; y++) {
      const half = y < 6 ? 7 - Math.floor(y / 2) : 4;
      g.clearRect(16 - half, y, half * 2, 1);
      px(g, 16 - half - 1, y, y % 2 ? '#dfe6f0' : '#8e97a8');
      px(g, 16 + half, y, y % 2 ? '#dfe6f0' : '#8e97a8');
    }
    // lapel edge, snaps, zip pockets
    px(g, 5, 2, shade(c, 1.7), 3, 1);
    px(g, 24, 2, shade(c, 1.7), 3, 1);
    px(g, 2, 1, '#dfe6f0');
    px(g, 29, 1, '#dfe6f0');
    for (let i = 0; i < 6; i++) px(g, 23 + i, 13 - Math.floor(i / 3), i % 2 ? '#dfe6f0' : '#8e97a8');
    px(g, 5, 14, '#dfe6f0', 1, 5);
    px(g, 4, 19, '#8e97a8');
  });
}
function cardiganFront(c) {
  return pix(32, 40, (g) => {
    px(g, 0, 0, css(c), 32, 40);
    for (let y = 0; y < 40; y++) for (let x = 0; x < 32; x++) {
      if ((x + (y >> 1) * 2) % 4 === 0) px(g, x, y, shade(c, 0.84));
    }
    for (let x = 0; x < 32; x += 2) px(g, x, 37, shade(c, 0.7), 1, 3);
    for (let y = 0; y < 40; y++) {
      const half = y < 8 ? 6 - Math.floor(y / 2) : 2;
      g.clearRect(16 - half, y, half * 2, 1);
      px(g, 16 - half - 2, y, shade(c, 0.75), 2, 1);
      px(g, 16 + half, y, shade(c, 0.75), 2, 1);
    }
    for (const y of [14, 22, 30]) px(g, 19, y, '#fff6e6', 2, 2);
  });
}
function hoodieFront(c) {
  return pix(32, 40, (g) => {
    px(g, 0, 0, css(c), 32, 40);
    px(g, 0, 37, shade(c, 0.75), 32, 3);
    for (let x = 1; x < 32; x += 2) px(g, x, 38, shade(c, 0.6), 1, 2);
    px(g, 7, 24, shade(c, 0.78), 18, 1);
    px(g, 7, 24, shade(c, 0.78), 1, 9);
    px(g, 24, 24, shade(c, 0.78), 1, 9);
    px(g, 8, 25, shade(c, 0.92), 16, 8);
    px(g, 9, 0, shade(c, 0.7), 14, 2);
    px(g, 11, 2, shade(c, 0.7), 10, 1);
    px(g, 13, 3, '#fff6e6', 1, 9);
    px(g, 18, 3, '#fff6e6', 1, 8);
    px(g, 4, 6, shade(c, 1.25), 2, 12);
  });
}
function teeFront(c) {
  const ink = new THREE.Color(c).getHSL({}).l > 0.6 ? '#17171b' : '#fff6e6';
  return pix(32, 40, (g) => {
    px(g, 0, 0, css(c), 32, 40);
    px(g, 10, 0, shade(c, 0.7), 12, 1);
    px(g, 12, 1, shade(c, 0.7), 8, 1);
    px(g, 4, 6, shade(c, 1.2), 2, 14);
    // a small star print
    for (const [x, y, w] of [[15, 11, 2], [14, 12, 4], [11, 13, 10], [13, 14, 6], [13, 15, 6], [12, 16, 3], [17, 16, 3]]) px(g, x, y, ink, w, 1);
    px(g, 0, 39, shade(c, 0.75), 32, 1);
  });
}
function ribTop() {
  return pix(16, 16, (g) => {
    px(g, 0, 0, '#f4f1ea', 16, 16);
    for (let y = 1; y < 16; y += 2) px(g, 0, y, '#dcd8d0', 16, 1);
  });
}
function pleats(c) {
  return pix(8, 16, (g) => {
    px(g, 0, 0, css(c), 8, 16);
    px(g, 0, 0, shade(c, 0.72), 2, 16);
    px(g, 5, 0, shade(c, 1.22), 1, 16);
    px(g, 0, 15, shade(c, 0.6), 8, 1);
  }, { repeat: [1, 1] });
}
function sockLeg(skin) {
  return pix(8, 16, (g) => {
    px(g, 0, 0, css(skin), 8, 16);
    px(g, 0, 9, '#f4f1ea', 8, 7);
    px(g, 0, 9, '#ff2e93', 8, 1);
  });
}
function chainTex() {
  return pix(16, 8, (g) => {
    for (let i = 0; i < 8; i++) {
      const y = Math.round(1 + i * 0.6);
      px(g, i, y, i % 2 ? '#f2f6fb' : '#9aa3b4');
      px(g, 15 - i, y, i % 2 ? '#f2f6fb' : '#9aa3b4');
    }
  });
}

// ── Body ────────────────────────────────────────────────────
function buildBody(look) {
  const g = new THREE.Group();
  const skin = colorOf(look, 'skin');
  const sm = mat({ color: skin });
  const top = colorOf(look, 'topColor');
  const bot = colorOf(look, 'bottomColor');
  const dark = (c, k = 0.5) => mat({ color: new THREE.Color(shade(c, k)) });

  g.add(M(box(0.075, 0.09, 0.07), sm, 0, 1.285, 0.005));

  let sleeve;
  let sleeveK = 1;
  let shortSleeve = false;
  let shoulder = 0.168;
  let chestZ = 0.085;
  if (look.top === 'leather') {
    g.add(M(tbox(0.235, 0.14, 0.222, 0.13, 0.11), sm, 0, 0.975, 0));
    g.add(M(uv(tbox(0.29, 0.165, 0.24, 0.14, 0.25), 2, 3), mat({ map: ribTop() }), 0, 1.135, 0));
    const lm = mat({ map: leather(top) });
    sleeve = lm;
    const front = mat({ map: jacketFront(top), alphaTest: 0.5 });
    g.add(M(tbox(0.335, 0.2, 0.275, 0.178, 0.235), [lm, lm, lm, dark(top), front, lm], 0, 1.155, 0));
  } else if (look.top === 'hoodie') {
    const pm = mat({ map: plain(top) });
    sleeve = pm;
    sleeveK = 1.22;
    shoulder = 0.172;
    chestZ = 0.107;
    g.add(M(tbox(0.34, 0.21, 0.31, 0.2, 0.4), [pm, pm, pm, dark(top), mat({ map: hoodieFront(top) }), pm], 0, 1.08, 0));
    g.add(M(tbox(0.2, 0.08, 0.27, 0.11, 0.11), dark(top, 0.82), 0, 1.265, -0.1));
  } else if (look.top === 'cardigan') {
    g.add(M(uv(tbox(0.29, 0.165, 0.245, 0.145, 0.37), 2, 4), mat({ map: ribTop() }), 0, 1.075, 0));
    const km = mat({ map: knit(top) });
    sleeve = km;
    sleeveK = 1.1;
    g.add(M(tbox(0.335, 0.2, 0.29, 0.188, 0.39), [km, km, km, dark(top), mat({ map: cardiganFront(top), alphaTest: 0.5 }), km], 0, 1.08, 0));
  } else {
    const pm = mat({ map: plain(top) });
    sleeve = pm;
    shortSleeve = true;
    shoulder = 0.152;
    g.add(M(tbox(0.3, 0.17, 0.245, 0.145, 0.37), [pm, pm, pm, dark(top), mat({ map: teeFront(top) }), pm], 0, 1.085, 0));
  }
  if (look.necklace) {
    const n = M(new THREE.PlaneGeometry(0.105, 0.052), unlit({ map: chainTex(), alphaTest: 0.5 }), 0, 1.238, chestZ + 0.003);
    g.add(n);
  }

  // Arms: shoulder and elbow pivots.
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * (shoulder + 0.04), 1.232, 0);
    const k = sleeveK * 1.14;
    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    if (shortSleeve) {
      arm.add(M(tbox(0.08, 0.086, 0.068, 0.072, 0.27), sm, 0, -0.135, 0));
      arm.add(M(tbox(0.102, 0.108, 0.094, 0.1, 0.13), sleeve, 0, -0.06, 0));
      elbow.add(M(tbox(0.068, 0.072, 0.054, 0.058, 0.24), sm, 0, -0.12, 0));
    } else {
      arm.add(M(tbox(0.082 * k, 0.088 * k, 0.068 * k, 0.072 * k, 0.27), sleeve, 0, -0.135, 0));
      elbow.add(M(tbox(0.068 * k, 0.072 * k, 0.056 * k, 0.06 * k, 0.24), sleeve, 0, -0.12, 0));
      if (look.top === 'hoodie') elbow.add(M(box(0.062 * k, 0.03, 0.066 * k), mat({ color: new THREE.Color(shade(top, 0.75)) }), 0, -0.235, 0));
    }
    elbow.add(M(box(0.056, 0.08, 0.046), sm, 0, -0.275, 0));
    arm.add(elbow);
    arm.userData.elbow = elbow;
    g.add(arm);
    arms.push(arm);
  }

  // Bottoms: hips and legs share one material, with nothing drawn between them.
  let legMat;
  let wide = false;
  if (look.bottom === 'skirt') {
    const pm = mat({ map: pleats(bot), side: THREE.DoubleSide });
    g.add(M(uv(tbox(0.262, 0.17, 0.43, 0.33, 0.25), 7, 1), pm, 0, 0.83, 0));
    g.add(M(tbox(0.25, 0.15, 0.27, 0.16, 0.14), dark(bot, 0.6), 0, 0.86, 0));
    legMat = sm;
  } else {
    legMat = mat({ map: look.bottom === 'jeans' ? denim(bot) : plain(bot) });
    wide = look.bottom === 'wide';
    g.add(M(uv(tbox(0.262, 0.16, wide ? 0.305 : 0.292, 0.172, 0.16), 2, 1), legMat, 0, 0.865, 0));
  }
  const shoe = colorOf(look, 'shoeColor');
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * (look.bottom === 'wide' ? 0.086 : 0.075), 0.81, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.38;
    if (look.bottom === 'skirt') {
      leg.add(M(tbox(0.12, 0.13, 0.1, 0.108, 0.4), sm, 0, -0.19, 0));
      knee.add(M(tbox(0.1, 0.108, 0.082, 0.09, 0.36), mat({ map: sockLeg(skin) }), 0, -0.18, 0));
    } else if (wide) {
      leg.add(M(tbox(0.15, 0.162, 0.154, 0.16, 0.4), legMat, 0, -0.19, 0));
      knee.add(M(tbox(0.154, 0.16, 0.168, 0.19, 0.35), legMat, 0, -0.175, 0));
      if (s === 1) g.add(M(box(0.014, 0.66, 0.15), mat({ color: new THREE.Color(shade(bot, 0.55)) }), 0, 0.41, 0));
    } else {
      leg.add(M(uv(tbox(0.142, 0.158, 0.116, 0.124, 0.4), 1, 3), legMat, 0, -0.19, 0));
      knee.add(M(uv(tbox(0.116, 0.124, 0.098, 0.106, 0.36), 1, 3), legMat, 0, -0.18, 0));
    }
    if (look.shoes === 'boots') {
      const bm = mat({ map: leather(shoe) });
      if (!wide) knee.add(M(tbox(0.118, 0.126, 0.114, 0.122, 0.17), bm, 0, -0.285, 0));
      knee.add(M(box(0.118, 0.075, 0.235), bm, 0, -0.3725, 0.05));
      knee.add(M(box(0.128, 0.04, 0.25), mat({ color: new THREE.Color(shade(shoe, shoe === '#17171b' ? 2.6 : 0.5)) }), 0, -0.41, 0.05));
    } else {
      knee.add(M(box(0.11, 0.065, 0.225), mat({ map: plain(shoe) }), 0, -0.37, 0.045));
      knee.add(M(box(0.118, 0.03, 0.238), mat({ color: 0xf4f1ea }), 0, -0.415, 0.045));
      knee.add(M(box(0.112, 0.04, 0.05), mat({ color: 0xf4f1ea }), 0, -0.383, 0.14));
    }
    leg.add(knee);
    leg.userData.knee = knee;
    g.add(leg);
    legs.push(leg);
  }
  return { group: g, arms, legs };
}

/**
 * @returns {{ group: THREE.Group, setPose: (name: string) => void, tick: (t: number) => void }}
 */
export function buildCharacter(look, o = {}) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const body = buildBody(look);
  rig.add(body.group);
  const head = buildHead(look);
  head.position.y = HEAD_Y;
  head.scale.setScalar(HEAD_S);
  rig.add(head);
  if (o.shadow !== false) root.add(blob(0.3));

  const [armR, armL] = body.arms; // index 0 is x<0: the character's right
  const [legR, legL] = body.legs;
  const parts = [armR, armL, legR, legL, armR.userData.elbow, armL.userData.elbow, legR.userData.knee, legL.userData.knee, head, rig];
  let pose = 'idle';
  function setPose(name) {
    pose = name;
    for (const p of parts) p.rotation.set(0, 0, 0);
    rig.position.set(0, 0, 0);
    armR.rotation.z = -0.07;
    armL.rotation.z = 0.07;
    armR.userData.elbow.rotation.x = -0.12;
    armL.userData.elbow.rotation.x = -0.12;
    if (name === 'attitude') {
      // weight on one leg, a hand on the hip, chin up a little
      armR.rotation.set(0.2, 0, -0.62);
      armR.userData.elbow.rotation.set(0, 0, 1.72);
      armL.rotation.set(0, 0, 0.1);
      rig.rotation.z = 0.035;
      legL.rotation.z = 0.1;
      legL.rotation.x = -0.1;
      legL.userData.knee.rotation.x = 0.16;
      head.rotation.set(-0.04, 0.16, -0.07);
    } else if (name === 'sit') {
      legR.rotation.set(-1.5, 0, -0.07);
      legL.rotation.set(-1.5, 0, 0.07);
      legR.userData.knee.rotation.x = 1.45;
      legL.userData.knee.rotation.x = 1.3;
    } else if (name === 'dance') {
      armL.rotation.set(-0.2, 0, 2.55);
      armL.userData.elbow.rotation.set(0, 0, -0.5);
      armR.rotation.set(0.1, 0, -1.1);
      armR.userData.elbow.rotation.set(-0.9, 0, 0);
      legL.rotation.set(0, 0, 0.3);
      legR.rotation.set(-0.45, 0, -0.08);
      legR.userData.knee.rotation.x = 0.8;
      rig.rotation.z = -0.07;
      head.rotation.set(-0.08, -0.3, 0.1);
    }
  }
  setPose('idle');
  const base = { hz: 0, rz: 0 };
  function setPoseKeep(name) {
    setPose(name);
    base.hz = head.rotation.z;
    base.rz = rig.rotation.z;
  }
  function tick(t) {
    head.userData.blink(t % 3.4 < 0.12 || (t + 1.1) % 7.3 < 0.1);
    if (pose === 'idle' || pose === 'attitude') {
      const s = Math.sin(t * 1.4);
      rig.position.y = -0.006 * (1 + Math.sin(t * 2.8));
      rig.rotation.z = base.rz + 0.012 * s;
      head.rotation.z = base.hz + 0.02 * Math.sin(t * 0.9 + 0.5);
      if (pose === 'idle') {
        armR.rotation.x = 0.05 * s;
        armL.rotation.x = -0.05 * s;
      }
    } else if (pose === 'dance') {
      const k = Math.sin(t * 5.4);
      const b = Math.abs(k);
      rig.position.y = -0.03 * b;
      rig.rotation.z = base.rz + 0.06 * k;
      armL.rotation.z = 2.55 + 0.25 * k;
      armR.rotation.z = -1.1 - 0.3 * k;
      legR.userData.knee.rotation.x = 0.8 + 0.3 * k;
      head.rotation.z = base.hz - 0.05 * k;
    } else if (pose === 'sit') {
      head.rotation.z = base.hz + 0.02 * Math.sin(t * 0.9);
      legL.userData.knee.rotation.x = 1.3 + 0.12 * Math.sin(t * 2.1);
    }
  }
  return { group: root, rig, head, arms: body.arms, legs: body.legs, setPose: setPoseKeep, tick };
}
