// Direction 4 · Low-poly Dusk: faceted, flat-shaded Seoul at golden hour.
// Calm and airy; the direction that says "walk around".
import * as THREE from 'three';
import { disposeTree, makeFramer } from '../shared/util.js';
import { makeStage } from './lowpoly/kit.js';
import { buildCharacter, PAL } from './lowpoly/character.js';
import { buildKnoll, buildStreet, buildStudio } from './lowpoly/sets.js';

const FRAMES = {
  face: { target: [0, 1.63, 0], dist: 1.55 },
  head: { target: [0, 1.64, 0], dist: 2.1 },
  body: { target: [0, 0.98, 0], dist: 5.1 },
};

function characterView(kind, { canvas, look, width, height }) {
  const creator = kind === 'creator';
  const st = makeStage(canvas, width, height, {
    camera: creator ? [0.7, 1.2, 4.1] : [1.1, 1.15, 3.9],
    fov: 30,
    exposure: 1.0,
    bloom: 0.18,
    orbit: { target: new THREE.Vector3(0, 0.98, 0), minDist: 1.1, maxDist: 9, autoRotate: !creator, autoRotateSpeed: 1.1, minPolar: 0.6, maxPolar: 1.6 },
  });
  const env = buildKnoll(st.scene);
  const mount = new THREE.Group();
  mount.position.y = 0.097;
  st.scene.add(mount);
  let ch = null;
  function setLook(next) {
    if (ch) {
      mount.remove(ch.group);
      disposeTree(ch.group);
    }
    ch = buildCharacter(next);
    ch.setPose(creator ? 'idle' : 'hip');
    mount.add(ch.group);
  }
  setLook(look);
  const framer = makeFramer(st.camera, st.controls, FRAMES);
  st.controls.addEventListener('start', () => framer.cancel());
  return {
    frame(dt, t) {
      framer.update(dt);
      ch.tick(t);
      env.tick(t, dt);
      st.render();
    },
    resize: st.resize,
    dispose: st.dispose,
    cam: st.cam,
    setLook,
    focus: (name) => framer.focus(name),
    zoom: (sign) => framer.zoom(sign),
  };
}

function placeView(kind, { canvas, look, width, height }) {
  const street = kind === 'street';
  const st = makeStage(canvas, width, height, street
    ? { camera: [-5.0, 1.65, 5.9], fov: 42, exposure: 1.0, bloom: 0.34, bloomThreshold: 0.9, orbit: { target: new THREE.Vector3(0.4, 2.0, -1.0), minDist: 3, maxDist: 12, minPolar: 1.05, maxPolar: 1.68, minAzimuth: -1.3, maxAzimuth: 0.4 } }
    : { camera: [0.55, 1.45, 3.1], fov: 48, exposure: 1.0, bloom: 0.25, bloomThreshold: 1.0, orbit: { target: new THREE.Vector3(-0.9, 1.2, -1.4), minDist: 2.2, maxDist: 6.0, minPolar: 1.05, maxPolar: 1.62, minAzimuth: -0.15, maxAzimuth: 1.0 } });
  const set = street ? buildStreet(st.scene, look) : buildStudio(st.scene, look);
  return {
    frame(dt, t) {
      set.tick(t, dt);
      st.render();
    },
    resize: st.resize,
    dispose: st.dispose,
    cam: st.cam,
  };
}

