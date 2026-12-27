// The author as schema.org markup. It repeats only what the byline shows on the page.
import author from '../../settings/author.json';
export const person = { '@type': 'Person', name: author.name, url: author.url, sameAs: author.sameAs, knowsAbout: author.knowsAbout };
