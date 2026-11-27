// Small progressive enhancements. The site reads fully without JavaScript.
document.documentElement.classList.remove('no-js');
const top = document.querySelector('.top');
const hero = document.querySelector('.stage, .cs-hero, .dom-hero, .hero-p');
const setSolid = () => top && top.classList.toggle('solid', !hero || scrollY > hero.offsetHeight - 80);
addEventListener('scroll', setSolid, { passive: true }); setSolid();

const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Mark the nav link for the section in view.
const links = [...document.querySelectorAll('.top nav a[href^="#"]')];
const targets = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if (targets.length) {
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) {
      links.forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id));
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  targets.forEach((t) => spy.observe(t));
}

// Google Drive videos: swap the facade for the Drive preview player on click.
document.querySelectorAll('.vid-btn[data-drive]').forEach((b) => b.addEventListener('click', () => {
  const id = encodeURIComponent(b.dataset.drive);
  const f = document.createElement('iframe');
  f.src = `https://drive.google.com/file/d/${id}/preview`;
  f.title = b.querySelector('.vt').textContent;
  f.allow = 'autoplay; fullscreen'; f.allowFullscreen = true; f.loading = 'lazy';
  b.replaceWith(f);
}));

