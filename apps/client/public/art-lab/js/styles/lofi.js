// Direction 5 · Lo-fi Camcorder: a Y2K trainee vlog rendered like early
// console 3D. Chunky pixels, ordered dithering, neon, and a viewfinder on top.
import * as THREE from 'three';
import { disposeTree, makeFramer } from '../shared/util.js';
import { makeStage, gradientBg } from './lofi/stage.js';
import { mat, unlit, pix, px, M, box, cyl, uv, pixText, card, glowTex, glow } from './lofi/kit.js';
import { buildCharacter } from './lofi/character.js';
import { buildStreet, buildStudio } from './lofi/sets.js';

const FRAMES = {
  face: { target: [0, 1.68, 0], dist: 1.35 },
  head: { target: [0, 1.7, 0], dist: 1.9 },
  body: { target: [0, 1.0, 0], dist: 3.7 },
};

/** A photo-studio corner: checker floor, dithered backdrop, a lit plinth. */
function booth(scene, creator) {
  gradientBg(scene, creator ? [[0, '#06204a'], [0.55, '#1c6c9c'], [1, '#4fe0d0']] : [[0, '#12063a'], [0.5, '#5a1670'], [1, '#ff4fa0']]);
  scene.fog = new THREE.Fog(creator ? 0x1c6c9c : 0x5a1670, 9, 22);
  const a = creator ? '#123a66' : '#2a1250';
  const b = creator ? '#1f5f8c' : '#4a1c78';
  const floorTex = pix(16, 16, (g) => {
    px(g, 0, 0, a, 16, 16);
    px(g, 0, 0, b, 8, 8);
    px(g, 8, 8, b, 8, 8);
    px(g, 0, 0, creator ? '#4fe0d0' : '#ff4fa0', 16, 1);
    px(g, 0, 0, creator ? '#4fe0d0' : '#ff4fa0', 1, 16);
  }, { repeat: [14, 14] });
  const floor = M(new THREE.PlaneGeometry(28, 28, 14, 14), mat({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const plinth = M(cyl(0.62, 0.7, 0.14, 8), mat({ color: 0x2a2440 }), 0, 0.07, 0);
  scene.add(plinth);
  const rim = M(cyl(0.64, 0.64, 0.03, 8), unlit({ color: creator ? 0x7cf4ff : 0xb6ff3a }), 0, 0.15, 0);
  scene.add(rim);
  scene.add(M(cyl(0.56, 0.56, 0.035, 8), mat({ color: 0x3a3358 }), 0, 0.155, 0));
  // sparkles hanging in the backdrop
  const gt = glowTex();
  const cols = creator ? [0x7cf4ff, 0xb6ff3a, 0xffffff] : [0xff4fa0, 0x7cf4ff, 0xffe14a];
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const g = glow(gt, cols[i % 3], 0.18 + r() * 0.3, 0.75);
    const ang = r() * Math.PI * 2;
    g.position.set(Math.sin(ang) * (4 + r() * 3), 0.6 + r() * 3.2, Math.cos(ang) * (4 + r() * 3));
    scene.add(g);
  }
  scene.add(new THREE.AmbientLight(creator ? 0x9ab8ff : 0xb09aff, 1.25));
  const key = new THREE.DirectionalLight(0xfff2e0, 2.1);
  key.position.set(2.5, 4, 4);
  scene.add(key);
  const rimL = new THREE.DirectionalLight(creator ? 0x4fe0d0 : 0xff4fa0, 1.6);
  rimL.position.set(-3, 2.5, -3.5);
  scene.add(rimL);
}

function characterView(kind, { canvas, look, width, height }) {
  const creator = kind === 'creator';
  const st = makeStage(canvas, width, height, {
    camera: creator ? [0.8, 1.4, 3.6] : [0.9, 1.35, 3.55],
    fov: 36,
    levels: 14,
    sway: 0,
    hud: creator ? { title: 'NEW TRAINEE', sub: '연습생 등록 · PLAYER 1' } : { title: '하은 HA-EUN', sub: 'TRAINEE FILE 07 · ONSAE', clock: [16, 2, 40] },
    orbit: { target: new THREE.Vector3(0, 1.0, 0), minDist: 0.9, maxDist: 6.5, autoRotate: !creator, autoRotateSpeed: 1.5, maxPolar: 1.6, minPolar: 0.5 },
  });
  booth(st.scene, creator);
  const mount = new THREE.Group();
  mount.position.y = 0.17;
  st.scene.add(mount);
  let ch = null;
  function setLook(next) {
    if (ch) {
      mount.remove(ch.group);
      disposeTree(ch.group);
    }
    ch = buildCharacter(next);
    ch.setPose(creator ? 'idle' : 'attitude');
    mount.add(ch.group);
  }
  setLook(look);
  const framer = makeFramer(st.camera, st.controls, FRAMES);
  st.controls.addEventListener('start', () => framer.cancel());
  return {
    frame(dt, t) {
      framer.update(dt);
      ch.tick(t);
      st.render(t);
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
  const st = makeStage(canvas, width, height, street
    ? { camera: [1.55, 1.4, 5.0], fov: 44, levels: 13, sway: 1, exposure: 1.05, hud: { title: '홍대 포장마차', sub: 'HONGDAE · 밤 11시', clock: [23, 24, 7] },
        orbit: { target: new THREE.Vector3(-0.2, 1.3, -0.6), minDist: 2.2, maxDist: 8.5, minPolar: 1.0, maxPolar: 1.6, minAzimuth: -0.85, maxAzimuth: 0.95 } }
    : { camera: [1.7, 1.45, 3.5], fov: 46, levels: 14, sway: 1, exposure: 0.92, hud: { title: 'ONSAE 연습실 B1', sub: '월말평가 D-12', clock: [16, 41, 12] },
        orbit: { target: new THREE.Vector3(-0.35, 1.1, -1.3), minDist: 2.0, maxDist: 6.6, minPolar: 1.05, maxPolar: 1.6, minAzimuth: -0.7, maxAzimuth: 0.75 } });
  const set = street ? buildStreet(st, look) : buildStudio(st, look);
  return {
    frame(dt, t) {
      set.tick(t, dt);
      st.render(t);
    },
    resize: st.resize,
    dispose: st.dispose,
    cam: st.cam,
  };
}

export default {
  id: 'lofi',
  name: 'Lo-fi Camcorder',
  ko: '로파이 캠코더',
  tagline: 'A Y2K trainee vlog, shot on tape.',
  pitch: 'The game as found footage from a trainee\'s camcorder, drawn like early console 3D: a small picture blown up into chunky pixels, ordered dithering, neon against deep blue, a viewfinder with REC and a timestamp over everything. It is the edgiest and most nostalgic direction, and the one closest to K-pop archive culture.',
  character: 'About 5.4 heads tall, tapered boxes for limbs, hair as angular slabs. Her face is a 32 by 44 pixel drawing built from the look: eye shape and size, a liner wing, a crease row above the lid, brows, blush as a dither. The leather jacket gets pixel zips and highlight streaks.',
  world: 'Eye-level, handheld framing with a slight sway. Night is magenta and cyan neon with smeared reflections on wet asphalt; the practice room is green-tinged fluorescent light with a low-resolution mirror and a CRT on a trolley. Hangul signs are drawn small so they pixelate.',
  strengths: [
    'Strong identity at a glance: nobody will mistake a screenshot for another cozy game.',
    'Lightest to run: tiny textures, no soft shadows, a small frame; it holds up on weak phones.',
    'Pixel faces and textures are fast to author, so outfits, signs and props are cheap to add.',
    'The camcorder frame gives a natural home for dates, places and vocabulary captions.',
  ],
  risks: [
    'Low resolution limits small text: Korean in the world must be large, or shown in the crisp UI layer.',
    'Faces are a few dozen pixels, so close emotional beats still lean on the 2D portraits and voice.',
    'Nostalgia is a taste; players expecting soft and cute may find it harsh.',
  ],
  swatches: ['#12063a', '#ff2e93', '#7cf4ff', '#b6ff3a', '#e8622c', '#ffe14a'],
  fonts: ['12px "Galmuri11"', '700 12px "Galmuri11"', '10px "Galmuri9"', '24px "Galmuri11"'],
  theme: {
    vars: {
      '--c-bg': '#c3c3cb', '--c-panel': '#c3c3cb', '--c-ink': '#0c0c14', '--c-sub': '#44445a', '--c-line': '#80808e',
      '--c-accent': '#ff2e93', '--c-accent-ink': '#ffffff', '--c-radius': '0px',
      '--c-font': '"Galmuri11", "DotGothic16", monospace', '--c-head-font': '"Galmuri11", "DotGothic16", monospace',
      '--c-shadow': 'inset -1px -1px 0 #44445a, inset 1px 1px 0 #ffffff, inset -2px -2px 0 #80808e, inset 2px 2px 0 #e6e6ee',
    },
    css: `
      @font-face { font-family: "Galmuri11"; font-weight: 400; src: url("https://cdn.jsdelivr.net/npm/galmuri/dist/Galmuri11.woff2") format("woff2"); font-display: swap; }
      @font-face { font-family: "Galmuri11"; font-weight: 700; src: url("https://cdn.jsdelivr.net/npm/galmuri/dist/Galmuri11-Bold.woff2") format("woff2"); font-display: swap; }
      @font-face { font-family: "Galmuri9"; font-weight: 400; src: url("https://cdn.jsdelivr.net/npm/galmuri/dist/Galmuri9.woff2") format("woff2"); font-display: swap; }
      :root[data-style="lofi"] .stage-canvas { image-rendering: pixelated; }
      :root[data-style="lofi"] .side.creator { background: #c3c3cb; font-size: 12px; line-height: 1.5; -webkit-font-smoothing: none; font-smooth: never; border-left: 2px solid #ffffff; box-shadow: inset 2px 0 0 #e6e6ee; }
      :root[data-style="lofi"] .cr-head { padding: 0; margin: 4px 4px 0; background: linear-gradient(90deg, #1a0a6b, #7a1fa2 55%, #ff2e93); }
      :root[data-style="lofi"] .cr-title { flex-direction: row; align-items: center; gap: 8px; padding: 5px 8px; color: #fff; position: relative; }
      :root[data-style="lofi"] .cr-title .ko { font-size: 12px; font-weight: 700; }
      :root[data-style="lofi"] .cr-title .en { font-size: 12px; color: #ffd6ec; }
      :root[data-style="lofi"] .cr-title::after { content: "_ □ ×"; margin-left: auto; padding: 0 5px; background: #c3c3cb; color: #0c0c14; font-size: 10px; line-height: 14px; box-shadow: inset -1px -1px 0 #44445a, inset 1px 1px 0 #fff; }
      :root[data-style="lofi"] .cr-tabs { gap: 2px; padding: 8px 8px 0; border-bottom: 2px solid #ffffff; margin-bottom: 6px; }
      :root[data-style="lofi"] .cr-tab { border: 0; padding: 5px 2px 4px; background: #b4b4be; box-shadow: inset -1px 0 0 #44445a, inset 1px 1px 0 #fff, inset -2px 0 0 #80808e; }
      :root[data-style="lofi"] .cr-tab .ko { font-size: 12px; font-weight: 700; }
      :root[data-style="lofi"] .cr-tab .en { font-size: 10px; font-family: "Galmuri9", monospace; }
      :root[data-style="lofi"] .cr-tab.on { background: #c3c3cb; color: #0c0c14; margin-bottom: -2px; padding-bottom: 6px; position: relative; top: -2px; }
      :root[data-style="lofi"] .cr-tab.on .ko { color: #d1006c; }
      :root[data-style="lofi"] .cr-rows { padding: 4px 10px 10px; }
      :root[data-style="lofi"] .cr-row { border-bottom: 1px solid #80808e; box-shadow: 0 1px 0 #fff; padding: 9px 0; }
      :root[data-style="lofi"] .cr-row:last-child { box-shadow: none; }
      :root[data-style="lofi"] .cr-label .ko { font-size: 12px; font-weight: 700; }
      :root[data-style="lofi"] .cr-label .en { font-size: 10px; font-family: "Galmuri9", monospace; }
      :root[data-style="lofi"] .cr-chip, :root[data-style="lofi"] .cr-btn { border: 0; font-size: 12px; padding: 6px 10px; background: #c3c3cb; }
      :root[data-style="lofi"] .cr-chip.on { background: #b6ff3a; color: #0c0c14; box-shadow: inset 1px 1px 0 #44445a, inset -1px -1px 0 #ffffff, inset 2px 2px 0 #5c8a12; }
      :root[data-style="lofi"] .cr-btn:active, :root[data-style="lofi"] .cr-chip:active { box-shadow: inset 1px 1px 0 #44445a, inset -1px -1px 0 #ffffff; transform: none; }
      :root[data-style="lofi"] .cr-swatch { width: 30px; height: 30px; border-radius: 0; border: 0; box-shadow: inset 1px 1px 0 #44445a, inset -1px -1px 0 #ffffff, inset 2px 2px 0 rgba(0,0,0,0.35); }
      :root[data-style="lofi"] .cr-swatch.on { outline: 2px dotted #0c0c14; outline-offset: 2px; box-shadow: inset 0 0 0 2px #b6ff3a, inset 0 0 0 3px #0c0c14; }
      :root[data-style="lofi"] .cr-range input { accent-color: #ff2e93; }
      :root[data-style="lofi"] .cr-end { font-size: 10px; font-family: "Galmuri9", monospace; }
      :root[data-style="lofi"] .cr-foot { border-top: 2px solid #ffffff; box-shadow: 0 -1px 0 #80808e; padding: 10px; gap: 6px; }
      :root[data-style="lofi"] .cr-presets .cr-btn:nth-child(2) { background: #ff2e93; color: #fff; }
      :root[data-style="lofi"] :is(.cr-btn, .cr-chip, .cr-tab, .cr-swatch):focus-visible { outline: 1px dotted #0c0c14; outline-offset: -4px; }
    `,
  },
  createView(kind, ctx) {
    return kind === 'haeun' || kind === 'creator' ? characterView(kind, ctx) : setView(kind, ctx);
  },
};
