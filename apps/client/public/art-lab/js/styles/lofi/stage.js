// Lo-fi stage: the scene is drawn small, quantised with ordered dithering, then
// blown up with hard pixels and finished like camcorder footage (scanlines,
// chroma fringe, vignette, tracking band) with a viewfinder display on top.
import * as THREE from 'three';
import { disposeTree, makeOrbit } from '../../shared/util.js';
import { SNAP } from './kit.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const DITHER = `
uniform sampler2D tA; uniform vec2 uSize; uniform float uLevels; uniform float uExposure; uniform float uSat;
varying vec2 vUv;
float bayer(vec2 p){
  int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
  float m[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
  return (m[x + y * 4] + 0.5) / 16.0;
}
void main(){
  vec3 c = texture2D(tA, vUv).rgb * uExposure;
  c = c / (1.0 + max(c - 0.75, 0.0) * 0.9);            // soft shoulder so lamps keep colour
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = clamp((c - 0.5) * 1.08 + 0.5, 0.0, 1.0);
  float d = bayer(floor(vUv * uSize)) - 0.5;
  c = floor(c * uLevels + 0.5 + d * 0.95) / uLevels;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const TAPE = `
uniform sampler2D tB; uniform sampler2D tHud; uniform vec2 uSize; uniform vec2 uRes; uniform float uTime;
varying vec2 vUv;
vec2 sharp(vec2 uv){
  vec2 p = uv * uSize; vec2 i = floor(p); vec2 f = p - i;
  vec2 w = max(fwidth(p), vec2(1e-4));
  return (i + 0.5 + clamp((f - 0.5) / w, -0.5, 0.5)) / uSize;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv; vec2 cc = uv - 0.5; float r2 = dot(cc, cc);
  float band = smoothstep(0.02, 0.0, abs(uv.y - fract(uTime * 0.06)));
  uv.x += band * 0.004 * sin(uv.y * 700.0 + uTime * 40.0);
  vec2 off = cc * (0.0011 + r2 * 0.016);
  vec3 c;
  c.r = texture2D(tB, sharp(uv + off)).r;
  c.g = texture2D(tB, sharp(uv)).g;
  c.b = texture2D(tB, sharp(uv - off)).b;
  float row = fract(uv.y * uSize.y);
  c *= mix(1.0, 0.84, smoothstep(0.5, 0.95, row));
  c += band * 0.07;
  c += (hash(floor(vUv * uRes * 0.5) + floor(uTime * 24.0)) - 0.5) * 0.045;
  vec4 h = texture2D(tHud, sharp(vUv));
  c = mix(c, h.rgb, h.a);
  c *= 1.0 - 0.6 * smoothstep(0.16, 0.6, r2);
  gl_FragColor = vec4(c, 1.0);
}`;

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ fov?: number, camera: number[], orbit: object, hud: { title?: string, sub?: string, clock?: number[] },
 *           sway?: number, levels?: number, exposure?: number, sat?: number }} o
 */
