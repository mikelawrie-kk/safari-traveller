// Turns source ids into names, links and the date they were checked. Stops the build when an id is not in that country's guides.
import * as D from './data.js';
export function resolve(files, shared = {}, checked = {}) { // files: [{ country, sources, checked }], shared: src/guides/sources.json, checked: date per country
  const book = {}; for (const f of files) for (const [id, s] of Object.entries(f.sources || {})) (book[f.country] ||= {})[id] ||= { ...s, d: s.checked || f.checked };
  const out = {}; const need = (co, ids, where) => { for (const id of [].concat(ids || [])) { const s = book[co]?.[id] || (shared[id] && { ...shared[id], d: checked[co] }) || (D.extra[id] && { ...D.extra[id], d: D.extra[id].checked }); if (!s?.url) throw new Error(`trip builder: source "${id}" (${where}) is not in the ${co} guides`); out[id] = { n: s.name, u: s.url, d: s.d }; } };
  for (const s of D.stops) { need(s.c, s.bc, s.id); for (const f of [...(s.fees || []), ...(s.once || []), ...(s.warn || []), ...(s.stayBy || []), ...(s.stay ? [s.stay] : [])]) { if (!f.c) throw new Error('trip builder: no source on ' + s.id); need(s.c, f.c, s.id); } if (s.b && !s.bc) throw new Error('trip builder: months without a source on ' + s.id); }
  for (const l of D.legs) for (const k of ['road', 'air']) if (l[k]) { if (!l[k].c) throw new Error(`trip builder: no source on ${l.a} to ${l.b}`); need(l.co, [l[k].c, ...(l[k].cc ? [l[k].cc] : [])], `${l.a} to ${l.b}`); }
  for (const o of D.tripOnce) need(o.c, o.src, o.id); return out;
}
