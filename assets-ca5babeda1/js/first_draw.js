/* A slider and an underlined link are drawn once, unseen, as soon as the page stands. The browser builds a drawing program at the first of each, and without this
   that happens in the middle of a scroll (0.15 to 0.2 s each on a first visit). Nothing on the page depends on it. */
const beat = (n) => new Promise((go) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : go()); f(); });
if (document.visibilityState === 'visible' || document.hidden === false) (async () => {
  await beat(2); const box = document.createElement('div'); box.setAttribute('aria-hidden', 'true'); box.inert = true;
  box.style.cssText = 'position:fixed;left:0;top:0;width:150px;height:44px;overflow:hidden;opacity:0.004;pointer-events:none;z-index:99';
  const a = document.createElement('a'); a.href = '#'; a.textContent = 'gypq, jy'; const s = document.createElement('input'); s.type = 'range'; s.value = 40; s.tabIndex = -1; s.style.cssText = 'display:block;width:120px;accent-color:#e8ebef';
  document.body.append(box); box.append(s); await beat(3); box.append(a); await beat(3); setTimeout(() => box.remove(), 400);
})();
