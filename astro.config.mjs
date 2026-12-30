import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';
import settings from './settings/site.json' with { type: 'json' };
// Pages that carry noindex are left out of the sitemap (see settings/indexing.json)
const dataFile = new URL('./src/data/site.json', import.meta.url);
const hidden = new Set(['/search/']);
if (fs.existsSync(dataFile)) for (const p of JSON.parse(fs.readFileSync(dataFile, 'utf8')).listings) if (!p.indexable) hidden.add(`/${p.kind === 'guide' ? 'guides' : 'lodges'}/${p.slug}/`);
export default defineConfig({
  site: settings.siteUrl,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  integrations: [sitemap({ filter: (page) => !hidden.has(new URL(page).pathname) })],
});
