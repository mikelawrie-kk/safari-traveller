import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import settings from './settings/site.json' with { type: 'json' };
export default defineConfig({
  site: settings.siteUrl,
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
