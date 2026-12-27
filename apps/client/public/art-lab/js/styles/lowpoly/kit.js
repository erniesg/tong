// Low-poly kit: few polygons, flat shading, no textures. Colour is flat
// material or vertex gradient; light, sky and fog do the rest.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { disposeTree, makeOrbit } from '../../shared/util.js';

export const TAU = Math.PI * 2;
export const rad = (d) => (d * Math.PI) / 180;

/** Flat-shaded matte material. Double sided so open shells never show holes. */
export function flat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: o.rough ?? 0.92,
    metalness: o.metal ?? 0,
    side: THREE.DoubleSide,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 1,
    transparent: o.opacity !== undefined,
    opacity: o.opacity ?? 1,
    depthWrite: o.depthWrite ?? true,
    vertexColors: !!o.vc,
    fog: o.fog ?? true,
  });
}
export const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const hash3 = (x, y, z, s) => {
  let h = (Math.round(x * 997) * 374761393 + Math.round(y * 997) * 668265263 + Math.round(z * 997) * 2147483647 + s * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5;
};

/** Nudge vertices by a hash of their position: shared corners move together. */
export function jitter(geo, amt = 0.02, seed = 1) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setXYZ(i, x + hash3(x, y, z, seed) * amt, y + hash3(y, z, x, seed + 3) * amt, z + hash3(z, x, y, seed + 7) * amt);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Vertex colours from a function of position (multiplies the material colour). */
export function tint(geo, fn) {
  const p = geo.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const col = fn(p.getX(i), p.getY(i), p.getZ(i));
    c[i * 3] = col.r;
    c[i * 3 + 1] = col.g;
    c[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
/** Vertical gradient between two multipliers over the geometry's height. */
export function grad(geo, lo = 0.82, hi = 1.08, tintLo = 0xffffff, tintHi = 0xffffff) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const a = new THREE.Color(tintLo).multiplyScalar(lo);
  const b = new THREE.Color(tintHi).multiplyScalar(hi);
  return tint(geo, (x, y) => a.clone().lerp(b, (y - min.y) / Math.max(1e-5, max.y - min.y)));
}

/**
 * The one mesh builder: a grid of points, rows × angles, from fn(j, a, i).
 * closed wraps around; capStart/capEnd close the first/last row with a fan;
 * thick gives an open shell real thickness (inner copy pulled towards the axis).
 */
export function grid(rows, angles, fn, o = {}) {
  const n = angles.length;
  const P = [];
  for (let j = 0; j < rows; j++) P.push(angles.map((a, i) => new THREE.Vector3(...fn(j, a, i))));
  const v = [];
  const ax = o.axis || [0, 0];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const cc = new THREE.Vector3();
  /** Emit a triangle wound so its normal points away from ref (sign -1: towards it). */
  const tri = (a, b, c, ref, sign = 1) => {
    nn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    cc.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(ref);
    if (nn.dot(cc) * sign < 0) v.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
    else v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const quad = (a, b, c, d, ref, sign) => {
    tri(a, b, c, ref, sign);
    tri(a, c, d, ref, sign);
  };
  const centroid = (pts) => pts.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  const all = centroid(P.flat());
  const m = o.closed ? n : n - 1;
  const skin = (G, sign) => {
    const rc = G.map(centroid);
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < m; i++) {
      const A = G[j][i];
      const B = G[j][(i + 1) % n];
      const C = G[j + 1][(i + 1) % n];
      const D = G[j + 1][i];
      const ref = o.closed ? rc[j].clone().add(rc[j + 1]).multiplyScalar(0.5) : new THREE.Vector3(ax[0], (A.y + B.y + C.y + D.y) / 4, ax[1]);
      quad(A, B, C, D, ref, sign);
    }
  };
  skin(P, 1);
  const cap = (row) => {
    const c = centroid(row);
    for (let i = 0; i < m; i++) tri(c, row[i], row[(i + 1) % n], all, 1);
  };
  if (o.capStart) cap(P[0]);
  if (o.capEnd) cap(P[rows - 1]);
  if (o.thick) {
    const Q = P.map((row) => row.map((p) => {
      const d = new THREE.Vector3(p.x - ax[0], 0, p.z - ax[1]);
      const len = d.length() || 1;
      return p.clone().addScaledVector(d, -Math.min(o.thick, len * 0.9) / len);
    }));
    skin(Q, -1);
    const mid = centroid([...P.flat(), ...Q.flat()]);
    for (let i = 0; i < m; i++) {
      const i2 = (i + 1) % n;
      quad(P[0][i], P[0][i2], Q[0][i2], Q[0][i], mid, 1);
      quad(P[rows - 1][i], P[rows - 1][i2], Q[rows - 1][i2], Q[rows - 1][i], mid, 1);
    }
    if (!o.closed) for (let j = 0; j < rows - 1; j++) {
      quad(P[j][0], P[j + 1][0], Q[j + 1][0], Q[j][0], mid, 1);
      quad(P[j][n - 1], P[j + 1][n - 1], Q[j + 1][n - 1], Q[j][n - 1], mid, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/** Evenly spaced angles, optionally offset so a flat face (not an edge) faces front. */
export const ring = (sides, offDeg = 0) => Array.from({ length: sides }, (_, i) => rad(offDeg) + (i / sides) * TAU);

/** A tapered prism hanging down from y0: limbs, poles, bottles, stools. */
export function prism(r0, r1, len, sides = 6, o = {}) {
  const a = ring(sides, o.off ?? 0);
  const R0 = Array.isArray(r0) ? r0 : [r0, r0];
  const R1 = Array.isArray(r1) ? r1 : [r1, r1];
  const y0 = o.y0 ?? 0;
  const rows = o.mid ? 3 : 2;
  return grid(rows, a, (j, ang) => {
    const t = j / (rows - 1);
    const k = o.mid && j === 1 ? o.mid : 1;
    const rx = (R0[0] + (R1[0] - R0[0]) * t) * k;
    const rz = (R0[1] + (R1[1] - R0[1]) * t) * k;
    return [rx * Math.sin(ang) + (o.dx || 0) * t, y0 - len * t, rz * Math.cos(ang) + (o.dz || 0) * t];
  }, { closed: true, capStart: true, capEnd: true });
}

export const box = (w, h, d, j = 0, seed = 1) => (j ? jitter(new THREE.BoxGeometry(w, h, d), j, seed) : new THREE.BoxGeometry(w, h, d));
export const ico = (r, detail = 0, j = 0, seed = 1) => (j ? jitter(new THREE.IcosahedronGeometry(r, detail), j, seed) : new THREE.IcosahedronGeometry(r, detail));

/** Polyline of thin boxes: wires, rails, string lights. */
export function wire(points, t, mat) {
  const g = new THREE.Group();
  for (let i = 0; i < points.length - 1; i++) {
    const a = new THREE.Vector3(...points[i]);
    const b = new THREE.Vector3(...points[i + 1]);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(t, t, len), mat);
    m.position.copy(a).lerp(b, 0.5);
    m.lookAt(b);
    m.castShadow = false;
    g.add(m);
  }
  return g;
}

/** A sign: text texture on a plane. The only textures this direction uses. */
export function sign(tex, h, o = {}) {
  const w = h * (tex.userData.aspect || 1);
  const mat = o.lit
    ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, toneMapped: false, color: o.color ?? 0xffffff, fog: o.fog ?? true })
    : new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.95, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return m;
}

/** Hand-made sky: three-stop vertical gradient with a soft glow around the sun. */
export function skyDome(o) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(o.top) },
      mid: { value: new THREE.Color(o.mid) },
      low: { value: new THREE.Color(o.low) },
      sunDir: { value: new THREE.Vector3(...o.sun).normalize() },
      sunCol: { value: new THREE.Color(o.sunCol ?? '#ffd9a8') },
      glow: { value: o.glow ?? 0.6 },
      midAt: { value: o.midAt ?? 0.22 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vDir; uniform vec3 top, mid, low, sunDir, sunCol; uniform float glow, midAt;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 c = h < midAt ? mix(low, mid, smoothstep(-0.04, midAt, h)) : mix(mid, top, smoothstep(midAt, 0.6, h));
        float d = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * (pow(d, 6.0) * 0.35 + pow(d, 90.0) * 0.9) * glow;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.toneMapped = false;
  const m = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 14), mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

/** Renderer + subtle bloom + the shared frame/resize/dispose plumbing. */
export function makeStage(canvas, w, h, o) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov ?? 32, w / h, 0.1, 500);
  camera.position.set(...o.camera);
  const controls = makeOrbit(camera, canvas, o.orbit);

  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), o.bloom ?? 0.22, 0.7, o.bloomThreshold ?? 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  return {
    renderer, scene, camera, controls, composer,
    cam(p, t) {
      controls.autoRotate = false;
      camera.position.set(...p);
      controls.target.set(...t);
      controls.update();
    },
    render() {
      controls.update();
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
      bloom.dispose?.();
      composer.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}

/** One low sun with long soft shadows, cool sky ambient. */
export function sunRig(scene, o) {
  scene.add(new THREE.HemisphereLight(o.sky ?? 0xb7b0ee, o.ground ?? 0x8a5a6a, o.ambient ?? 1.0));
  const sun = new THREE.DirectionalLight(o.sunCol ?? 0xffc48e, o.sun ?? 3.0);
  sun.position.set(...o.from);
  if (o.target) {
    sun.target.position.set(...o.target);
    scene.add(sun.target);
  }
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const e = o.extent ?? 8;
  Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.5, far: o.far ?? 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = o.soft ?? 5;
  scene.add(sun);
  return sun;
}
