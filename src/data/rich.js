// Guide text may hold links written as [words](/path/).
// rich(text): the parts, for printing real links on the page. plain(text): the words only, for search engines and other data.
export const rich = (t) => String(t).split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => { const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/); return m ? { text: m[1], href: m[2] } : { text: part }; });
export const plain = (t) => rich(t).map((x) => x.text).join('');
