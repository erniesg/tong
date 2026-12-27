// Clay character: about 2.6 heads tall, a figurine you could hold. Bead eyes
// with a coloured iris, hair as thick sculpted chunks, clothes as rolled and
// folded clay. Everything is built from the shared look schema.
import * as THREE from 'three';
import { clay, ball, roll, slab, lathe, ring, rope, mesh, wob } from './kit.js';
import { colorOf, PALETTES } from '../../shared/look.js';

const TAU = Math.PI * 2;
const HR = 0.3;
const HS = [1.06, 0.95, 1.0];
const HEAD_Y = 1.13;
const Z = new THREE.Vector3(0, 0, 1);

function onHead(yawDeg, pitchDeg, lift = 0) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const pos = new THREE.Vector3(d.x * HR * HS[0], d.y * HR * HS[1], d.z * HR * HS[2]).multiplyScalar(1 + lift);
  const nrm = new THREE.Vector3(d.x / HS[0], d.y / HS[1], d.z / HS[2]).normalize();
  return { pos, q: new THREE.Quaternion().setFromUnitVectors(Z, nrm) };
}
function place(obj, yaw, pitch, lift = 0, rollZ = 0) {
  const { pos, q } = onHead(yaw, pitch, lift);
  obj.position.copy(pos);
  obj.quaternion.copy(q);
  if (rollZ) obj.rotateZ(rollZ);
  return obj;
}
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const metal = (hex) => new THREE.MeshStandardMaterial({ color: hex, metalness: 0.85, roughness: 0.32 });

/** Points around the body at height y; phi 0 is the front, like LatheGeometry. */
function arcPts(R, y, a0, a1, sz = 1, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([R * Math.sin(a), y, R * Math.cos(a) * sz]);
  }
  return pts;
}

const EYE_SHAPES = {
  almond: { w: 1.22, h: 0.84, tilt: 0.06 },
  round: { w: 1.02, h: 1.06, tilt: 0 },
  cat: { w: 1.28, h: 0.78, tilt: 0.24 },
  droopy: { w: 1.16, h: 0.88, tilt: -0.2 },
};

