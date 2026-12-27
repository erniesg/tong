// Paper sets: each location is a pop-up spread. The book lies open on the
// cutting mat, its back page upright as sky or wall, and the scene stands up
// from the flat page in parallel planes held by folded tabs and struts.
import * as THREE from 'three';
import { canvasTex, textTex, rng } from '../../shared/util.js';
import { cut, paper, P, spline, smoothLine, circle, ellipse, rrect, ringShape, sliver, wire, printed, shade } from './kit.js';
import { buildDoll } from './doll.js';

const W = 6.8; // page width
const D = 3.8; // flat page depth
const H = 4.0; // upright page height
const ZB = -D / 2; // the fold

function deskMat(scene) {
  const tex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2f5d4f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(214,236,222,0.16)';
    g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo((i * w) / 4, 0);
      g.lineTo((i * w) / 4, h);
      g.moveTo(0, (i * h) / 4);
      g.lineTo(w, (i * h) / 4);
      g.stroke();
    }
    g.strokeStyle = 'rgba(214,236,222,0.4)';
    g.lineWidth = 2.5;
    g.strokeRect(0, 0, w, h);
  }, { repeat: [40, 40] });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.2;
  m.receiveShadow = true;
  scene.add(m);
}

/** The open book: flat page, upright page, page blocks and cloth covers. Returns the upright page group. */
function book(scene, floorTex, backColor, cover = '#27315f') {
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const pageEdge = paper('#efe6d2');
  const cloth = paper(cover);
  const top = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 });
  const floor = box(W, 0.02, D, [pageEdge, pageEdge, top, pageEdge, pageEdge, pageEdge], 0, -0.01, 0);
  scene.add(floor);
  scene.add(box(W - 0.04, 0.11, D - 0.02, pageEdge, 0, -0.075, 0));
  scene.add(box(W + 0.18, 0.05, D + 0.14, cloth, 0, -0.155, 0.02));

  const back = new THREE.Group();
  back.position.set(0, 0, ZB);
  back.rotation.x = -0.07;
  back.add(box(W, H, 0.02, paper(backColor), 0, H / 2, -0.01));
  back.add(box(W - 0.04, H - 0.02, 0.11, pageEdge, 0, H / 2, -0.075));
  back.add(box(W + 0.18, H + 0.1, 0.05, cloth, 0, H / 2 + 0.02, -0.155));
  scene.add(back);
  // the gutter where the two pages meet
  scene.add(box(W, 0.012, 0.05, paper(shade(backColor, 0.8)), 0, 0.006, ZB + 0.03));
  return back;
}

function stripeTex(a, b, n = 9) {
  return canvasTex(256, 32, (g, w, h) => {
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    for (let i = 0; i < n; i++) g.fillRect(((i + 0.5) * w) / n - 3, 0, 6, h);
  });
}

/** Text printed on paper. */
function label(text, font, color, h, o = {}) {
  return printed(textTex(text, { font, color, pad: 6, lineHeight: o.lineHeight }), h, o);
}

