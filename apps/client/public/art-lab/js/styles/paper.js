// Direction 3 · Paper Pop-up: everything is cut paper. Flat stock colours,
// visible fibre, pale cut edges, and depth only from one layer casting a
// shadow on the next. Ha-eun is a jointed paper doll; places are pop-up spreads.
import * as THREE from 'three';
import { canvasTex, textTex, disposeTree, makeOrbit, makeFramer } from '../shared/util.js';
import { cut, paper, P, spline, circle, ellipse, rrect, ringShape, sliver, smoothLine, printed, wire, shade, resetPaper, disposeGeo } from './paper/kit.js';
import { buildDoll } from './paper/doll.js';
import { buildStreet, buildStudio } from './paper/sets.js';

const PAL = {
  skin: ['#f6e0cc', '#eecdb0', '#dcae88', '#b98a66', '#86593f'],
  hair: ['#1f1d24', '#3d2c25', '#7a4f33', '#c9a26b', '#e59ab0', '#5f78b8', '#e2ddd2'],
  eye: ['#4a2c18', '#7a4c28', '#22222a', '#5b7a93', '#63805a'],
  top: ['#22222a', '#f5efe2', '#d9582f', '#34508f', '#6f9f86', '#e3b24a', '#b99ad0'],
  bottom: ['#3f5f96', '#25252c', '#dccfb8', '#74876a', '#8c4038'],
  shoe: ['#f5efe2', '#22222a', '#d9582f'],
};

/** Renderer, limited orbit and a slow sway that shows the layers parallax. */
function makeStage(canvas, w, h, o) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov ?? 24, w / h, 0.3, 90);
  camera.position.set(...o.camera);
  const controls = makeOrbit(camera, canvas, o.orbit);
  let auto = (o.sway ?? 0) > 0;
  let frozen = false;
  let now = 0;
  let resumeAt = 0;
  const onStart = () => {
    auto = false;
    resumeAt = 0;
  };
  const onEnd = () => {
    resumeAt = now + 5;
  };
  controls.addEventListener('start', onStart);
  controls.addEventListener('end', onEnd);
  const sph = new THREE.Spherical();
  const off = new THREE.Vector3();

  return {
    renderer, scene, camera, controls,
    stopSway() {
      auto = false;
      resumeAt = 0;
      o.sway = 0;
    },
    cam(p, t) {
      frozen = true;
      camera.position.set(...p);
      controls.target.set(...t);
      controls.update();
    },
    render(t, dt) {
      now = t;
      if (!frozen && o.sway && !auto && resumeAt && t > resumeAt) auto = true;
      if (auto && !frozen) {
        off.copy(camera.position).sub(controls.target);
        sph.setFromVector3(off);
        const goal = o.sway * Math.sin(t * (o.swaySpeed ?? 0.45));
        sph.theta += (goal - sph.theta) * Math.min(1, dt * 2.5);
        off.setFromSpherical(sph);
        camera.position.copy(controls.target).add(off);
      }
      controls.update();
      renderer.render(scene, camera);
    },
    resize(nw, nh) {
      renderer.setSize(nw, nh, false);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    },
    dispose() {
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.dispose();
      disposeTree(scene);
      if (scene.background && scene.background.isTexture) scene.background.dispose();
      renderer.dispose();
      resetPaper();
    },
  };
}

export function paperLights(scene, o = {}) {
  scene.add(new THREE.HemisphereLight(o.sky ?? 0xffffff, o.ground ?? 0xe8d6bc, o.hemi ?? 1.55));
  const key = new THREE.DirectionalLight(o.keyColor ?? 0xfff3e0, o.key ?? 2.45);
  key.position.set(...(o.from ?? [-3.6, 5.2, 5.6]));
  if (o.target) key.target.position.set(...o.target);
  key.castShadow = true;
  key.shadow.mapSize.set(o.map ?? 2048, o.map ?? 2048);
  const r = o.range ?? 2.2;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 30 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.004;
  scene.add(key, key.target);
  return key;
}

/** A craft cutting mat as the desk. */
export function cuttingMat(scene, y = 0) {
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
  }, { repeat: [28, 28] });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** Lay a cut piece flat on the desk. */
function flat(mesh, x, z, ry = 0, y = 0.002) {
  const g = new THREE.Group();
  mesh.rotation.x = -Math.PI / 2;
  g.add(mesh);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  return g;
}

/**
 * Korean web fonts arrive in many small unicode-range files, and a canvas only
 * draws with the ones already loaded. Ask for every string the sets print.
 */
