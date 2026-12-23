// Screens for the worldwide player store (track.js): a results-level club's squad, a player there, leading scorers in
// any league, a search of every player in the world, and the biggest transfers.
import { CFG } from './lite.js';
import { COUNTRY, shortDate } from './world.js';
import { ATTRS, OUTFIELD, GK_ATTRS, POSITIONS, POS_ORDER, playerName } from './players.js';
import { nationalityText } from './dual.js';
import { NATION } from './data/nations.js';
import { money, STATUS, marketWage, playerValue } from './money.js';
import { knowsExactly, startScouting, wageText } from './transfers.js';
import { scoutClub } from './abroad.js';
import { readPlayer, squadSlots, read, clubInfo, scorers, find, attrAt, posAt, leagueOf, trackedClubName } from './track.js';
import { playerCareer } from './recordsui.js';

let X = null;
export function initPlayersUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
const natName = n => (NATION[n] ? NATION[n].name : n);
const pbtn = (id, name) => `<button type="button" class="link" data-player="${id}">${esc(name)}</button>`;
const countryName = c => (c === 'ENG' ? COUNTRY.name : CFG[c].name);
const avg = p => (p.st.apps ? (p.st.rs / p.st.apps).toFixed(2) : '');
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

// ---------- A club's squad and money ----------

export function clubSquad(code, lc) {
  const world = W();
  if (world.clubs[lc.id]) return `<p>Your scouts know this club in full detail. <button type="button" data-club="${lc.id}">See the full squad page</button></p>`;
  const ps = squadSlots(world, lc.id).map(i => read(world, i)).sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  if (!ps.length) return '<p>Clubs in the regional leagues below the levels that are played out have no squads.</p>';
  const bill = ps.reduce((a, p) => a + p.con.wage, 0);
  const round = v => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1)); return Math.round(v / k) * k; };
  const state = lc.ban ? 'In serious debt and under a signing ban.' : lc.bal < 0 ? 'In debt, and having to sell.' : lc.bal > lc.inc * 0.6 ? 'Money in the bank to spend.' : 'Finances are steady.';
  return `<h3>Squad</h3>
  <p>Wage bill about ${money(round(bill))} a week, from an income of about ${money(round(lc.inc))} a year. ${state}${lc.own ? ` Owned since ${lc.own.y} by ${esc(lc.own.who)}, who put in about ${money(lc.own.amt)} a year.` : ''}</p>
  ${world.followed ? `<p><button type="button" data-pscoutclub="${code}-${lc.id}">Send scouts to this club</button></p>` : ''}
  <table><caption>Squad, ${ps.length} players${ps.some(p => !knowsExactly(world, p)) ? ', wages estimated until a player is scouted' : ''}</caption>
  <thead><tr><th scope="col">Name</th><th scope="col">Position</th><th scope="col">Nationality</th><th scope="col">Age</th><th scope="col">Rating</th><th scope="col">Weekly wage</th><th scope="col">Contract ends</th><th scope="col">Role</th><th scope="col">Games</th><th scope="col">Goals</th><th scope="col">Assists</th><th scope="col">Average rating</th></tr></thead>
  <tbody>${ps.map(p => `<tr><th scope="row">${pbtn(p.id, playerName(p))}</th><td>${POSITIONS[p.pos].name}</td><td>${esc(natName(p.nat))}</td><td>${p.age}</td><td>${p.ovr}</td><td>${wageText(world, p, true)}</td><td>June ${p.con.end}</td><td>${STATUS[p.con.status]}</td><td>${p.st.apps}</td><td>${p.st.g}</td><td>${p.st.a}</td><td>${avg(p)}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- A player at a results-level club ----------

