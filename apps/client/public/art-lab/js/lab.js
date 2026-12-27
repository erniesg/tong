// Art Direction Lab shell: an overview of five directions, and for each one a
// live view of Ha-eun, two locations and a working character creator.
// The shell is deliberately plain so the directions carry all the style.
import { HAEUN, PLAYER, OPTIONS, PALETTES, randomLook } from './shared/look.js';
import { mountCreator } from './shared/creator-ui.js';

const STYLE_IDS = ['clay', 'webtoon', 'paper', 'lowpoly', 'lofi'];
const VIEWS = [
  { id: 'haeun', ko: '하은', en: 'Ha-eun' },
  { id: 'street', ko: '포장마차', en: 'Street tent, night' },
  { id: 'studio', ko: '연습실', en: 'Practice room, day' },
  { id: 'creator', ko: '캐릭터 만들기', en: 'Character creator' },
];

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');
if (SHOT) document.documentElement.classList.add('shot');

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
};

const styles = new Map();
const failed = new Map();
let active = null; // { view, raf, ro, creator }

async function loadStyles() {
  const res = await Promise.allSettled(STYLE_IDS.map((id) => import(`./styles/${id}.js`)));
  res.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.default) styles.set(STYLE_IDS[i], r.value.default);
    else failed.set(STYLE_IDS[i], r.reason ? String(r.reason.message || r.reason) : 'no default export');
  });
}

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const styleId = STYLE_IDS.includes(parts[0]) ? parts[0] : null;
  const viewId = VIEWS.some((v) => v.id === parts[1]) ? parts[1] : 'haeun';
  return { styleId, viewId };
}

function teardown() {
  if (!active) return;
  cancelAnimationFrame(active.raf);
  active.ro?.disconnect();
  active.creator?.destroy();
  try {
    active.view?.dispose();
  } catch (e) {
    console.warn('dispose failed', e);
  }
  active = null;
}

function applyTheme(style) {
  const root = document.documentElement;
  root.dataset.style = style ? style.id : '';
  let tag = document.getElementById('style-css');
  if (!tag) {
    tag = el('style');
    tag.id = 'style-css';
    document.head.append(tag);
  }
  const vars = style?.theme?.vars || {};
  const decl = Object.entries(vars).map(([k, v]) => `${k}:${v};`).join('');
  tag.textContent = style ? `:root[data-style="${style.id}"]{${decl}}\n${style.theme?.css || ''}` : '';
}

function renderOverview() {
  teardown();
  applyTheme(null);
  app.innerHTML = '';
  const wrap = el('main', 'overview');
  wrap.append(
    el('header', 'ov-head', `
      <p class="eyebrow">Tong · 서울 · art direction</p>
      <h1>Five ways Tong could look</h1>
      <p class="lede">Two passes. The second pass starts from Ha-eun's existing sculpted model and changes only how she is rendered. The first pass below it built everything from code shapes: complete (Ha-eun, street tent, practice room, creator) but judged not good enough, and kept here for comparison.</p>
    `),
  );
  wrap.append(el('a', 'ov-real', `
    <img src="./img/real.jpg" alt="Ha-eun's sculpted reference model in six looks" onerror="this.remove()" />
    <div><p class="eyebrow">Second pass · start here</p><h2>Ha-eun's own sculpt, six looks side by side</h2>
    <p>As sculpted, cel anime, gouache, manga ink, lo-fi pixel, soft figure. Same model and pose in every column, so only the art direction changes. Needs the reference model on this machine (it is not in git).</p><span class="ov-open">Open live →</span></div>`));
  wrap.lastChild.href = './real.html';
  wrap.append(el('p', 'eyebrow ov-first', 'First pass · built from code shapes · not good enough'));
  const grid = el('div', 'ov-grid');
  STYLE_IDS.forEach((id, i) => {
    const s = styles.get(id);
    const card = el('article', 'ov-card');
    if (!s) {
      card.innerHTML = `<div class="ov-no">${i + 1}</div><h2>${id}</h2><p class="ov-miss">Not loaded: ${failed.get(id) || ''}</p>`;
      grid.append(card);
      return;
    }
    const thumbs = VIEWS.map((v) => `<a class="ov-thumb t-${v.id}" href="#/${id}/${v.id}" title="${v.en}"><img loading="lazy" src="./img/${id}-${v.id}.jpg" alt="${s.name}: ${v.en}" onerror="this.parentNode.classList.add('missing')" /><span>${v.en}</span></a>`).join('');
    card.innerHTML = `
      <div class="ov-top">
        <div class="ov-no">${i + 1}</div>
        <div>
          <h2>${s.name} <span class="ko">${s.ko || ''}</span></h2>
          <p class="ov-tag">${s.tagline}</p>
        </div>
        <a class="ov-open" href="#/${id}/haeun">Open live →</a>
      </div>
      <div class="ov-thumbs">${thumbs}</div>
      <div class="ov-meta">
        <div class="ov-sw">${(s.swatches || []).map((c) => `<i style="background:${c}"></i>`).join('')}</div>
        <p>${s.pitch}</p>
      </div>`;
    grid.append(card);
  });
  wrap.append(grid);
  wrap.append(el('footer', 'ov-foot', '<p>Keys 1–5 switch direction, ← → switch view, Esc returns here. Drag to turn, scroll or pinch to zoom.</p>'));
  app.append(wrap);
}

