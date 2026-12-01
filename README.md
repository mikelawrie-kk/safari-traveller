# Safari Traveller website

The public site for safari-traveller.com. Static site (Astro), deployed on Cloudflare Pages. The lodge database, harvester and admin stay on the cPanel server.

## How it fits together
1. `tools/export.ps1` and `tools/export_featured.ps1` (run on Mike's laptop) pull listings from the live database into `data/`.
2. `npm run build` turns `data/` + `settings/` into the site in `dist/`.
3. Pushing to `main` on GitHub makes Cloudflare Pages rebuild and publish.
4. Enquiry forms post to `server/api/enquiry.php`, which lives on the cPanel server at `/api/enquiry.php`.

## Things you will change most
| What | Where |
| --- | --- |
| Which 5 lodges and 5 guides are featured per country | `settings/featured.json` |
| Phone, WhatsApp, email, social links, country list | `settings/site.json` |
| Colours and fonts | top of `src/styles/site.css` (matches `brand-kit/tokens.css`) |
| Logo files | `brand-kit/` (rebuild with `python scripts/build-brand.py`) |
| Hero video and library photos | `public/media/` (rebuild with `python tools/media_export.py`) |

## Commands
`npm install` once, then `npm run dev` (preview), `npm run build` (build), `npm test` (checks links, featured counts, required pages).

## Cloudflare Pages settings
Build command `npm run build`, output folder `dist`, Node 22.

## Not in the repo
`tools/.stkey` (server bridge key) is kept on the laptop only.