const PRINTED = [
  ['400 96px "Black Han Sans"', '포장마차 노래방 치킨 PC방 약 월말평가 D-12 ONSAE 온새'],
  ['400 64px "Nanum Pen Script"', '떡볶이 오뎅 순대 3,000 1,000 4,000 하은 · Ha-eun 종이 인형 오려서 입히세요'],
];
let fontsReady = null;
function ensureFonts() {
  if (!fontsReady) fontsReady = Promise.all(PRINTED.map(([f, t]) => document.fonts.load(f, t).catch(() => {})));
  return fontsReady;
}

const FRAMES = {
  face: { target: [0, 1.5, 0], dist: 2.0 },
  head: { target: [0, 1.47, 0], dist: 2.7 },
  body: { target: [0, 0.9, 0], dist: 6.4 },
};

function characterView(kind, { canvas, look, width, height }) {
  const creator = kind === 'creator';
  const st = makeStage(canvas, width, height, {
    camera: creator ? [0.5, 1.2, 6.4] : [0, 1.15, 6.3],
    fov: 24,
    sway: creator ? 0 : 0.55,
    orbit: { target: new THREE.Vector3(0, 0.9, 0), minDist: 1.5, maxDist: 9, minPolar: 1.0, maxPolar: 1.6, minAzimuth: -0.85, maxAzimuth: 0.85 },
  });
  const { scene } = st;
  scene.background = new THREE.Color('#efe4cf');
  paperLights(scene, { range: 2.6 });
  cuttingMat(scene);

  // A hanji sheet stands behind as the backdrop.
  const back = new THREE.Group();
  back.position.set(0, 0, -1.25);
  back.add(cut(rrect(22, 9, 0.05, 0, 4.4), '#f1e7d2', { z: -0.02 }));
  if (!creator) {
    back.add(cut(circle(0.98, 0.3, 1.34, 72), '#d9582f', { z: 0.02 }));
    back.add(cut(spline([[-9, 0], [-9, 0.4], [-6.5, 0.7], [-4.6, 0.38], [-3.2, 0.52], [-2.3, 0.62], [-1.5, 0.4], [-0.7, 0.55], [0.1, 0.34], [1.1, 0.6], [2.1, 0.44], [3.0, 0.66], [4.4, 0.36], [6.2, 0.72], [9, 0.4], [9, 0]], 160, 0.3), '#34508f', { z: 0.06 }));
    back.add(cut(spline([[-9, 0], [-9, 0.26], [-6.2, 0.2], [-4.4, 0.36], [-3.3, 0.2], [-2.5, 0.34], [-1.6, 0.2], [-0.5, 0.3], [0.6, 0.16], [1.6, 0.3], [2.6, 0.2], [3.8, 0.36], [5.6, 0.2], [9, 0.3], [9, 0]], 160, 0.3), '#6f9f86', { z: 0.11 }));
    const cloud = (x, y, s) => cut(spline([[-0.3 * s, 0], [-0.26 * s, 0.09 * s], [-0.1 * s, 0.1 * s], [0, 0.17 * s], [0.14 * s, 0.11 * s], [0.3 * s, 0.08 * s], [0.32 * s, 0]], 48, 0.4), '#fbf6ea', { z: 0.09, x, y });
    back.add(cloud(-1.35, 1.85, 1.2), cloud(1.5, 2.25, 0.9));
    for (const [x, y, r] of [[-1.9, 2.5, 0.03], [-0.9, 2.75, 0.022], [1.1, 2.9, 0.028], [2.0, 1.6, 0.022], [-2.2, 1.3, 0.02]]) back.add(cut(circle(r, x, y, 12), '#d6a544', { foil: 1, z: 0.03, t: 0.004 }));
  } else {
    // the sheet the doll was punched from
    const tex = textTex('종이 인형 · 오려서 입히세요', { font: '400 44px "Nanum Pen Script"', color: '#8a6a48', pad: 8 });
    const t = printed(tex, 0.15);
    t.position.set(-1.5, 1.72, 0.012);
    t.rotation.z = 0.07;
    back.add(t);
  }
  scene.add(back);

  // Stand: a card disc with a slot.
  scene.add(flat(cut(circle(0.5, 0, 0, 56), '#f5efe2', { t: 0.012 }), 0, 0, 0, 0.001));
  scene.add(flat(cut(rrect(0.46, 0.022, 0.01), '#cdbf9f', { t: 0.002, cast: false }), 0, 0, 0, 0.014));

  if (!creator) {
    const tag = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-0.3, -0.085);
    s.lineTo(0.24, -0.085);
    s.lineTo(0.32, 0);
    s.lineTo(0.24, 0.085);
    s.lineTo(-0.3, 0.085);
    s.lineTo(-0.3, -0.085);
    const hole = new THREE.Path();
    hole.absarc(0.25, 0, 0.018, 0, Math.PI * 2, true);
    s.holes.push(hole);
    tag.add(cut(s, '#c9a878', {}));
    const tx = printed(textTex('하은 · Ha-eun', { font: '400 64px "Nanum Pen Script"', color: '#3a2a1c', pad: 6 }), 0.115);
    tx.position.set(-0.04, 0, 0.011);
    tag.add(tx);
    tag.position.set(0.68, 0.1, 0.36);
    tag.rotation.set(-0.5, -0.25, 0.06);
    scene.add(tag);
    scene.add(wire([[0.93, 0.1, 0.3], [1.02, 0.06, 0.22], [1.06, 0.004, 0.05], [0.9, 0.004, -0.15]], 0.004, '#d9582f'));
  } else {
    // offcuts and spare pieces on the mat
    const bits = [
      [cut(P([[-0.2, 0.12], [-0.08, 0.16], [0, 0.12], [0.08, 0.16], [0.2, 0.12], [0.17, 0.02], [0.11, 0.05], [0.11, -0.18], [-0.11, -0.18], [-0.11, 0.05], [-0.17, 0.02]]), PAL.top[3]), -1.15, 0.55, 0.4],
      [cut(P([[-0.1, 0.12], [0.1, 0.12], [0.2, -0.13], [-0.2, -0.13]]), PAL.bottom[4]), 1.2, 0.5, -0.3],
      [cut(ringShape(0.07, 0.056), '#231d1f', { t: 0.006 }), 0.98, 0.95, 0.2],
      [cut(circle(0.09, 0, 0, 24), PAL.top[5]), -0.85, 1.0, 0],
      [cut(spline([[-0.16, 0], [-0.14, 0.1], [0, 0.15], [0.14, 0.1], [0.16, 0], [0, -0.02]], 40), PAL.top[2]), -1.45, -0.1, -0.5],
      [cut(sliver(smoothLine([[-0.25, 0], [-0.1, 0.05], [0.1, -0.03], [0.25, 0.02]], 14), 0.03), PAL.top[4]), 1.4, -0.15, 0.7],
    ];
    for (const [m, x, z, ry] of bits) scene.add(flat(m, x, z, ry));
  }

  let doll = null;
  const mount = new THREE.Group();
  mount.position.y = 0.014;
  scene.add(mount);
  function setLook(next) {
    if (doll) {
      mount.remove(doll.group);
      disposeGeo(doll.group);
    }
    doll = buildDoll(next, PAL);
    doll.setPose(creator ? 'idle' : 'hip');
    mount.add(doll.group);
  }
  setLook(look);
  const framer = makeFramer(st.camera, st.controls, FRAMES);
  st.controls.addEventListener('start', () => framer.cancel());

  return {
    frame(dt, t) {
      framer.update(dt);
      doll.tick(t);
      st.render(t, dt);
    },
    resize: st.resize,
    dispose: st.dispose,
    cam: st.cam,
    setLook,
    focus: (name) => framer.focus(name),
    zoom: (sign) => framer.zoom(sign),
  };
}