export function buildStreet(scene, look, PAL) {
  scene.background = new THREE.Color('#10142b');
  scene.add(new THREE.HemisphereLight(0xa6b2ff, 0x2e2848, 1.3));
  const moon = new THREE.DirectionalLight(0xb9c6ff, 1.15);
  moon.position.set(-4.2, 6.2, 6.5);
  moon.target.position.set(0, 1.2, -0.4);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -4.6, right: 4.6, top: 4.2, bottom: -3.4, near: 0.5, far: 30 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.004;
  scene.add(moon, moon.target);
  deskMat(scene);

  const r = rng(17);
  const asphalt = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#2b2d49';
    g.fillRect(0, 0, w, h);
    const n = 8;
    for (let j = 0; j < n; j++) for (let i = 0; i < n * 2; i++) {
      const t = 0.9 + r() * 0.22;
      g.fillStyle = `rgb(${Math.round(52 * t)},${Math.round(54 * t)},${Math.round(84 * t)})`;
      g.fillRect((i * w) / (n * 2) + 2 + (j % 2 ? w / (n * 4) : 0), (j * h) / n + 2, w / (n * 2) - 4, h / n - 4);
    }
  });
  const back = book(scene, asphalt, '#1c2452');
  const set = new THREE.Group();
  scene.add(set);
  const up = (m, z) => {
    m.position.z += z;
    set.add(m);
    return m;
  };
  const tab = (x, z, w = 0.3) => {
    const t = cut(rrect(w, 0.16, 0.012), '#3a3d60', { t: 0.004 });
    t.rotation.x = -Math.PI / 2;
    t.position.set(x, 0.002, z + 0.09);
    set.add(t);
  };
  const strut = (x, y, z0, z1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, Math.abs(z1 - z0)), paper('#3a3d60'));
    m.position.set(x, y, (z0 + z1) / 2);
    m.castShadow = true;
    set.add(m);
  };

  // ── upright page: sky, far skyline, stars, moon ─────────────
  const sky = [[-W / 2, 0]];
  const hs = [0.7, 1.0, 0.82, 1.25, 0.9, 1.1, 0.75, 1.35, 1.0, 0.8, 1.15, 0.9, 1.3, 0.85];
  const bw = W / hs.length;
  hs.forEach((h, i) => sky.push([-W / 2 + i * bw, h], [-W / 2 + (i + 1) * bw, h]));
  sky.push([W / 2, 0]);
  back.add(cut(P(sky), '#283068', { z: 0.004, t: 0.004, cast: false }));
  // Namsan and its tower
  back.add(cut(spline([[0.9, 1.0], [1.5, 1.5], [2.1, 1.72], [2.7, 1.5], [3.3, 1.0]], 40, 0.4), '#232b5e', { z: 0.01, t: 0.004 }));
  back.add(cut(P([[2.08, 1.7], [2.12, 1.7], [2.115, 2.15], [2.14, 2.15], [2.14, 2.2], [2.105, 2.2], [2.102, 2.42], [2.098, 2.42], [2.095, 2.2], [2.06, 2.2], [2.06, 2.15], [2.085, 2.15]]), '#232b5e', { z: 0.01, t: 0.004 }));
  for (let i = 0; i < 46; i++) {
    const x = -W / 2 + 0.2 + r() * (W - 0.4);
    const y = 1.7 + r() * 2.15;
    back.add(cut(circle(0.01 + r() * 0.017, x, y, 8), '#fff6d2', { z: 0.004, t: 0.002, emissive: '#fff0bf', emissiveIntensity: 0.9, cast: false }));
  }
  back.add(cut(circle(0.44, -1.15, 3.32, 48), '#f7e9b6', { z: 0.1, emissive: '#f0d98a', emissiveIntensity: 0.55, cast: true }));
  back.add(cut(circle(0.05, -1.3, 3.47, 12), '#e6d294', { z: 0.11, t: 0.002, cast: false }), cut(circle(0.08, -1.02, 3.2, 14), '#e6d294', { z: 0.11, t: 0.002, cast: false }));
  const cloud = (x, y, s, c) => cut(spline([[-0.36 * s, 0], [-0.3 * s, 0.1 * s], [-0.12 * s, 0.11 * s], [0, 0.19 * s], [0.16 * s, 0.12 * s], [0.34 * s, 0.09 * s], [0.38 * s, 0]], 48, 0.4), c, { z: 0.06, x, y });
  back.add(cloud(0.5, 3.45, 1.2, '#39447f'), cloud(2.3, 3.0, 1.0, '#313b75'), cloud(-2.8, 3.5, 0.8, '#313b75'));

  // ── two rows of buildings with vellum windows ───────────────
  const building = (x, w, h, col, z) => {
    up(cut(P([[x - w / 2, 0], [x + w / 2, 0], [x + w / 2, h], [x - w / 2, h]]), col), z);
    up(cut(rrect(w + 0.07, 0.05, 0.01, x, h + 0.02), shade(col, 1.3), { t: 0.006 }), z + 0.003);
    const cols = Math.max(1, Math.floor((w - 0.14) / 0.27));
    const rows = Math.floor((h - 0.45) / 0.36);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const wx = x - ((cols - 1) * 0.27) / 2 + i * 0.27;
      const wy = h - 0.28 - j * 0.36;
      const lit = r() < 0.52;
      up(cut(rrect(0.15, 0.2, 0.012, wx, wy), lit ? '#ffd78c' : shade(col, 0.72), lit ? { t: 0.002, emissive: r() < 0.3 ? '#ffd9a0' : '#ffb347', emissiveIntensity: 1.0, cast: false } : { t: 0.002, cast: false }), z + 0.0095);
    }
  };
  const rowA = [[-2.95, 0.8, 2.5, '#2b2f66'], [-2.1, 0.75, 3.05, '#34306b'], [-1.25, 0.85, 2.3, '#27345f'], [-0.3, 0.9, 2.95, '#2f2c63'], [0.7, 0.95, 2.45, '#2a3567'], [1.65, 0.8, 3.15, '#352f6a'], [2.5, 0.8, 2.6, '#29325f'], [3.1, 0.5, 2.2, '#2f2c63']];
  for (const [x, w, h, c] of rowA) building(x, w, h, c, -1.45);
  // rooftop water tanks and aerials
  up(cut(rrect(0.3, 0.2, 0.03, -2.1, 3.18), '#474b86'), -1.45);
  up(cut(sliver([[1.5, 3.17], [1.5, 3.6]], 0.016), '#474b86', { t: 0.004 }), -1.45);
  up(cut(sliver([[1.38, 3.47], [1.62, 3.47]], 0.014), '#474b86', { t: 0.004 }), -1.45);
  const rowB = [[-2.75, 1.2, 1.85, '#4b3b72'], [-1.5, 1.1, 1.5, '#3e4a7d'], [1.95, 1.2, 1.6, '#4d3f78'], [2.95, 0.8, 2.1, '#3b4879']];
  for (const [x, w, h, c] of rowB) building(x, w, h, c, -0.98);
  for (const x of [-3.0, -1.6, 0.3, 1.9, 3.0]) {
    tab(x, -1.45, 0.34);
    strut(x, 2.0, ZB, -1.45);
  }
  for (const x of [-2.75, -1.5, 1.95, 2.95]) {
    tab(x, -0.98, 0.34);
    strut(x + 0.3, 1.3, -1.45, -0.98);
  }
  // shop signs
  const sign = (text, x, y, w, h, col, tcol, glow, z = -0.96) => {
    up(cut(rrect(w, h, 0.02, x, y), col, glow ? { emissive: glow, emissiveIntensity: 0.55 } : {}), z);
    const lines = text.split('\n').length;
    const t = label(text, '400 96px "Black Han Sans"', tcol, (h * 0.78) / 1, glow ? { emissive: tcol, emissiveIntensity: 0.9, lineHeight: 1.05 } : { lineHeight: 1.05 });
    const sc = Math.min((w * 0.84) / (t.geometry.parameters.width), (h * 0.84) / t.geometry.parameters.height);
    t.scale.setScalar(sc);
    t.position.set(x, y, z + 0.012);
    set.add(t);
    void lines;
  };
  sign('노\n래\n방', -3.12, 1.25, 0.3, 0.92, '#3a1e4d', '#ff7ab8', '#ff3f95');
  sign('치킨', -2.6, 2.02, 0.62, 0.3, '#f5efe2', '#d9582f', null);
  sign('PC방', 2.62, 1.85, 0.7, 0.3, '#22222a', '#8fe0c0', '#2fae8a');
  sign('약', 3.06, 1.2, 0.3, 0.3, '#f5efe2', '#3f8f6a', null);
  // utility pole and drooping lines
  up(cut(rrect(0.07, 3.3, 0.01, -2.02, 1.65), '#191b2e'), -0.9);
  up(cut(rrect(0.6, 0.05, 0.01, -2.02, 3.05), '#191b2e'), -0.895);
  up(cut(rrect(0.4, 0.05, 0.01, -2.02, 2.8), '#191b2e'), -0.895);
  for (const [y0, y1, sag] of [[3.05, 2.6, 0.3], [2.8, 2.4, 0.26]]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      pts.push([-2.02 + k * 5.4, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * sag, -0.88]);
    }
    set.add(wire(pts, 0.005, '#191b2e'));
  }
  tab(-2.02, -0.9, 0.2);

  // ── the tent: a folded card box ─────────────────────────────
  const TX = 0.1;
  const TWd = 3.8;
  const zBack = -0.66;
  const zFront = 0.14;
  const tarp = stripeTex('#e9783c', '#f6d9a8', 9);
  const tarpM = new THREE.MeshStandardMaterial({ map: tarp, roughness: 1 });
  const plate = (w, len, y, z, rx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, len), tarpM);
    m.position.set(TX, y, z);
    m.rotation.x = rx;
    m.castShadow = true;
    m.receiveShadow = true;
    set.add(m);
  };
  // back tarp
  const bt = new THREE.Mesh(new THREE.BoxGeometry(TWd - 0.3, 2.3, 0.012), tarpM);
  bt.position.set(TX, 1.15, zBack);
  bt.castShadow = true;
  bt.receiveShadow = true;
  set.add(bt);
  // folded roof: front slope up to a ridge, back slope down to the tarp
  const ridge = [2.9, -0.2];
  const eave = [2.4, 0.36];
  const rear = [2.3, zBack];
  plate(TWd + 0.2, Math.hypot(ridge[0] - eave[0], ridge[1] - eave[1]), (ridge[0] + eave[0]) / 2, (ridge[1] + eave[1]) / 2, Math.atan2(ridge[0] - eave[0], eave[1] - ridge[1]));
  plate(TWd + 0.2, Math.hypot(ridge[0] - rear[0], ridge[1] - rear[1]), (ridge[0] + rear[0]) / 2, (ridge[1] + rear[1]) / 2, Math.PI - Math.atan2(ridge[0] - rear[0], ridge[1] - rear[1]));
  // front frame: poles and a scalloped valance with the sign
  for (const s of [-1, 1]) {
    up(cut(rrect(0.07, 2.42, 0.01, TX + s * (TWd / 2 - 0.02), 1.21), '#9aa6b8'), zFront);
    tab(TX + s * (TWd / 2 - 0.02), zFront, 0.2);
    tab(TX + s * (TWd / 2 - 0.3), zBack, 0.3);
  }
  const val = new THREE.Shape();
  const vx0 = TX - TWd / 2 - 0.06;
  const vx1 = TX + TWd / 2 + 0.06;
  const n = 13;
  const sw = (vx1 - vx0) / n;
  val.moveTo(vx0, 2.45);
  val.lineTo(vx1, 2.45);
  val.lineTo(vx1, 2.1);
  for (let i = n - 1; i >= 0; i--) val.absarc(vx0 + (i + 0.5) * sw, 2.1, sw / 2, 0, Math.PI, true);
  val.lineTo(vx0, 2.45);
  up(cut(val, '#c8431f', { seg: 10 }), zFront + 0.012);
  const sg = label('포 장 마 차', '400 120px "Black Han Sans"', '#fff3df', 0.24, { emissive: '#fff3df', emissiveIntensity: 0.75 });
  sg.position.set(TX, 2.275, zFront + 0.024);
  set.add(sg);

  // counter: a front panel, a top, and food standing along it
  const CZ = -0.3;
  const CT = 0.78;
  const cx0 = TX - 1.45;
  const cx1 = TX + 1.45;
  up(cut(P([[cx0, 0], [cx1, 0], [cx1, CT], [cx0, CT]]), '#a9b6c6'), CZ);
  up(cut(rrect(cx1 - cx0 + 0.1, 0.07, 0.015, TX, CT), '#d2dbe6'), CZ + 0.012);
  for (let i = 0; i < 4; i++) up(cut(rrect(0.012, 0.56, 0.004, cx0 + 0.36 + i * 0.73, 0.36), '#8794a6', { t: 0.002, cast: false }), CZ + 0.0095);
  up(cut(rrect(cx1 - cx0, 0.1, 0.01, TX, 0.06), '#8794a6', { t: 0.004 }), CZ + 0.0095);
  const topM = new THREE.Mesh(new THREE.BoxGeometry(cx1 - cx0 + 0.1, 0.01, 0.34), paper('#c3cedb'));
  topM.position.set(TX, CT + 0.03, CZ - 0.17);
  topM.castShadow = true;
  topM.receiveShadow = true;
  set.add(topM);
  tab(cx0 + 0.3, CZ, 0.3);
  tab(cx1 - 0.3, CZ, 0.3);
  const FY = CT + 0.035;
  const FZ = CZ - 0.12;
  // 떡볶이 tray
  const tx = TX - 0.98;
  up(cut(P([[tx - 0.36, FY], [tx + 0.36, FY], [tx + 0.32, FY + 0.09], [tx - 0.32, FY + 0.09]]), '#7c8798'), FZ);
  up(cut(spline([[tx - 0.3, FY + 0.08], [tx - 0.22, FY + 0.17], [tx - 0.05, FY + 0.2], [tx + 0.12, FY + 0.18], [tx + 0.27, FY + 0.15], [tx + 0.3, FY + 0.08]], 40, 0.4), '#d43b1e'), FZ - 0.012);
  const tr = rng(5);
  for (let i = 0; i < 7; i++) {
    const m = cut(rrect(0.1, 0.036, 0.018), '#f8ead2', { t: 0.004, rz: (tr() - 0.5) * 1.2 });
    m.position.set(tx - 0.2 + i * 0.07 + tr() * 0.02, FY + 0.11 + tr() * 0.05, FZ - 0.002);
    set.add(m);
  }
  for (let i = 0; i < 5; i++) up(cut(circle(0.013, tx - 0.18 + i * 0.09, FY + 0.165 - (i % 2) * 0.03, 8), '#6fae4e', { t: 0.002, cast: false }), FZ + 0.003);
  // 오뎅 pot and skewers
  const px = TX - 0.12;
  const skewer = (x, y, rz, z) => {
    const g = new THREE.Group();
    g.add(cut(rrect(0.012, 0.5, 0.004, 0, 0.2), '#d8b47c', { t: 0.004 }));
    g.add(cut(sliver([[0, 0.08], [0.05, 0.13], [-0.05, 0.19], [0.05, 0.25], [-0.05, 0.31], [0, 0.37]], 0.05), '#e9c58c', { z: 0.004, t: 0.005 }));
    g.position.set(x, y, z);
    g.rotation.z = rz;
    set.add(g);
    return g;
  };
  for (let i = 0; i < 5; i++) skewer(px - 0.2 + i * 0.1, FY + 0.12, 0.35 - i * 0.17, FZ - 0.016 - (i % 2) * 0.006);
  up(cut(P([[px - 0.33, FY], [px + 0.33, FY], [px + 0.33, FY + 0.22], [px - 0.33, FY + 0.22]]), '#8a95a6'), FZ);
  up(cut(rrect(0.72, 0.035, 0.012, px, FY + 0.22), '#aab5c4', { t: 0.004 }), FZ + 0.0095);
  // soju, cups, kettle
  const bottle = (x) => {
    const s = new THREE.Shape();
    s.moveTo(x - 0.045, FY);
    s.lineTo(x + 0.045, FY);
    s.lineTo(x + 0.045, FY + 0.19);
    s.quadraticCurveTo(x + 0.04, FY + 0.24, x + 0.018, FY + 0.26);
    s.lineTo(x + 0.018, FY + 0.33);
    s.lineTo(x - 0.018, FY + 0.33);
    s.lineTo(x - 0.018, FY + 0.26);
    s.quadraticCurveTo(x - 0.04, FY + 0.24, x - 0.045, FY + 0.19);
    up(cut(s, '#3f9b5e'), FZ);
    up(cut(rrect(0.08, 0.075, 0.006, x, FY + 0.1), '#f5efe2', { t: 0.003, cast: false }), FZ + 0.0095);
    up(cut(rrect(0.044, 0.028, 0.004, x, FY + 0.335), '#dfe3e8', { foil: 1, t: 0.003, cast: false }), FZ + 0.0095);
  };
  bottle(TX + 0.5);
  bottle(TX + 0.63);
  for (let i = 0; i < 3; i++) up(cut(P([[TX + 1.02 - 0.05, FY + i * 0.035], [TX + 1.02 + 0.05, FY + i * 0.035], [TX + 1.02 + 0.06, FY + 0.09 + i * 0.035], [TX + 1.02 - 0.06, FY + 0.09 + i * 0.035]]), i % 2 ? '#f5efe2' : '#e7dfcd', { t: 0.004 }), FZ + i * 0.004);
  up(cut(spline([[TX + 1.16, FY], [TX + 1.13, FY + 0.12], [TX + 1.2, FY + 0.2], [TX + 1.3, FY + 0.2], [TX + 1.37, FY + 0.12], [TX + 1.34, FY]], 36, 0.4), '#e3b24a'), FZ);
  up(cut(sliver(smoothLine([[TX + 1.36, FY + 0.1], [TX + 1.43, FY + 0.13], [TX + 1.46, FY + 0.2]], 8), 0.03), '#e3b24a', { t: 0.006 }), FZ - 0.008);
  up(cut(circle(0.02, TX + 1.25, FY + 0.215, 12), '#22222a', { t: 0.006 }), FZ + 0.004);
  // paper steam
  const steams = [];
  const steam = (x, y, z, s = 1) => {
    const m = cut(sliver(smoothLine([[0, 0], [0.05 * s, 0.09], [-0.04 * s, 0.2], [0.04 * s, 0.31], [0, 0.4]], 18), (t) => 0.006 + 0.034 * Math.sin(Math.PI * t)), '#ffffff', { opacity: 0.55, t: 0.003 });
    const mat = m.material[0].clone();
    m.material = [mat, mat];
    m.position.set(x, y, z);
    set.add(m);
    steams.push({ m, mat, y, x, ph: steams.length * 1.7 });
  };
  steam(tx - 0.1, FY + 0.22, FZ - 0.03);
  steam(tx + 0.14, FY + 0.2, FZ - 0.035, -1);
  steam(px - 0.05, FY + 0.5, FZ - 0.04);
  steam(px + 0.17, FY + 0.46, FZ - 0.045, -1);

  // stools
  const stool = (x, col, z) => {
    up(cut(P([[x - 0.17, 0], [x + 0.17, 0], [x + 0.135, 0.4], [x - 0.135, 0.4]]), col), z);
    up(cut(rrect(0.3, 0.06, 0.02, x, 0.41), shade(col, 1.25), { t: 0.006 }), z + 0.0095);
    for (const s of [-1, 1]) up(cut(sliver([[x + s * 0.08, 0.34], [x + s * 0.1, 0.03]], 0.008), shade(col, 0.78), { t: 0.002, cast: false }), z + 0.0095);
  };
  stool(TX - 1.5, '#34508f', -0.07);
  stool(TX - 0.72, '#d9582f', -0.07);
  stool(TX + 0.42, '#d9582f', -0.07);
  stool(TX + 1.22, '#34508f', -0.02);

  // people
  const vendor = buildDoll({ skin: 2, hair: 'buns', bangs: 'curtain', hairColor: 1, eyeShape: 'droopy', eyeSize: 0.95, eyelid: 'mono', eyeColor: 2, liner: false, mouth: 'smile', blush: true, top: 'cardigan', topColor: 4, bottom: 'wide', bottomColor: 1, shoes: 'sneakers', shoeColor: 0, glasses: 'round', hat: 'none', earring: 'none', necklace: false }, PAL);
  vendor.setPose('serve');
  vendor.group.position.set(TX + 0.78, 0, -0.55);
  set.add(vendor.group);
  const haeun = buildDoll(look, PAL);
  haeun.setPose('skewer');
  const sk = new THREE.Group();
  sk.add(cut(rrect(0.012, 0.42, 0.004, 0, 0.13), '#d8b47c', { t: 0.004 }));
  sk.add(cut(sliver([[0, 0.1], [0.045, 0.14], [-0.045, 0.19], [0.045, 0.24], [-0.045, 0.29], [0, 0.33]], 0.046), '#e9c58c', { z: 0.004, t: 0.005 }));
  sk.rotation.z = -2.5;
  haeun.hold(sk);
  haeun.group.position.set(TX - 0.72, 0, 0.0);
  set.add(haeun.group);
  tab(TX - 0.72, 0.0, 0.34);

  // bulbs on a thread
  const bulbs = [];
  const tp = [];
  for (let i = 0; i <= 14; i++) {
    const k = i / 14;
    tp.push([TX - TWd / 2 + k * TWd, 2.06 - Math.sin(k * Math.PI) * 0.13, zFront + 0.05]);
  }
  set.add(wire(tp, 0.005, '#191b2e'));
  for (let i = 1; i < 14; i += 2) {
    const b = cut(circle(0.058, 0, 0, 20), '#fff0c9', { t: 0.004, emissive: '#ffc470', emissiveIntensity: 1.25, cast: false });
    b.position.set(tp[i][0], tp[i][1] - 0.075, zFront + 0.052);
    set.add(b);
    up(cut(rrect(0.036, 0.04, 0.006, tp[i][0], tp[i][1] - 0.02), '#191b2e', { t: 0.004 }), zFront + 0.05);
    bulbs.push(b);
  }
  const warm = new THREE.PointLight(0xffb060, 5.2, 7, 1.8);
  warm.position.set(TX - 0.2, 1.9, -0.05);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1024, 1024);
  warm.shadow.bias = -0.003;
  set.add(warm);
  const warm2 = new THREE.PointLight(0xffa550, 2.4, 5, 2);
  warm2.position.set(TX + 0.9, 1.5, 0.6);
  set.add(warm2);
  const face = new THREE.PointLight(0xffc98f, 3.4, 4.5, 2);
  face.position.set(TX - 1.3, 1.7, 1.1);
  set.add(face);
  const pink = new THREE.PointLight(0xff4f9e, 1.8, 3.2, 2);
  pink.position.set(-2.95, 1.3, -0.55);
  set.add(pink);

  // ── foreground ──────────────────────────────────────────────
  // lamp post with a vellum cone of light
  const LX = 2.95;
  up(cut(rrect(0.08, 3.3, 0.01, LX, 1.65), '#20223a'), 0.6);
  up(cut(sliver(smoothLine([[LX, 3.28], [LX - 0.2, 3.42], [LX - 0.5, 3.38]], 10), 0.06), '#20223a'), 0.6);
  up(cut(P([[LX - 0.66, 3.3], [LX - 0.36, 3.3], [LX - 0.4, 3.42], [LX - 0.62, 3.42]]), '#20223a'), 0.61);
  up(cut(rrect(0.24, 0.05, 0.02, LX - 0.51, 3.28), '#fff0c9', { t: 0.004, emissive: '#ffd690', emissiveIntensity: 1.4, cast: false }), 0.62);
  up(cut(P([[LX - 0.6, 3.25], [LX - 0.42, 3.25], [LX + 0.25, 0.0], [LX - 1.3, 0.0]]), '#ffe7a6', { opacity: 0.1, t: 0.002, emissive: '#ffd27a', emissiveIntensity: 0.5 }), 0.58);
  tab(LX, 0.6, 0.22);
  const lamp = new THREE.PointLight(0xffdd9a, 3.2, 5.5, 2);
  lamp.position.set(LX - 0.5, 2.6, 0.9);
  set.add(lamp);
  // A-board menu
  const MXb = -2.55;
  const board = new THREE.Group();
  board.add(cut(rrect(0.7, 0.98, 0.03, 0, 0.5), '#c9a878', { z: 0 }));
  board.add(cut(rrect(0.6, 0.84, 0.02, 0, 0.53), '#2a4f44', { z: 0.0095, t: 0.004 }));
  const menu = label('떡볶이 3,000\n오뎅 1,000\n순대 4,000', '400 64px "Nanum Pen Script"', '#fdf6e3', 0.6, { lineHeight: 1.2 });
  menu.position.set(0, 0.55, 0.016);
  board.add(menu);
  board.position.set(MXb, 0, 0.85);
  board.rotation.x = -0.14;
  set.add(board);
  const leg = cut(rrect(0.7, 0.98, 0.03, 0, 0.5), '#b8956a');
  leg.position.set(MXb, 0, 0.6);
  leg.rotation.x = 0.14;
  set.add(leg);
  tab(MXb, 0.86, 0.3);
  // crate and cat
  const CXc = 2.0;
  up(cut(rrect(0.56, 0.34, 0.02, CXc, 0.17), '#e3b24a'), 0.95);
  for (const y of [0.09, 0.17, 0.25]) up(cut(rrect(0.5, 0.012, 0.004, CXc, y), '#b98a2c', { t: 0.002, cast: false }), 0.9595);
  const cat = new THREE.Group();
  const cc = '#e39a4c';
  cat.add(cut(sliver(smoothLine([[0.08, 0.03], [0.2, 0.02], [0.26, 0.1], [0.22, 0.2]], 12), 0.04), cc, { z: -0.008 }));
  cat.add(cut(ellipse(0.11, 0.135, 0, 0.135, 32), cc));
  cat.add(cut(P([[-0.085, 0.3], [-0.075, 0.4], [-0.02, 0.345]]), cc, { z: 0.004 }), cut(P([[0.085, 0.3], [0.075, 0.4], [0.02, 0.345]]), cc, { z: 0.004 }));
  cat.add(cut(ellipse(0.09, 0.078, 0, 0.3, 28), cc, { z: 0.006 }));
  cat.add(cut(ellipse(0.045, 0.06, 0, 0.1, 20), '#f6e7cf', { z: 0.0095, t: 0.003, cast: false }));
  for (const s of [-1, 1]) cat.add(cut(ellipse(0.011, 0.014, s * 0.035, 0.31, 10), '#22222a', { z: 0.016, t: 0.002, cast: false }));
  cat.add(cut(P([[-0.01, 0.285], [0.01, 0.285], [0, 0.274]]), '#c4615c', { z: 0.016, t: 0.002, cast: false }));
  for (const y of [0.18, 0.22]) cat.add(cut(sliver([[-0.1, y], [-0.05, y - 0.015]], 0.012), '#c27a30', { z: 0.0095, t: 0.002, cast: false }), cut(sliver([[0.1, y], [0.05, y - 0.015]], 0.012), '#c27a30', { z: 0.0095, t: 0.002, cast: false }));
  cat.position.set(CXc + 0.05, 0.34, 0.97);
  set.add(cat);
  tab(CXc, 0.95, 0.3);
  // cone and a plant
  up(cut(P([[1.22, 0.04], [1.5, 0.04], [1.5, 0], [1.22, 0]]), '#e8622c'), 1.2);
  up(cut(P([[1.27, 0.04], [1.45, 0.04], [1.385, 0.46], [1.335, 0.46]]), '#e8622c'), 1.2);
  up(cut(P([[1.292, 0.2], [1.428, 0.2], [1.414, 0.29], [1.306, 0.29]]), '#f5efe2', { t: 0.003, cast: false }), 1.2095);
  up(cut(P([[-1.72, 0], [-1.42, 0], [-1.38, 0.3], [-1.76, 0.3]]), '#b8603a'), 1.05);
  for (const [a, l] of [[-0.7, 0.5], [-0.3, 0.62], [0.05, 0.7], [0.4, 0.6], [0.8, 0.48]]) {
    const m = cut(spline([[0, 0], [0.07, l * 0.4], [0.04, l * 0.85], [0, l], [-0.04, l * 0.85], [-0.07, l * 0.4]], 30, 0.4), a > 0.2 ? '#4f8a62' : '#6f9f86');
    m.position.set(-1.57, 0.28, 1.04 - Math.abs(a) * 0.01);
    m.rotation.z = -a;
    set.add(m);
  }
  // crosswalk painted on the page
  for (let i = 0; i < 6; i++) {
    const s = cut(rrect(0.5, 0.9, 0.01), '#e9e2d0', { t: 0.003 });
    s.rotation.x = -Math.PI / 2;
    s.position.set(-2.3 + i * 0.92, 0.001, 1.75);
    set.add(s);
  }

  return {
    tick(t) {
      haeun.tick(t);
      vendor.tick(t + 1.4);
      for (const s of steams) {
        const k = (t * 0.25 + s.ph) % 1;
        s.m.position.y = s.y + k * 0.22;
        s.m.position.x = s.x + Math.sin(t * 1.3 + s.ph) * 0.015;
        s.mat.opacity = 0.6 * Math.sin(Math.PI * k);
      }
      warm.intensity = 5.2 + Math.sin(t * 7) * 0.12;
      bulbs.forEach((b, i) => (b.rotation.z = Math.sin(t * 1.4 + i) * 0.12));
    },
  };
}

