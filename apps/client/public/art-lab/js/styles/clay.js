// Direction 1 · Clay Seoul: a stop-motion miniature. Matte clay, thumb marks,
// tiny sets on a table, shallow focus, movement on twos.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { canvasTex, textTex, disposeTree, makeOrbit, makeFramer } from '../shared/util.js';
import { clay, ball, slab, tube, mesh, signPlane, resetClayTextures } from './clay/kit.js';
import { buildCharacter } from './clay/character.js';
import { buildStreet, buildStudio } from './clay/sets.js';

/** Renderer, composer with shallow focus, and the common frame/resize/dispose plumbing. */
function makeStage(canvas, w, h, o) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov ?? 26, w / h, 0.3, 80);
  camera.position.set(...o.camera);
  const controls = makeOrbit(camera, canvas, o.orbit);

  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bokeh = new BokehPass(scene, camera, { focus: 5, aperture: o.aperture ?? 0.0024, maxblur: o.maxblur ?? 0.007 });
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());

  return {
    renderer, scene, camera, controls, composer, bokeh,
    cam(p, t) {
      controls.autoRotate = false;
      camera.position.set(...p);
      controls.target.set(...t);
      controls.update();
    },
    render() {
      controls.update();
      bokeh.uniforms.focus.value = camera.position.distanceTo(controls.target) + (o.focusBias ?? 0);
      composer.render();
    },
    resize(nw, nh) {
      renderer.setSize(nw, nh, false);
      composer.setSize(nw, nh);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    },
    dispose() {
      controls.dispose();
      disposeTree(scene);
      composer.dispose();
      target.dispose();
      renderer.dispose();
      resetClayTextures();
    },
  };
}

function backdrop(scene, top, bottom, floorHex) {
  scene.background = canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const fade = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w * 0.5);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(1, '#000');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { data: true });
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(9, 64),
    new THREE.MeshStandardMaterial({ color: floorHex, roughness: 0.95, alphaMap: fade, transparent: true }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.001;
  floor.receiveShadow = true;
  scene.add(floor);
}

function studioLights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff1df, 0xd99f86, 0.85));
  const key = new THREE.DirectionalLight(0xffe9cf, 3.3);
  key.position.set(3.2, 5.5, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 3.5;
  key.shadow.camera.bottom = -1.5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 16;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 1.3);
  rim.position.set(-3.5, 3.5, -4);
  scene.add(rim);
}

/** The turntable: a clay figure on a wooden plinth with a hand-stamped label. */
function turntable(scene, label) {
  const g = new THREE.Group();
  const wood = clay(0xc98f5a, { bump: 2 });
  const base = tube(0.62, 0.67, 0.12, wood, 48);
  base.position.y = 0.06;
  const top = tube(0.55, 0.55, 0.03, clay(0xf6ead6), 48);
  top.position.y = 0.135;
  g.add(base, top);
  if (label) {
    const tex = textTex(label, { font: '700 54px "Jua"', color: '#5a3b24', pad: 16 });
    const plate = slab(0.1 * tex.userData.aspect + 0.08, 0.14, 0.03, clay(0xf6ead6), 0.02, 0.003);
    plate.position.set(0, 0.075, 0.675);
    plate.rotation.x = -0.12;
    const txt = signPlane(tex, 0.1);
    txt.position.set(0, 0.076, 0.694);
    txt.rotation.x = -0.12;
    g.add(plate, txt);
  }
  scene.add(g);
  return g;
}

const FRAMES = {
  face: { target: [0, 1.27, 0], dist: 3.0 },
  head: { target: [0, 1.3, 0], dist: 3.6 },
  body: { target: [0, 0.88, 0], dist: 4.9 },
};