function buildEye(look, side, skinHex) {
  const g = new THREE.Group();
  const sh = EYE_SHAPES[look.eyeShape] || EYE_SHAPES.almond;
  const e = 0.05 * (look.eyeSize || 1);
  const inner = new THREE.Group();
  inner.rotation.z = side * sh.tilt;
  g.add(inner);
  const blink = new THREE.Group();
  inner.add(blink);

  const base = mesh(new THREE.SphereGeometry(e, 28, 20), new THREE.MeshStandardMaterial({ color: 0x1a1216, roughness: 0.18 }));
  base.scale.set(sh.w, sh.h, 0.42);
  base.castShadow = false;
  blink.add(base);
  const iris = mesh(new THREE.SphereGeometry(e * 0.72, 24, 16), new THREE.MeshStandardMaterial({ color: colorOf(look, 'eyeColor'), roughness: 0.22 }));
  iris.scale.set(Math.min(1.05, sh.w), sh.h, 0.4);
  iris.position.z = e * 0.17;
  iris.castShadow = false;
  blink.add(iris);
  const pupil = mesh(new THREE.SphereGeometry(e * 0.36, 16, 12), new THREE.MeshStandardMaterial({ color: 0x0b0809, roughness: 0.15 }));
  pupil.scale.set(1, 1, 0.4);
  pupil.position.z = e * 0.4;
  pupil.castShadow = false;
  blink.add(pupil);
  const hi = mesh(new THREE.SphereGeometry(e * 0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  hi.position.set(-e * 0.3, e * 0.32 * sh.h, e * 0.5);
  hi.castShadow = false;
  blink.add(hi);

  const upperArc = (R, t, arc, mat, z) => {
    const a = mesh(new THREE.TorusGeometry(R, t, 8, 22, arc), mat, 0, 0, z);
    a.rotation.z = (Math.PI - arc) / 2;
    const wrap = new THREE.Group();
    wrap.scale.set(sh.w, sh.h, 1);
    wrap.add(a);
    a.castShadow = false;
    return wrap;
  };
  if (look.liner) {
    const ink = new THREE.MeshStandardMaterial({ color: 0x120d10, roughness: 0.5 });
    inner.add(upperArc(e * 1.0, 0.0085, Math.PI * 0.74, ink, e * 0.2));
    const wing = mesh(new THREE.ConeGeometry(0.011, 0.058, 10), ink);
    wing.position.set(side * e * sh.w * 1.08, e * sh.h * 0.34, e * 0.12);
    wing.rotation.z = -side * 1.12;
    wing.castShadow = false;
    inner.add(wing);
  } else {
    inner.add(upperArc(e * 1.0, 0.0048, Math.PI * 0.66, new THREE.MeshStandardMaterial({ color: 0x2a1c1c, roughness: 0.6 }), e * 0.18));
  }
  if (look.eyelid === 'double') {
    // The crease is concentric with the eye's upper edge and sits clearly above it.
    inner.add(upperArc(e * 1.3, 0.0046, Math.PI * 0.56, clay(shade(skinHex, 0.7), { bump: 0 }), e * 0.06));
  }
  g.userData.blink = blink;
  return g;
}

function buildMouth(look) {
  const g = new THREE.Group();
  const lip = clay(0xb9605c, { bump: 0, gloss: 0.3 });
  if (look.mouth === 'smile') {
    const a = ring(0.036, 0.0075, lip, Math.PI * 0.62, 18);
    a.rotation.z = Math.PI + (Math.PI - Math.PI * 0.62) / 2;
    a.position.y = 0.024;
    g.add(a);
  } else if (look.mouth === 'pout') {
    const u = ball(0.02, lip, 1.15, 0.5, 0.5, 0);
    u.position.y = 0.006;
    const l = ball(0.02, lip, 0.95, 0.62, 0.55, 0);
    l.position.y = -0.008;
    g.add(u, l);
  } else {
    const m = roll(0.0085, 0.046, lip, 0);
    m.rotation.z = Math.PI / 2;
    g.add(m);
  }
  g.traverse((o) => (o.castShadow = false));
  return g;
}

function buildHair(look, hatOn) {
  const g = new THREE.Group();
  const col = colorOf(look, 'hairColor');
  const mat = clay(col, { gloss: 0.22, bump: 0.7 });
  const matD = clay(col, { gloss: 0.22, bump: 0.7, side: THREE.DoubleSide });
  const r = HR * 1.075;

  const capAngle = look.hair === 'short' ? 0.56 : 0.515;
  const cap = mesh(wob(new THREE.SphereGeometry(r, 40, 22, 0, TAU, 0, Math.PI * capAngle), 0.01, 9, 4), matD);
  cap.scale.set(HS[0] * 1.02, HS[1] * 1.05, HS[2] * 1.04);
  cap.rotation.x = look.hair === 'short' ? -0.52 : -0.61;
  if (hatOn) cap.scale.multiplyScalar(0.955); // hair sits inside the hat, never through it
  g.add(cap);

  // Fringe
  if (look.bangs === 'full') {
    // One blunt slab of clay across the forehead, hem cut slightly uneven.
    const half = 0.92;
    const geo = new THREE.SphereGeometry(r * 1.035, 40, 10, Math.PI / 2 - half, half * 2, 0.8, 0.62);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const row = Math.floor(i / 41);
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const hem = row / 10;
      p.setY(i, p.getY(i) + hem * hem * (0.012 * Math.sin(a * 13) - 0.02 * Math.abs(a)));
    }
    geo.computeVertexNormals();
    const fr = mesh(geo, matD);
    fr.scale.set(HS[0] * 1.02, HS[1] * 1.03, HS[2] * 1.05);
    if (hatOn) fr.scale.multiplyScalar(0.95);
    g.add(fr);
    for (const s of [-1, 1]) {
      const side = ball(0.06, mat, 0.4, 1.25, 0.4, 0.01);
      place(side, s * 58, 6, 0.03);
      g.add(side);
    }
  } else if (look.bangs === 'curtain') {
    for (const s of [-1, 1]) {
      const a = ball(0.1, mat, 0.95, 0.5, 0.3, 0.02);
      place(a, s * 25, 35, 0.03, -s * 0.55);
      const b = ball(0.085, mat, 0.42, 1.15, 0.36, 0.02);
      place(b, s * 55, 10, 0.03, -s * 0.12);
      g.add(a, b);
    }
  } else {
    for (const s of [-1, 1]) {
      const b = ball(0.06, mat, 0.4, 0.9, 0.36, 0.02);
      place(b, s * 66, 16, 0.02);
      g.add(b);
    }
  }

  const tuck = look.earring !== 'none';
  if (look.hair === 'long') {
    const back = ball(0.3, mat, 0.98, 1.22, 0.44, 0.03);
    back.position.set(0, -0.27, -0.2);
    g.add(back);
    for (const s of [-1, 1]) {
      if (s === 1 && tuck) continue; // tucked behind the ear so the earring shows
      const lock = roll(0.05, 0.36, mat, 0.012);
      lock.position.set(s * 0.268, -0.21, 0.09);
      lock.rotation.z = s * 0.07;
      lock.scale.set(1, 1, 0.8);
      g.add(lock);
    }
  } else if (look.hair === 'bob') {
    const skirt = lathe([[r * 1.0, 0.06], [r * 1.07, -0.06], [r * 1.07, -0.19], [r * 0.97, -0.27], [r * 0.82, -0.29]], matD, 40, Math.PI - 2.2, 4.4, 0.012);
    skirt.scale.set(HS[0], 1, 1.02);
    g.add(skirt);
    for (const s of [-1, 1]) {
      const end = ball(0.062, mat, 0.5, 2.3, 0.9, 0.01);
      place(end, s * 55, -20, 0.045);
      end.quaternion.identity();
      g.add(end);
    }
  } else if (look.hair === 'ponytail') {
    const y0 = hatOn ? -0.03 : 0.17;
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const b = ball(0.088 - t * 0.05, mat, 1, 1.1, 1, 0.015);
      b.position.set(0, y0 - 0.56 * t * t - 0.05 * t, -0.3 - 0.13 * Math.sin(t * Math.PI * 0.85));
      g.add(b);
    }
    const band = ring(0.058, 0.02, clay(0xd8472c), TAU, 20);
    band.position.set(0, y0, -0.3);
    band.rotation.x = 0.5;
    g.add(band);
  } else if (look.hair === 'short') {
    if (!hatOn) {
      const pts = [[-0.1, 0.27, 0.12, 0.5], [0.04, 0.3, 0.06, -0.2], [0.14, 0.26, 0.1, -0.6], [-0.03, 0.29, -0.08, 0.1]];
      for (const [x, y, z, rz] of pts) {
        const t = ball(0.06, mat, 0.5, 1.0, 0.5, 0.02);
        t.position.set(x, y, z);
        t.rotation.z = rz;
        g.add(t);
      }
    }
    const nape = ball(0.2, mat, 1.1, 0.7, 0.5, 0.02);
    nape.position.set(0, -0.14, -0.2);
    g.add(nape);
  } else if (look.hair === 'buns') {
    for (const s of [-1, 1]) {
      const b = ball(0.108, mat, 1, 1, 1, 0.03);
      if (hatOn) b.position.set(s * 0.2, -0.12, -0.2);
      else b.position.set(s * 0.2, 0.275, -0.03);
      g.add(b);
    }
  }
  return g;
}

