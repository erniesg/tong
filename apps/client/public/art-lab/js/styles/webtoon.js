// Direction 2 · Webtoon Ink: a tall manhwa heroine in a flat, graphic world.
// Hard two-tone cel shading, tinted ink lines, screentone at the shadow edge,
// a painted face, and cinematic eye-level cameras framed like panels.
import * as THREE from 'three';
import { canvasTex, textTex, disposeTree, makeOrbit, makeFramer } from '../shared/util.js';
import { PALETTES } from '../shared/look.js';
import { makeEnv, makeKit } from './webtoon/kit.js';
import { buildCharacter } from './webtoon/character.js';
import { buildStreet, buildStudio } from './webtoon/sets.js';

// The same indices as the shared palettes, re-inked for flat cel colour.
const PAL = {
  skin: ['#ffe6d6', '#f8d2b6', '#e9b48e', '#c88f68', '#93603f'],
  hair: ['#221d2e', '#43302a', '#7a4d33', '#cfa268', '#f08fb0', '#5d78d2', '#e4e0da'],
  eye: ['#7a4524', '#a0683a', '#2b2a36', '#4f86b8', '#5f9a58'],
  top: ['#2a2835', '#f7f3ec', '#e2492e', '#3f74e0', '#86c07a', '#f2bd45', '#c9a2ea'],
  bottom: ['#4a74b8', '#272530', '#e3d8c4', '#7f9469', '#963f44'],
  shoe: ['#f7f3ec', '#262430', '#e2492e'],
};
void PALETTES;

/** Renderer + camera + an optional screen-space overlay (panel frame, caption box). */
function makeStage(canvas, w, h, o) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;

  const env = makeEnv({ ...o.env, dot: (o.env?.dot ?? 6) * dpr });
  const K = makeKit(env);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov ?? 30, w / h, 0.1, 120);
  camera.position.set(...o.camera);
  const controls = makeOrbit(camera, canvas, o.orbit);

  // Overlay: panel border and caption, drawn in pixels.
  const hud = new THREE.Scene();
  const hcam = new THREE.OrthographicCamera(0, w, h, 0, -1, 1);
  const frame = new THREE.Group();
  hud.add(frame);
  let caption = null;
  function layout(W, H) {
    for (const c of [...frame.children]) {
      frame.remove(c);
      c.geometry.dispose();
    }
    if (o.panel === false) return;
    const gut = 10;
    const ln = 3;
    const bar = (x, y, bw, bh, col) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
      m.position.set(x + bw / 2, y + bh / 2, 0);
      frame.add(m);
    };
    const paper = 0xfbf8f2;
    const ink = 0x221a2e;
    bar(0, 0, W, gut, paper);
    bar(0, H - gut, W, gut, paper);
    bar(0, 0, gut, H, paper);
    bar(W - gut, 0, gut, H, paper);
    bar(gut, gut, W - gut * 2, ln, ink);
    bar(gut, H - gut - ln, W - gut * 2, ln, ink);
    bar(gut, gut, ln, H - gut * 2, ink);
    bar(W - gut - ln, gut, ln, H - gut * 2, ink);
    if (caption) {
      const ch = Math.max(30, Math.min(46, H * 0.058));
      const cw = ch * caption.userData.aspect;
      caption.scale.set(cw, ch, 1);
      caption.position.set(gut + 16 + cw / 2, H - gut - 16 - ch / 2, 0.5);
    }
  }
  if (o.caption) {
    const tex = canvasTex(1024, 128, (g, cw, chh) => {
      g.font = '400 64px "Black Han Sans"';
      const tw = Math.ceil(g.measureText(o.caption).width) + 64;
      g.canvas.width = tw;
      g.font = '400 64px "Black Han Sans"';
      g.fillStyle = '#221a2e';
      g.fillRect(0, 0, tw, chh);
      g.fillStyle = '#fff6d8';
      g.fillRect(6, 6, tw - 12, chh - 12);
      g.fillStyle = '#221a2e';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillText(o.caption, tw / 2, chh / 2 + 4);
      void cw;
    });
    const aspect = tex.image.width / tex.image.height;
    caption = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    caption.userData.aspect = aspect;
    hud.add(caption);
  }
  layout(w, h);

  return {
    renderer, scene, camera, controls, env, K,
    cam(p, t) {
      controls.autoRotate = false;
      camera.position.set(...p);
      controls.target.set(...t);
      controls.update();
    },
    render() {
      controls.update();
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
      renderer.render(hud, hcam);
    },
    resize(nw, nh) {
      renderer.setSize(nw, nh, false);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      hcam.right = nw;
      hcam.top = nh;
      hcam.updateProjectionMatrix();
      layout(nw, nh);
    },
    dispose() {
      controls.dispose();
      disposeTree(scene);
      disposeTree(hud);
      if (scene.background && scene.background.isTexture) scene.background.dispose();
      renderer.dispose();
    },
  };
}

