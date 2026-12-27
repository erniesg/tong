// The manhwa face is painted in 2D and projected onto the front of the head, so
// eyes, lashes, the eyelid crease, brows and lips have full illustration control.
// Coordinates are head-local metres (x right on screen, y up).
import * as THREE from 'three';

export const FACE_RECT = [-0.1, -0.14, 0.2, 0.24]; // x0, y0, w, h
const W = 800;
const H = 960;
const U = W / FACE_RECT[2];

const hex = (c) => '#' + new THREE.Color(c).getHexString();
const mix = (a, b, t) => hex(new THREE.Color(a).lerp(new THREE.Color(b), t));
const rgba = (c, a) => {
  const k = new THREE.Color(c);
  return `rgba(${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)},${a})`;
};

const SHAPES = {
  almond: { w: 1.0, h: 0.9, tilt: 0.09, peak: -0.15, low: 0.3 },
  round: { w: 0.92, h: 1.1, tilt: 0.02, peak: -0.05, low: 0.38 },
  cat: { w: 1.08, h: 0.8, tilt: 0.2, peak: 0.1, low: 0.24 },
  droopy: { w: 1.0, h: 0.95, tilt: -0.12, peak: -0.25, low: 0.34 },
};

/** Geometry of one eye in its own frame (inner corner at -a, outer at +a). */
function eyeGeom(look) {
  const sh = SHAPES[look.eyeShape] || SHAPES.almond;
  const s = look.eyeSize || 1;
  const a = 0.0225 * s * sh.w;
  const h = 0.033 * s * sh.h;
  const oy = a * sh.tilt * 2; // outer corner height
  return { a, h, oy, sh, s };
}

function upperLid(g, e, lift = 0, shrink = 0) {
  const { a, h, oy, sh } = e;
  const x0 = -a * (1 - shrink);
  const x1 = a * (1 - shrink * 0.6);
  g.moveTo(x0, -h * 0.1 + lift);
  g.bezierCurveTo(-a * 0.62, h * 0.62 + lift, a * (sh.peak + 0.25), h * 0.72 + lift, x1, oy + lift * 0.8);
}
function lowerLid(g, e) {
  const { a, h, oy, sh } = e;
  g.bezierCurveTo(a * 0.72, oy - h * (sh.low + 0.12), -a * 0.35, -h * (sh.low + 0.1), -a, -h * 0.1);
}

