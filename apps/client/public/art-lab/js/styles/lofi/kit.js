// Lo-fi kit: low-poly boxes and prisms, tiny hand-drawn pixel textures with
// nearest filtering, flat lambert light, and vertices snapped to the low-res
// pixel grid so geometry shimmers slightly as the camera moves.
import * as THREE from 'three';

/** Half the low-res frame size; the stage keeps it current. */
export const SNAP = { value: new THREE.Vector2(224, 140) };

function snapify(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSnap = SNAP;
    sh.vertexShader = 'uniform vec2 uSnap;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n  if (gl_Position.w > 0.0) { gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + 0.5) / uSnap * gl_Position.w; }',
    );
  };
  m.customProgramCacheKey = () => 'lofi-snap';
  return m;
}

/** Lit, flat-shaded surface. */
export function mat(o = {}) {
  return snapify(new THREE.MeshLambertMaterial({
    color: o.color ?? 0xffffff,
    map: o.map ?? null,
    flatShading: true,
    alphaTest: o.alphaTest ?? 0,
    side: o.side ?? THREE.FrontSide,
    emissive: o.emissive ?? 0x000000,
    emissiveMap: o.emissiveMap ?? null,
    emissiveIntensity: o.emissiveIntensity ?? 1,
  }));
}

/** Unlit surface: signs, screens, bulbs, glows. */
export function unlit(o = {}) {
  return snapify(new THREE.MeshBasicMaterial({
    color: o.color ?? 0xffffff,
    map: o.map ?? null,
    alphaTest: o.alphaTest ?? 0,
    transparent: !!o.additive || !!o.transparent,
    opacity: o.opacity ?? 1,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !o.additive && !o.transparent,
    side: o.side ?? THREE.FrontSide,
    fog: o.fog ?? true,
  }));
}

export const css = (c) => '#' + new THREE.Color(c).getHexString();
export function shade(c, k) {
  const col = new THREE.Color(c);
  const hsl = {};
  col.getHSL(hsl);
  col.setHSL(hsl.h, hsl.s, Math.min(0.96, Math.max(0.02, hsl.l * k + (k > 1 ? (k - 1) * 0.12 : 0))));
  return '#' + col.getHexString();
}

/** A tiny canvas as a nearest-filtered colour texture. */
export function pix(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  if (o.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(o.repeat[0], o.repeat[1]);
  }
  t.userData.aspect = w / h;
  return t;
}