export function trackedPlayer(id) {
  const world = W(), p = readPlayer(world, id);
  if (!p) return null;
  const f = p.club ? clubInfo(world, p.club) : null, code = f && f.code;
  const keys = p.pos === 'GK' ? [...GK_ATTRS, 'pos', 'cmp', 'str', 'pac'] : OUTFIELD;
  const FOOT = { R: 'Right', L: 'Left', B: 'Both' };
  const con = p.con ? { ...p, con: p.con } : null;
  return `<h2>${esc(playerName(p))}</h2>
  ${f ? `<p><button type="button" data-lclub="${code}-${p.club}">Back to ${esc(f.lc.name)}</button></p>` : ''}
  <p>${POSITIONS[p.pos].name}, age ${p.age}, ${esc(nationalityText(world, p, natName))}. ${FOOT[p.foot]} footed. Rating ${p.ovr}.${p.pos2 ? ` Also plays ${POSITIONS[p.pos2].name.toLowerCase()}.` : ''}</p>
  ${f ? `<p>Plays for ${esc(f.lc.name)}, ${esc(CFG[code].tiers[Math.min(f.lc.t, CFG[code].tiers.length - 1)].name)} (${esc(CFG[code].name)}). ${STATUS[p.con.status]}, contract until June ${p.con.end}, on ${wageText(world, p)}. Value about ${money(playerValue(world, con))}.</p>` : `<p>Out of contract, looking for a club. The going wage for him is about ${money(marketWage(p))} a week.</p>`}
  <p>This season: ${plural(p.st.apps, 'game', 'games')}, ${plural(p.st.g, 'goal', 'goals')}, ${plural(p.st.a, 'assist', 'assists')}${p.st.apps ? `, average rating ${avg(p)}` : ''}.</p>
  ${world.followed && f ? `<div class="actions"><button type="button" data-pscout="${p.id}">Scout him, so we can make an offer</button></div>` : ''}
  <table><caption>Skills, out of 100</caption><thead><tr><th scope="col">Skill</th><th scope="col">Level</th></tr></thead>
  <tbody>${keys.map(k => `<tr><th scope="row">${ATTRS[k]}</th><td>${Math.round(p.a[k])}</td></tr>`).join('')}</tbody></table>
  ${playerCareer(world, p)}`;
}

// ---------- Leading scorers ----------

export function scorersHtml(L, ids) {
  const world = W(), set = new Set(ids), test = id => set.has(id);
  const gs = scorers(world, L, test, 10), as = scorers(world, L, test, 10, 'a');
  if (!gs.length && !as.length) return '';
  const li = (x, n, w) => `<li>${pbtn(x.id, x.name)}, ${esc(x.club)}: ${plural(n, w, `${w}s`)} in ${plural(x.ap, 'game', 'games')}</li>`;
  return `<h3>Top scorers, all competitions</h3><ol>${gs.map(x => li(x, x.g, 'goal')).join('')}</ol>
  <h3>Top assists, all competitions</h3><ol>${as.map(x => li(x, x.a, 'assist')).join('')}</ol>`;
}

// ---------- Every player in the world ----------

const blank = () => ({ pos: '', where: '', nat: '', amin: 15, amax: 40, rmin: 0, wage: 0, ends: '', skill: '', smin: 70, sort: 'ovr', res: null });
let q = blank();
const SORTS = { ovr: 'Rating', value: 'Value for money: rating against wage', young: 'Youngest', goals: 'Goals this season' };