function buildHat(look) {
  if (look.hat === 'none') return null;
  const g = new THREE.Group();
  const pal = PALETTES.top;
  const col = pal[(look.topColor + 2) % pal.length];
  const mat = clay(col, { side: THREE.DoubleSide });
  const r = HR * 1.17;
  if (look.hat === 'cap') {
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.5;
    const dome = mesh(wob(new THREE.SphereGeometry(r, 40, 20, 0, TAU, 0, Math.PI * 0.5), 0.008, 7, 2), mat);
    dome.scale.set(HS[0] * 1.02, HS[1] * 1.08, HS[2] * 1.04);
    tilt.add(dome);
    const btn = ball(0.03, mat, 1, 0.6, 1, 0);
    btn.position.y = r * HS[1] * 1.08;
    tilt.add(btn);
    g.add(tilt);
    const brim = ball(0.23, clay(shade(col, 0.8)), 1, 0.09, 1.0, 0.02);
    brim.position.set(0, 0.135, 0.34);
    brim.rotation.x = 0.32;
    g.add(brim);
  } else {
    const tilt = new THREE.Group();
    tilt.rotation.x = -0.42;
    const dome = mesh(wob(new THREE.SphereGeometry(r, 40, 20, 0, TAU, 0, Math.PI * 0.46), 0.012, 7, 2), mat);
    dome.scale.set(HS[0] * 1.0, HS[1] * 1.22, HS[2] * 1.02);
    tilt.add(dome);
    const cuff = ring(r * 1.0, 0.04, clay(shade(col, 0.88), { bump: 3 }), TAU, 40);
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(HS[0] * 0.99, HS[2] * 1.005, 1.5);
    cuff.position.y = 0.045;
    tilt.add(cuff);
    const pom = ball(0.062, clay(0xf3efe6, { bump: 4 }), 1, 1, 1, 0.04);
    pom.position.y = r * HS[1] * 1.2 + 0.03;
    tilt.add(pom);
    g.add(tilt);
  }
  return g;
}

