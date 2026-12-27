// Run after the humanise pass and before the build.
// It compares every guide file with the last saved (committed) version and fails if the pass changed
// anything other than wording: a number, a source reference, a link, or the count of blocks.
// Usage: node tools/humanize_check.mjs <country> [path-to-humanise.md]
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const country = process.argv[2];
const out = process.argv[3];
if (!country) { console.error('Usage: node tools/humanize_check.mjs <country> [path-to-humanise.md]'); process.exit(2); }

const files = [`src/guides/countries/${country}.json`];
const dir = `src/guides/spokes/${country}`;
if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith('.json')) files.push(`${dir}/${f}`);

// Everything that is not allowed to move: numbers, source ids, links, and how many text blocks there are.
const fingerprint = (text) => {
  const strings = []; let blocks = 0;
  const walk = (v, key) => {
    if (typeof v === 'string') { strings.push([key, v]); return; }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, key)); return; }
    if (v && typeof v === 'object') { if ('text' in v || 'q' in v) blocks++; for (const [k, x] of Object.entries(v)) walk(x, k); }
  };
  walk(JSON.parse(text), '');
  const all = strings.map(([, s]) => s).join('\n');
  return {
    numbers: (all.match(/\d[\d,.]*\d|\d/g) || []).sort().join(' '),
    cites: strings.filter(([k]) => /cite/i.test(k)).map(([, s]) => s).sort().join(' '),
    links: (all.match(/\]\([^)]+\)|https?:\/\/\S+/g) || []).sort().join(' '),
    blocks,
  };
};

const problems = []; let changed = 0;
for (const f of files) {
  if (!existsSync(f)) continue;
  let before;
  try { before = execFileSync('git', ['show', `HEAD:${f}`], { encoding: 'utf8' }); } catch { continue; } // new file: nothing to compare
  const now = readFileSync(f, 'utf8');
  if (before.replace(/\r/g, '') === now.replace(/\r/g, '')) continue;
  changed++;
  const a = fingerprint(before), b = fingerprint(now);
  for (const k of ['numbers', 'cites', 'links', 'blocks']) if (a[k] !== b[k]) problems.push(`${f}: ${k} changed`);
}
const first = problems.length ? `fail: ${problems.length} problem(s)` : 'pass';
const report = [first, '', `Humanise check, ${new Date().toISOString().slice(0, 10)}. Country: ${country}. Files: ${files.length}. Files reworded: ${changed}.`, '', ...problems.map((p) => '- ' + p)].join('\n') + '\n';
if (out) writeFileSync(out, report);
console.log(report);
process.exit(problems.length ? 1 : 0);
