// Ha-eun's existing sculpted reference model under six looks, side by side.
// One model, one camera; each column swaps the material and lights, renders to
// its own target, and a screen shader finishes that look. This answers "which
// rendering direction" on a character that is already well made.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MODEL = './models/haeun.glb';
const canvas = document.getElementById('c');
const msg = document.getElementById('msg');
const labels = document.getElementById('labels');
if (new URLSearchParams(location.search).has('shot')) document.body.classList.add('shot');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COMMON = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uFeet;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
  vec3 srgb(vec3 c){ return pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2)); }
  float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float floorShadow(vec2 uv){ vec2 d = (uv - vec2(0.5, uFeet)) / vec2(0.34, 0.03); return exp(-dot(d, d)); }
`;

/** Sample the colour map at a blurrier mip so baked skin and cloth detail turns into flat colour. */
function flatten(mat, bias, extra = '') {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv, ${bias.toFixed(1)} );
        diffuseColor *= sampledDiffuseColor;
        ${extra}
      #endif`);
  };
  return mat;
}

function gradientMap(steps) {
  const t = new THREE.DataTexture(new Uint8Array(steps.flatMap((v) => [v, v, v, 255])), steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const post = (frag) => new THREE.ShaderMaterial({
  vertexShader: VERT,
  fragmentShader: COMMON + frag,
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uFeet: { value: 0.08 } },
  depthTest: false,
  depthWrite: false,
});

/** Each look: label, target scale, material factory, lights and the finishing shader. */
const LOOKS = [
  {
    name: 'As sculpted', note: 'the reference, untouched',
    scale: 1,
    material: (m) => m,
    lights: () => [new THREE.HemisphereLight(0xffffff, 0x8a8078, 0.5), dir(0xffffff, 2.2, [2, 4, 5])],
    env: true,
    post: post(`void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec3 bg = mix(vec3(0.42,0.41,0.40), vec3(0.72,0.70,0.68), vUv.y) * (1.0 - 0.35*floorShadow(vUv));
      gl_FragColor = vec4(mix(bg, srgb(aces(c.rgb)), c.a), 1.0); }`),
  },
  {
    name: 'Cel anime', note: 'flat colour, hard shadow, ink line',
    scale: 1,
    outline: 0.0016,
    material: (m) => flatten(new THREE.MeshToonMaterial({ map: m.map, gradientMap: gradientMap([150, 215, 255]) }), 1.6, `
      float l = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));
      diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 1.5);
      diffuseColor.rgb = max(diffuseColor.rgb * 1.1, vec3(0.05, 0.05, 0.1));`),
    lights: () => [new THREE.AmbientLight(0xffffff, 0.3), dir(0xffffff, 3.0, [-1.2, 2.4, 5])],
    post: post(`void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec2 p = vUv * uRes / 9.0; float dots = smoothstep(0.42, 0.36, length(fract(p) - 0.5) / (0.35 + 0.65 * vUv.y));
      vec3 bg = mix(vec3(0.99,0.80,0.86), vec3(0.80,0.78,0.98), vUv.y);
      bg = mix(bg, vec3(1.0), dots * 0.35 * (1.0 - vUv.y));
      bg *= 1.0 - 0.25*floorShadow(vUv);
      gl_FragColor = vec4(mix(bg, srgb(c.rgb), c.a), 1.0); }`),
  },
  {
    name: 'Gouache', note: 'painted strokes on paper',
    scale: 1,
    material: (m) => flatten(new THREE.MeshStandardMaterial({ map: m.map, roughness: 1, metalness: 0 }), 1.0, 'diffuseColor.rgb = max(diffuseColor.rgb, vec3(0.03, 0.03, 0.05));'),
    lights: () => [new THREE.HemisphereLight(0xfff0dc, 0x6f86c0, 1.1), dir(0xffe6c8, 3.2, [2.5, 4, 4.5])],
    post: post(`
      vec4 kuwahara(vec2 uv){ const int R = 3; vec2 px = 1.0 / uRes; vec4 best = vec4(0.0); float bestVar = 1e9;
        for (int q = 0; q < 4; q++) { vec2 s = vec2(q == 0 || q == 2 ? -1.0 : 1.0, q < 2 ? -1.0 : 1.0); vec4 m = vec4(0.0); vec3 m2 = vec3(0.0);
          for (int j = 0; j <= R; j++) for (int i = 0; i <= R; i++) { vec4 c = texture2D(tDiffuse, uv + vec2(float(i), float(j)) * s * px); m += c; m2 += c.rgb * c.rgb; }
          float n = float((R + 1) * (R + 1)); m /= n; m2 = m2 / n - m.rgb * m.rgb; float v = m2.r + m2.g + m2.b; if (v < bestVar) { bestVar = v; best = m; } }
        return best; }
      void main(){ vec4 c = kuwahara(vUv);
        float wash = vnoise(vUv * vec2(3.0, 6.0) + 3.0) * 0.6 + vnoise(vUv * vec2(9.0, 18.0)) * 0.4;
        vec3 bg = mix(vec3(0.93,0.87,0.76), vec3(0.83,0.70,0.60), wash * (1.0 - vUv.y * 0.6));
        bg = mix(bg, vec3(0.45,0.35,0.42), 0.4*floorShadow(vUv));
        vec3 col = srgb(aces(c.rgb * 1.1)); col = mix(vec3(luma(col)), col, 1.35); col = col * 0.95 + vec3(0.03, 0.028, 0.04);
        col = mix(bg, col, smoothstep(0.1, 0.6, c.a));
        float grain = vnoise(vUv * uRes / 2.5) * 0.5 + vnoise(vUv * uRes / 9.0) * 0.5;
        col *= 0.93 + 0.12 * grain;
        gl_FragColor = vec4(col, 1.0); }`),
  },
  {
    name: 'Manga ink', note: 'black, screentone, one spot colour',
    scale: 1,
    material: (m) => flatten(new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.75, metalness: 0 }), 1.0),
    lights: () => [new THREE.AmbientLight(0xffffff, 0.5), dir(0xffffff, 3.4, [-3.5, 3, 3.5])],
    post: post(`
      float L(vec2 uv){ vec4 c = texture2D(tDiffuse, uv); return mix(1.0, luma(srgb(aces(c.rgb))), c.a); }
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 s = srgb(aces(c.rgb)); float l = luma(s); vec2 px = 1.3 / uRes;
        float gx = L(vUv + vec2(px.x, 0.0)) - L(vUv - vec2(px.x, 0.0)); float gy = L(vUv + vec2(0.0, px.y)) - L(vUv - vec2(0.0, px.y));
        float ax = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).a - texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).a;
        float ay = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).a - texture2D(tDiffuse, vUv - vec2(0.0, px.y)).a;
        float edge = smoothstep(0.16, 0.34, length(vec2(gx, gy))) + smoothstep(0.2, 0.6, length(vec2(ax, ay)));
        vec2 g = vUv * uRes / 5.0; g = vec2(g.x + g.y, g.x - g.y) * 0.7071; float dotR = length(fract(g) - 0.5);
        float tone = step(dotR, 0.62 * (1.0 - smoothstep(0.2, 0.62, l)));
        float ink = max(step(l, 0.2), tone);
        vec3 col = mix(vec3(0.985, 0.975, 0.955), vec3(0.07, 0.06, 0.09), ink);
        float red = smoothstep(0.16, 0.3, s.r - max(s.g, s.b)) * step(0.25, l);
        col = mix(col, vec3(0.86, 0.13, 0.22), red);
        vec2 q = vUv - vec2(0.5, 0.62); float ang = atan(q.y, q.x); float rays = step(0.82, hash(vec2(floor(ang * 60.0), 1.0))) * smoothstep(0.42, 0.75, length(q * vec2(1.0, 0.45)));
        vec3 bg = mix(vec3(0.985, 0.975, 0.955), vec3(0.07, 0.06, 0.09), rays * 0.85);
        vec2 g2 = vUv * uRes / 7.0; bg = mix(bg, vec3(0.07,0.06,0.09), step(length(fract(g2) - 0.5), 0.36 * smoothstep(0.3, 0.0, vUv.y)) * (1.0 - rays));
        col = mix(bg, col, c.a); col = mix(col, vec3(0.07, 0.06, 0.09), clamp(edge, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0); }`),
  },
  {
    name: 'Lo-fi pixel', note: 'chunky pixels, dither, neon',
    scale: 0.3,
    nearest: true,
    material: (m) => flatten(new THREE.MeshLambertMaterial({ map: m.map }), 1.0, 'diffuseColor.rgb = max(diffuseColor.rgb * 1.2, vec3(0.06, 0.05, 0.1));'),
    lights: () => [new THREE.AmbientLight(0x8f86ff, 0.9), dir(0xff5fb0, 3.0, [-4, 2.5, 3]), dir(0x4fe0ff, 2.4, [4, 2, 2]), dir(0xffffff, 2.6, [0, 3, 5])],
    post: post(`
      float bayer(vec2 p){ int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0)); int i = x + y * 4;
        float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
        float v = 0.0; for (int k = 0; k < 16; k++) if (k == i) v = m[k]; return v / 16.0 - 0.5; }
      void main(){ vec2 cell = floor(vUv * uRes); vec2 uv = (cell + 0.5) / uRes; vec4 c = texture2D(tDiffuse, uv);
        vec3 bg = mix(vec3(0.42, 0.08, 0.42), vec3(0.05, 0.04, 0.2), smoothstep(0.0, 0.75, uv.y));
        float hz = 0.2; if (uv.y < hz) { float d = (hz - uv.y); vec2 gp = vec2((uv.x - 0.5) / (d + 0.02) * 0.12, 0.06 / (d + 0.02) + uTime * 0.25);
          float line = step(0.9, fract(gp.x)) + step(0.9, fract(gp.y)); bg = mix(vec3(0.05,0.03,0.14), vec3(0.1, 0.95, 0.9), clamp(line, 0.0, 1.0) * 0.8); }
        vec3 col = mix(bg, srgb(aces(c.rgb)), step(0.5, c.a));
        col = floor(col * 6.0 + 0.5 + bayer(cell) * 0.7) / 6.0;
        col *= 0.9 + 0.1 * step(0.5, fract(vUv.y * uRes.y * 0.5 + 0.25));
        gl_FragColor = vec4(col, 1.0); }`),
  },
  {
    name: 'Soft figure', note: 'matte collectable, pastel studio',
    scale: 1,
    material: (m) => flatten(new THREE.MeshPhysicalMaterial({ map: m.map, roughness: 0.5, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.5 }), 1.2, `
      float l2 = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));
      diffuseColor.rgb = mix(vec3(l2), diffuseColor.rgb, 1.35);
      diffuseColor.rgb = max(diffuseColor.rgb, vec3(0.04, 0.04, 0.06));`),
    lights: () => [new THREE.HemisphereLight(0xffffff, 0xf2c9d2, 0.7), dir(0xfff3e6, 2.6, [2.5, 4, 4]), dir(0xffc9dc, 1.4, [-3, 2, -3])],
    env: true,
    post: post(`void main(){ vec4 c = texture2D(tDiffuse, vUv);
      vec3 bg = mix(vec3(0.99, 0.87, 0.82), vec3(0.80, 0.93, 0.90), smoothstep(0.1, 0.9, vUv.y));
      bg = mix(bg, vec3(0.80, 0.62, 0.62), 0.45*floorShadow(vUv));
      vec3 col = mix(bg, srgb(aces(c.rgb * 1.08)), c.a);
      col *= 1.0 - 0.22 * pow(length(vUv - 0.5) * 1.3, 2.0);
      gl_FragColor = vec4(col, 1.0); }`),
  },
];

