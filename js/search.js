// Quick search: any player, club or competition in the world, by name.
import { POSITIONS, playerName } from './players.js';
import { COUNTRY } from './world.js';
import { CFG } from './lite.js';
import { compName } from './continental.js';
import { natCompName } from './national.js';
import { find, leagueOf, trackedClubName } from './track.js';

let X = null;
export function initSearchUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);

export function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// 3: the whole name; 2: the name starts with the search; 1: every word of the search starts a word in the name;
// 0.5: the search is inside the name.
export function score(name, q) {
  const n = norm(name);
  if (!q || !n) return 0;
  if (n === q) return 3;
  if (n.startsWith(q)) return 2;
  const words = n.split(' ');
  if (q.split(' ').every(t => words.some(w => w.startsWith(t)))) return 1;
  // Part of a word, for longer searches ('johns' finds Johnson and Robert Johnstone).
  return q.length >= 4 && n.includes(q) ? 0.5 : 0;
}

const LIMIT = { players: 25, clubs: 15, comps: 15 };
const countryName = code => (code === COUNTRY.code || code === 'ENG' || !code) ? COUNTRY.name : (CFG[code] ? CFG[code].name : code);

export function search(world, raw) {
  const q = norm(raw);
  const res = { players: [], clubs: [], comps: [], q };
  if (q.length < 2) return res;
  const me = world.followed;
  for (const p of Object.values(world.players)) {
    const s = score(`${p.f} ${p.l}`, q) || score(p.l, q) * 0.9;
    if (s) res.players.push({ p, s: s + (p.club === me ? 1 : 0) + p.ovr / 1000 });
  }
  // Players at every other club in the world: the names are looked at once each, then the players who have them.
  if (world.wp) {
    const words = q.split(' ');
    const hit = world.wp.names.map(n => { const x = norm(n); return !!x && (words.some(t => x.split(' ').some(w => w.startsWith(t))) || (q.length >= 4 && x.includes(q))); });
    for (const p of find(world, (s, i) => hit[s.f[i]] || hit[s.l[i]], 4000)) {
      const s = score(`${p.f} ${p.l}`, q) || score(p.l, q) * 0.9;
      if (s) res.players.push({ p, s: s + p.ovr / 1000 });
    }
  }
  res.players.sort((a, b) => b.s - a.s);
  const seen = new Set();
  for (const c of Object.values(world.clubs)) {
    const s = score(c.name, q);
    if (!s) continue;
    seen.add(`${c.abroad || 'ENG'}|${c.name}`);
    res.clubs.push({ kind: 'club', id: c.id, name: c.name, where: countryName(c.abroad), s: s + (c.id === me ? 1 : 0) + (c.abroad ? 0 : 0.01) });
  }
  for (const [code, L] of Object.entries((world.lite && world.lite.c) || {})) {
    for (const c of Object.values(L.clubs)) {
      const s = score(c.name, q);
      if (!s || seen.has(`${code}|${c.name}`)) continue;
      res.clubs.push({ kind: 'lite', id: `${code}-${c.id}`, name: c.name, where: countryName(code), s });
    }
  }
  res.clubs.sort((a, b) => b.s - a.s || a.name.localeCompare(b.name));
  // Competitions: leagues, cups, continental and international.
  const add = (name, where, act, s = score(name, q)) => { if (s) res.comps.push({ name, where, act, s }); };
  COUNTRY.tiers.forEach((tier, t) => tier.slots.forEach((sl, si) => add(sl.name, `league, ${COUNTRY.name}`, `tables|${t}-${si}`)));
  (world.cups || []).forEach((cup, i) => add(cup.name, `cup, ${COUNTRY.name}`, `cups|ENG-${i}`));
  for (const [code, L] of Object.entries((world.lite && world.lite.c) || {})) {
    L.divs.forEach((d, i) => add(d.name, `league, ${countryName(code)}`, `ltable|${code}-${i}`));
    L.cups.forEach((cup, i) => add(cup.name, `cup, ${countryName(code)}`, `cups|${code}-${i}`));
  }
  // Continental and international: the latest edition of each.
  const latest = list => { const by = {}; for (const c of list) if (!by[c.key] || c.y > by[c.key].y) by[c.key] = c; return Object.values(by); };
  if (world.cont) for (const c of latest(world.cont.comps)) add(compName(c.key), `continental, ${c.label}${c.done ? ', finished' : ''}`, `cont|${c.conf}|${c.id}`);
  if (world.intl) for (const c of latest(world.intl.comps)) add(natCompName(c.key), `international, ${c.label}${c.done ? ', finished' : ''}`, `intl|${c.id}`);
  res.comps.sort((a, b) => b.s - a.s || a.name.localeCompare(b.name));
  return res;
}