async function renderStyle(styleId, viewId) {
  teardown();
  const style = styles.get(styleId);
  if (!style) {
    location.hash = '#/';
    return;
  }
  applyTheme(style);
  app.innerHTML = '';
  const page = el('div', 'stage-page view-' + viewId);

  const bar = el('header', 'bar');
  const idx = STYLE_IDS.indexOf(styleId);
  bar.innerHTML = `
    <a class="bar-home" href="#/" title="All five directions">← All five</a>
    <nav class="bar-styles">${STYLE_IDS.map((id, i) => {
      const s = styles.get(id);
      return `<a class="${id === styleId ? 'on' : ''}${s ? '' : ' off'}" href="#/${id}/${viewId}"><b>${i + 1}</b>${s ? s.name : id}</a>`;
    }).join('')}</nav>
    <nav class="bar-views">${VIEWS.map((v) => `<a class="${v.id === viewId ? 'on' : ''}" href="#/${styleId}/${v.id}"><span class="ko">${v.ko}</span><span class="en">${v.en}</span></a>`).join('')}</nav>`;
  page.append(bar);

  const body = el('div', 'stage-body');
  const stage = el('div', 'stage');
  const canvas = el('canvas', 'stage-canvas');
  stage.append(canvas);
  const hint = el('div', 'stage-hint', 'Drag to turn · scroll to zoom');
  stage.append(hint);
  const side = el('aside', 'side');
  body.append(stage, side);
  page.append(body);
  app.append(page);

  if (viewId !== 'creator') {
    side.classList.add('notes');
    const li = (arr) => (arr || []).map((t) => `<li>${t}</li>`).join('');
    side.innerHTML = `
      <p class="n-no">Direction ${idx + 1} of ${STYLE_IDS.length}</p>
      <h1>${style.name}</h1>
      <p class="n-ko">${style.ko || ''}</p>
      <p class="n-tag">${style.tagline}</p>
      <div class="n-sw">${(style.swatches || []).map((c) => `<i style="background:${c}" title="${c}"></i>`).join('')}</div>
      <p class="n-pitch">${style.pitch}</p>
      <h3>Ha-eun</h3><p>${style.character || ''}</p>
      <h3>World</h3><p>${style.world || ''}</p>
      <h3>Why pick it</h3><ul>${li(style.strengths)}</ul>
      <h3>What it costs</h3><ul>${li(style.risks)}</ul>`;
  }

  await Promise.all((style.fonts || []).map((f) => document.fonts.load(f, '가나다 abc 온새').catch(() => {})));

  const box = () => {
    const r = stage.getBoundingClientRect();
    return { w: Math.max(2, Math.round(r.width)), h: Math.max(2, Math.round(r.height)) };
  };
  const { w, h } = box();
  const look = viewId === 'creator' ? { ...PLAYER } : { ...HAEUN };
  let view;
  try {
    view = await style.createView(viewId, { canvas, look, width: w, height: h });
  } catch (e) {
    console.error(e);
    stage.append(el('div', 'stage-error', `This view failed to build: ${e.message}`));
    return;
  }
  const state = { view, raf: 0, ro: null, creator: null };
  active = state;
  window.__view = view; // review hook: view.cam([x,y,z],[tx,ty,tz]) freezes a camera for pictures

  if (viewId === 'creator') {
    state.creator = mountCreator(side, {
      look,
      palettes: style.palettes,
      onChange: (next, key) => view.setLook?.(next, key),
      onFocus: (frame) => view.focus?.(frame),
      onZoom: (sign) => view.zoom?.(sign),
    });
    view.focus?.('face');
  }

  state.ro = new ResizeObserver(() => {
    const b = box();
    view.resize?.(b.w, b.h);
  });
  state.ro.observe(stage);

  let last = performance.now();
  let frames = 0;
  const t0 = last;
  const loop = (now) => {
    if (active !== state) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    view.frame(dt, (now - t0) / 1000);
    if (++frames === 8) window.__labReady = true;
    state.raf = requestAnimationFrame(loop);
  };
  state.raf = requestAnimationFrame(loop);
  canvas.addEventListener('pointerdown', () => hint.classList.add('gone'), { once: true });
}

function go() {
  window.__labReady = false;
  const { styleId, viewId } = route();
  if (!styleId) {
    renderOverview();
    window.__labReady = true;
  } else {
    renderStyle(styleId, viewId);
  }
}

window.addEventListener('hashchange', go);
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const { styleId, viewId } = route();
  if (e.key >= '1' && e.key <= '5') {
    const id = STYLE_IDS[+e.key - 1];
    if (styles.has(id)) location.hash = `#/${id}/${styleId ? viewId : 'haeun'}`;
  } else if (e.key === 'Escape') {
    location.hash = '#/';
  } else if (styleId && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    const i = VIEWS.findIndex((v) => v.id === viewId);
    const n = (i + (e.key === 'ArrowRight' ? 1 : VIEWS.length - 1)) % VIEWS.length;
    location.hash = `#/${styleId}/${VIEWS[n].id}`;
  }
});

window.__look = { HAEUN, PLAYER, OPTIONS, PALETTES, randomLook }; // review hook for automated look sweeps
await loadStyles();
go();
