/* Dampers: shaking for three damper strengths, and how strong those dampers are. */
import { seg } from './lab.js';
import { $, row, study } from './turbofan_shared.js';
study('turbofan-dampers', 'turbofan_dampers.json', [['turbofan-fig-damp', (fig, d, T) => {
  const list = $(fig, '.turbofan-rows'), out = $(fig, '.turbofan-read'), rows = d.rows.map((r) => { const q = row('div', T(r.k), '', d.limit, 3); list.append(q.li); return q; }), text = { full: T('t_full'), part: T('t_part'), pub: T('t_pub') };
  const set = (k) => { d.rows.forEach((r, i) => rows[i].set(r[k], r[k].toFixed(2))); out.textContent = text[k]; }; seg($(fig, '.fig-ctl'), T('strength'), [['full', T('b_full')], ['part', T('b_part')], ['pub', T('b_pub')]], set).classList.add('turbofan-wrap'); set('full');
  const sl = $(fig, '.turbofan-str'); for (const [k, v] of d.str) { const q = row('div', T('m_' + k), T('m_' + k + 'e'), 0, 125); if (k !== 'c') q.bar.classList.add('lo'); q.set(v, T('v_' + k)); sl.append(q.li); }
}]]);
