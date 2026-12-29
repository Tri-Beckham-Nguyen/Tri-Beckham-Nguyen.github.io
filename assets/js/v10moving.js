/* The V10's exploded view without scrolling: previous, next and a slider go from step to step, and "Pick a group" shows the still layout.
   Where the page plays frames on scroll (home.js) the buttons move the page, so scrolling and buttons always agree; on a phone or with
   reduced motion they change a still picture. Complete without this file. */
const sec = document.getElementById('exploded');
if (sec && sec.dataset.stops) {
  const stops = JSON.parse(sec.dataset.stops), names = JSON.parse(sec.dataset.names), last = stops.length - 1, n = +sec.dataset.n, src = sec.dataset.src.replace(/w$/, ''), pane = sec.querySelector('.hs-p'), name = sec.querySelector('.mv-name');
  const roll = () => document.documentElement.classList.contains('home-on'), wide = matchMedia('(min-width: 760px)'), two = (i) => String(i).padStart(2, '0');
  const btn = (t, c, l) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + c; b.textContent = t; if (l) b.setAttribute('aria-label', l); return b; };
  const prev = btn('Previous', 'mv-prev'), next = btn('Next', 'mv-next'), pick = btn('Pick a group', 'mv-pick'), sl = document.createElement('input'), row = document.createElement('div'); row.className = 'mv-row';
  sl.type = 'range'; sl.min = 0; sl.max = last; sl.step = 1; sl.value = 0; sl.setAttribute('aria-label', 'Step'); row.append(prev, sl, next); sec.querySelector('.mv-ctl').append(row, pick);
  const one = document.createElement('img'); one.className = 'mv-one'; one.alt = ''; one.width = 1000; one.height = 1100; one.loading = 'lazy'; pane.append(one); sec.classList.add('js-on');
  let cur = 0, want = -1, wantT = 0, picking = false;
  const track = () => { const r = sec.getBoundingClientRect(); return { top: r.top + scrollY, span: r.height - innerHeight }; };
  const show = (i) => { cur = i; sl.value = i; sl.setAttribute('aria-valuetext', `${i} of ${last}, ${names[i]}`); prev.disabled = i === 0 && document.activeElement !== prev; next.disabled = i === last && document.activeElement !== next; };
  const still = (i) => { if (roll()) return; const w = wide.matches; one.width = w ? 1600 : 1000; one.height = w ? 900 : 1100; one.style.aspectRatio = !w && i < 5 ? '1000 / 700' : ''; one.style.objectFit = 'cover'; one.src = src + (w ? 'w' + two(stops[i]) : 'p' + two(i)) + '.webp'; one.alt = 'V10 display model: ' + names[i]; name.textContent = names[i]; };
  const go = (i, glide) => { i = Math.min(last, Math.max(0, i)); want = i; wantT = performance.now(); show(i); if (!roll()) return still(i); const t = track(); scrollTo({ top: Math.round(t.top + t.span * stops[i] / (n - 1)), behavior: glide ? 'smooth' : 'instant' }); };
  const here = () => (performance.now() - wantT < 1000 && want >= 0 ? want : cur);
  prev.addEventListener('click', () => go(here() - 1, true)); next.addEventListener('click', () => go(here() + 1, true)); sl.addEventListener('input', () => go(+sl.value, false));
  addEventListener('scroll', () => { if (!roll() || picking || performance.now() - wantT < 1000) return; const t = track(), f = Math.min(1, Math.max(0, (scrollY - t.top) / t.span)) * (n - 1); let i = 0; while (i < last && stops[i + 1] <= f + 0.5) i++; if (i !== cur) show(i); }, { passive: true });
  pick.addEventListener('click', () => { picking = !picking; const back = cur; sec.classList.toggle('picking', picking); pick.textContent = picking ? 'Back to the steps' : 'Pick a group'; if (roll()) { if (picking) scrollTo({ top: track().top, behavior: 'instant' }); else go(back, false); } pick.focus({ preventScroll: true }); });
  wide.addEventListener('change', () => still(cur)); addEventListener('homemode', () => { still(cur); if (roll()) name.textContent = ''; });
  /* the group picture is fetched while the section is being used, so it is there when "Pick a group" is pressed */
  const fetchPick = () => { const im = sec.querySelector('.xp .apart img'); if (im) im.loading = 'eager'; };
  new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); fetchPick(); } }).observe(sec); pick.addEventListener('click', fetchPick);
  show(0); still(0);
  window.__mv = { go, get state() { return { cur, picking, roll: roll() }; } };
}