function playerLine(world, p) {
  const c = world.clubs[p.club];
  const lg = !c && p.club ? leagueOf(world, p.club) : null;
  const club = lg ? `${trackedClubName(world, p.club)}, ${countryName(lg)}` : c ? `${c.name}${c.abroad ? `, ${countryName(c.abroad)}` : ''}${c.id === world.followed ? ' (your club)' : ''}` : 'free agent';
  const pos = POSITIONS[p.pos] ? POSITIONS[p.pos].name.toLowerCase() : p.pos;
  return `<li><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>, ${pos}, ${p.age}, ${esc(club)}</li>`;
}

function clubLine(c, world) {
  const attr = c.kind === 'club' ? `data-club="${c.id}"` : `data-lclub="${c.id}"`;
  return `<li><button type="button" class="link" ${attr}>${esc(c.name)}</button>, ${esc(c.where)}${c.kind === 'club' && c.id === world.followed ? ' (your club)' : ''}</li>`;
}

function compLine(c) {
  return `<li><button type="button" class="link" data-sgo="${esc(c.act)}">${esc(c.name)}</button>, ${esc(c.where)}</li>`;
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function searchView(arg) {
  const world = W();
  const raw = (arg && arg.q) || '';
  const form = `<form id="search-form" role="search">
  <label for="search-q">Player, club or competition</label>
  <input type="search" id="search-q" name="q" value="${esc(raw)}" autocomplete="off">
  <button type="submit">Search</button>
  </form>`;
  if (!raw) return `<h2>Search</h2>${form}`;
  const r = search(world, raw);
  if (r.q.length < 2) return `<h2>Search</h2>${form}<h3 id="search-results">Type at least two letters.</h3>`;
  const total = r.players.length + r.clubs.length + r.comps.length;
  const summary = total ? [r.players.length && count(r.players.length, 'player', 'players'), r.clubs.length && count(r.clubs.length, 'club', 'clubs'), r.comps.length && count(r.comps.length, 'competition', 'competitions')].filter(Boolean).join(', ') : 'nothing found';
  const sec = (title, list, lim, line) => list.length ? `<h4>${title}</h4><ul>${list.slice(0, lim).map(line).join('')}</ul>${list.length > lim ? `<p>Showing the first ${lim}. Add more of the name to narrow it down.</p>` : ''}` : '';
  return `<h2>Search</h2>${form}
  <h3 id="search-results">Results for ${esc(raw)}: ${summary}</h3>
  ${sec('Players', r.players, LIMIT.players, x => playerLine(world, x.p))}
  ${sec('Clubs', r.clubs, LIMIT.clubs, c => clubLine(c, world))}
  ${sec('Competitions', r.comps, LIMIT.comps, compLine)}`;
}

// Competition links found by search.
export function handleClick(b) {
  const a = b.dataset.sgo;
  if (!a) return false;
  const [kind, x, y] = a.split('|');
  if (kind === 'tables') X.go('tables', x.split('-').map(Number));
  else if (kind === 'ltable') { const [c, i] = x.split('-'); X.go('tables', { c, i: +i }); }
  else if (kind === 'cups') X.go('cups', { key: x });
  else if (kind === 'cont') X.go('continental', { conf: x, id: y });
  else if (kind === 'intl') X.go('international', { tab: 'comps', id: x });
  return true;
}

export function handleSubmit(e) {
  if (!e.target || e.target.id !== 'search-form') return false;
  e.preventDefault();
  const q = (e.target.querySelector('#search-q') || {}).value || '';
  X.go('search', { q }, false);
  const h = document.getElementById('search-results');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  return true;
}
