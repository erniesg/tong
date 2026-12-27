// Paper doll: about five heads tall, made of stacked flat pieces. Arms and
// legs pivot on brass split pins, the head on the neck. Every option of the
// shared look becomes a cut piece of paper on its own layer.
import * as THREE from 'three';
import { cut, P, spline, smoothLine, mirror, circle, ellipse, rrect, ringShape, sliver, brad, shade } from './kit.js';
import { colorOf, PALETTES } from '../../shared/look.js';

/** Layer depth: one unit is one sheet-and-a-gap. */
const Z = (n) => n * 0.015;
const TF = 0.004; // thin stock for small face pieces
const HEAD_Y = 1.5;
const NECK_Y = 1.34;
const lerp = (a, b, t) => a + (b - a) * t;
const lum = (hex) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }).l;
const isDark = (hex) => lum(hex) < 0.2;
const isLight = (hex) => lum(hex) > 0.8;

const EYES = {
  almond: { w: 0.076, h: 0.033, lo: 0.013, tilt: 0.004 },
  round: { w: 0.066, h: 0.041, lo: 0.02, tilt: 0 },
  cat: { w: 0.08, h: 0.03, lo: 0.011, tilt: 0.014 },
  droopy: { w: 0.074, h: 0.034, lo: 0.015, tilt: -0.011 },
};

function buildEye(look, s, pal) {
  const g = new THREE.Group();
  const E = EYES[look.eyeShape] || EYES.almond;
  const k = look.eyeSize || 1;
  const w = E.w * k;
  const h = E.h * k;
  const lo = E.lo * k;
  const tilt = E.tilt * k;
  const up = (x) => tilt * (x / (w / 2)) + h * (1 - Math.pow(Math.abs(x / (w / 2)), 2.2));
  const dn = (x) => tilt * (x / (w / 2)) - lo * (1 - (x / (w / 2)) ** 2);
  const N = 18;
  const top = [];
  const bot = [];
  for (let i = 0; i <= N; i++) {
    const x = -w / 2 + (w * i) / N;
    top.push([s * x, up(x)]);
    bot.push([s * x, dn(x)]);
  }
  g.add(cut(P([...top, ...bot.slice().reverse()]), '#fbf7ee', { z: Z(6.65), t: TF, cast: false }));

  // Iris and pupil are trimmed by the lids, as if tucked under them.
  const cy = (h - lo) / 2 + 0.002 * k;
  const disc = (r) => {
    const a = [];
    const b = [];
    for (let i = 0; i <= 20; i++) {
      const x = -r + (2 * r * i) / 20;
      if (Math.abs(x) >= w / 2) continue;
      const d = Math.sqrt(Math.max(0, r * r - x * x));
      const t = Math.min(cy + d, up(x) - 0.0012);
      const bb = Math.max(cy - d, dn(x) + 0.0008);
      if (t > bb) {
        a.push([s * x, t]);
        b.push([s * x, bb]);
      }
    }
    return P([...a, ...b.reverse()]);
  };
  const ri = (h + lo) * 0.6;
  g.add(cut(disc(ri), colorOf(look, 'eyeColor', pal), { z: Z(6.75), t: TF, cast: false }));
  g.add(cut(disc(ri * 0.5), '#17121a', { z: Z(6.85), t: TF, cast: false }));
  g.add(cut(circle(ri * 0.24, -ri * 0.34, cy + ri * 0.34, 14), '#ffffff', { z: Z(6.95) + 0.003, t: 0.002, cast: false }));

  // Lash line; with liner it thickens and ends in a wing.
  const lash = [];
  for (let i = 0; i <= N; i++) {
    const x = -w / 2 + (w * i) / N;
    lash.push([s * x, up(x) + 0.0025]);
  }
  const ox = w / 2;
  const oy = up(ox) + 0.0025;
  if (look.liner) {
    lash.push([s * (ox + 0.013 * k), oy + 0.009 * k], [s * (ox + 0.03 * k), oy + 0.023 * k]);
    g.add(cut(sliver(lash, (t) => (t < 0.86 ? lerp(0.0045, 0.0115, t / 0.86) : lerp(0.0115, 0.0008, (t - 0.86) / 0.14))), '#18131a', { z: Z(7.1), t: TF, cast: false }));
  } else {
    lash.push([s * (ox + 0.008 * k), oy + 0.003 * k]);
    g.add(cut(sliver(lash, (t) => (t < 0.9 ? lerp(0.003, 0.0068, t / 0.9) : lerp(0.0068, 0.001, (t - 0.9) / 0.1))), '#2a2024', { z: Z(7.1), t: TF, cast: false }));
  }
  if (look.eyelid === 'double') {
    // The crease runs parallel to the upper lid and sits clearly above it.
    const cr = [];
    for (let i = 0; i <= 14; i++) {
      const x = -w / 2 * 0.72 + (w * 0.84 * i) / 14;
      cr.push([s * x, up(x) + 0.0105 * k + 0.0055]);
    }
    g.add(cut(sliver(cr, (t) => 0.0034 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.0006), shade(colorOf(look, 'skin', pal), 0.72), { z: Z(6.68), t: 0.003, cast: false }));
  }
  // Closed lid for the blink.
  const lid = new THREE.Group();
  const grow = (pts) => pts.map(([x, y]) => [x * 1.07, (y - cy) * 1.12 + cy]);
  lid.add(cut(P(grow([...top, ...bot.slice().reverse()])), colorOf(look, 'skin', pal), { z: Z(7.0) + 0.002, t: TF, cast: false }));
  lid.add(cut(sliver(bot.map(([x, y]) => [x, y + 0.002]), 0.0055), '#2a2024', { z: Z(7.05) + 0.003, t: TF, cast: false }));
  lid.visible = false;
  g.add(lid);
  g.userData = { lid, h, tilt, w };
  return g;
}