function dir(color, intensity, pos) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.set(...pos);
  return l;
}

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), LOOKS[0].post);
const quadScene = new THREE.Scene();
quadScene.add(quad);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

let model = null;
let mesh = null;
let outline = null;
let box = null;
let bones = {};
let rest = {};
let yaw = 0.35;
let auto = true;
let frame = 'full';
let solo = -1;
let W = 2;
let H = 2;

LOOKS.forEach((l, i) => {
  l.group = new THREE.Group();
  for (const li of l.lights()) l.group.add(li);
  l.group.visible = false;
  scene.add(l.group);
  l.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: l.nearest ? 0 : 4 });
  if (l.nearest) l.rt.texture.minFilter = l.rt.texture.magFilter = THREE.NearestFilter;
  const d = document.createElement('div');
  d.innerHTML = `<b>${i === 0 ? '' : i + ' · '}${l.name}</b><span>${l.note}</span>`;
  labels.append(d);
  l.label = d;
});

function layout() {
  const r = canvas.getBoundingClientRect();
  W = Math.max(2, Math.round(r.width));
  H = Math.max(2, Math.round(r.height));
  renderer.setSize(W, H, false);
  const n = solo >= 0 ? 1 : LOOKS.length;
  const dpr = renderer.getPixelRatio();
  LOOKS.forEach((l, i) => {
    const shown = solo < 0 || solo === i;
    l.label.style.display = shown ? '' : 'none';
    if (!shown) return;
    const cw = W / n;
    l.rt.setSize(Math.max(2, Math.round(cw * dpr * l.scale)), Math.max(2, Math.round(H * dpr * l.scale)));
  });
  camera.aspect = W / n / H;
  camera.updateProjectionMatrix();
}