function drawEye(g, look, side, cx, cy, closed, pal) {
  const e = eyeGeom(look);
  const { a, h, oy } = e;
  const eyeCol = pal.eye[look.eyeColor] || pal.eye[0];
  const lash = '#1b1216';
  g.save();
  g.translate(cx, cy);
  g.scale(side, 1);

  if (!closed) {
    // white, with the lid's cast shadow
    g.beginPath();
    upperLid(g, e);
    lowerLid(g, e);
    g.closePath();
    g.fillStyle = '#fffdfb';
    g.fill();
    g.save();
    g.clip();
    const sg = g.createLinearGradient(0, h * 0.7, 0, -h * 0.05);
    sg.addColorStop(0, 'rgba(120,104,160,0.5)');
    sg.addColorStop(1, 'rgba(120,104,160,0)');
    g.fillStyle = sg;
    g.fillRect(-a * 1.2, -h, a * 2.4, h * 2);
    // iris
    const ir = h * 0.64;
    const ix = a * 0.02;
    const iy = h * 0.14;
    const ig = g.createLinearGradient(0, iy + ir, 0, iy - ir);
    ig.addColorStop(0, mix(eyeCol, '#0a0608', 0.72));
    ig.addColorStop(0.45, mix(eyeCol, '#0a0608', 0.25));
    ig.addColorStop(1, mix(eyeCol, '#ffe9d2', 0.45));
    g.beginPath();
    g.ellipse(ix, iy, ir * 0.9, ir, 0, 0, Math.PI * 2);
    g.fillStyle = ig;
    g.fill();
    g.lineWidth = ir * 0.14;
    g.strokeStyle = mix(eyeCol, '#0a0608', 0.8);
    g.stroke();
    g.beginPath();
    g.ellipse(ix, iy + ir * 0.08, ir * 0.4, ir * 0.46, 0, 0, Math.PI * 2);
    g.fillStyle = '#0d080b';
    g.fill();
    // lower glow crescent
    g.beginPath();
    g.ellipse(ix, iy - ir * 0.52, ir * 0.5, ir * 0.24, 0, 0, Math.PI * 2);
    g.fillStyle = rgba(mix(eyeCol, '#fff1e0', 0.7), 0.6);
    g.fill();
    // highlights stay on the same screen side for both eyes
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(ix - side * ir * 0.36, iy + ir * 0.42, ir * 0.27, ir * 0.21, -side * 0.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(ix + side * ir * 0.38, iy - ir * 0.3, ir * 0.1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // upper lash line: a tapered ink shape, heavier towards the outer corner
  const lw = (look.liner ? 0.0046 : 0.0034) * (0.9 + 0.1 * e.s);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = lash;
  g.fillStyle = lash;
  if (closed) {
    g.beginPath();
    g.moveTo(-a, -h * 0.1);
    g.bezierCurveTo(-a * 0.5, -h * 0.42, a * 0.5, -h * 0.42 + oy * 0.5, a, oy * 0.6);
    g.lineWidth = lw;
    g.stroke();
  } else {
    g.beginPath();
    upperLid(g, e);
    g.lineWidth = lw;
    g.stroke();
    g.beginPath();
    upperLid(g, e, lw * 0.45, 0.3);
    g.lineWidth = lw * 0.9;
    g.stroke();
  }
  // outer flick / wing
  const wy = closed ? oy * 0.6 : oy;
  g.beginPath();
  if (look.liner) {
    g.moveTo(a * 0.72, wy + h * 0.1);
    g.quadraticCurveTo(a * 1.12, wy + h * 0.1, a * 1.5, wy + h * 0.52);
    g.quadraticCurveTo(a * 1.14, wy - h * 0.08, a * 0.86, wy - h * 0.16);
  } else {
    g.moveTo(a * 0.8, wy + h * 0.08);
    g.quadraticCurveTo(a * 1.05, wy + h * 0.06, a * 1.2, wy + h * 0.26);
    g.quadraticCurveTo(a * 1.06, wy - h * 0.04, a * 0.9, wy - h * 0.1);
  }
  g.closePath();
  g.fill();
  if (!closed) {
    // lower lash: the real lower lid, outer part only
    g.save();
    g.beginPath();
    g.rect(a * 0.28, -h * 1.2, a * 1.2, h * 2.4);
    g.clip();
    g.beginPath();
    g.moveTo(a, oy);
    lowerLid(g, e);
    g.lineWidth = 0.0013;
    g.strokeStyle = rgba('#3a2428', 0.85);
    g.stroke();
    g.restore();
  }
  // double eyelid: follows the upper lid and sits clearly above it
  if (look.eyelid === 'double' && !closed) {
    g.beginPath();
    upperLid(g, e, 0.0052 + h * 0.07, 0.16);
    g.lineWidth = 0.0013;
    g.strokeStyle = rgba(mix(pal.skin[look.skin], '#7a3540', 0.62), 0.95);
    g.stroke();
  }
  g.restore();
  return e;
}

function drawBrow(g, look, side, cx, cy, pal, e) {
  const col = mix(pal.hair[look.hairColor], '#2a1a1a', 0.45);
  const tilt = look.eyeShape === 'cat' ? 0.0045 : look.eyeShape === 'droopy' ? -0.003 : 0.0015;
  const a = e.a;
  g.save();
  g.translate(cx, cy + 0.02 + e.h * 0.72);
  g.scale(side, 1);
  g.beginPath();
  g.moveTo(-a * 0.95, -0.0012);
  g.quadraticCurveTo(-a * 0.2, 0.004 + tilt * 0.5, a * 1.12, tilt + 0.0012);
  g.quadraticCurveTo(-a * 0.1, 0.0008 + tilt * 0.3, -a * 0.9, -0.0046);
  g.closePath();
  g.fillStyle = rgba(col, 0.92);
  g.fill();
  g.restore();
}

function drawMouth(g, look, pal) {
  const lip = '#c85f66';
  const line = '#7c3038';
  g.save();
  g.translate(0, -0.079);
  g.lineCap = 'round';
  if (look.mouth === 'smile') {
    g.beginPath();
    g.moveTo(-0.0155, 0.002);
    g.quadraticCurveTo(0, -0.0052, 0.0155, 0.002);
    g.lineWidth = 0.0016;
    g.strokeStyle = line;
    g.stroke();
    g.beginPath();
    g.ellipse(0, -0.0058, 0.0082, 0.0026, 0, 0, Math.PI * 2);
    g.fillStyle = rgba(lip, 0.7);
    g.fill();
  } else if (look.mouth === 'pout') {
    g.beginPath();
    g.moveTo(-0.0085, 0.0008);
    g.quadraticCurveTo(-0.004, 0.0052, 0, 0.003);
    g.quadraticCurveTo(0.004, 0.0052, 0.0085, 0.0008);
    g.quadraticCurveTo(0, -0.0008, -0.0085, 0.0008);
    g.fillStyle = lip;
    g.fill();
    g.beginPath();
    g.ellipse(0, -0.0034, 0.0072, 0.0042, 0, 0, Math.PI * 2);
    g.fillStyle = mix(lip, '#ffb8b0', 0.25);
    g.fill();
    g.beginPath();
    g.moveTo(-0.0085, 0.0008);
    g.quadraticCurveTo(0, -0.0012, 0.0085, 0.0008);
    g.lineWidth = 0.0012;
    g.strokeStyle = line;
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(-0.0125, 0.0004);
    g.quadraticCurveTo(-0.004, 0.0016, 0, 0.0002);
    g.quadraticCurveTo(0.004, 0.0016, 0.0125, 0.0006);
    g.lineWidth = 0.0016;
    g.strokeStyle = line;
    g.stroke();
    g.beginPath();
    g.ellipse(0, -0.0044, 0.0078, 0.003, 0, 0, Math.PI * 2);
    g.fillStyle = rgba(lip, 0.78);
    g.fill();
    g.beginPath();
    g.ellipse(0, 0.0026, 0.0086, 0.0018, 0, 0, Math.PI);
    g.fillStyle = rgba(lip, 0.45);
    g.fill();
  }
  g.restore();
  void pal;
}

/** @returns {THREE.CanvasTexture} transparent canvas with the features only */
export function paintFace(look, pal, closed = false) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  // head-local metres, y up
  g.translate(W / 2, H * (1 + FACE_RECT[1] / FACE_RECT[3]));
  g.scale(U, -U);
  const skin = pal.skin[look.skin];
  const ex = 0.0385;
  const ey = -0.02;

  if (look.blush) {
    for (const s of [-1, 1]) {
      g.save();
      g.translate(s * 0.05, -0.05);
      g.scale(1, 0.55);
      const bg = g.createRadialGradient(0, 0, 0, 0, 0, 0.024);
      bg.addColorStop(0, 'rgba(240,120,130,0.42)');
      bg.addColorStop(1, 'rgba(240,120,130,0)');
      g.fillStyle = bg;
      g.fillRect(-0.03, -0.03, 0.06, 0.06);
      g.restore();
      g.strokeStyle = 'rgba(214,92,108,0.55)';
      g.lineWidth = 0.0011;
      g.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(s * 0.05 + i * 0.0055 - 0.002, -0.0535);
        g.lineTo(s * 0.05 + i * 0.0055 + 0.002, -0.0465);
        g.stroke();
      }
    }
  }
  // nose: a small shadow tick
  g.beginPath();
  g.moveTo(0.0022, -0.047);
  g.quadraticCurveTo(0.0052, -0.054, 0.0005, -0.0562);
  g.lineWidth = 0.0013;
  g.lineCap = 'round';
  g.strokeStyle = rgba(mix(skin, '#8a3f48', 0.55), 0.9);
  g.stroke();

  for (const s of [-1, 1]) {
    const e = drawEye(g, look, s, s * ex, ey, closed, pal);
    drawBrow(g, look, s, s * ex, ey, pal, e);
  }
  drawMouth(g, look, pal);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