function buildMouth(look) {
  const rose = '#c4615c';
  if (look.mouth === 'smile') {
    const pts = smoothLine([[-0.034, 0.007], [-0.017, -0.006], [0, -0.01], [0.017, -0.006], [0.034, 0.007]], 16);
    return cut(sliver(pts, (t) => 0.002 + 0.011 * Math.sin(Math.PI * t)), rose, { z: Z(6.65), t: TF, cast: false });
  }
  const base = [[-0.026, 0], [-0.012, 0.0075], [0, 0.0045], [0.012, 0.0075], [0.026, 0], [0.012, -0.0095], [0, -0.0115], [-0.012, -0.0095]];
  const pts = look.mouth === 'pout' ? base.map(([x, y]) => [x * 0.72, y * 1.55]) : base;
  const g = new THREE.Group();
  g.add(cut(spline(pts, 40), rose, { z: Z(6.65), t: TF, cast: false }));
  g.add(cut(sliver([[-pts[4][0] * 0.82, 0.0002], [0, -0.0012], [pts[4][0] * 0.82, 0.0002]], 0.0022), shade(rose, 0.7), { z: Z(6.67) + TF, t: 0.002, cast: false }));
  return g;
}

function hairSheen(color) {
  const c = new THREE.Color(color);
  const lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  return lum < 0.08 ? '#3b3844' : shade(color, 1.35);
}

/** Front hair: the cap over the crown, the fringe and the side locks, in one cut piece. */
function frontHair(look, color) {
  const tuck = look.earring !== 'none';
  const lockY = { long: -0.17, bob: -0.155, ponytail: -0.03, short: -0.005, buns: -0.05 }[look.hair] ?? -0.05;
  const s = new THREE.Shape();
  const lock = lockY < -0.1;
  // viewer-left side lock, then over the crown
  s.moveTo(-0.15, lockY - 0.02);
  s.quadraticCurveTo(-0.178, lockY - 0.005, -0.182, lockY + 0.03);
  s.splineThru([new THREE.Vector2(-0.192, 0.04), new THREE.Vector2(-0.17, 0.14), new THREE.Vector2(-0.1, 0.199), new THREE.Vector2(0, 0.215), new THREE.Vector2(0.1, 0.199), new THREE.Vector2(0.17, 0.14), new THREE.Vector2(0.192, 0.04)]);
  let rx;
  let ry;
  if (!tuck) {
    const ly = lockY;
    s.lineTo(0.182, ly + 0.03);
    s.quadraticCurveTo(0.178, ly - 0.005, 0.15, ly - 0.02);
    s.quadraticCurveTo(0.132, ly + 0.01, 0.127, Math.min(0.0, ly + 0.07));
    rx = 0.127;
    ry = Math.min(0.0, ly + 0.07);
  } else {
    // tucked behind the ear so the earring shows
    s.quadraticCurveTo(0.186, 0.012, 0.166, 0.006);
    s.quadraticCurveTo(0.148, 0.004, 0.134, 0.018);
    rx = 0.134;
    ry = 0.018;
  }
  if (look.bangs === 'full') {
    const fy = 0.034;
    s.lineTo(0.127, fy);
    const cuts = [0.086, 0.04, -0.012, -0.062, -0.1];
    for (const x of cuts) {
      s.lineTo(x + 0.007, fy - 0.002 * Math.cos(x * 30));
      s.lineTo(x, fy + 0.032);
      s.lineTo(x - 0.004, fy - 0.002 * Math.cos(x * 30));
    }
    s.lineTo(-0.127, fy);
  } else if (look.bangs === 'curtain') {
    s.lineTo(0.128, -0.02);
    s.quadraticCurveTo(0.098, 0.105, 0.01, 0.158);
    s.lineTo(0, 0.146);
    s.lineTo(-0.01, 0.158);
    s.quadraticCurveTo(-0.098, 0.105, -0.128, -0.02);
  } else {
    s.lineTo(0.138, 0.03);
    s.quadraticCurveTo(0.112, 0.125, 0.004, 0.14);
    s.lineTo(0, 0.128);
    s.lineTo(-0.004, 0.14);
    s.quadraticCurveTo(-0.112, 0.125, -0.138, 0.03);
  }
  void rx;
  void ry;
  s.lineTo(-0.127, Math.min(0.0, lockY + 0.07));
  s.quadraticCurveTo(-0.132, lockY + 0.01, -0.15, lockY - 0.02);
  const g = new THREE.Group();
  g.add(cut(s, color, { z: Z(7.5) }));
  // a printed sheen and a few strand lines
  const sheen = hairSheen(color);
  g.add(cut(sliver(smoothLine([[-0.105, 0.135], [-0.04, 0.168], [0.04, 0.168], [0.105, 0.135]], 16), (t) => 0.002 + 0.012 * Math.sin(Math.PI * t)), sheen, { z: Z(7.5) + 0.009, t: 0.002, cast: false }));
  return g;
}

