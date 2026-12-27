// Scores a country guide against what the search results cover for its main keyword.
// The checklist (data/thruuu/<slug>.json) is taken from a thruuu analysis: the themes in Google's AI Overview,
// the People Also Asked questions, the questions the top pages answer, the places ChatGPT names, and official sources.
// Each item is a word pattern looked for in the guide's text. This measures coverage, not ranking.
// Run: node tools/guide_score.mjs <slug> [path-to-an-older-guide.json]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const slug = process.argv[2];
const check = JSON.parse(fs.readFileSync(`${ROOT}data/thruuu/${slug}.json`, 'utf8'));
const textOf = (g) => {
  const parts = [g.title, g.description, g.answer, ...g.facts.flatMap((f) => [f.label, f.value]),
    ...g.sections.flatMap((s) => [s.h2, ...s.body.map((b) => b.text), ...(s.table ? [s.table.head.join(' '), ...s.table.rows.map((r) => r.join(' '))] : [])]),
    ...g.faq.flatMap((f) => [f.q, f.a])];
  return { text: parts.join('\n').toLowerCase(), sources: Object.values(g.sources).map((s) => s.url).join('\n').toLowerCase(), words: parts.join(' ').split(/\s+/).filter(Boolean).length };
};
const score = (file) => {
  const g = JSON.parse(fs.readFileSync(file, 'utf8')); const t = textOf(g); const out = { words: t.words, sources: Object.keys(g.sources).length, groups: {}, got: 0, of: 0, missing: [] };
  for (const [group, items] of Object.entries(check.groups)) {
    let got = 0;
    for (const it of items) { const hay = it.in === 'sources' ? t.sources : t.text; const ok = new RegExp(it.pattern, 'i').test(hay); if (ok) got++; else out.missing.push(`${group}: ${it.item}`); }
    out.groups[group] = `${got}/${items.length}`; out.got += got; out.of += items.length;
  }
  out.percent = Math.round((out.got / out.of) * 100); return out;
};
const now = score(`${ROOT}src/guides/countries/${slug}.json`);
console.log(`keyword: ${check.keyword} | searches a month: ${check.searchVolume} | analysed: ${check.analysed}`);
if (process.argv[3]) { const before = score(process.argv[3]); console.log('BEFORE', JSON.stringify(before, null, 1)); }
console.log('NOW', JSON.stringify(now, null, 1));
