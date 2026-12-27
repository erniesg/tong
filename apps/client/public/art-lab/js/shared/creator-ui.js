// The creator's controls as plain DOM. Behaviour is shared; each direction
// restyles it through CSS variables and its own scoped CSS so the creator
// looks like part of that world rather than a generic settings panel.
import { CATEGORIES, FIELDS, OPTIONS, PALETTES, RANGES, HAEUN, PLAYER, randomLook } from './look.js';

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
};

/**
 * @param {HTMLElement} host
 * @param {{ look: object, palettes?: object, onChange: (look: object, key: string) => void,
 *           onFocus: (frame: string) => void, onZoom: (sign: number) => void }} o
 */
export function mountCreator(host, o) {
  let look = { ...o.look };
  let cat = CATEGORIES[0];
  host.innerHTML = '';
  host.classList.add('creator');

  const head = el('div', 'cr-head');
  head.append(el('div', 'cr-title', '<span class="ko">나를 만들기</span><span class="en">Make your trainee</span>'));
  host.append(head);

  const tabs = el('div', 'cr-tabs');
  host.append(tabs);
  const rows = el('div', 'cr-rows');
  host.append(rows);

  const foot = el('div', 'cr-foot');
  const mk = (label, title, fn) => {
    const b = el('button', 'cr-btn', label);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const zoomRow = el('div', 'cr-zoom');
  zoomRow.append(
    mk('−', 'Zoom out', () => o.onZoom(-1)),
    mk('얼굴 Face', 'Frame the face', () => o.onFocus('face')),
    mk('전신 Body', 'Frame the whole body', () => o.onFocus('body')),
    mk('+', 'Zoom in', () => o.onZoom(1)),
  );
  const presetRow = el('div', 'cr-presets');
  presetRow.append(
    mk('🎲 Shuffle', 'Random look', () => set(randomLook(), '*')),
    mk('하은 Ha-eun', 'Load the Ha-eun preset', () => set({ ...HAEUN }, '*')),
    mk('Reset', 'Back to the starting look', () => set({ ...PLAYER }, '*')),
  );
  foot.append(zoomRow, presetRow);
  host.append(foot);

  function set(next, key) {
    look = next;
    renderRows();
    o.onChange({ ...look }, key);
  }

  function renderTabs() {
    tabs.innerHTML = '';
    for (const c of CATEGORIES) {
      const b = el('button', 'cr-tab' + (c === cat ? ' on' : ''), `<span class="ko">${c.ko}</span><span class="en">${c.en}</span>`);
      b.type = 'button';
      b.addEventListener('click', () => {
        cat = c;
        renderTabs();
        renderRows();
        o.onFocus(c.frame);
      });
      tabs.append(b);
    }
  }

  function renderRows() {
    rows.innerHTML = '';
    for (const key of cat.fields) {
      const f = FIELDS[key];
      const row = el('div', 'cr-row');
      row.append(el('div', 'cr-label', `<span class="ko">${f.ko}</span><span class="en">${f.en}</span>`));
      const body = el('div', 'cr-body');
      if (f.kind === 'swatch') {
        const pal = (o.palettes && o.palettes[f.palette]) || PALETTES[f.palette];
        pal.forEach((hex, i) => {
          const b = el('button', 'cr-swatch' + (look[key] === i ? ' on' : ''));
          b.type = 'button';
          b.style.setProperty('--sw', hex);
          b.setAttribute('aria-label', `${f.en} ${i + 1}`);
          b.addEventListener('click', () => set({ ...look, [key]: i }, key));
          body.append(b);
        });
      } else if (f.kind === 'chips') {
        for (const id of OPTIONS[key]) {
          const b = el('button', 'cr-chip' + (look[key] === id ? ' on' : ''), f.names[id] || id);
          b.type = 'button';
          b.addEventListener('click', () => set({ ...look, [key]: id }, key));
          body.append(b);
        }
      } else if (f.kind === 'toggle') {
        for (const v of [false, true]) {
          const b = el('button', 'cr-chip' + (!!look[key] === v ? ' on' : ''), v ? 'On' : 'Off');
          b.type = 'button';
          b.addEventListener('click', () => set({ ...look, [key]: v }, key));
          body.append(b);
        }
      } else if (f.kind === 'range') {
        const [lo, hi] = RANGES[key];
        const wrap = el('div', 'cr-range');
        const input = el('input');
        input.type = 'range';
        input.min = lo;
        input.max = hi;
        input.step = 0.01;
        input.value = look[key];
        input.setAttribute('aria-label', f.en);
        input.addEventListener('input', () => {
          look = { ...look, [key]: +input.value };
          o.onChange({ ...look }, key);
        });
        wrap.append(el('span', 'cr-end', f.ends[0]), input, el('span', 'cr-end', f.ends[1]));
        body.append(wrap);
      }
      row.append(body);
      rows.append(row);
    }
  }

  renderTabs();
  renderRows();
  return {
    get look() {
      return { ...look };
    },
    destroy() {
      host.innerHTML = '';
      host.classList.remove('creator');
    },
  };
}