export function buildStudio(scene, look, PAL) {
  scene.background = new THREE.Color('#e9dcc2');
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6d2b8, 1.5));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.35);
  key.position.set(3.8, 6.0, 6.8);
  key.target.position.set(0, 1.2, -0.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.2, bottom: -3.4, near: 0.5, far: 30 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.004;
  scene.add(key, key.target);
  deskMat(scene);

  const r = rng(23);
  const planks = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d6a468';
    g.fillRect(0, 0, w, h);
    const rows = 10;
    for (let i = 0; i < rows; i++) {
      let x = -r() * 200;
      while (x < w) {
        const len = 150 + r() * 170;
        const t = 0.93 + r() * 0.14;
        g.fillStyle = `rgb(${Math.round(214 * t)},${Math.round(164 * t)},${Math.round(104 * t)})`;
        g.fillRect(x + 1.5, (i * h) / rows + 1.5, len - 3, h / rows - 3);
        x += len;
      }
    }
  });
  const wall = '#d5e2d1';
  const back = book(scene, planks, wall, '#8c4038');
  const set = new THREE.Group();
  scene.add(set);
  const up = (m, z) => {
    m.position.z += z;
    set.add(m);
    return m;
  };
  const tab = (x, z, w = 0.3) => {
    const t = cut(rrect(w, 0.16, 0.012), '#ecd9b4', { t: 0.004 });
    t.rotation.x = -Math.PI / 2;
    t.position.set(x, 0.002, z + 0.09);
    set.add(t);
  };
  const wood = '#b9824f';
  const char = '#26262c';

  // ── upright page: the mirror wall ───────────────────────────
  back.add(cut(rrect(W, 0.22, 0.004, 0, 0.11), '#f5efe2', { z: 0.003, t: 0.004 }));
  const MX = 0.08;
  const MW = 3.9;
  const MY = 1.32;
  const MH = 1.95;
  back.add(cut(rrect(MW + 0.14, MH + 0.14, 0.02, MX, MY), wood, { z: 0.004 }));
  back.add(cut(rrect(MW, MH, 0.01, MX, MY), '#dfeaee', { z: 0.014, t: 0.004 }));
  // a printed, pale reflection: her back, the window light, a few glints
  const refl = new THREE.Group();
  refl.add(cut(spline([[-0.2, -0.55], [-0.22, -0.2], [-0.2, 0.06], [-0.13, 0.19], [0, 0.216], [0.13, 0.19], [0.2, 0.06], [0.22, -0.2], [0.2, -0.55]], 60, 0.4), '#3b3a48', { opacity: 0.42, t: 0.002 }));
  refl.add(cut(P([[-0.19, -0.26], [0.19, -0.26], [0.17, -0.52], [-0.17, -0.52]]), '#3b3a48', { opacity: 0.3, t: 0.002, z: -0.001 }));
  refl.add(cut(P([[-0.15, -0.52], [0.15, -0.52], [0.13, -1.38], [0.02, -1.38], [0, -0.75], [-0.02, -1.38], [-0.13, -1.38]]), '#5a6f9a', { opacity: 0.34, t: 0.002, z: -0.001 }));
  refl.add(cut(sliver([[-0.19, -0.3], [-0.42, -0.02], [-0.5, 0.22]], 0.07), '#3b3a48', { opacity: 0.3, t: 0.002, z: -0.001 }));
  refl.add(cut(sliver([[0.19, -0.3], [0.36, -0.5], [0.24, -0.7]], 0.07), '#3b3a48', { opacity: 0.3, t: 0.002, z: -0.001 }));
  refl.scale.setScalar(0.9);
  refl.position.set(MX + 0.72, MY + 0.3, 0.02);
  back.add(refl);
  back.add(cut(P([[MX - 1.9, MY - 0.9], [MX - 1.0, MY - 0.9], [MX - 0.55, MY - 0.55], [MX - 1.45, MY - 0.55]]), '#fff6d6', { opacity: 0.4, t: 0.002, z: 0.019 }));
  for (const [x, w] of [[-1.25, 0.2], [-0.95, 0.07], [1.35, 0.14]]) back.add(cut(P([[MX + x, MY - MH / 2], [MX + x + w, MY - MH / 2], [MX + x + w + 0.7, MY + MH / 2], [MX + x + 0.7, MY + MH / 2]]), '#ffffff', { opacity: 0.22, t: 0.002, z: 0.0195 }));
  for (const k of [-1, 1]) back.add(cut(rrect(0.035, MH, 0.004, MX + (k * MW) / 6, MY), wood, { z: 0.02, t: 0.005 }));
  // barre on brackets
  const BZ = 0.2;
  back.add(cut(rrect(MW - 0.3, 0.055, 0.02, MX, 0.98), wood, { z: BZ }));
  for (const k of [-1, 0, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, BZ), paper('#9aa6b8'));
    m.position.set(MX + k * (MW / 2 - 0.45), 0.965, BZ / 2);
    m.castShadow = true;
    back.add(m);
  }
  // logo, poster, clock
  const logo = label('ONSAE  온새', '400 96px "Black Han Sans"', '#2b2b33', 0.3);
  logo.position.set(MX + 0.12, 2.85, 0.012);
  back.add(logo);
  back.add(cut(spline([[-0.14, 0], [-0.05, 0.07], [0.03, 0.05], [0.09, 0.1], [0.16, 0.085], [0.1, 0.03], [0.05, -0.05], [-0.06, -0.045]], 40, 0.4), '#d9582f', { z: 0.02, x: MX - 1.12, y: 2.86, t: 0.006 }));
  const poster = new THREE.Group();
  poster.add(cut(rrect(0.82, 1.1, 0.02), '#d9582f', {}));
  const pt = label('월말평가\nD-12', '400 96px "Black Han Sans"', '#fff6ea', 0.62, { lineHeight: 1.25 });
  pt.position.z = 0.011;
  poster.add(pt);
  for (const [x, y, a] of [[-0.36, 0.5, 0.6], [0.36, 0.5, -0.6]]) poster.add(cut(rrect(0.16, 0.06, 0.004), '#fff8e6', { opacity: 0.75, t: 0.002, z: 0.012, x, y, rz: a }));
  poster.position.set(2.75, 1.5, 0.03);
  poster.rotation.z = -0.035;
  back.add(poster);
  back.add(cut(circle(0.24, 2.75, 2.85, 40), char, { z: 0.02 }));
  back.add(cut(circle(0.2, 2.75, 2.85, 40), '#f8f2e4', { z: 0.03, t: 0.004 }));
  back.add(cut(sliver([[2.75, 2.85], [2.75, 2.98]], 0.02), char, { z: 0.035, t: 0.003, cast: false }));
  back.add(cut(sliver([[2.75, 2.85], [2.86, 2.81]], 0.014), '#d9582f', { z: 0.036, t: 0.003, cast: false }));
  back.add(cut(circle(0.018, 2.75, 2.85, 12), char, { z: 0.038, t: 0.003, cast: false }));
  // strip lights
  for (const x of [-1.4, 1.5]) back.add(cut(rrect(1.3, 0.07, 0.03, x, 3.55), '#fffdf2', { z: 0.07, emissive: '#fff4d0', emissiveIntensity: 0.7, cast: true }));

  // ── the folded side wall with a window ──────────────────────
  const wing = new THREE.Group();
  wing.position.set(-2.3, 0, ZB + 0.02);
  wing.rotation.y = Math.PI / 3;
  const WL = 1.85;
  const WH = 3.45;
  const ws = P([[0, 0], [-WL, 0], [-WL, WH], [0, WH]]);
  const hole = new THREE.Path([[-0.45, 1.05], [-0.45, 2.5], [-1.55, 2.5], [-1.55, 1.05]].map(([x, y]) => new THREE.Vector2(x, y)));
  ws.holes.push(hole);
  wing.add(cut(ws, '#c5d6c2', {}));
  wing.add(cut(rrect(WL, 0.22, 0.004, -WL / 2, 0.11), '#f5efe2', { z: 0.0095, t: 0.004 }));
  wing.add(cut(P([[-0.45, 1.05], [-1.55, 1.05], [-1.55, 2.5], [-0.45, 2.5]]), '#dff0f6', { z: -0.05, t: 0.003, emissive: '#fff3c8', emissiveIntensity: 0.55, cast: false }));
  wing.add(cut(circle(0.2, -1.2, 2.15, 28), '#ffe9a8', { z: -0.044, t: 0.003, emissive: '#ffd985', emissiveIntensity: 0.7, cast: false }));
  wing.add(cut(rrect(1.18, 0.05, 0.004, -1.0, 1.775), '#f5efe2', { z: 0.0095, t: 0.005 }), cut(rrect(0.05, 1.5, 0.004, -1.0, 1.775), '#f5efe2', { z: 0.0095, t: 0.005 }));
  wing.add(cut(rrect(1.3, 0.07, 0.01, -1.0, 1.02), '#f5efe2', { z: 0.012, t: 0.008 }));
  set.add(wing);
  // light falling through the window, as pale cut shapes on the floor
  for (const [a, b] of [[0, 0.52], [0.6, 1.12]]) for (const [c, d] of [[0, 0.62], [0.7, 1.32]]) {
    const q = (u, v) => [-1.75 + u * 1.0 + v * 0.85, -(-0.8 + u * 0.12 + v * 0.7)];
    const s = cut(P([q(a, c), q(b, c), q(b, d), q(a, d)]), '#fff0ae', { opacity: 0.78, t: 0.002 });
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.002;
    set.add(s);
  }

  // ── standing planes ─────────────────────────────────────────
  const speaker = (x, z) => {
    up(cut(rrect(0.56, 0.9, 0.04, x, 0.55), char), z);
    up(cut(P([[x - 0.2, 0], [x + 0.2, 0], [x + 0.16, 0.1], [x - 0.16, 0.1]]), '#3a3a44'), z - 0.004);
    for (const [y, rr] of [[0.76, 0.1], [0.42, 0.17]]) {
      up(cut(ringShape(rr, rr * 0.72, x, y), '#6a6a78', { t: 0.004 }), z + 0.0095);
      up(cut(circle(rr * 0.3, x, y, 20), '#4a4a56', { t: 0.004 }), z + 0.0095);
    }
    tab(x, z, 0.3);
  };
  speaker(-1.55, -1.35);
  speaker(2.15, -1.35);
  // notes on wires above the right speaker
  const notes = [];
  [[1.78, 1.5, '#d9582f'], [2.04, 1.8, '#34508f'], [1.52, 1.92, '#d6a544']].forEach(([x, y, c], i) => {
    const g = new THREE.Group();
    g.add(cut(ellipse(0.06, 0.045, 0, 0, 18), c, { rz: -0.4 }));
    g.add(cut(rrect(0.014, 0.22, 0.004, 0.052, 0.1), c));
    g.add(cut(sliver(smoothLine([[0.052, 0.21], [0.11, 0.17], [0.13, 0.1]], 8), (t) => 0.03 * (1 - t) + 0.004), c));
    g.position.set(x, y, -1.3 + i * 0.03);
    set.add(g);
    set.add(wire([[2.15 + (i - 1) * 0.1, 1.0, -1.34], [(x + 2.15) / 2 + 0.1, (y + 1) / 2, -1.33], [x, y - 0.03, -1.3 + i * 0.03]], 0.004, char));
    notes.push({ g, y, ph: i * 1.9 });
  });
  // plant
  up(cut(P([[3.02 - 0.17, 0], [3.02 + 0.17, 0], [3.02 + 0.21, 0.32], [3.02 - 0.21, 0.32]]), '#c96a3f'), -1.15);
  for (const [a, l] of [[-0.8, 0.55], [-0.4, 0.72], [0, 0.85], [0.4, 0.7], [0.85, 0.52]]) {
    const m = cut(spline([[0, 0], [0.08, l * 0.4], [0.05, l * 0.85], [0, l], [-0.05, l * 0.85], [-0.08, l * 0.4]], 30, 0.4), a > 0.2 || a < -0.6 ? '#4f8a62' : '#6f9f86');
    m.position.set(3.02, 0.3, -1.16 - Math.abs(a) * 0.012);
    m.rotation.z = -a;
    set.add(m);
  }
  tab(3.02, -1.15, 0.26);

  // bench with bag, towel and bottle
  const bx = 2.45;
  const bz = -0.75;
  up(cut(rrect(1.3, 0.08, 0.02, bx, 0.45), wood), bz);
  for (const s of [-1, 1]) up(cut(rrect(0.09, 0.42, 0.01, bx + s * 0.5, 0.21), shade(wood, 0.86)), bz - 0.004);
  up(cut(spline([[bx + 0.02, 0.49], [bx - 0.02, 0.66], [bx + 0.12, 0.78], [bx + 0.42, 0.78], [bx + 0.56, 0.66], [bx + 0.52, 0.49]], 40, 0.35), char), bz - 0.014);
  up(cut(sliver(smoothLine([[bx + 0.14, 0.77], [bx + 0.27, 0.92], [bx + 0.4, 0.77]], 12), 0.026), '#d9582f', { t: 0.005 }), bz - 0.02);
  up(cut(rrect(0.3, 0.035, 0.008, bx + 0.27, 0.62), '#3a3a44', { t: 0.003, cast: false }), bz - 0.0045);
  up(cut(P([[bx - 0.56, 0.49], [bx - 0.22, 0.49], [bx - 0.22, 0.2], [bx - 0.3, 0.17], [bx - 0.42, 0.2], [bx - 0.56, 0.18]]), '#f2a7b5'), bz + 0.012);
  for (const y of [0.25, 0.29]) up(cut(rrect(0.33, 0.012, 0.003, bx - 0.39, y), '#fbe3e8', { t: 0.002, cast: false }), bz + 0.0215);
  up(cut(rrect(0.1, 0.24, 0.03, bx - 0.1, 0.61), '#8cc8ea', { opacity: 0.8, t: 0.004 }), bz - 0.01);
  up(cut(rrect(0.06, 0.05, 0.01, bx - 0.1, 0.75), '#f5efe2', { t: 0.004 }), bz - 0.01);
  tab(bx - 0.5, bz, 0.24);
  tab(bx + 0.5, bz, 0.24);

  const haeun = buildDoll(look, PAL);
  haeun.setPose('dance');
  haeun.group.position.set(-0.25, 0, -0.1);
  set.add(haeun.group);
  tab(-0.25, -0.1, 0.36);

  // ring light and phone on a tripod: she films her practice
  const rx = -1.72;
  const rz = 1.15;
  for (const s of [-1, 0, 1]) up(cut(sliver([[rx, 0.95], [rx + s * 0.34, 0]], 0.03), char, { t: 0.006 }), rz - 0.004 + Math.abs(s) * 0.004);
  up(cut(rrect(0.035, 0.75, 0.01, rx, 1.3), char, { t: 0.006 }), rz);
  up(cut(ringShape(0.34, 0.25, rx, 1.95), '#fffdf2', { emissive: '#fff1cf', emissiveIntensity: 0.75, cast: true }), rz + 0.01);
  up(cut(rrect(0.16, 0.3, 0.025, rx, 1.95), char), rz + 0.03);
  up(cut(rrect(0.13, 0.25, 0.015, rx, 1.95), '#34508f', { t: 0.003, cast: false }), rz + 0.0395);
  up(cut(circle(0.03, rx, 1.99, 12), '#f6e0cc', { t: 0.002, cast: false }), rz + 0.043);
  up(cut(rrect(0.05, 0.07, 0.01, rx, 1.91), '#22222a', { t: 0.002, cast: false }), rz + 0.043);
  tab(rx, rz, 0.3);
  const ringLight = new THREE.PointLight(0xfff1cf, 1.6, 5, 2);
  ringLight.position.set(rx + 0.4, 1.9, rz + 0.5);
  set.add(ringLight);

  // foreground: yoga mat, trainers, bottle, small speaker
  up(cut(circle(0.15, 1.75, 0.15, 36), '#b99ad0'), 1.05);
  up(cut(sliver(smoothLine([[1.75, 0.15], [1.8, 0.19], [1.75, 0.24], [1.68, 0.17], [1.76, 0.07], [1.86, 0.16]], 24), 0.012), '#8f6fb0', { t: 0.002, cast: false }), 1.0595);
  for (const [x, c] of [[2.45, '#f5efe2'], [2.72, '#f5efe2']]) {
    up(cut(P([[x - 0.12, 0.03], [x + 0.11, 0.03], [x + 0.12, 0.07], [x + 0.06, 0.13], [x - 0.08, 0.15], [x - 0.12, 0.09]]), c), 1.2);
    up(cut(rrect(0.25, 0.035, 0.012, x, 0.018), '#d9582f', { t: 0.004 }), 1.2095);
  }
  up(cut(rrect(0.1, 0.26, 0.03, 0.75, 0.13), '#8cc8ea', { opacity: 0.8, t: 0.004 }), 0.75);
  up(cut(rrect(0.06, 0.05, 0.01, 0.75, 0.28), '#f5efe2', { t: 0.004 }), 0.75);
  up(cut(rrect(0.34, 0.2, 0.06, 1.2, 0.1), '#34508f'), -1.2);
  for (const s of [-1, 1]) up(cut(circle(0.055, 1.2 + s * 0.085, 0.1, 16), '#22305e', { t: 0.003, cast: false }), -1.1905);

  return {
    tick(t) {
      haeun.tick(t);
      notes.forEach((n) => {
        n.g.position.y = n.y + Math.sin(t * 2.1 + n.ph) * 0.03;
        n.g.rotation.z = Math.sin(t * 1.6 + n.ph) * 0.18;
      });
    },
  };
}