function characterView(kind, { canvas, look, width, height }) {
  const creator = kind === 'creator';
  const st = makeStage(canvas, width, height, {
    camera: creator ? [1.0, 1.35, 5.0] : [1.25, 1.3, 4.9],
    fov: 24,
    exposure: 1.02,
    aperture: 0.0016,
    orbit: { target: new THREE.Vector3(0, 0.86, 0), minDist: 1.9, maxDist: 9, autoRotate: !creator, autoRotateSpeed: 1.4, maxPolar: 1.55 },
  });
  backdrop(st.scene, creator ? '#f3e3c9' : '#f6dcc4', creator ? '#f1d2b1' : '#f3c9a8', creator ? 0xe9c9a4 : 0xeec0a0);
  studioLights(st.scene);
  turntable(st.scene, creator ? null : '하은 · Ha-eun');

  if (creator) {
    // A work table: balls of clay in the palette and a modelling tool.
    const cols = [0xd8472c, 0x3f6fd1, 0x8db67a, 0xe8b84a, 0xc6a0dc, 0x17171b, 0xf3efe6];
    cols.forEach((c, i) => {
      const a = -2.2 + i * 0.36;
      const b = ball(0.085 + (i % 3) * 0.012, clay(c), 1, 0.82, 1, 0.03);
      b.position.set(Math.sin(a) * 1.45, 0.07, Math.cos(a) * 1.45 - 0.5);
      st.scene.add(b);
    });
    const tool = tube(0.022, 0.012, 0.9, clay(0xc98f5a, { bump: 2 }), 12);
    tool.rotation.set(Math.PI / 2, 0, 0.9);
    tool.position.set(1.25, 0.03, 0.75);
    st.scene.add(tool);
  }

  let ch = null;
  const mount = new THREE.Group();
  mount.position.y = 0.15;
  st.scene.add(mount);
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

function setView(kind, { canvas, look, width, height }) {
  const street = kind === 'street';
  const st = makeStage(canvas, width, height, street
    ? { camera: [4.2, 3.1, 8.3], fov: 24, exposure: 1.22, aperture: 0.0019, maxblur: 0.008, orbit: { target: new THREE.Vector3(-0.15, 0.95, -0.3), minDist: 4, maxDist: 15, minPolar: 0.5, maxPolar: 1.5, minAzimuth: -1.0, maxAzimuth: 1.25 } }
    : { camera: [5.0, 3.4, 8.7], fov: 24, exposure: 0.84, aperture: 0.0019, maxblur: 0.008, orbit: { target: new THREE.Vector3(-0.35, 1.0, -0.5), minDist: 4, maxDist: 15, minPolar: 0.5, maxPolar: 1.45, minAzimuth: -0.35, maxAzimuth: 1.2 } });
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
  id: 'clay',
  name: 'Clay Seoul',
  ko: '클레이 서울',
  tagline: 'A stop-motion miniature you want to pick up.',
  pitch: 'Everything is modelling clay on a tabletop: thumb-pressed surfaces, rounded edges, tiny sets under warm lamps, shallow focus, and movement on twos like a stop-motion film. It is the warmest and most forgiving direction, and it makes food, props and small gestures the stars.',
  character: 'About 2.6 heads tall. Glossy bead eyes with a coloured iris, a clay sliver for her winged liner, hair in thick sculpted chunks, the leather jacket as a shinier clay with rolled silver zips. Her edge comes from pose and props, not from a detailed face.',
  world: 'Each location is a set on a board: you see the edge of the base and the paper backdrop behind it. Night scenes are lit by real small lamps in the set; steam is cotton wool that moves in steps.',
  strengths: [
    'Hides low-poly limits: lumpy and uneven is the look, so procedural geometry reads as intentional.',
    'Food, signage and Hangul props become collectable objects, which suits vocabulary pickup.',
    'Cheapest to extend: new places and outfits are more clay shapes, no textures to paint.',
  ],
  risks: [
    'Faces stay simple, so romance has to be carried by writing, voice and the 2D portraits.',
    'Needs depth of field and soft shadows to sell the scale; weaker phones lose some of the charm.',
    'A whole walkable district needs the miniature framing kept, or it starts to look like plain 3D.',
  ],
  swatches: ['#f3c9a8', '#e8622c', '#17171b', '#41659b', '#8db67a', '#f6ead6'],
  fonts: ['700 54px "Jua"', '400 40px "Gaegu"', '700 40px "Gaegu"', '400 48px "Black Han Sans"'],
  theme: {
    vars: {
      '--c-bg': '#ead5b8', '--c-panel': '#f8eedd', '--c-ink': '#4a2f1d', '--c-sub': '#8c6a4f', '--c-line': '#d7b993',
      '--c-accent': '#e8622c', '--c-accent-ink': '#fff6ea', '--c-radius': '18px',
      '--c-font': '"Gaegu", "Jua", sans-serif', '--c-head-font': '"Jua", sans-serif',
      '--c-shadow': '0 3px 0 #c9a77c',
    },
    css: `
      :root[data-style="clay"] .side.creator { background: #ead5b8 radial-gradient(circle at 30% 0%, #f3e3c9, #e2c7a3); font-size: 17px; }
      :root[data-style="clay"] .cr-chip, :root[data-style="clay"] .cr-btn { font-size: 16px; font-weight: 700; border-width: 2px; }
      :root[data-style="clay"] .cr-tab { border-width: 2px; border-radius: 22px 22px 16px 16px; }
      :root[data-style="clay"] .cr-chip.on, :root[data-style="clay"] .cr-tab.on { box-shadow: 0 3px 0 #a8421c; }
      :root[data-style="clay"] .cr-swatch { width: 38px; height: 38px; border: 3px solid #f8eedd; box-shadow: 0 3px 0 #c9a77c, inset 0 -5px 6px rgba(0,0,0,0.12), inset 0 5px 6px rgba(255,255,255,0.3); }
      :root[data-style="clay"] .cr-label .en, :root[data-style="clay"] .cr-end { font-size: 14px; }
    `,
  },
  createView(kind, ctx) {
    return kind === 'haeun' || kind === 'creator' ? characterView(kind, ctx) : setView(kind, ctx);
  },
};