function buildGlasses(look) {
  if (look.glasses === 'none') return null;
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x1b1716, roughness: 0.35 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xdff1ff, roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false });
  const eye = onHead(22, -5).pos;
  const R = 0.074;
  const cx = 0.112;
  const cy = eye.y + 0.004;
  const cz = eye.z + 0.045;
  for (const s of [-1, 1]) {
    let rim;
    let glass;
    if (look.glasses === 'round') {
      rim = mesh(new THREE.TorusGeometry(R, 0.0075, 10, 36), frame);
      glass = mesh(new THREE.CircleGeometry(R, 32), lens);
    } else {
      const w = R * 2.15;
      const h = R * 1.55;
      const rr = 0.022;
      const pts = [];
      const corner = (ox, oy, a0) => {
        for (let i = 0; i <= 6; i++) {
          const a = a0 + (i / 6) * (Math.PI / 2);
          pts.push(new THREE.Vector3(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr, 0));
        }
      };
      corner(w / 2 - rr, h / 2 - rr, 0);
      corner(-w / 2 + rr, h / 2 - rr, Math.PI / 2);
      corner(-w / 2 + rr, -h / 2 + rr, Math.PI);
      corner(w / 2 - rr, -h / 2 + rr, Math.PI * 1.5);
      rim = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 64, 0.0075, 8, true), frame);
      const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y)));
      glass = mesh(new THREE.ShapeGeometry(sh), lens);
    }
    rim.position.set(s * cx, cy, cz);
    rim.rotation.y = s * 0.12;
    glass.position.copy(rim.position);
    glass.rotation.copy(rim.rotation);
    glass.castShadow = false;
    g.add(rim, glass);
    // Temple arm: stays outside the head all the way back to the ear.
    const ox = s * (cx + (look.glasses === 'round' ? R : R * 1.07));
    g.add(rope([[ox, cy, cz - 0.004], [s * 0.25, cy + 0.004, 0.205], [s * 0.305, cy + 0.006, 0.1], [s * 0.324, cy + 0.004, 0.0]], 0.0065, frame, 16));
  }
  g.add(rope([[-(cx - R * 0.96), cy + 0.012, cz + 0.004], [0, cy + 0.03, cz + 0.014], [cx - R * 0.96, cy + 0.012, cz + 0.004]], 0.006, frame, 10));
  return g;
}

