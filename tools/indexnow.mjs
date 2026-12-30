// Tells Bing (which feeds ChatGPT search and Copilot) which pages are new or changed. Run it ONLY after the site is live on safari-traveller.com.
//   node tools/indexnow.mjs            shows what would be sent
//   node tools/indexnow.mjs --send     sends it
//   add addresses to send only those:  node tools/indexnow.mjs --send /countries/kenya/
import fs from 'node:fs'; const root = new URL('../', import.meta.url); const { siteUrl } = JSON.parse(fs.readFileSync(new URL('settings/site.json', root)));
const key = fs.readdirSync(new URL('public/', root)).find((f) => /^[0-9a-f]{32}\.txt$/.test(f)).slice(0, 32);
const some = process.argv.slice(2).filter((a) => a.startsWith('/')).map((a) => siteUrl + a);
const urls = some.length ? some : fs.readdirSync(new URL('dist/', root)).filter((f) => /^sitemap-\d+\.xml$/.test(f)).flatMap((f) => [...fs.readFileSync(new URL('dist/' + f, root), 'utf8').matchAll(/<loc>([^<]+)/g)].map((m) => m[1]));
if (!process.argv.includes('--send')) { console.log(urls.length + ' addresses ready. Nothing sent. Add --send once the site is live.'); process.exit(0); }
const live = await fetch(`${siteUrl}/${key}.txt`).then((r) => r.text()).catch(() => ''); if (live.trim() !== key) { console.log('Stopped: the key file is not on ' + siteUrl + ' yet, so the new site is not live there.'); process.exit(1); }
const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ host: new URL(siteUrl).host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList: urls }) }); console.log('IndexNow answered', r.status, 'for', urls.length, 'addresses');