export const px = (g, x, y, c, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

/** Hard-edged pixel text (alpha thresholded) on an optional backing colour. */
export function pixText(text, o = {}) {
  const size = o.size || 12;
  const font = `${o.bold ? '700 ' : ''}${size}px ${o.family || '"Galmuri11"'}`;
  const lines = String(text).split('\n');
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const pad = o.pad ?? 2;
  const lh = Math.round(size * (o.lineHeight || 1.25));
  const w = o.w || Math.ceil(Math.max(...lines.map((l) => probe.measureText(l).width))) + pad * 2;
  const h = o.h || lh * lines.length + pad * 2;
  return pix(w, h, (g) => {
    g.font = font;
    g.textBaseline = 'top';
    g.textAlign = 'center';
    g.fillStyle = o.color || '#fff';
    lines.forEach((l, i) => g.fillText(l, Math.round(w / 2), pad + i * lh + (o.dy || 0)));
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const col = new THREE.Color(o.color || '#fff');
    for (let i = 0; i < d.length; i += 4) {
      const on = d[i + 3] > 110;
      d[i] = Math.round(col.r * 255);
      d[i + 1] = Math.round(col.g * 255);
      d[i + 2] = Math.round(col.b * 255);
      d[i + 3] = on ? 255 : 0;
    }
    g.putImageData(img, 0, 0);
    if (o.bg) {
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = o.bg;
      g.fillRect(0, 0, w, h);
      if (o.border) {
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = o.border;
        g.lineWidth = 1;
        g.strokeRect(0.5, 0.5, w - 1, h - 1);
      }
    }
  });
}

// ── Geometry ────────────────────────────────────────────────
export function M(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
/** Box whose top and bottom rectangles differ: the basic lo-fi limb. */
export function tbox(wt, dt, wb, db, h) {
  const g = new THREE.BoxGeometry(1, h, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setX(i, p.getX(i) * (top ? wt : wb));
    p.setZ(i, p.getZ(i) * (top ? dt : db));
  }
  g.computeVertexNormals();
  return g;
}
export const cyl = (rt, rb, h, seg = 6, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
/** Scale a geometry's UVs so a tiling texture keeps its texel size. */
export function uv(geo, sx, sy) {
  const a = geo.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * sx, a.getY(i) * sy);
  return geo;
}
/** A flat card. */
export function card(tex, h, o = {}) {
  const w = o.w || h * (tex.userData.aspect || 1);
  const m = M(new THREE.PlaneGeometry(w, h), (o.lit ? mat : unlit)({ map: tex, alphaTest: o.alphaTest ?? 0.5, color: o.color, side: o.side, fog: o.fog }));
  return m;
}

// ── Pixel textures ──────────────────────────────────────────
const R = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

export function solid(c) {
  return pix(2, 2, (g) => px(g, 0, 0, css(c), 2, 2));
}
export function denim(c) {
  const r = R(3);
  return pix(16, 16, (g) => {
    px(g, 0, 0, css(c), 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if ((x + y) % 4 === 0) px(g, x, y, shade(c, 1.22));
      else if ((x - y + 16) % 5 === 0 && r() < 0.6) px(g, x, y, shade(c, 0.8));
    }
  }, { repeat: [1, 1] });
}
export function leather(c) {
  const r = R(8);
  return pix(16, 16, (g) => {
    px(g, 0, 0, css(c), 16, 16);
    for (let i = 0; i < 20; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), shade(c, 0.7));
    for (let i = 0; i < 4; i++) px(g, 4 + i, 8 - i, shade(c, 2.3));
    px(g, 11, 12, shade(c, 1.8), 2, 1);
  });
}
export function knit(c) {
  return pix(8, 8, (g) => {
    px(g, 0, 0, css(c), 8, 8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if ((x + (y >> 1) * 2) % 4 === 0) px(g, x, y, shade(c, 0.82));
      else if ((x + (y >> 1) * 2) % 4 === 2 && y % 2 === 0) px(g, x, y, shade(c, 1.18));
    }
  }, { repeat: [2, 2] });
}
export function plain(c) {
  const r = R(5);
  return pix(8, 8, (g) => {
    px(g, 0, 0, css(c), 8, 8);
    for (let i = 0; i < 7; i++) px(g, Math.floor(r() * 8), Math.floor(r() * 8), shade(c, r() < 0.5 ? 0.88 : 1.12));
  });
}
export function hairTex(c) {
  // Mostly flat, with a few strand lines and a broken highlight band tinted cool.
  const hi = '#' + new THREE.Color(c).lerp(new THREE.Color('#9a8cff'), 0.28).offsetHSL(0, 0, 0.16).getHexString();
  return pix(16, 16, (g) => {
    px(g, 0, 0, css(c), 16, 16);
    for (const x of [2, 7, 11, 14]) px(g, x, 0, shade(c, 0.72), 1, 16);
    for (const [x, y, w] of [[0, 4, 2], [3, 5, 3], [8, 4, 2], [12, 5, 2]]) px(g, x, y, hi, w, 1);
    px(g, 4, 6, hi, 1, 1);
    px(g, 13, 6, hi, 1, 1);
  });
}
export function brick(c = '#8a3f3a', mortar = '#3a2330') {
  const r = R(17);
  return pix(32, 32, (g) => {
    px(g, 0, 0, mortar, 32, 32);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) {
      const x = i * 8 + (j % 2 ? 4 : 0);
      px(g, x, j * 4, shade(c, 0.8 + r() * 0.45), 7, 3);
      if (r() < 0.3) px(g, x + 1, j * 4, shade(c, 1.5), 3, 1);
    }
  }, { repeat: [1, 1] });
}
export function asphalt() {
  const r = R(23);
  return pix(32, 32, (g) => {
    px(g, 0, 0, '#23263f', 32, 32);
    for (let i = 0; i < 180; i++) px(g, Math.floor(r() * 32), Math.floor(r() * 32), ['#2c3052', '#1b1d33', '#343a63', '#1f2238'][Math.floor(r() * 4)]);
    for (let i = 0; i < 10; i++) px(g, Math.floor(r() * 30), Math.floor(r() * 32), '#3b4274', 2, 1);
  }, { repeat: [1, 1] });
}
export function woodFloor() {
  const r = R(31);
  return pix(32, 32, (g) => {
    px(g, 0, 0, '#b07a45', 32, 32);
    for (let j = 0; j < 8; j++) {
      const tone = ['#b88248', '#a97340', '#c08a50', '#b07a45'][j % 4];
      px(g, 0, j * 4, tone, 32, 3);
      px(g, 0, j * 4 + 3, '#7a4f2c', 32, 1);
      const cut = Math.floor(r() * 32);
      px(g, cut, j * 4, '#7a4f2c', 1, 3);
      for (let i = 0; i < 4; i++) px(g, Math.floor(r() * 32), j * 4 + Math.floor(r() * 3), '#d09a5c');
    }
  }, { repeat: [1, 1] });
}
export function tarp(c = '#e8622c') {
  return pix(16, 16, (g) => {
    px(g, 0, 0, css(c), 16, 16);
    px(g, 0, 0, shade(c, 0.78), 3, 16);
    px(g, 8, 0, shade(c, 1.18), 2, 16);
    for (let y = 0; y < 16; y += 4) px(g, 5, y, shade(c, 0.9), 1, 2);
  }, { repeat: [1, 1] });
}
export function steel() {
  return pix(16, 16, (g) => {
    px(g, 0, 0, '#8d98ab', 16, 16);
    px(g, 0, 0, '#c9d2e0', 16, 2);
    px(g, 0, 14, '#5a6276', 16, 2);
    for (let x = 1; x < 16; x += 4) px(g, x, 5, '#a9b3c4', 1, 6);
  }, { repeat: [1, 1] });
}
export function wallTex(base, trim) {
  const r = R(41);
  return pix(32, 32, (g) => {
    px(g, 0, 0, base, 32, 32);
    for (let i = 0; i < 60; i++) px(g, Math.floor(r() * 32), Math.floor(r() * 26), shade(base, r() < 0.5 ? 0.93 : 1.06));
    px(g, 0, 27, trim, 32, 5);
    px(g, 0, 27, shade(trim, 1.4), 32, 1);
  });
}
export function grille() {
  return pix(16, 16, (g) => {
    px(g, 0, 0, '#17171d', 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % 2 === 0) px(g, x, y, '#2b2b36');
    const ring = (cx, cy, rr, c) => {
      for (let a = 0; a < 40; a++) px(g, Math.round(cx + Math.cos(a * 0.157) * rr), Math.round(cy + Math.sin(a * 0.157) * rr), c);
    };
    ring(7.5, 4, 2, '#6b6b80');
    ring(7.5, 10.5, 4, '#6b6b80');
    px(g, 7, 10, '#9a9ab0', 2, 2);
    px(g, 7, 4, '#9a9ab0', 1, 1);
  });
}
export function glowTex() {
  return pix(32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  });
}
/** Vertical neon smear for a wet street. */
export function streakTex() {
  const r = R(51);
  return pix(8, 32, (g) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 8; x++) {
      const a = (1 - y / 32) * (1 - Math.abs(x - 3.5) / 5) * (0.55 + r() * 0.45);
      if (a > 0.08) px(g, x, y, `rgba(255,255,255,${a.toFixed(2)})`);
    }
  });
}
export function glow(tex, color, size, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity, fog: false }));
  s.scale.set(size, size, 1);
  return s;
}
export function blob(r = 0.34) {
  const t = pix(16, 16, (g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5) / 8;
      if (d < 0.62 || (d < 0.95 && (x + y) % 2 === 0)) px(g, x, y, '#000');
    }
  });
  const m = M(new THREE.CircleGeometry(r, 10), unlit({ map: t, transparent: true, opacity: 0.5 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  m.renderOrder = 1;
  return m;
}