function buildHead(look) {
  const head = new THREE.Group();
  const skinHex = colorOf(look, 'skin');
  const skin = clay(skinHex, { bump: 0.9 });
  const skull = ball(HR, skin, HS[0], HS[1], HS[2], 0.006);
  head.add(skull);

  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = buildEye(look, s, skinHex);
    place(eye, s * 22, -5, -0.012);
    head.add(eye);
    eyes.push(eye);
    const brow = roll(0.0095, 0.052, clay(shade(colorOf(look, 'hairColor'), 0.9), { bump: 0 }), 0);
    brow.rotation.z = Math.PI / 2;
    const bw = new THREE.Group();
    bw.add(brow);
    place(bw, s * 22, 11 + (look.eyeSize - 1) * 14, 0.004, s * (look.eyeShape === 'droopy' ? -0.2 : look.eyeShape === 'cat' ? 0.16 : 0.04));
    bw.traverse((o) => (o.castShadow = false));
    head.add(bw);
    const ear = ball(0.052, skin, 0.5, 1, 0.8, 0);
    place(ear, s * 92, -6, -0.02);
    ear.quaternion.identity();
    head.add(ear);
    if (look.blush) {
      const bl = mesh(new THREE.SphereGeometry(0.052, 20, 12), new THREE.MeshStandardMaterial({ color: 0xf08c8c, roughness: 0.9, transparent: true, opacity: 0.5, depthWrite: false }));
      bl.scale.set(1.15, 0.72, 0.12);
      bl.castShadow = false;
      place(bl, s * 41, -19, 0.004);
      head.add(bl);
    }
  }
  const nose = ball(0.017, clay(shade(skinHex, 0.96), { bump: 0 }), 1, 0.9, 1, 0);
  place(nose, 0, -17, -0.03);
  nose.castShadow = false;
  head.add(nose);
  head.add(place(buildMouth(look), 0, -31, 0.004));

  const hatOn = look.hat !== 'none';
  head.add(buildHair(look, hatOn));
  const hat = buildHat(look);
  if (hat) head.add(hat);
  const gl = buildGlasses(look);
  if (gl) head.add(gl);

  if (look.earring === 'cross') {
    const silver = metal(0xdfe3e8);
    const e = new THREE.Group();
    const hoop = ring(0.014, 0.004, silver, TAU, 16);
    hoop.position.y = -0.012;
    hoop.rotation.y = Math.PI / 2;
    const v = slab(0.014, 0.078, 0.012, silver, 0.004, 0);
    v.position.y = -0.066;
    const h = slab(0.012, 0.014, 0.046, silver, 0.004, 0);
    h.position.y = -0.05;
    e.add(hoop, v, h);
    e.position.set(HR * HS[0] + 0.012, -0.07, 0.0);
    head.add(e);
    for (const [y, z] of [[0.012, -0.012], [0.03, -0.022]]) {
      const stud = mesh(new THREE.SphereGeometry(0.008, 10, 8), silver, HR * HS[0] + 0.022, y - 0.02, z);
      head.add(stud);
    }
    head.userData.earring = e;
  } else if (look.earring === 'hoop') {
    const gold = metal(0xe4bf63);
    for (const s of [-1, 1]) {
      const hoop = ring(0.036, 0.0055, gold, TAU, 24);
      hoop.position.set(s * (HR * HS[0] + 0.012), -0.085, 0);
      hoop.rotation.y = Math.PI / 2;
      head.add(hoop);
    }
  }
  head.userData.eyes = eyes;
  return head;
}

const TORSO = [[0.001, 0.455], [0.132, 0.455], [0.17, 0.485], [0.174, 0.57], [0.161, 0.69], [0.169, 0.765], [0.136, 0.82], [0.076, 0.85], [0.001, 0.855]];
const SZ = 0.78;