export function playersView() {
  const world = W();
  const codes = ['ENG', ...Object.keys(world.lite.c).sort((a, b) => CFG[a].name.localeCompare(CFG[b].name))];
  const nats = Object.values(NATION).map(n => [n.code, n.name]).sort((a, b) => a[1].localeCompare(b[1]));
  const opt = (v, l, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const wages = [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000];
  return `<h2>Players worldwide</h2>
  <p>Every player at every club whose league is played out. Wages are estimates until your scouts have watched a player.</p>
  <form id="pw-form"><div class="grid">
    <div><label for="pw-pos">Position</label><select id="pw-pos">${opt('', 'Any position', q.pos)}${POS_ORDER.map(r => opt(r, POSITIONS[r].name, q.pos)).join('')}</select></div>
    <div><label for="pw-where">Playing in</label><select id="pw-where">${opt('', 'Anywhere', q.where)}${opt('free', 'Free agents only', q.where)}${codes.map(c => opt(c, countryName(c), q.where)).join('')}</select></div>
    <div><label for="pw-nat">Nationality</label><select id="pw-nat">${opt('', 'Any nationality', q.nat)}${nats.map(([c, n]) => opt(c, n, q.nat)).join('')}</select></div>
    <div><label for="pw-amin">Youngest age</label><input id="pw-amin" type="number" min="15" max="45" value="${q.amin}"></div>
    <div><label for="pw-amax">Oldest age</label><input id="pw-amax" type="number" min="15" max="45" value="${q.amax}"></div>
    <div><label for="pw-rmin">Lowest rating</label><input id="pw-rmin" type="number" min="0" max="99" value="${q.rmin}"></div>
    <div><label for="pw-wage">Highest weekly wage</label><select id="pw-wage">${opt(0, 'Any wage', q.wage)}${wages.map(v => opt(v, money(v), q.wage)).join('')}</select></div>
    <div><label for="pw-ends">Contract</label><select id="pw-ends">${opt('', 'Any length', q.ends)}${opt('1', 'Ends next summer', q.ends)}${opt('2', 'Ends within two summers', q.ends)}</select></div>
    <div><label for="pw-skill">Skill</label><select id="pw-skill">${opt('', 'No particular skill', q.skill)}${Object.entries(ATTRS).map(([k, n]) => opt(k, n, q.skill)).join('')}</select></div>
    <div><label for="pw-smin">Lowest level of that skill</label><input id="pw-smin" type="number" min="1" max="99" value="${q.smin}"></div>
    <div><label for="pw-sort">Order by</label><select id="pw-sort">${Object.entries(SORTS).map(([k, n]) => opt(k, n, q.sort)).join('')}</select></div>
    <div><button type="submit">Find players</button></div>
  </div></form>${results()}`;
}

function results() {
  if (!q.res) return '';
  const world = W(), n = q.res.total;
  if (!n) return '<h3 id="pw-results">Nobody matches that search.</h3>';
  return `<h3 id="pw-results">${n.toLocaleString('en-GB')} ${n === 1 ? 'player' : 'players'} found${n > q.res.rows.length ? `, showing the first ${q.res.rows.length}` : ''}</h3>
  <table><caption>Players, by ${SORTS[q.sort].split(':')[0].toLowerCase()}</caption>
  <thead><tr><th scope="col">Player</th><th scope="col">Club</th><th scope="col">Position</th><th scope="col">Age</th><th scope="col">Rating</th>${q.skill ? `<th scope="col">${ATTRS[q.skill]}</th>` : ''}<th scope="col">Weekly wage</th><th scope="col">Contract ends</th><th scope="col">Goals</th></tr></thead>
  <tbody>${q.res.rows.map(x => { const p = world.players[x.id] || readPlayer(world, x.id); return p ? `<tr><th scope="row">${pbtn(p.id, playerName(p))}</th><td>${esc(where(p))}</td><td>${POSITIONS[p.pos].name}</td><td>${p.age}</td><td>${p.ovr}</td>${q.skill ? `<td>${Math.round(p.a[q.skill])}</td>` : ''}<td>${p.con ? wageText(world, p, true) : 'None'}</td><td>${p.con ? `June ${p.con.end}` : 'Free agent'}</td><td>${p.st.g}</td></tr>` : ''; }).join('')}</tbody></table>`;
}
function where(p) {
  const world = W(), c = p.club && world.clubs[p.club];
  if (c) return `${c.name}, ${countryName(c.abroad || 'ENG')}`;
  const code = leagueOf(world, p.club);
  return code ? `${trackedClubName(world, p.club)}, ${CFG[code].name}` : 'Free agent';
}

function run() {
  const world = W(), v = id => document.getElementById(id).value, num = (id, d) => { const n = parseInt(v(id), 10); return Number.isFinite(n) ? n : d; };
  q = { pos: v('pw-pos'), where: v('pw-where'), nat: v('pw-nat'), amin: num('pw-amin', 15), amax: num('pw-amax', 45), rmin: num('pw-rmin', 0), wage: +v('pw-wage'), ends: v('pw-ends'), skill: v('pw-skill'), smin: num('pw-smin', 1), sort: v('pw-sort'), res: null };
  const end = world.season + (q.ends ? +q.ends : 0), LIMIT = 50;
  const key = { ovr: r => r.ovr, value: r => r.ovr - 11 * Math.log10(Math.max(100, r.wage)), young: r => -r.age + r.ovr / 100, goals: r => r.g + r.ovr / 1000 }[q.sort];
  const rows = [];
  const s = world.wp, nid = q.nat && s ? s.names.indexOf(q.nat) : 0;
  find(world, (st, i) => {
    if (st.age[i] < q.amin || st.age[i] > q.amax || st.ovr[i] < q.rmin) return false;
    if (q.pos && !posAt(st, i).includes(q.pos)) return false;
    if (nid && st.nat[i] !== nid && st.nat2[i] !== nid) return false;
    if (q.where === 'free' ? st.club[i] : q.where && leagueOf(world, st.club[i]) !== q.where) return false;
    if (q.wage && st.club[i] && st.wage[i] > q.wage) return false;
    if (q.ends && st.club[i] && st.end[i] > end) return false;
    if (q.skill && attrAt(st, i, q.skill) < q.smin) return false;
    rows.push({ id: st.id[i], ovr: st.ovr[i], wage: st.club[i] ? st.wage[i] : 100, age: st.age[i], g: st.g[i] });
    return false;
  }, 0);
  for (const p of Object.values(world.players)) {
    const c = p.club ? world.clubs[p.club] : null;
    if (p.guest || p.ntGuest || p.acad || (p.club && !c) || (c && (c.nt || c.guest))) continue;
    if (p.age < q.amin || p.age > q.amax || p.ovr < q.rmin || (q.pos && p.pos !== q.pos && p.pos2 !== q.pos) || (q.nat && p.nat !== q.nat && p.nat2 !== q.nat)) continue;
    if (q.where === 'free' ? c : q.where && (!c || (c.abroad || 'ENG') !== q.where)) continue;
    if ((q.wage && p.con && p.con.wage > q.wage) || (q.ends && p.con && p.con.end > end) || (q.skill && p.a[q.skill] < q.smin)) continue;
    rows.push({ id: p.id, ovr: p.ovr, wage: p.con ? p.con.wage : 100, age: p.age, g: p.st ? p.st.g : 0 });
  }
  rows.sort((a, b) => key(b) - key(a) || b.ovr - a.ovr);
  q.res = { total: rows.length, rows: rows.slice(0, LIMIT) };
}

// ---------- The biggest transfers ----------

export function bigMoves(n = 12) {
  const world = W(), b = ((world.wp && world.wp.big) || []).filter(x => world.date - x.d <= 90).sort((x, y) => y.fee - x.fee).slice(0, n);
  return `<h3>Biggest transfers in the world, last three months</h3>${b.length ? `<ul>${b.map(x => `<li>${esc(x.name)}, ${esc(x.from)} to ${esc(x.to)}, ${money(x.fee)}, ${shortDate(x.d)}</li>`).join('')}</ul>` : '<p>None yet.</p>'}`;
}

// ---------- Events ----------

export function handleSubmit(e) {
  if (!e.target || e.target.id !== 'pw-form') return false;
  e.preventDefault();
  run();
  X.go('players', null, false);
  const h = document.getElementById('pw-results');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  return true;
}
export function handleClick(b) {
  const d = b.dataset, world = W();
  if (d.pscoutclub) {
    const [code, id] = d.pscoutclub.split('-');
    const c = X.withRng(() => scoutClub(world, code, +id));
    X.go(c ? 'club' : 'lclub', c ? c.id : d.pscoutclub);
    X.announce(c ? `Your scouts have watched ${c.name}. Open a player to scout him or make an offer.` : 'The scouts could not get in to see that club.');
    X.autosave();
    return true;
  }
  if (d.pscout) {
    const p = readPlayer(world, +d.pscout), f = p && clubInfo(world, p.club);
    if (!f) return true;
    X.withRng(() => { scoutClub(world, f.code, f.lc.id); if (world.players[p.id]) startScouting(world, world.players[p.id]); });
    X.go('player', p.id);
    X.announce(`Scouts sent to watch ${playerName(p)}. A report is due in about a week, and you can make an offer from this page.`);
    X.autosave();
    return true;
  }
  return false;
}
