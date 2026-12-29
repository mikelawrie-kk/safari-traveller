// Opens the web page behind every source and looks for the numbers we credit to it.
// A number that is on none of the pages cited for it is listed for a person to check by hand.
// Not every number listed is wrong: some sites block this tool, show other currencies, or the number is our own sum.
// Usage: node tools/check_numbers.mjs <country> [report.md]
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [country, out] = process.argv.slice(2);
if (!country) { console.error('Usage: node tools/check_numbers.mjs <country> [report.md]'); process.exit(2); }
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const guide = read(`src/guides/countries/${country}.json`);
const dir = `src/guides/spokes/${country}`;
const spokes = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), read(`${dir}/${f}`)]) : [];
const lib = { ...read('src/guides/sources.json'), ...guide.sources };

// Every piece of text that has a source, as [where, text, source ids].
const lines = [];
const add = (where, text, cite) => { const c = [].concat(cite || []); if (c.length && text) lines.push([where, String(text), c]); };
add('country guide: answer', guide.answer, guide.answerCite);
guide.facts.forEach((x) => add('country guide: facts', x.value, x.cite));
guide.sections.forEach((s) => { s.body.forEach((x) => add(`country guide: ${s.h2}`, x.text, x.cite)); s.table?.rows.forEach((r) => add(`country guide: ${s.h2}`, r.join(' / '), s.table.cite)); });
guide.faq.forEach((x) => add('country guide: questions', x.a, x.cite));
for (const [k, g] of spokes) {
  add(`${k}: answer`, g.answer, g.answerCite);
  for (const b of g.blocks) {
    if (['months', 'image', 'h2', 'lodges'].includes(b.type)) continue;
    if (b.rows) b.rows.forEach((r) => add(`${k}: ${b.caption || 'table'}`, r.join(' / '), b.cite));
    else if (b.items) b.items.forEach((r) => add(`${k}: ${b.title || b.type}`, Array.isArray(r) ? r.join(' ') : `${r.t} ${r.d}`, b.cite));
    else add(`${k}: text`, b.text, b.cite);
  }
  g.faq.forEach((x) => add(`${k}: questions`, x.a, x.cite));
}

const store = join(tmpdir(), 'st-source-pages'); mkdirSync(store, { recursive: true });
const ids = [...new Set(lines.flatMap(([, , c]) => c))].filter((id) => lib[id]?.url);
const get = (id) => new Promise((done) => {
  const fn = join(store, `${id}.html`);
  if (existsSync(fn) && statSync(fn).size > 3000 && Date.now() - statSync(fn).mtimeMs < 864e5) return done();
  execFile('curl', ['-sL', '--compressed', '-m', '40', '-A', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36', '-o', fn, lib[id].url], () => done());
});
for (let i = 0; i < ids.length; i += 6) await Promise.all(ids.slice(i, i + 6).map(get));

const plain = (s) => s.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/&nbsp;|&#160;|&#8239;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/(\d)[,\u202f\u00a0 ](?=\d{3}(?!\d))/g, '$1').replace(/\s+/g, ' ');
// A page counts as readable only if it has real text once scripts are taken out, and if its prices are in dollars when ours are.
const readable = (id) => { try { const raw = readFileSync(join(store, `${id}.html`), 'utf8'); return plain(raw.replace(/<script[\s\S]*?<\/script>/gi, ' ')).length > 1500 && !/pp \(ZAR\)/.test(plain(raw)); } catch { return false; } };
const pages = {}; for (const id of ids) { let x = ''; try { x = plain(readFileSync(join(store, `${id}.html`), 'utf8')); } catch { /* no page */ } pages[id] = readable(id) ? x : ''; }
const numbers = (s) => [...new Set(s.replace(/\]\([^)]*\)/g, '').replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/g) || [])];
const has = (page, n) => new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?!\\d)`).test(page);

let total = 0; const missing = [], unread = [];
for (const [where, text, cite] of lines) for (const n of numbers(text)) {
  total++;
  if (cite.some((id) => has(pages[id] || '', n))) continue;
  (cite.some((id) => !pages[id]) ? unread : missing).push(`| ${n} | ${where} | ${text.replace(/\|/g, '/').slice(0, 140)} | ${cite.join(', ')} |`);
}
const table = (t, rows) => rows.length ? `\n## ${t}\n\n| Number | Where | Text | Sources |\n|---|---|---|---|\n${rows.join('\n')}\n` : '';
const report = `# Number check: ${country}, ${new Date().toISOString().slice(0, 10)}\n\n${total} numbers with a source. ${total - missing.length - unread.length} found on the page cited. ${missing.length} not found. ${unread.length} where a cited page could not be opened by this tool.\n${table('Not found on the page cited: check by hand', missing)}${table('A cited page would not open: check by hand', unread)}`;
if (out) writeFileSync(out, report);
console.log(report);