function buildBody(look) {
  const g = new THREE.Group();
  const skinHex = colorOf(look, 'skin');
  const skin = clay(skinHex, { bump: 0.9 });
  const topHex = colorOf(look, 'topColor');
  const botHex = colorOf(look, 'bottomColor');
  const white = clay(0xf4f0e8);
  const silver = metal(0xd9dde2);

  const neck = roll(0.058, 0.05, skin, 0);
  neck.position.y = 0.875;
  g.add(neck);

  let sleeveMat;
  let sleeveR = 0.062;
  let shortSleeve = false;
  if (look.top === 'leather') {
    const inner = lathe(TORSO, white);
    inner.scale.z = SZ;
    g.add(inner);
    const jm = clay(topHex, { gloss: 0.75, bump: 0.5, side: THREE.DoubleSide });
    sleeveMat = clay(topHex, { gloss: 0.75, bump: 0.5 });
    const gap = 0.44;
    const prof = [[0.19, 0.585], [0.196, 0.62], [0.186, 0.7], [0.19, 0.775], [0.152, 0.832], [0.104, 0.858]];
    const shell = lathe(prof, jm, 44, gap, TAU - gap * 2, 0.006);
    shell.scale.z = SZ + 0.04;
    g.add(shell);
    g.add(rope(arcPts(0.192, 0.588, gap, TAU - gap, SZ + 0.04, 36), 0.016, sleeveMat));
    g.add(rope(arcPts(0.108, 0.862, gap * 1.5, TAU - gap * 1.5, SZ + 0.04, 24), 0.024, sleeveMat));
    for (const s of [-1, 1]) {
      const a = s * gap;
      g.add(rope(prof.map(([x, y]) => [x * Math.sin(a) * 1.005, y, x * Math.cos(a) * (SZ + 0.04) * 1.01]), 0.0075, silver, 16));
      const snap = mesh(new THREE.SphereGeometry(0.011, 10, 8), silver, s * 0.165, 0.812, 0.05);
      g.add(snap);
    }
    const zip = roll(0.006, 0.05, silver, 0);
    zip.rotation.z = Math.PI / 2 - 0.2;
    zip.position.set(0.118, 0.7, 0.125);
    g.add(zip);
  } else if (look.top === 'hoodie') {
    sleeveMat = clay(topHex, { bump: 2.4 });
    sleeveR = 0.072;
    const body = lathe([[0.001, 0.43], [0.165, 0.43], [0.2, 0.455], [0.207, 0.57], [0.192, 0.7], [0.197, 0.775], [0.152, 0.835], [0.082, 0.865], [0.001, 0.87]], sleeveMat);
    body.scale.z = SZ + 0.03;
    g.add(body);
    g.add(rope(arcPts(0.193, 0.445, 0, TAU, SZ + 0.03, 40), 0.022, clay(shade(topHex, 0.9), { bump: 3 })));
    const hood = ball(0.13, sleeveMat, 1.5, 0.6, 0.95, 0.02);
    hood.position.set(0, 0.865, -0.105);
    g.add(hood);
    g.add(rope(arcPts(0.098, 0.872, 0, TAU, 0.9, 28), 0.03, sleeveMat));
    const pocket = slab(0.2, 0.085, 0.04, clay(shade(topHex, 0.93), { bump: 2.4 }), 0.03, 0.004);
    pocket.position.set(0, 0.53, 0.158);
    g.add(pocket);
    for (const s of [-1, 1]) {
      const str = roll(0.007, 0.085, white, 0);
      str.position.set(s * 0.034, 0.775, 0.162);
      str.rotation.x = -0.12;
      g.add(str);
    }
  } else if (look.top === 'cardigan') {
    const inner = lathe(TORSO, white);
    inner.scale.z = SZ;
    g.add(inner);
    sleeveMat = clay(topHex, { bump: 3.2 });
    sleeveR = 0.068;
    const km = clay(topHex, { bump: 3.2, side: THREE.DoubleSide });
    const gap = 0.3;
    const prof = [[0.19, 0.45], [0.2, 0.5], [0.196, 0.62], [0.186, 0.7], [0.19, 0.775], [0.152, 0.832], [0.108, 0.856]];
    const shell = lathe(prof, km, 44, gap, TAU - gap * 2, 0.008);
    shell.scale.z = SZ + 0.05;
    g.add(shell);
    g.add(rope(arcPts(0.192, 0.452, gap, TAU - gap, SZ + 0.05, 36), 0.02, sleeveMat));
    for (const s of [-1, 1]) {
      const a = s * gap;
      g.add(rope(prof.map(([x, y]) => [x * Math.sin(a) * 1.01, y, x * Math.cos(a) * (SZ + 0.05) * 1.01]), 0.016, sleeveMat, 16));
    }
    for (let i = 0; i < 3; i++) {
      const b = mesh(new THREE.SphereGeometry(0.014, 12, 10), clay(0xf3efe6, { bump: 0 }), 0.068, 0.5 + i * 0.085, 0.168 - i * 0.006);
      b.scale.z = 0.5;
      g.add(b);
    }
  } else {
    sleeveMat = clay(topHex);
    shortSleeve = true;
    const body = lathe(TORSO.map(([x, y]) => [x * 1.04, y]), sleeveMat);
    body.scale.z = SZ;
    g.add(body);
    g.add(rope(arcPts(0.082, 0.851, 0, TAU, 0.9, 24), 0.012, clay(shade(topHex, 0.86))));
    const dot = mesh(new THREE.SphereGeometry(0.045, 20, 12), clay(0xf3efe6, { bump: 0 }), 0, 0.665, 0.128);
    dot.scale.set(1, 1, 0.12);
    g.add(dot);
  }

  if (look.necklace) {
    const n = rope(arcPts(0.074, 0.868, 0, TAU, 0.92, 28).map(([x, y, z]) => [x, y - 0.03 * Math.max(0, z / 0.07), z + 0.004]), 0.0055, silver, 40);
    g.add(n);
  }

  // Arms pivot at the shoulder.
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * (look.top === 'hoodie' ? 0.2 : 0.186), 0.778, 0);
    if (shortSleeve) {
      const a = roll(0.054, 0.21, skin, 0.004);
      a.position.y = -0.15;
      const cap = roll(0.07, 0.03, sleeveMat, 0.004);
      cap.position.y = -0.05;
      arm.add(a, cap);
    } else {
      const a = roll(sleeveR, 0.2, sleeveMat, 0.006);
      a.position.y = -0.15;
      arm.add(a);
      const cuff = ring(sleeveR * 0.92, 0.016, look.top === 'leather' ? silver : sleeveMat, TAU, 20);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.285;
      if (look.top !== 'leather') arm.add(cuff);
    }
    const hand = ball(0.058, skin, 1, 1, 1, 0.004);
    hand.position.y = -0.335;
    arm.add(hand);
    g.add(arm);
    arms.push(arm);
  }

  // Bottoms: hips and legs are one piece of clay, with no band between them.
  const legs = [];
  const LEG_Y = 0.465;
  const bm = clay(botHex, { bump: look.bottom === 'wide' ? 0.3 : 1.1 });
  if (look.bottom === 'skirt') {
    const pts = [[0.15, 0.53], [0.186, 0.5], [0.24, 0.345], [0.232, 0.328]];
    const sk = lathe(pts, clay(botHex, { side: THREE.DoubleSide }), 48, 0, TAU, 0);
    const p = sk.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i));
      const k = 1 + 0.045 * Math.sign(Math.sin(a * 11)) * Math.min(1, (0.53 - p.getY(i)) * 9);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    sk.geometry.computeVertexNormals();
    sk.scale.z = SZ + 0.06;
    g.add(sk);
    const under = lathe([[0.001, 0.4], [0.15, 0.4], [0.17, 0.46], [0.16, 0.52], [0.001, 0.53]], clay(shade(botHex, 0.7)));
    under.scale.z = SZ;
    g.add(under);
  } else {
    if (look.bottom === 'wide') {
      // Wide trousers: a soft block at the hips as wide as the legs, so it stays one garment.
      const hip = slab(0.375, 0.21, 0.215, bm, 0.085, 0.006);
      hip.position.y = 0.43;
      g.add(hip);
    } else {
      const hip = lathe([[0.001, 0.335], [0.1, 0.345], [0.158, 0.385], [0.174, 0.45], [0.172, 0.515], [0.001, 0.525]], bm);
      hip.scale.z = 0.62;
      g.add(hip);
    }
    const btn = mesh(new THREE.SphereGeometry(0.011, 10, 8), silver, 0, 0.5, 0.108);
    btn.scale.z = 0.5;
    g.add(btn);
  }
  const shoeHex = colorOf(look, 'shoeColor');
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.09, LEG_Y, 0);
    if (look.bottom === 'skirt') {
      const l = roll(0.068, 0.22, skin, 0.004);
      l.position.y = -0.2;
      const sock = roll(0.072, 0.05, white, 0.004);
      sock.position.y = -0.32;
      leg.add(l, sock);
    } else if (look.bottom === 'wide') {
      const l = lathe([[0.001, -0.385], [0.118, -0.385], [0.128, -0.35], [0.1, -0.12], [0.094, 0.03], [0.001, 0.04]], bm, 28);
      leg.add(l);
    } else {
      const l = roll(0.087, 0.2, bm, 0.006);
      l.position.y = -0.2;
      const cuff = ring(0.086, 0.019, clay(shade(botHex, 1.22), { bump: 1.1 }), TAU, 22);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.345;
      leg.add(l, cuff);
    }
    if (look.shoes === 'boots') {
      const sm = clay(shoeHex, { gloss: 0.6, bump: 0.6 });
      const shaft = roll(0.089, 0.05, sm, 0.004);
      shaft.position.y = -0.345;
      const foot = ball(0.105, sm, 0.86, 0.6, 1.25, 0.01);
      foot.position.set(0, -0.395, 0.035);
      const sole = slab(0.178, 0.05, 0.275, clay(shade(shoeHex, 0.55)), 0.022, 0.003);
      sole.position.set(0, -0.44, 0.035);
      if (look.bottom !== 'wide') leg.add(shaft);
      leg.add(foot, sole);
    } else {
      const foot = ball(0.1, clay(shoeHex), 0.86, 0.58, 1.27, 0.01);
      foot.position.set(0, -0.4, 0.04);
      const sole = slab(0.168, 0.036, 0.262, white, 0.017, 0.003);
      sole.position.set(0, -0.447, 0.04);
      const toe = ball(0.06, white, 1.1, 0.5, 0.8, 0);
      toe.position.set(0, -0.415, 0.125);
      leg.add(foot, sole, toe);
    }
    g.add(leg);
    legs.push(leg);
  }
  return { group: g, arms, legs };
}