function setCamera() {
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const face = frame === 'face';
  const ty = face ? box.min.y + size.y * 0.875 : c.y + size.y * 0.02;
  const fit = face ? size.y * 0.24 : size.y * 1.16;
  const vfov = (camera.fov * Math.PI) / 180;
  const distV = fit / 2 / Math.tan(vfov / 2);
  const distH = ((face ? size.x * 0.42 : size.x * 1.25) / 2 / Math.tan(vfov / 2)) / camera.aspect;
  const dist = Math.max(distV, distH);
  camera.position.set(c.x + Math.sin(yaw) * dist, ty + (face ? 0.01 : size.y * 0.04), c.z + Math.cos(yaw) * dist);
  camera.lookAt(c.x, ty, c.z);
  const feet = new THREE.Vector3(c.x, box.min.y, c.z).project(camera);
  return feet.y * 0.5 + 0.5;
}

function render(t) {
  if (!model) return;
  if (auto) yaw = 0.35 + Math.sin(t * 0.35) * 0.6;
  if (bones.Head) {
    bones.Head.quaternion.copy(rest.Head).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02 * Math.sin(t * 0.9), 0.1 * Math.sin(t * 0.5), 0)));
    bones.Spine1?.quaternion.copy(rest.Spine1).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.012 * Math.sin(t * 1.3), 0.03 * Math.sin(t * 0.5 + 1), 0)));
  }
  const feetY = setCamera();
  const dpr = renderer.getPixelRatio();
  const n = solo >= 0 ? 1 : LOOKS.length;
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  renderer.setClearColor(0x121214, 1);
  renderer.clear();
  let col = 0;
  LOOKS.forEach((l, i) => {
    if (solo >= 0 && solo !== i) return;
    for (const o of LOOKS) o.group.visible = o === l;
    mesh.material = l.mat;
    outline.visible = !!l.outline;
    scene.environment = l.env ? env : null;
    renderer.setRenderTarget(l.rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const x = Math.round((col * W) / n);
    const w = Math.round(((col + 1) * W) / n) - x - (n > 1 ? 1 : 0);
    renderer.setViewport(x, 0, w, H);
    renderer.setScissor(x, 0, w, H);
    renderer.setScissorTest(true);
    quad.material = l.post;
    l.post.uniforms.tDiffuse.value = l.rt.texture;
    l.post.uniforms.uRes.value.set(l.rt.width, l.rt.height);
    l.post.uniforms.uTime.value = t;
    l.post.uniforms.uFeet.value = frame === 'face' ? -1 : feetY;
    renderer.render(quadScene, quadCam);
    col++;
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W, H);
  void dpr;
}

new GLTFLoader().load(MODEL, (g) => {
  model = g.scene;
  model.traverse((o) => {
    if (o.isSkinnedMesh || (o.isMesh && !mesh)) mesh = o;
    if (o.isBone) {
      bones[o.name] = o;
      rest[o.name] = o.quaternion.clone();
    }
  });
  scene.add(model);
  mesh.frustumCulled = false;
  box = new THREE.Box3().setFromObject(model);
  const original = mesh.material;
  for (const l of LOOKS) l.mat = l.material(original);
  // Ink line: the same skinned mesh pushed out along its normals, back faces only.
  const ink = new THREE.MeshBasicMaterial({ color: 0x2a1b3a, side: THREE.BackSide });
  ink.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3( position ) + normalize( objectNormal ) * 0.0016;');
  };
  outline = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, ink) : new THREE.Mesh(mesh.geometry, ink);
  if (mesh.isSkinnedMesh) outline.bind(mesh.skeleton, mesh.bindMatrix);
  outline.frustumCulled = false;
  mesh.parent.add(outline);
  outline.position.copy(mesh.position);
  outline.quaternion.copy(mesh.quaternion);
  outline.scale.copy(mesh.scale);
  msg.remove();
  layout();
  const t0 = performance.now();
  let n = 0;
  const loop = (now) => {
    render((now - t0) / 1000);
    if (++n === 6) window.__labReady = true;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}, undefined, () => {
  msg.textContent = 'The reference model is not in this checkout. It lives outside git at assets/presets/characters/haeun/hauen.glb; link it to art-lab/models/haeun.glb to see this page.';
  window.__labReady = true;
});

new ResizeObserver(() => model && layout()).observe(canvas);
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, yaw, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (Math.abs(e.clientX - drag.x) > 4) {
    drag.moved = true;
    auto = false;
  }
  if (drag.moved) yaw = drag.yaw - (e.clientX - drag.x) * 0.01;
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && !drag.moved) {
    const r = canvas.getBoundingClientRect();
    solo = solo >= 0 ? -1 : Math.min(LOOKS.length - 1, Math.floor(((e.clientX - r.left) / r.width) * LOOKS.length));
    layout();
  }
  drag = null;
});
const bFull = document.getElementById('b-full');
const bFace = document.getElementById('b-face');
const setFrame = (f) => {
  frame = f;
  bFull.classList.toggle('on', f === 'full');
  bFace.classList.toggle('on', f === 'face');
};
bFull.addEventListener('click', () => setFrame('full'));
bFace.addEventListener('click', () => setFrame('face'));
window.__real = { setFrame, setYaw: (y) => { auto = false; yaw = y; }, setSolo: (i) => { solo = i; layout(); } };
