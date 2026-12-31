/* "How I calculated this" is closed at first; it opens for printing and closes again after it. */
const all = () => document.querySelectorAll('details.vs-how:not([open])'); let mine = [];
addEventListener('beforeprint', () => { mine = [...all()]; for (const d of mine) d.open = true; }); addEventListener('afterprint', () => { for (const d of mine) d.open = false; mine = []; });