function backHair(look, color, hatOn) {
  const g = new THREE.Group();
  const z = Z(-4.5);
  const cap = [[0, 0.214], [0.1, 0.198], [0.172, 0.14], [0.193, 0.04], [0.182, -0.05], [0.14, -0.115], [0.07, -0.14], [0, -0.145]];
  if (look.hair === 'long') {
    const s = new THREE.Shape();
    s.moveTo(-0.205, -0.6);
    s.splineThru([[-0.222, -0.4], [-0.222, -0.15], [-0.2, 0.06], [-0.13, 0.19], [0, 0.216], [0.13, 0.19], [0.2, 0.06], [0.222, -0.15], [0.222, -0.4], [0.205, -0.6]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const x of [0.15, 0.09, 0.03, -0.03, -0.09, -0.15]) {
      s.lineTo(x + 0.03, -0.612 - 0.006 * Math.cos(x * 40));
      s.lineTo(x + 0.004, -0.596);
    }
    s.lineTo(-0.205, -0.6);
    g.add(cut(s, color, { z }));
  } else if (look.hair === 'bob') {
    g.add(cut(spline(mirror([[0, 0.216], [0.11, 0.198], [0.19, 0.13], [0.218, 0.02], [0.222, -0.1], [0.205, -0.185], [0.15, -0.2], [0, -0.196]]), 80), color, { z }));
  } else {
    g.add(cut(spline(mirror(cap), 72), color, { z }));
    if (look.hair === 'buns') {
      for (const s of [-1, 1]) {
        const p = hatOn ? [s * 0.2, -0.075] : [s * 0.132, 0.222];
        g.add(cut(circle(0.078, p[0], p[1], 32), color, { z: z - 0.011 }));
        g.add(cut(sliver(smoothLine([[p[0] - 0.04, p[1] + 0.02], [p[0], p[1] + 0.046], [p[0] + 0.04, p[1] + 0.02]], 10), (t) => 0.001 + 0.007 * Math.sin(Math.PI * t)), hairSheen(color), { z: z - 0.011 + 0.009, t: 0.002, cast: false }));
      }
    }
    if (look.hair === 'ponytail') {
      const tail = new THREE.Group();
      tail.add(cut(spline([[0, 0.03], [0.05, -0.02], [0.08, -0.18], [0.055, -0.36], [0.0, -0.43], [-0.036, -0.3], [-0.03, -0.12]], 60), color, { z: 0 }));
      tail.add(cut(rrect(0.07, 0.03, 0.012, 0.004, 0.0), '#d9582f', { z: 0.009, t: 0.005 }));
      tail.position.set(hatOn ? 0.14 : 0.1, hatOn ? -0.02 : 0.14, Z(-5.5));
      tail.rotation.z = 0.5;
      g.add(tail);
      g.userData.tail = tail;
    }
  }
  return g;
}

function buildHat(look, pal) {
  if (look.hat === 'none') return null;
  const g = new THREE.Group();
  const tops = (pal && pal.top) || PALETTES.top;
  const col = tops[(look.topColor + 2) % tops.length];
  const dk = shade(col, 0.78);
  if (look.hat === 'cap') {
    const s = new THREE.Shape();
    s.moveTo(-0.203, 0.072);
    s.splineThru([[-0.196, 0.16], [-0.125, 0.238], [0, 0.262], [0.125, 0.238], [0.196, 0.16], [0.203, 0.072]].map(([x, y]) => new THREE.Vector2(x, y)));
    s.quadraticCurveTo(0, 0.05, -0.203, 0.072);
    g.add(cut(s, col, { z: Z(8.9) }));
    for (const x of [-0.07, 0.07]) g.add(cut(sliver(smoothLine([[x * 0.2, 0.258], [x, 0.2], [x * 1.25, 0.075]], 10), 0.003), dk, { z: Z(8.9) + 0.009, t: 0.002, cast: false }));
    g.add(cut(circle(0.014, 0, 0.262, 14), dk, { z: Z(8.9) + 0.009, t: 0.004 }));
    const b = new THREE.Shape();
    b.moveTo(-0.192, 0.092);
    b.quadraticCurveTo(0, 0.07, 0.192, 0.092);
    b.quadraticCurveTo(0.204, 0.068, 0.15, 0.054);
    b.quadraticCurveTo(0, 0.028, -0.15, 0.054);
    b.quadraticCurveTo(-0.204, 0.068, -0.192, 0.092);
    g.add(cut(b, dk, { z: Z(9.8) }));
    g.add(cut(sliver(smoothLine([[-0.15, 0.064], [0, 0.049], [0.15, 0.064]], 12), 0.0025), shade(col, 0.6), { z: Z(9.8) + 0.009, t: 0.002, cast: false }));
  } else {
    const s = new THREE.Shape();
    s.moveTo(-0.205, 0.07);
    s.splineThru([[-0.2, 0.17], [-0.125, 0.252], [0, 0.278], [0.125, 0.252], [0.2, 0.17], [0.205, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
    s.lineTo(-0.205, 0.07);
    g.add(cut(s, col, { z: Z(8.9) }));
    g.add(cut(rrect(0.43, 0.078, 0.022, 0, 0.088), dk, { z: Z(9.8) }));
    for (let i = -5; i <= 5; i++) g.add(cut(rrect(0.004, 0.06, 0.001, i * 0.037, 0.088), shade(col, 0.62), { z: Z(9.8) + 0.009, t: 0.002, cast: false }));
    g.add(cut(circle(0.05, 0, 0.3, 28), '#f5efe2', { z: Z(8.9) - 0.006 }));
  }
  return g;
}

function buildGlasses(look, k) {
  if (look.glasses === 'none') return null;
  const g = new THREE.Group();
  const frame = '#231d1f';
  const ex = 0.068;
  const ey = 0.0;
  const z = Z(8.2);
  for (const s of [-1, 1]) {
    let rim;
    let lens;
    let half;
    if (look.glasses === 'round') {
      half = 0.05;
      rim = ringShape(0.05, 0.042, s * ex, ey);
      lens = circle(0.042, s * ex, ey, 32);
    } else {
      half = 0.056;
      rim = rrect(0.112, 0.078, 0.02, s * ex, ey);
      const hole = new THREE.Path(rrect(0.097, 0.063, 0.014, s * ex, ey).getPoints(8).reverse());
      rim.holes.push(hole);
      lens = rrect(0.097, 0.063, 0.014, s * ex, ey);
    }
    g.add(cut(rim, frame, { z, t: 0.006, cast: false }));
    g.add(cut(lens, '#cfe8f5', { z: z + 0.001, t: 0.002, opacity: 0.2 }));
    g.add(cut(sliver([[s * ex - 0.022, ey + 0.004], [s * ex - 0.004, ey + 0.026]], 0.006), '#ffffff', { z: z + 0.004, t: 0.001, opacity: 0.5 }));
    // temple arm, from the hinge back to the ear
    g.add(cut(sliver([[s * (ex + half - 0.002), ey + 0.008], [s * 0.158, ey + 0.012]], 0.007), frame, { z: z - 0.004, t: 0.004, cast: false }));
  }
  const inner = look.glasses === 'round' ? 0.05 : 0.056;
  g.add(cut(sliver(smoothLine([[-(ex - inner + 0.003), ey + 0.01], [0, ey + 0.02], [ex - inner + 0.003, ey + 0.01]], 8), 0.007), frame, { z, t: 0.006, cast: false }));
  void k;
  return g;
}

function buildHead(look, pal) {
  const head = new THREE.Group(); // origin at the head centre
  const skin = colorOf(look, 'skin', pal);
  const hair = colorOf(look, 'hairColor', pal);
  const hatOn = look.hat !== 'none';

  head.add(backHair(look, hair, hatOn));
  const tail = head.children[0].userData.tail || null;
  for (const s of [-1, 1]) head.add(cut(ellipse(0.022, 0.034, s * 0.152, -0.022, 20), shade(skin, 0.93), { z: Z(5.6) }));
  head.add(cut(spline(mirror([[0, 0.17], [0.09, 0.158], [0.14, 0.1], [0.151, 0.02], [0.14, -0.06], [0.106, -0.125], [0.052, -0.162], [0, -0.172]]), 80), skin, { z: Z(6.0) }));

  const eyes = [];
  const E = EYES[look.eyeShape] || EYES.almond;
  const k = look.eyeSize || 1;
  for (const s of [-1, 1]) {
    const eye = buildEye(look, s, pal);
    eye.position.set(s * 0.068, -0.03, 0);
    head.add(eye);
    eyes.push(eye);
    const by = -0.03 + E.h * k + 0.03;
    const bt = E.tilt * 0.75 + (look.eyeShape === 'cat' ? 0.002 : 0);
    const brow = smoothLine([[s * 0.036, by - bt * 0.6], [s * 0.07, by + 0.007], [s * 0.106, by + bt * 0.4 - 0.002]], 10);
    head.add(cut(sliver(brow, (t) => lerp(0.0105, 0.003, t)), shade(hair, isDark(hair) ? 1 : 0.62), { z: Z(6.65), t: TF, cast: false }));
    if (look.blush) head.add(cut(circle(0.027, s * 0.1, -0.082, 24), '#f09a9a', { z: Z(6.62), t: 0.002, opacity: 0.5 }));
  }
  head.add(cut(sliver(smoothLine([[-0.007, -0.07], [0.002, -0.081], [0.011, -0.074]], 8), (t) => 0.0015 + 0.004 * Math.sin(Math.PI * t)), shade(skin, 0.8), { z: Z(6.65), t: 0.003, cast: false }));
  const mouth = buildMouth(look);
  mouth.position.y = -0.114;
  head.add(mouth);

  head.add(frontHair(look, hair));
  const hat = buildHat(look, pal);
  if (hat) head.add(hat);
  const gl = buildGlasses(look, k);
  if (gl) {
    gl.position.y = -0.026;
    head.add(gl);
  }

  let earring = null;
  if (look.earring === 'cross') {
    earring = new THREE.Group();
    earring.add(cut(ringShape(0.011, 0.007, 0, -0.008), '#dfe3e8', { foil: 1, t: 0.003, cast: false }));
    earring.add(cut(rrect(0.012, 0.066, 0.003, 0, -0.05), '#dfe3e8', { foil: 1, t: 0.004 }));
    earring.add(cut(rrect(0.036, 0.011, 0.003, 0, -0.04), '#dfe3e8', { foil: 1, t: 0.004 }));
    earring.position.set(0.158, -0.05, Z(6.7));
    head.add(earring);
    for (const [x, y] of [[0.167, -0.012], [0.168, 0.003]]) head.add(cut(circle(0.0055, x, y, 10), '#dfe3e8', { foil: 1, z: Z(6.7), t: 0.003, cast: false }));
  } else if (look.earring === 'hoop') {
    for (const s of [-1, 1]) {
      if (s === -1 && { long: 1, bob: 1 }[look.hair]) continue; // that ear is under the side lock
      head.add(cut(ringShape(0.028, 0.021, s * 0.158, -0.078), '#d6a544', { foil: 1, z: Z(6.7), t: 0.004 }));
    }
  }
  return { head, eyes, tail, earring };
}

/** Torso silhouette (skin), right half from the neck down. */
const TORSO = [[0, 1.36], [0.04, 1.36], [0.043, 1.295], [0.12, 1.268], [0.172, 1.243], [0.186, 1.19], [0.162, 1.1], [0.118, 0.99], [0.15, 0.88], [0.15, 0.84], [0, 0.84]];

function buildTop(look, pal, g) {
  const col = colorOf(look, 'topColor', pal);
  const cream = '#f6f1e6';
  const silver = '#dfe3e8';
  const top = look.top;
  const sleeve = { color: col, short: false, wide: 0.084, cuff: null, shoulder: 0.178 };
  const scoop = (pts, dip) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    for (let i = pts.length - 1; i >= 0; i--) if (Math.abs(pts[i][0]) > 1e-6) s.lineTo(-pts[i][0], pts[i][1]);
    s.quadraticCurveTo(0, dip, pts[0][0], pts[0][1]);
    return s;
  };
  if (top === 'leather' || top === 'cardigan') {
    // inner white top; the leather jacket is cropped, so a sliver of waist shows
    const hem = top === 'leather' ? 1.035 : 0.925;
    g.add(cut(scoop([[0.062, 1.266], [0.168, 1.24], [0.182, 1.19], [0.16, 1.1], [0.122, hem + 0.01], [0.118, hem], [0, hem - 0.004]], 1.185), cream, { z: Z(1.6) }));
    for (const s of [-1, 1]) {
      const m = (pts) => pts.map(([x, y]) => [s * x, y]);
      if (top === 'leather') {
        g.add(cut(P(m([[0.03, 1.262], [0.05, 1.29], [0.192, 1.25], [0.205, 1.18], [0.184, 1.09], [0.172, 1.025], [0.05, 1.035], [0.062, 1.15]])), col, { z: Z(2.4) }));
        g.add(cut(sliver(m([[0.052, 1.037], [0.064, 1.15], [0.034, 1.258]]), 0.0095), silver, { foil: 1, z: Z(2.4) + 0.009, t: 0.003 }));
        g.add(cut(P(m([[0.03, 1.26], [0.05, 1.297], [0.098, 1.288], [0.085, 1.245]])), shade(col, 1.6), { z: Z(3.1) }));
        g.add(cut(circle(0.0075, s * 0.068, 1.268, 12), silver, { foil: 1, z: Z(3.1) + 0.009, t: 0.003, cast: false }));
        g.add(cut(sliver(m([[0.11, 1.262], [0.185, 1.243]]), 0.02), shade(col, 1.6), { z: Z(3.1) }));
        g.add(cut(circle(0.0065, s * 0.168, 1.248, 12), silver, { foil: 1, z: Z(3.1) + 0.009, t: 0.003, cast: false }));
        if (s === 1) g.add(cut(sliver(m([[0.105, 1.135], [0.158, 1.118]]), 0.008), silver, { foil: 1, z: Z(2.4) + 0.009, t: 0.003, cast: false }));
        g.add(cut(sliver(m([[0.056, 1.045], [0.168, 1.036]]), 0.012), shade(col, 1.6), { z: Z(2.4) + 0.009, t: 0.003, cast: false }));
      } else {
        g.add(cut(P(m([[0.045, 1.275], [0.192, 1.25], [0.205, 1.18], [0.188, 1.09], [0.19, 0.99], [0.182, 0.885], [0.03, 0.89], [0.04, 1.08]])), col, { z: Z(2.4) }));
        g.add(cut(sliver(m([[0.036, 0.892], [0.046, 1.08], [0.05, 1.27]]), 0.02), shade(col, 0.86), { z: Z(2.4) + 0.009, t: 0.003, cast: false }));
        g.add(cut(sliver(m([[0.03, 0.9], [0.182, 0.895]]), 0.022), shade(col, 0.86), { z: Z(2.4) + 0.009, t: 0.003, cast: false }));
        if (s === 1) for (let i = 0; i < 3; i++) g.add(cut(circle(0.009, 0.041, 0.94 + i * 0.075, 14), cream, { z: Z(2.4) + 0.012, t: 0.004 }));
      }
    }
    if (top === 'leather') sleeve.cuff = { color: silver, foil: 1, h: 0.01 };
    else {
      sleeve.wide = 0.09;
      sleeve.cuff = { color: shade(col, 0.86), h: 0.03 };
    }
  } else if (top === 'hoodie') {
    sleeve.wide = 0.098;
    sleeve.shoulder = 0.19;
    sleeve.cuff = { color: shade(col, 0.86), h: 0.034 };
    g.add(cut(spline([[-0.155, 1.25], [-0.135, 1.335], [0, 1.385], [0.135, 1.335], [0.155, 1.25], [0, 1.23]], 40), shade(col, 0.9), { z: Z(-2) }));
    g.add(cut(scoop([[0.066, 1.276], [0.2, 1.247], [0.218, 1.17], [0.204, 1.0], [0.2, 0.9], [0, 0.895]], 1.215), col, { z: Z(2.4) }));
    g.add(cut(rrect(0.4, 0.04, 0.012, 0, 0.912), shade(col, 0.86), { z: Z(2.4) + 0.009, t: 0.003, cast: false }));
    g.add(cut(P([[-0.1, 1.045], [0.1, 1.045], [0.128, 0.945], [-0.128, 0.945]]), shade(col, 0.93), { z: Z(3.1) }));
    for (const s of [-1, 1]) g.add(cut(sliver([[s * 0.026, 1.222], [s * 0.03, 1.12]], 0.0075), cream, { z: Z(3.1), t: 0.004 }));
  } else {
    sleeve.short = true;
    g.add(cut(scoop([[0.06, 1.268], [0.186, 1.243], [0.192, 1.18], [0.166, 1.09], [0.152, 0.98], [0.162, 0.915], [0, 0.91]], 1.215), col, { z: Z(2.4) }));
    g.add(cut(sliver(smoothLine([[-0.06, 1.266], [-0.03, 1.232], [0, 1.223], [0.03, 1.232], [0.06, 1.266]], 12), 0.01), shade(col, 0.8), { z: Z(2.4) + 0.009, t: 0.003, cast: false }));
    g.add(cut(circle(0.04, 0, 1.12, 28), cream, { z: Z(2.4) + 0.009, t: 0.004 }));
    g.add(cut(circle(0.018, 0, 1.12, 20), '#d9582f', { z: Z(2.4) + 0.013, t: 0.003, cast: false }));
  }
  return sleeve;
}

function buildArm(s, sleeve, skin) {
  const sh = new THREE.Group();
  sh.position.set(s * sleeve.shoulder, 1.228, 0);
  const el = new THREE.Group();
  el.position.set(0, -0.235, 0);
  sh.add(el);
  const w = sleeve.wide;
  if (sleeve.short) {
    sh.add(cut(rrect(0.074, 0.31, 0.036, 0, -0.115), skin, { z: Z(3.8) }));
    sh.add(cut(rrect(w + 0.016, 0.135, 0.03, 0, -0.022), sleeve.color, { z: Z(4.2) }));
    el.add(cut(rrect(0.066, 0.3, 0.033, 0, -0.118), skin, { z: Z(4.6) }));
  } else {
    sh.add(cut(rrect(w, 0.31, 0.04, 0, -0.115), sleeve.color, { z: Z(3.8) }));
    el.add(cut(ellipse(0.034, 0.042, 0, -0.248, 24), skin, { z: Z(4.2) }));
    el.add(cut(rrect(w - 0.012, 0.275, 0.034, 0, -0.105), sleeve.color, { z: Z(4.6) }));
    if (sleeve.cuff) el.add(cut(rrect(w - 0.008, sleeve.cuff.h, 0.006, 0, -0.243 + sleeve.cuff.h / 2 + 0.004), sleeve.cuff.color, { foil: sleeve.cuff.foil, z: Z(4.6) + 0.009, t: 0.003, cast: false }));
  }
  sh.add(brad(0, 0, Z(4.6) + 0.011));
  el.add(brad(0, 0, Z(4.6) + 0.011, 0.011));
  return { sh, el };
}

function buildLegs(look, pal, root) {
  const skin = colorOf(look, 'skin', pal);
  const col = colorOf(look, 'bottomColor', pal);
  const shoe = colorOf(look, 'shoeColor', pal);
  const cream = '#f6f1e6';
  const legs = [];
  const HIP = [0.076, 0.905];
  if (look.bottom === 'skirt') {
    const s = new THREE.Shape();
    s.moveTo(-0.122, 0.998);
    s.lineTo(0.122, 0.998);
    s.lineTo(0.172, 0.9);
    s.lineTo(0.242, 0.64);
    for (let i = 0; i < 8; i++) {
      const x = 0.242 - (i + 1) * 0.0605;
      s.lineTo(x + 0.03, 0.624 - (i % 2) * 0.004);
      s.lineTo(x, 0.64);
    }
    s.lineTo(-0.172, 0.9);
    root.add(cut(s, col, { z: Z(1.4) }));
    for (let i = -3; i <= 3; i++) root.add(cut(sliver([[i * 0.03, 0.99], [i * 0.0605, 0.64]], (t) => 0.002 + 0.004 * t), shade(col, 0.72), { z: Z(1.4) + 0.009, t: 0.002, cast: false }));
    root.add(cut(rrect(0.25, 0.03, 0.008, 0, 0.985), shade(col, 0.82), { z: Z(1.4) + 0.009, t: 0.003, cast: false }));
  }
  [-1, 1].forEach((s, i) => {
    const leg = new THREE.Group();
    leg.position.set(s * HIP[0], HIP[1], 0);
    const m = (pts) => pts.map(([x, y]) => [s * x - s * HIP[0], y - HIP[1]]);
    const z = Z(i ? 1.0 : 0.5);
    let shoeFront = true;
    if (look.bottom === 'skirt') {
      leg.add(cut(P(m([[0.018, 0.82], [0.125, 0.82], [0.122, 0.45], [0.104, 0.1], [0.034, 0.1], [0.026, 0.45]])), skin, { z }));
      leg.add(cut(P(m([[0.033, 0.105], [0.105, 0.105], [0.108, 0.235], [0.031, 0.235]])), cream, { z: z + 0.009, t: 0.004 }));
    } else if (look.bottom === 'wide') {
      // each trouser leg runs from the waist to the hem in one piece; the two overlap at the centre seam
      leg.add(cut(P(m([[-0.014, 0.998], [0.126, 0.998], [0.164, 0.88], [0.176, 0.6], [0.198, 0.3], [0.212, 0.075], [0.002, 0.075], [0.008, 0.74], [-0.014, 0.8]])), col, { z }));
      leg.add(cut(sliver(m([[0.1, 0.95], [0.108, 0.5], [0.112, 0.09]]), 0.003), shade(col, 0.84), { z: z + 0.009, t: 0.002, cast: false }));
      shoeFront = false;
    } else {
      leg.add(cut(P(m([[-0.014, 0.998], [0.126, 0.998], [0.158, 0.88], [0.152, 0.6], [0.138, 0.4], [0.128, 0.105], [0.022, 0.105], [0.014, 0.76], [-0.014, 0.8]])), col, { z }));
      leg.add(cut(P(m([[0.02, 0.105], [0.13, 0.105], [0.132, 0.15], [0.019, 0.15]])), shade(col, 1.3), { z: z + 0.009, t: 0.003, cast: false }));
      leg.add(cut(sliver(smoothLine(m([[0.062, 0.975], [0.1, 0.94], [0.138, 0.93]]), 8), 0.003), shade(col, 1.35), { z: z + 0.009, t: 0.002, cast: false }));
    }
    const sz = z + (shoeFront ? 0.012 : -0.01);
    if (look.shoes === 'boots') {
      if (look.bottom !== 'wide') leg.add(cut(P(m([[0.02, 0.06], [0.128, 0.06], [0.134, 0.255], [0.016, 0.255]])), shoe, { z: sz }));
      leg.add(cut(P(m([[0.008, 0.03], [0.178, 0.03], [0.184, 0.062], [0.146, 0.1], [0.12, 0.125], [0.02, 0.125]])), shoe, { z: sz + 0.001 }));
      leg.add(cut(P(m([[0.004, 0], [0.186, 0], [0.19, 0.04], [0.004, 0.04]])), shade(shoe, isDark(shoe) ? 2.6 : 0.6), { z: sz + 0.01, t: 0.004 }));
    } else {
      leg.add(cut(P(m([[0.01, 0.02], [0.176, 0.02], [0.184, 0.05], [0.142, 0.092], [0.116, 0.12], [0.026, 0.12], [0.012, 0.07]])), shoe, { z: sz }));
      leg.add(cut(P(m([[0.006, 0], [0.18, 0], [0.186, 0.03], [0.006, 0.03]])), isLight(shoe) ? '#d9d2c2' : cream, { z: sz + 0.009, t: 0.004 }));
      leg.add(cut(sliver(m([[0.05, 0.1], [0.11, 0.062]]), 0.006), isLight(shoe) ? '#d9582f' : cream, { z: sz + 0.009, t: 0.002, cast: false }));
    }
    if (look.bottom !== 'skirt') leg.add(brad(s * 0.048, 0.05, z + 0.011, 0.011));
    root.add(leg);
    legs.push(leg);
  });
  return legs;
}

/**
 * @returns {{ group: THREE.Group, setPose: (name: string) => void, tick: (t: number) => void, hold: (o: THREE.Object3D) => void }}
 */
export function buildDoll(look, pal) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const skin = colorOf(look, 'skin', pal);

  rig.add(cut(spline(mirror(TORSO), 90, 0.35), skin, { z: 0 }));
  const sleeve = buildTop(look, pal, rig);
  if (look.necklace) {
    rig.add(cut(sliver(smoothLine([[-0.043, 1.3], [-0.03, 1.262], [0, 1.246], [0.03, 1.262], [0.043, 1.3]], 14), 0.0055), '#dfe3e8', { foil: 1, z: Z(2.0), t: 0.003, cast: false }));
  }
  const arms = [-1, 1].map((s) => {
    const a = buildArm(s, sleeve, skin);
    rig.add(a.sh);
    return a;
  });
  const legs = buildLegs(look, pal, rig);

  const neck = new THREE.Group();
  neck.position.set(0, NECK_Y, 0);
  rig.add(neck);
  const h = buildHead(look, pal);
  h.head.position.y = HEAD_Y - NECK_Y;
  neck.scale.setScalar(1.1);
  neck.add(h.head);

  let pose = 'idle';
  const base = { sh: [0, 0], el: [0, 0], leg: [0, 0], neck: 0, rig: 0 };
  function setPose(name) {
    pose = name;
    base.sh = [-0.1, 0.1];
    base.el = [0.04, -0.04];
    base.leg = [0, 0];
    base.neck = 0;
    base.rig = 0;
    if (name === 'hip') {
      base.sh = [-0.6, 0.09];
      base.el = [1.5, -0.04];
      base.neck = -0.05;
      base.leg = [-0.03, 0.05];
    } else if (name === 'skewer') {
      base.sh = [-0.12, 0.3];
      base.el = [0.1, 2.35];
      base.neck = 0.05;
    } else if (name === 'dance') {
      base.sh = [-1.15, 2.55];
      base.el = [-0.95, -0.45];
      base.leg = [-0.05, 0.16];
      base.neck = 0.1;
      base.rig = -0.05;
    } else if (name === 'serve') {
      base.sh = [-0.5, 0.2];
      base.el = [1.9, -0.3];
    }
    tick(0);
  }
  function tick(t) {
    const w = 1.15;
    const a = Math.sin(t * w);
    rig.rotation.z = base.rig + 0.016 * a;
    neck.rotation.z = base.neck + 0.03 * Math.sin(t * w - 0.4);
    for (let i = 0; i < 2; i++) {
      const lag = Math.sin(t * w - 0.8 - i * 0.5);
      arms[i].sh.rotation.z = base.sh[i] + 0.035 * lag;
      arms[i].el.rotation.z = base.el[i] + 0.03 * Math.sin(t * w - 1.3 - i * 0.5);
      legs[i].rotation.z = base.leg[i] + 0.008 * a;
    }
    if (pose === 'dance') {
      const k = Math.sin(t * 4.2);
      arms[1].sh.rotation.z = base.sh[1] + 0.16 * k;
      arms[0].sh.rotation.z = base.sh[0] - 0.14 * k;
      arms[0].el.rotation.z = base.el[0] + 0.2 * k;
      rig.rotation.z = base.rig + 0.035 * k;
      rig.position.y = 0.02 * Math.abs(k);
      legs[1].rotation.z = base.leg[1] + 0.05 * k;
    }
    if (h.tail) h.tail.rotation.z = 0.5 + 0.1 * Math.sin(t * w - 1.2);
    if (h.earring) h.earring.rotation.z = 0.18 * Math.sin(t * w * 2 - 0.5);
    const blink = t % 3.9 < 0.13 && t > 0.5;
    for (const e of h.eyes) e.userData.lid.visible = blink;
  }
  setPose('idle');
  return {
    group: root,
    rig,
    setPose,
    tick,
    /** Glue a small prop into the hand on the +x side. */
    hold(obj) {
      obj.position.set(0, -0.25, Z(4.9));
      arms[1].el.add(obj);
    },
  };
}