export default {
  id: 'lowpoly',
  name: 'Low-poly Dusk',
  ko: '로우폴리 노을',
  tagline: 'Faceted Seoul at golden hour, made for walking.',
  pitch: 'Few polygons, flat shading, no textures: every surface is a clean facet catching one low sun, under a hand-made gradient sky, with fog turning the far city into paper-flat silhouettes. It is the quietest of the five and the one built for an open world: long shadows, big sky, a hill and a tower always somewhere on the horizon.',
  character: 'About 4.5 heads tall, slim and upright. A gem-cut head with a flat front plane, eyes as dark faceted shapes with a lighter iris facet, her winged liner as one sharp triangle, hair as a blunt slab fringe and a long faceted sheet that sways. The leather jacket is an open faceted shell with silver zip edges.',
  world: 'Places are open vistas, not sets: the tent sits on a landing below stacked villas, with steps, power lines, a hill and a slim tower fading into dusk. The practice room is an upper floor with a wall of tall windows, the skyline outside and sun shafts across the boards.',
  strengths: [
    'Scales to a walkable district cheaply: buildings, hills and props are a handful of facets each and need no texture work.',
    'Runs well on phones: flat materials, one shadowed light, light fog.',
    'Mood comes from sky and light, so time of day and weather are easy, striking changes.',
  ],
  risks: [
    'Faces are minimal: emotion has to come from pose, framing and the 2D portraits, as in the clay direction.',
    'Small props (food, signage) lose charm at this level of abstraction unless hand-shaped one by one.',
    'Low-poly is a familiar indie look; it needs the dusk palette and the Seoul silhouettes held firmly to feel like Tong.',
  ],
  swatches: ['#ffd7a4', '#f1a48e', '#e2634c', '#6f9a9c', '#6f6cab', '#2f2a38'],
  fonts: ['400 60px "Do Hyeon"', '500 20px "IBM Plex Sans KR"', '600 20px "IBM Plex Sans KR"'],
  palettes: PAL,
  theme: {
    vars: {
      '--c-bg': '#2c2740', '--c-panel': 'rgba(255,236,220,0.06)', '--c-ink': '#fbe9dc', '--c-sub': '#b9a6bd', '--c-line': 'rgba(255,220,200,0.22)',
      '--c-accent': '#f4a584', '--c-accent-ink': '#2c2233', '--c-radius': '0px',
      '--c-font': '"IBM Plex Sans KR", system-ui, sans-serif', '--c-head-font': '"Do Hyeon", "IBM Plex Sans KR", sans-serif',
      '--c-shadow': 'none',
    },
    css: `
      :root[data-style="lowpoly"] .side.creator { background: linear-gradient(180deg, #3a3156 0%, #2c2740 46%, #3b2a41 100%); letter-spacing: 0.01em; }
      :root[data-style="lowpoly"] .cr-head { padding: 26px 24px 10px; }
      :root[data-style="lowpoly"] .cr-title .ko { font-size: 30px; letter-spacing: 0.02em; }
      :root[data-style="lowpoly"] .cr-title .en { letter-spacing: 0.16em; text-transform: uppercase; font-size: 11px; margin-top: 4px; }
      :root[data-style="lowpoly"] .cr-tabs { padding: 10px 24px 14px; gap: 0; border-bottom: 1px solid var(--c-line); }
      :root[data-style="lowpoly"] .cr-tab { border: 0; background: none; padding: 8px 2px 10px; position: relative; }
      :root[data-style="lowpoly"] .cr-tab .ko { font-size: 19px; }
      :root[data-style="lowpoly"] .cr-tab .en { letter-spacing: 0.12em; text-transform: uppercase; font-size: 10px; }
      :root[data-style="lowpoly"] .cr-tab.on { background: none; color: var(--c-accent); }
      :root[data-style="lowpoly"] .cr-tab.on::after { content: ''; position: absolute; left: 50%; bottom: -15px; width: 14px; height: 14px; background: var(--c-accent); transform: translateX(-50%) rotate(45deg); clip-path: polygon(0 0, 100% 0, 0 100%); }
      :root[data-style="lowpoly"] .cr-rows { padding: 10px 24px 14px; }
      :root[data-style="lowpoly"] .cr-row { padding: 14px 0; }
      :root[data-style="lowpoly"] .cr-label .ko { font-size: 17px; }
      :root[data-style="lowpoly"] .cr-label .en { letter-spacing: 0.12em; text-transform: uppercase; font-size: 10px; }
      :root[data-style="lowpoly"] .cr-chip, :root[data-style="lowpoly"] .cr-btn { border: 0; background: rgba(255,236,220,0.09); padding: 8px 14px; clip-path: polygon(9px 0, 100% 0, 100% calc(100% - 9px), calc(100% - 9px) 100%, 0 100%, 0 9px); }
      :root[data-style="lowpoly"] .cr-chip.on { background: var(--c-accent); color: var(--c-accent-ink); font-weight: 600; }
      :root[data-style="lowpoly"] .cr-swatch { width: 34px; height: 34px; border: 0; border-radius: 0; clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: linear-gradient(150deg, color-mix(in srgb, var(--sw) 78%, white) 0 50%, var(--sw) 50% 100%); }
      :root[data-style="lowpoly"] .cr-swatch.on { outline: 0; filter: drop-shadow(0 0 0 #f4a584) drop-shadow(0 3px 0 #f4a584); transform: translateY(-3px); }
      :root[data-style="lowpoly"] .cr-foot { padding: 14px 24px 20px; }
      :root[data-style="lowpoly"] .cr-range input { accent-color: #f4a584; }
    `,
  },
  createView(kind, ctx) {
    return kind === 'haeun' || kind === 'creator' ? characterView(kind, ctx) : placeView(kind, ctx);
  },
};
