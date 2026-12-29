/* Stand-in for the host the dashboard was written for. It supplies the five members of `dash`
   that the page uses: colors, data, onData, params, setParams. Data comes from data/<id>.json,
   each file fetched once, the first time the page asks for it. */
(function () {
  'use strict';
  const IDS = ['careers', 'prime'];
  const here = new URL('.', document.currentScript.src);
  const rootEl = () => document.getElementById('dash-root');
  const params = { pleague: 'all', pone: 'all' };
  const sources = new Map(), draws = [];
  let queued = false;

  const rows = (list) => { const a = Array.isArray(list) ? list : []; if (!('columns' in a)) Object.defineProperty(a, 'columns', { value: a.length ? Object.keys(a[0]) : [] }); return a; };
  const answer = (status, data, message) => ({ status, data: rows(data), message, refreshing: false, truncated: false, meta: {} });

  function load(id) {
    const s = answer('loading', []);
    sources.set(id, s);
    fetch(new URL('data/' + id + '.json?v=' + {'careers': '17b7965a6d', 'prime': '4a97509676'}[id], here)).then((r) => {
      if (!r.ok) throw new Error('data/' + id + '.json: ' + r.status);
      return r.json();
    }).then((d) => sources.set(id, answer('ok', d)), (e) => sources.set(id, answer('error', [], String(e.message || e)))).then(redraw);
    return s;
  }

  /* the host marks each [data-source] element with the state of its dataset and lifts the skeleton once filled */
  function mark() {
    const root = rootEl(); if (!root) return;
    root.querySelectorAll('[data-source]').forEach((el) => {
      const st = el.getAttribute('data-source').split(/[\s,]+/).filter(Boolean).map((id) => sources.get(id)).filter(Boolean).map((s) => s.status);
      const v = st.includes('error') ? 'error' : st.includes('loading') ? 'loading' : null;
      if (v) el.setAttribute('data-dash-source-state', v); else el.removeAttribute('data-dash-source-state');
      if (st.length && !v && el.classList.contains('dash-skeleton') && (el.childElementCount || !/^[\s—–-]*$/.test(el.textContent))) el.classList.remove('dash-skeleton');
    });
  }
  const run = (fn) => { try { fn(); } catch (e) { console.error(e); } };
  function redraw() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; draws.forEach(run); mark(); });
  }

  const colors = [];
  for (let i = 1; i <= 8; i++) colors.push('var(--cds-chart-categorical-' + i + ')');

  window.dash = {
    colors,
    data(id) { return sources.get(id) || (IDS.includes(id) ? load(id) : answer('missing', [], 'No dataset named ' + id)); },
    onData(fn) { draws.push(fn); run(fn); mark(); },
    params() { return Object.assign({}, params); },
    setParams(next) {
      const keep = Object.entries(next || {}).filter(([, v]) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || Array.isArray(v));
      if (!keep.length) return;
      Object.assign(params, Object.fromEntries(keep));
      redraw();
    },
  };

  /* the host draws again when the page's width changes */
  let width = null;
  addEventListener('DOMContentLoaded', () => {
    const root = rootEl(); if (!root || typeof ResizeObserver !== 'function') return;
    new ResizeObserver((e) => { const w = Math.round(e[0].contentRect.width); if (width !== null && w !== width) redraw(); width = w; }).observe(root);
  });
})();
