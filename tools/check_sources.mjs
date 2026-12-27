// The source check for guides. A guide passes when:
//   1. every source it cites exists in its source list, with a name and an https address;
//   3. the country has at least the minimum number of supporting guides (settings/guides.json);
//   2. every block that states a number names a source, unless the number is our own count
//      (the text says "Safari Traveller" or uses a {token}) or the block is only links to our own pages.
// Run: node tools/check_sources.mjs <country> [path-to-check.md]     (or --all)
// Writes check.md with "pass" or "fail: <why>" on its first line. A fail stops the run.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => JSON.parse(fs.readFileSync(ROOT + p, 'utf8'));
const lib = read('src/guides/sources.json');
const rules = read('settings/guides.json');
const arg = process.argv[2]; const outFile = process.argv[3];
const countries = arg === '--all' ? fs.readdirSync(ROOT + 'src/guides/countries').map((f) => f.replace('.json', '')) : [arg];
const problems = []; let blocks = 0, cited = 0, files = 0;
const okSource = (s) => s && s.name && /^https:\/\//.test(s.url || '');
const ours = (t) => /Safari Traveller|\{[a-zA-Z]+\}|our own|Our arithmetic/.test(t) || t.replace(/\[[^\]]+\]\([^)]+\)/g, '').replace(/[^0-9]/g, '') === '';
const textOf = (b) => [b.text, b.value, b.a, b.note, b.caption, ...(b.items || []).map((i) => Array.isArray(i) ? i.join(' ') : `${i.t || ''} ${i.d || ''}`), ...(b.rows || []).map((r) => Array.isArray(r) ? r.join(' ') : '')].filter(Boolean).join(' ');
const check = (where, b, sources) => {
  const t = textOf(b); if (!t) return; blocks++;
  const ids = [].concat(b.cite || []);
  for (const id of ids) if (!okSource(sources[id])) problems.push(`${where}: cites "${id}", which is not a complete source`);
  if (ids.length) { cited++; return; }
  if (!ours(t) && b.type !== 'h2' && b.type !== 'image' && b.type !== 'lodges') problems.push(`${where}: states a number with no source: "${t.slice(0, 70)}"`);
};
for (const c of countries) {
  const gp = `src/guides/countries/${c}.json`;
  if (fs.existsSync(ROOT + gp)) { files++; const g = read(gp);
    check(`${c} guide, answer`, { text: g.answer, cite: g.answerCite }, g.sources);
    g.facts.forEach((f, i) => check(`${c} guide, fact ${i + 1}`, f, g.sources));
    g.sections.forEach((s) => { s.body.forEach((b, i) => check(`${c} guide, "${s.h2}" paragraph ${i + 1}`, b, g.sources)); if (s.table) check(`${c} guide, "${s.h2}" table`, s.table, g.sources); });
    g.faq.forEach((f) => check(`${c} guide, question "${f.q}"`, f, g.sources));
    for (const [id, s] of Object.entries(g.sources)) if (!okSource(s)) problems.push(`${c} guide: source "${id}" has no name or https address`);
  } else problems.push(`${c}: no country guide file`);
  const sd = `src/guides/spokes/${c}/`;
  const have = fs.existsSync(ROOT + sd) ? fs.readdirSync(ROOT + sd).filter((x) => x.endsWith('.json')).length : 0;
  if (have < rules.minSupportingGuides) problems.push(`${c}: has ${have} supporting guide(s); a country guide needs at least ${rules.minSupportingGuides} (aim for ${rules.targetSupportingGuides})`);
  if (fs.existsSync(ROOT + sd)) for (const f of fs.readdirSync(ROOT + sd)) { files++; const s = read(sd + f); const n = f.replace('.json', '');
    check(`${n}, answer`, { text: s.answer, cite: s.answerCite }, lib);
    s.blocks.forEach((b, i) => check(`${n}, block ${i + 1} (${b.type})`, b, lib));
    (s.faq || []).forEach((q) => check(`${n}, question "${q.q}"`, q, lib));
    for (const k of ['title', 'description', 'h1', 'hero', 'card', 'checked']) if (!s[k]) problems.push(`${n}: missing "${k}"`);
  }
}
const first = problems.length ? `fail: ${problems.length} problem(s)` : 'pass';
const report = [first, '', `Source check, ${new Date().toISOString().slice(0, 10)}. Countries: ${countries.join(', ')}. Files: ${files}. Blocks checked: ${blocks}. Blocks with a source: ${cited}.`, '', ...problems.map((p) => `- ${p}`)].join('\n') + '\n';
if (outFile) fs.writeFileSync(outFile, report);
console.log(report);
process.exit(problems.length ? 1 : 0);