/**
 * @returns {{ group: THREE.Group, setPose: (name: string) => void, tick: (t: number) => void }}
 */
export function buildCharacter(look) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  const body = buildBody(look);
  rig.add(body.group);
  const head = buildHead(look);
  head.position.y = HEAD_Y;
  rig.add(head);

  let pose = 'idle';
  const [armR, armL] = body.arms; // index 0 is x<0, the character's right
  const [legR, legL] = body.legs;
  function setPose(name) {
    pose = name;
    for (const o of [armR, armL, legR, legL, head, rig]) o.rotation.set(0, 0, 0);
    rig.position.set(0, 0, 0);
    armR.rotation.z = -0.16;
    armL.rotation.z = 0.16;
    if (name === 'sit') {
      legR.rotation.x = -1.42;
      legL.rotation.x = -1.42;
      legR.rotation.z = -0.1;
      legL.rotation.z = 0.1;
      armR.rotation.set(-1.15, 0, -0.35);
      armL.rotation.set(-0.35, 0, 0.3);
      head.rotation.set(0.04, 0.25, 0.06);
    } else if (name === 'dance') {
      armL.rotation.set(0, 0, 2.5);
      armR.rotation.set(-0.5, 0, -0.95);
      legL.rotation.z = 0.2;
      legR.rotation.z = -0.1;
      rig.rotation.z = -0.05;
      head.rotation.set(-0.06, -0.2, 0.1);
    } else if (name === 'hip') {
      armR.rotation.set(0.5, 0, -0.62);
      armL.rotation.z = 0.14;
      head.rotation.set(0, 0.12, -0.06);
      rig.rotation.z = 0.03;
    }
  }
  setPose('idle');

  const eyes = head.userData.eyes;
  const baseHead = () => head.rotation.clone();
  let headBase = baseHead();
  const origSet = setPose;
  function setPoseKeep(name) {
    origSet(name);
    headBase = baseHead();
  }
  function tick(t) {
    const ts = Math.floor(t * 12) / 12; // animate on twos, like stop motion
    const b = Math.sin(ts * 1.7);
    body.group.scale.y = 1 + 0.008 * b;
    head.position.y = HEAD_Y + 0.006 * b;
    head.rotation.z = headBase.z + 0.025 * Math.sin(ts * 0.9);
    const blink = ts % 3.6 < 0.13 ? 0.12 : 1;
    for (const e of eyes) e.userData.blink.scale.y = blink;
    if (pose === 'dance') {
      const k = Math.sin(ts * 5.2);
      armL.rotation.z = 2.5 + 0.22 * k;
      armR.rotation.z = -0.95 - 0.25 * k;
      rig.position.y = 0.025 * Math.abs(k);
      rig.rotation.z = -0.05 + 0.05 * k;
    } else if (pose === 'idle' || pose === 'hip') {
      rig.rotation.y = 0.04 * Math.sin(ts * 0.7);
    }
  }
  return { group: root, rig, head, arms: body.arms, legs: body.legs, setPose: setPoseKeep, tick };
}