function setView(kind, { canvas, look, width, height }) {
  const street = kind === 'street';
  const st = makeStage(canvas, width, height, {
    camera: [0, 3.2, 12.4],
    fov: 24,
    sway: 0.22,
    swaySpeed: 0.35,
    orbit: { target: new THREE.Vector3(0, 1.5, -0.3), minDist: 6, maxDist: 17, minPolar: 0.95, maxPolar: 1.5, minAzimuth: -0.6, maxAzimuth: 0.6 },
  });
  const set = street ? buildStreet(st.scene, look, PAL) : buildStudio(st.scene, look, PAL);
  return {
    frame(dt, t) {
      set.tick(t, dt);
      st.render(t, dt);
    },
    resize: st.resize,
    dispose: st.dispose,
    cam: st.cam,
  };
}

export default {
  id: 'paper',
  name: 'Paper Pop-up',
  ko: '종이 팝업',
  tagline: 'A pop-up picture book you can walk into.',
  pitch: 'Everything is cut from coloured paper: flat stock colours, visible fibre, pale cut edges, and depth that comes only from one layer casting a shadow on the next. Places open as pop-up spreads standing out of a book; people are jointed paper dolls on split pins. It is the most graphic direction, and the one that looks least like any other 3D game.',
  character: 'About five heads tall, built from stacked flat pieces: back hair, body, clothes, face, fringe. Her eyes, winged liner and the crease above them are tiny slivers of paper; the jacket has foil zips; arms swing on brass pins. She is drawn front-on like a fashion plate, so the camera only swings about 45° each way.',
  world: 'Each location is a spread in an open book: sky on the upright page, ground on the flat page, and the scene standing up between them in parallel planes held by folded tabs. Night is indigo paper with vellum windows and bulbs lit from behind.',
  strengths: [
    'Strong, ownable identity; every screenshot reads as Tong, and Hangul signage looks at home as printed type.',
    'Fast to author: a new outfit, prop or building is a flat shape and a colour, with no modelling or textures.',
    'Light on the device: flat pieces and one shadow map, so it holds up on phones.',
  ],
  risks: [
    'No free camera and no walking around a character; movement is side-scrolling or spread-to-spread.',
    'Poses are limited to what a pinned doll can do, so dance and action need clever staging or swapped pieces.',
    'Depth and romance closeness rely on layering, expressions and writing rather than on a 3D face.',
  ],
  swatches: ['#f1e7d2', '#d9582f', '#34508f', '#6f9f86', '#22222a', '#d6a544'],
  fonts: ['400 64px "Nanum Pen Script"', '400 40px "Gowun Batang"', '700 40px "Gowun Batang"', '400 40px "Gowun Dodum"', '400 96px "Black Han Sans"'],
  palettes: PAL,
  theme: {
    vars: {
      '--c-bg': '#e6d5b4', '--c-panel': '#fbf5e6', '--c-ink': '#2b2a33', '--c-sub': '#7b6a52', '--c-line': '#bfa983',
      '--c-accent': '#d9582f', '--c-accent-ink': '#fff8ea', '--c-radius': '3px',
      '--c-font': '"Gowun Dodum", "Gowun Batang", sans-serif', '--c-head-font': '"Gowun Batang", serif',
      '--c-shadow': '1px 2px 0 rgba(90,70,40,0.28)',
    },
    css: `
      :root[data-style="paper"] .side.creator { background-color: #e6d5b4; background-image: radial-gradient(rgba(120,95,55,0.10) 1px, transparent 1.2px), radial-gradient(rgba(255,255,255,0.25) 1px, transparent 1.3px); background-size: 7px 7px, 11px 11px; background-position: 0 0, 3px 5px; border-left: 2px dashed #a58f66; }
      :root[data-style="paper"] .cr-title .ko { font-family: "Nanum Pen Script", cursive; font-size: 40px; line-height: 1; color: #2b2a33; }
      :root[data-style="paper"] .cr-title .en { font-family: "Gowun Batang", serif; letter-spacing: 0.04em; }
      :root[data-style="paper"] .cr-tabs { gap: 4px; padding-bottom: 0; align-items: end; border-bottom: 2px dashed #a58f66; margin: 0 18px; padding-left: 0; padding-right: 0; }
      :root[data-style="paper"] .cr-tab { border: 1px solid #bfa983; border-bottom: 0; border-radius: 10px 10px 0 0; background: #f1e7d2; box-shadow: none; padding: 7px 2px 6px; }
      :root[data-style="paper"] .cr-tab .ko { font-weight: 700; }
      :root[data-style="paper"] .cr-tab.on { background: #d9582f; border-color: #d9582f; padding-top: 11px; }
      :root[data-style="paper"] .cr-rows { padding-top: 10px; }
      :root[data-style="paper"] .cr-row { border-bottom: 1px dashed #bfa983; }
      :root[data-style="paper"] .cr-label .ko { font-weight: 700; }
      :root[data-style="paper"] .cr-chip { border: 1px solid #cdb992; font-family: "Gowun Dodum", sans-serif; font-size: 14px; }
      :root[data-style="paper"] .cr-chip:nth-child(odd) { transform: rotate(-1.2deg); }
      :root[data-style="paper"] .cr-chip:nth-child(even) { transform: rotate(0.9deg); }
      :root[data-style="paper"] .cr-chip.on { box-shadow: 2px 3px 0 rgba(90,70,40,0.35); transform: rotate(-2deg) translateY(-2px); }
      :root[data-style="paper"] .cr-swatch { border-radius: 4px; border: 3px solid #fbf5e6; box-shadow: 1px 2px 0 rgba(90,70,40,0.35); transform: rotate(-3deg); }
      :root[data-style="paper"] .cr-swatch:nth-child(even) { transform: rotate(2.5deg); }
      :root[data-style="paper"] .cr-swatch.on { outline: 2px dashed #2b2a33; outline-offset: 3px; transform: rotate(0deg) scale(1.08); }
      :root[data-style="paper"] .cr-foot { border-top: 2px dashed #a58f66; }
      :root[data-style="paper"] .cr-btn { border: 1px solid #cdb992; font-family: "Gowun Batang", serif; }
      :root[data-style="paper"] .cr-range input { accent-color: #34508f; }
    `,
  },
  async createView(kind, ctx) {
    await ensureFonts();
    return kind === 'haeun' || kind === 'creator' ? characterView(kind, ctx) : setView(kind, ctx);
  },
};