/** Character-sheet backdrop: flat colour, a screentone fade and big type, fixed to the screen. */
function sheetBackdrop(scene, o) {
  scene.background = canvasTex(1024, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, o.top);
    gr.addColorStop(1, o.bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // screentone: dots growing towards one corner
    g.fillStyle = o.dots;
    const step = 22;
    for (let y = 0; y < h + step; y += step) {
      for (let x = 0; x < w + step; x += step) {
        const ox = (Math.round(y / step) % 2) * (step / 2);
        const d = Math.hypot(x + ox - w * 1.02, y - h * 0.02) / (w * 1.15);
        const r = Math.max(0, 1 - d * 1.35) * step * 0.62;
        if (r > 0.6) {
          g.beginPath();
          g.arc(x + ox, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    if (o.word) {
      g.save();
      g.translate(w * 0.5, h * 0.5);
      g.font = `400 ${o.wordSize || 300}px "Black Han Sans"`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = o.wordColor;
      g.fillText(o.word, 0, o.wordY ?? -40);
      g.restore();
    }
    // floor band
    g.fillStyle = o.floor;
    g.beginPath();
    g.moveTo(0, h * 0.79);
    g.lineTo(w, h * 0.76);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();
    g.strokeStyle = o.line;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, h * 0.79);
    g.lineTo(w, h * 0.76);
    g.stroke();
  });
}

const FRAMES = {
  face: { target: [0, 1.6, 0], dist: 1.25 },
  head: { target: [0, 1.58, 0], dist: 1.7 },
  body: { target: [0, 0.9, 0], dist: 5.6 },
};

function characterView(kind, { canvas, look, width, height }) {
  const creator = kind === 'creator';
  const st = makeStage(canvas, width, height, {
    camera: creator ? [0.7, 1.15, 5.4] : [1.0, 1.1, 5.3],
    fov: 24,
    env: { light: [0.55, 0.75, 0.7], shade: [0.7, 0.62, 0.86], rimDir: [-0.7, 0.35, -0.6], rimCol: 0xffffff, ink: 0x2c1d3d },
    orbit: { target: new THREE.Vector3(0, 0.9, 0), minDist: 0.9, maxDist: 8, autoRotate: !creator, autoRotateSpeed: 1.6, minPolar: 0.9, maxPolar: 1.72 },
    panel: true,
    caption: creator ? '연습생 프로필' : '하은 · HA-EUN',
  });
  sheetBackdrop(st.scene, creator
    ? { top: '#dff3ee', bottom: '#c5e6ea', dots: 'rgba(120,190,200,0.5)', floor: '#f4fbf9', line: '#221a2e', word: 'TRAINEE', wordColor: 'rgba(255,255,255,0.75)', wordSize: 200, wordY: -260 }
    : { top: '#f9d7e0', bottom: '#e9c8f2', dots: 'rgba(214,120,170,0.55)', floor: '#fbeef3', line: '#221a2e', word: '하은', wordColor: 'rgba(255,255,255,0.7)', wordSize: 430, wordY: -120 });

  let ch = null;
  function setLook(next) {
    if (ch) {
      st.scene.remove(ch.group);
      disposeTree(ch.group);
    }
    ch = buildCharacter(st.K, next, PAL);
    ch.setPose(creator ? 'idle' : 'hip');
    st.scene.add(ch.group);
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
    ? {
      camera: [-2.1, 1.22, 5.6], fov: 34, caption: '홍대 · 밤 11시',
      env: { light: [-0.4, 0.8, 0.5], lit: [0.6, 0.58, 0.9], shade: [0.3, 0.27, 0.56], rimDir: [0.6, 0.3, -0.7], rimCol: 0x8fe9ff, ink: 0x170f2b, pointPos: [0.5, 1.7, 0.85], pointCol: [1.5, 1.12, 0.8], pointRange: 3.7, pointMix: 1 },
      orbit: { target: new THREE.Vector3(0.6, 1.17, -0.3), minDist: 2.5, maxDist: 9.5, minPolar: 1.1, maxPolar: 1.62, minAzimuth: -1.15, maxAzimuth: 0.7 },
    }
    : {
      camera: [1.6, 1.35, 4.0], fov: 40, caption: '온새 연습실 · 오후 4시',
      env: { light: [-0.62, 0.6, 0.5], lit: [1.04, 1.0, 0.94], shade: [0.72, 0.68, 0.9], rimDir: [-0.8, 0.3, -0.4], rimCol: 0xfff4d8, ink: 0x3a2a4a },
      orbit: { target: new THREE.Vector3(-0.6, 1.1, -1.0), minDist: 2.2, maxDist: 6.0, minPolar: 1.15, maxPolar: 1.62, minAzimuth: -0.2, maxAzimuth: 1.0 },
    });
  const set = street ? buildStreet(st, look, PAL) : buildStudio(st, look, PAL);
  return {
    frame(dt, t) {
      set.tick(t, dt);
      st.render();
    },
    resize: st.resize,
    dispose() {
      set.dispose?.();
      st.dispose();
    },
    cam: st.cam,
  };
}

export default {
  id: 'webtoon',
  name: 'Webtoon Ink',
  ko: '웹툰 잉크',
  tagline: 'A manhwa heroine you step into the panel with.',
  pitch: 'Tall, slim webtoon proportions and a hand-painted face, in a world of flat graphic colour: hard two-tone shading, plum ink lines, screentone dots at the shadow edge, neon and window-light as bold shapes. Cameras sit at eye level and frame every place like a panel, with a caption box in the corner. This is the romance direction: it puts the characters first.',
  character: 'About 6.5 heads tall with a real jaw, long legs and joints that pose. Her face is painted in 2D and projected on, so the winged liner, lashes, double-eyelid crease and the cool look in her eyes are drawn, not modelled. Black hair in sleek sheets with a cut highlight band; her left ear is tucked clear for the cross earring.',
  world: 'Flat colour planes, gradient skies and layered silhouettes. Night is violet and teal with a hard-edged pool of warm tent light; day is airy with window light as cut shapes on the floor. No textures to speak of: the drawing is the style.',
  strengths: [
    'The strongest character appeal of the five, and it matches the 2D webtoon and portrait art the game already ships.',
    'Faces carry emotion: expressions are repainted textures, cheap to add per story beat.',
    'Reads well on small phone screens: big shapes, strong contrast, crisp lines.',
  ],
  risks: [
    'Tall characters need real animation (walks, sits, gestures) to avoid looking stiff; the most animation work of the five.',
    'Every outfit and hairstyle has to be modelled cleanly; rough geometry shows more than in clay or low-poly.',
    'Flat worlds can feel empty unless each location gets a designed composition and lighting shapes.',
  ],
  swatches: ['#221d2e', '#ffe6d6', '#e2492e', '#6a4bd6', '#39c6c9', '#fff6d8'],
  fonts: ['400 64px "Black Han Sans"', '700 40px "Noto Sans KR"', '900 40px "Noto Sans KR"', '400 40px "Do Hyeon"'],
  palettes: PAL,
  theme: {
    vars: {
      '--c-bg': '#fbf8f2', '--c-panel': '#ffffff', '--c-ink': '#221a2e', '--c-sub': '#6b6178', '--c-line': '#221a2e',
      '--c-accent': '#ff4f7b', '--c-accent-ink': '#ffffff', '--c-radius': '4px',
      '--c-font': '"Noto Sans KR", sans-serif', '--c-head-font': '"Black Han Sans", "Noto Sans KR", sans-serif',
      '--c-shadow': '3px 3px 0 #221a2e',
    },
    css: `
      :root[data-style="webtoon"] .side.creator { background: #fbf8f2 radial-gradient(circle at 1px 1px, rgba(34,26,46,0.16) 1.2px, transparent 1.6px) 0 0 / 9px 9px; border-left: 3px solid #221a2e; }
      :root[data-style="webtoon"] .cr-head { padding-bottom: 12px; }
      :root[data-style="webtoon"] .cr-title { position: relative; display: inline-flex; background: #fff; border: 3px solid #221a2e; border-radius: 22px; padding: 10px 18px 8px; box-shadow: 4px 4px 0 #221a2e; }
      :root[data-style="webtoon"] .cr-title::after { content: ''; position: absolute; left: 26px; bottom: -13px; width: 18px; height: 18px; background: #fff; border-right: 3px solid #221a2e; border-bottom: 3px solid #221a2e; transform: skewX(28deg) rotate(45deg); }
      :root[data-style="webtoon"] .cr-title .ko { font-size: 25px; letter-spacing: 0.01em; }
      :root[data-style="webtoon"] .cr-title .en { color: #6b6178; font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
      :root[data-style="webtoon"] .cr-tabs { padding-top: 14px; gap: 8px; }
      :root[data-style="webtoon"] .cr-tab, :root[data-style="webtoon"] .cr-chip, :root[data-style="webtoon"] .cr-btn { border-width: 2px; font-weight: 700; background: #fff; }
      :root[data-style="webtoon"] .cr-tab .ko { font-size: 18px; font-weight: 400; }
      :root[data-style="webtoon"] .cr-tab.on, :root[data-style="webtoon"] .cr-chip.on { background: #ff4f7b; border-color: #221a2e; color: #fff; transform: translate(-1px, -1px); box-shadow: 4px 4px 0 #221a2e; }
      :root[data-style="webtoon"] .cr-rows { margin: 0 14px 10px; padding: 4px 14px 8px; background: #fff; border: 3px solid #221a2e; box-shadow: 4px 4px 0 #221a2e; }
      :root[data-style="webtoon"] .cr-row { border-bottom: 2px dashed rgba(34,26,46,0.25); }
      :root[data-style="webtoon"] .cr-label .ko { font-size: 17px; }
      :root[data-style="webtoon"] .cr-label .en { font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; font-size: 11px; }
      :root[data-style="webtoon"] .cr-swatch { border-radius: 4px; border: 2px solid #221a2e; box-shadow: 2px 2px 0 #221a2e; }
      :root[data-style="webtoon"] .cr-swatch.on { outline: 3px solid #ff4f7b; outline-offset: 2px; transform: translate(-1px, -1px); }
      :root[data-style="webtoon"] .cr-foot { border-top: 3px solid #221a2e; background: #fff6d8; }
      :root[data-style="webtoon"] .cr-btn:active, :root[data-style="webtoon"] .cr-chip:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 #221a2e; }
      :root[data-style="webtoon"] .cr-range input { accent-color: #ff4f7b; }
      @media (max-width: 860px), (max-height: 720px) {
        :root[data-style="webtoon"] .side.creator { border-left: 0; border-top: 3px solid #221a2e; }
        :root[data-style="webtoon"] .cr-head { padding-top: 8px; padding-bottom: 6px; }
        :root[data-style="webtoon"] .cr-title { display: none; }
        :root[data-style="webtoon"] .cr-tabs { padding-top: 0; gap: 6px; }
        :root[data-style="webtoon"] .cr-tab { padding-top: 4px; padding-bottom: 4px; }
        :root[data-style="webtoon"] .cr-tab .ko { font-size: 15px; }
        :root[data-style="webtoon"] .cr-rows { margin: 0 10px 8px; padding: 2px 12px 6px; box-shadow: 3px 3px 0 #221a2e; }
        :root[data-style="webtoon"] .cr-foot { padding-top: 6px; padding-bottom: 6px; }
      }
    `,
  },
  createView(kind, ctx) {
    return kind === 'haeun' || kind === 'creator' ? characterView(kind, ctx) : setView(kind, ctx);
  },
};
