// The news digest: what has happened since the user last played on, grouped so it can be read quickly.
// News items are added all over the game as { d, text } at the front of world.news. Each one gets a
// running number the first time the digest looks at it, and world.newsSeen holds the last number the
// user has had the chance to read.

export function stampNews(world) {
  let n = world.newsN || 0;
  const first = world.newsSeen === undefined;
  for (let i = world.news.length - 1; i >= 0; i--) if (world.news[i].i === undefined) world.news[i].i = ++n;
  world.newsN = n;
  // Older saves: everything already there counts as read.
  if (first) world.newsSeen = n;
}

// Called when the user plays on: everything up to now has been on screen.
export function markSeen(world) {
  stampNews(world);
  world.newsSeen = world.newsN;
}

export function isNew(world, n) { return n.i === undefined || n.i > (world.newsSeen || 0); }

export function unseen(world) {
  stampNews(world);
  return world.news.filter(n => n.i > world.newsSeen);
}

const ATTENTION = /approached you|offered you|See the Career page|would like a word|wants a word|transfer request|has made an offer|have made an offer|bid for|an offer for|Contracts ending|board are|getting very unhappy|is unhappy|You have|deadline|needs? a decision/i;
const INTL = /Under-\d|Olympic|World Cup|World Championship|Nations League|European Championship|Copa América|Gold Cup|Asian Cup|Africa Cup|Cup of Nations|Pacific Games|OFC |international duty|looking for a new manager|national (team|training)|federation|\bcaps?\b|squad has gathered/i;
const COMPS = /\bwin the\b|\bwins the\b|champions\b|are out of|draw:|fixtures are out|promoted|relegated|\bfinal\b|play-off|has moved to/i;

function ourWords(world) {
  const words = [];
  const c = world.followed && world.clubs[world.followed];
  if (c) {
    words.push(c.name);
    for (const id of c.squad) { const p = world.players[id]; if (p) words.push(`${p.f} ${p.l}`); }
  }
  if (world.mgr && world.mgr.name) words.push(world.mgr.name);
  return words;
}

// Group order matters: it is the order the screen reader meets them.
export const GROUPS = [
  ['act', 'Needs your attention'],
  ['ours', 'Your club'],
  ['comps', 'Competitions'],
  ['intl', 'International'],
  ['else', 'Around the game'],
];

export function classify(world, n, words, nation) {
  const t = n.text;
  if (ATTENTION.test(t)) return 'act';
  if (/\b(we|our|us)\b/i.test(t) || words.some(w => w && w.length >= 3 && t.includes(w)) || (nation && t.includes(nation))) return 'ours';
  if (INTL.test(t)) return 'intl';
  if (COMPS.test(t)) return 'comps';
  return 'else';
}

export function digest(world, nationName) {
  const items = unseen(world);
  const words = ourWords(world);
  const nation = world.mgr && world.mgr.nt && world.mgr.nt.code && nationName ? nationName(world.mgr.nt.code) : null;
  const out = Object.fromEntries(GROUPS.map(([k]) => [k, []]));
  for (const n of items) out[classify(world, n, words, nation)].push(n);
  return { total: items.length, groups: out };
}

const PER_GROUP = 10;

// The home-page block. With nothing new it falls back to the latest few items.
export function digestHtml(world, { esc, shortDate, nationName, latest = 5, ours = 'Your club' }) {
  const { total, groups } = digest(world, nationName);
  if (!total) {
    return `<h3>Latest news</h3>
  <ul>${world.news.slice(0, latest).map(n => `<li>${shortDate(n.d)}: ${esc(n.text)}</li>`).join('') || '<li>No news yet.</li>'}</ul>`;
  }
  let more = 0;
  const parts = GROUPS.filter(([k]) => groups[k].length).map(([k, label]) => {
    const list = groups[k];
    more += Math.max(0, list.length - PER_GROUP);
    const name = k === 'ours' ? ours : label;
    return `<h4>${esc(name)}, ${list.length}</h4><ul>${list.slice(0, PER_GROUP).map(n => `<li>${shortDate(n.d)}: ${esc(n.text)}</li>`).join('')}</ul>`;
  });
  return `<h3>Since you last played: ${total} ${total === 1 ? 'item' : 'items'}</h3>
  ${parts.join('\n  ')}
  ${more ? `<p>${more} more ${more === 1 ? 'item is' : 'items are'} on the News page.</p>` : ''}`;
}