export function makeStage(canvas, w, h, o) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov ?? 42, w / h, 0.1, 90);
  camera.position.set(...o.camera);
  const controls = makeOrbit(camera, canvas, o.orbit);

  const rtA = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const rtB = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const hudCanvas = document.createElement('canvas');
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.NoColorSpace;
  hudTex.generateMipmaps = false;
  hudTex.minFilter = THREE.LinearFilter;

  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const size = new THREE.Vector2(4, 4);
  const dither = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: DITHER, depthTest: false, depthWrite: false,
    uniforms: { tA: { value: rtA.texture }, uSize: { value: size }, uLevels: { value: o.levels ?? 14 }, uExposure: { value: o.exposure ?? 1 }, uSat: { value: o.sat ?? 1.18 } },
  });
  const tape = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: TAPE, depthTest: false, depthWrite: false,
    uniforms: { tB: { value: rtB.texture }, tHud: { value: hudTex }, uSize: { value: size }, uRes: { value: new THREE.Vector2(w, h) }, uTime: { value: 0 } },
  });
  const quad = new THREE.Mesh(quadGeo, dither);
  quad.frustumCulled = false;

  let lowW = 4;
  let lowH = 4;
  function alloc(nw, nh) {
    const s = nw >= 800 ? Math.max(2, Math.round(nw / 440)) : Math.max(1.5, nw / 300);
    lowW = Math.max(120, Math.round(nw / s));
    lowH = Math.max(90, Math.round(nh / s));
    rtA.setSize(lowW, lowH);
    rtB.setSize(lowW, lowH);
    size.set(lowW, lowH);
    SNAP.value.set(lowW / 2, lowH / 2);
    hudCanvas.width = lowW;
    hudCanvas.height = lowH;
    hudKey = '';
  }

  // Viewfinder display, drawn at the low resolution so its pixels match the picture.
  let hudKey = '';
  const hud = o.hud || {};
  const clock0 = hud.clock || [23, 24, 7];
  function drawHud(t) {
    const blink = Math.floor(t * 1.6) % 2 === 0;
    const secs = Math.floor(t);
    const key = `${blink}|${secs}|${lowW}`;
    if (key === hudKey) return;
    hudKey = key;
    const g = hudCanvas.getContext('2d', { willReadFrequently: true });
    const W = lowW;
    const H = lowH;
    g.clearRect(0, 0, W, H);
    const small = W < 300;
    const font = small ? '10px "Galmuri9", "Galmuri11", monospace' : '12px "Galmuri11", monospace';
    const lh = small ? 11 : 13;
    g.font = font;
    g.textBaseline = 'top';
    const m = small ? 7 : 12;
    const text = (s, x, y, c = '#ffffff', align = 'left') => {
      // whole-pixel positions keep the pixel font crisp
      g.textAlign = 'left';
      const tx = align === 'right' ? Math.round(x - g.measureText(s).width) : x;
      g.fillStyle = '#10101c';
      g.fillText(s, tx + 1, y + 1);
      g.fillStyle = c;
      g.fillText(s, tx, y);
    };
    // corner brackets
    g.fillStyle = '#ffffff';
    const L = small ? 9 : 14;
    for (const [x, y, sx, sy] of [[m - 5, m - 5, 1, 1], [W - m + 4, m - 5, -1, 1], [m - 5, H - m + 4, 1, -1], [W - m + 4, H - m + 4, -1, -1]]) {
      g.fillRect(sx > 0 ? x : x - L + 1, y, L, 1);
      g.fillRect(x, sy > 0 ? y : y - L + 1, 1, L);
    }
    // REC + tape counter
    if (blink) {
      g.fillStyle = '#ff2b3a';
      g.beginPath();
      g.arc(m + 4, m + 6, small ? 3 : 4, 0, Math.PI * 2);
      g.fill();
    }
    text('REC', m + 11, m, '#ffffff');
    const run = 12 * 60 + 47 + secs;
    text(`SP  0:${pad2(Math.floor(run / 60) % 60)}:${pad2(run % 60)}`, m, m + lh);
    // battery
    const bx = W - m - 24;
    const by = m + 1;
    g.fillStyle = '#10101c';
    g.fillRect(bx, by + 1, 23, 10);
    g.fillStyle = '#ffffff';
    g.fillRect(bx - 1, by, 23, 10);
    g.fillRect(bx + 22, by + 3, 2, 4);
    g.fillStyle = '#10101c';
    g.fillRect(bx, by + 1, 21, 8);
    g.fillStyle = '#b6ff3a';
    for (let i = 0; i < 3; i++) g.fillRect(bx + 1 + i * 5, by + 2, 4, 6);
    if (!small) text('TONG-CAM', W - m, m + lh + 1, '#ffffff', 'right');
    // date and time
    let s = clock0[2] + secs;
    let mi = clock0[1] + Math.floor(s / 60);
    const hr = (clock0[0] + Math.floor(mi / 60)) % 24;
    s %= 60;
    mi %= 60;
    text('2003.11.02', m, H - m - lh * 2 + 1, '#ffe14a');
    text(`${hr >= 12 ? 'PM' : 'AM'} ${pad2(hr % 12 || 12)}:${pad2(mi)}:${pad2(s)}`, m, H - m - lh + 1, '#ffe14a');
    if (hud.title) text(hud.title, W - m, H - m - lh * 2 + 1, '#ffffff', 'right');
    if (hud.sub) text(hud.sub, W - m, H - m - lh + 1, '#7cf4ff', 'right');
    // harden the edges
    const img = g.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 120 ? 255 : 0;
    g.putImageData(img, 0, 0);
    hudTex.needsUpdate = true;
  }

  alloc(w, h);
  let frozen = false;
  const q0 = new THREE.Quaternion();
  const extra = [];

  return {
    renderer, scene, camera, controls,
    /** Things with their own render targets (a mirror) to free on dispose. */
    own(x) {
      extra.push(x);
    },
    cam(p, t) {
      frozen = true;
      controls.autoRotate = false;
      camera.position.set(...p);
      controls.target.set(...t);
      controls.update();
    },
    render(t) {
      controls.update();
      q0.copy(camera.quaternion);
      const sway = frozen ? 0 : (o.sway ?? 0);
      if (sway) {
        camera.rotateX(sway * 0.012 * Math.sin(t * 1.3) + sway * 0.005 * Math.sin(t * 3.1));
        camera.rotateY(sway * 0.014 * Math.sin(t * 0.9 + 1.0) + sway * 0.004 * Math.sin(t * 2.7));
        camera.rotateZ(sway * 0.006 * Math.sin(t * 0.7 + 2.0));
      }
      drawHud(t);
      renderer.setRenderTarget(rtA);
      renderer.render(scene, camera);
      camera.quaternion.copy(q0);
      quad.material = dither;
      renderer.setRenderTarget(rtB);
      renderer.render(quad, quadCam);
      quad.material = tape;
      tape.uniforms.uTime.value = frozen ? 0.01 : t;
      renderer.setRenderTarget(null);
      renderer.render(quad, quadCam);
    },
    resize(nw, nh) {
      renderer.setSize(nw, nh, false);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      tape.uniforms.uRes.value.set(nw, nh);
      alloc(nw, nh);
    },
    dispose() {
      controls.dispose();
      disposeTree(scene);
      scene.background?.dispose?.();
      for (const x of extra) x.dispose?.();
      rtA.dispose();
      rtB.dispose();
      hudTex.dispose();
      quadGeo.dispose();
      dither.dispose();
      tape.dispose();
      renderer.dispose();
    },
  };
}

/** Dithered vertical gradient as the scene background. */
export function gradientBg(scene, stops) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  stops.forEach(([p, col]) => gr.addColorStop(p, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  scene.background = t;
  return t;
}
