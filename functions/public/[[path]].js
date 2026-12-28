// Sends the old site's addresses (/public/...php) to their new homes with a permanent redirect.
// The old addresses carry the place in the query string, which a _redirects file cannot read.
import { slugs, countries, fixed } from '../_redirect-data.js';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function onRequest({ request }) {
  const url = new URL(request.url);
  let to = '/';
  if (url.pathname === '/public/property.php') {
    const s = url.searchParams.get('slug') || '';
    to = slugs[s] || '/search/';
  } else if (url.pathname === '/public/search.php') {
    const c = url.searchParams.get('country');
    to = c ? countries[slugify(c)] || '/countries/' : '/search/';
  } else if (fixed[url.pathname]) {
    to = fixed[url.pathname];
  }
  return Response.redirect(url.origin + to, 301);
}
