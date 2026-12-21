// The Records and awards page, and a player's career on his own page.
import { rec, myRec, AWARDS } from './records.js';
import { POSITIONS, playerName } from './players.js';
import { money } from './money.js';
import { NAT_NAMES } from './data/names.js';
import { nationName } from './national.js';

let X = null;
export function initRecordsUI(ctx) { X = ctx; }
const esc = s => X.esc(s);
const SECS = [['career', 'Your career'], ['club', 'Club records'], ['awards', 'League awards'], ['world', 'World awards'], ['hof', 'Hall of fame']];
const GROUP_ORDER = ['GK', 'DF', 'MF', 'FW'];
const pct = (a, b) => (b ? Math.round(100 * a / b) : 0);
const natName = n => NAT_NAMES[n] || nationName(n) || n;
const awardRows = list => list.map(e => `<tr><th scope="row">${AWARDS[e.a]}</th><td>${esc(e.name)}</td><td>${esc(e.club)}</td><td>${esc(e.v || '')}</td></tr>`).join('');
const awardTable = (list, caption) => list.length ? `<table><caption>${esc(caption)}</caption><thead><tr><th scope="col">Award</th><th scope="col">Winner</th><th scope="col">Club</th><th scope="col">Detail</th></tr></thead><tbody>${awardRows(list)}</tbody></table>` : '';
const teamList = (team, caption) => team.length ? `<h4>${esc(caption)}</h4><ul>${team.slice().sort((a, b) => GROUP_ORDER.indexOf(grp(a.v)) - GROUP_ORDER.indexOf(grp(b.v))).map(e => `<li>${esc(e.v)}: ${esc(e.name)}, ${esc(e.club)}</li>`).join('')}</ul>` : '';
function grp(posName) { const k = Object.keys(POSITIONS).find(p => POSITIONS[p].name === posName); return k ? POSITIONS[k].group : 'MF'; }

export function recordsView(arg) {
  const world = X.world(), a = arg || {};
  const sec = a.sec || 'career';
  let html = `<h2>Records and awards: ${SECS.find(s => s[0] === sec)[1]}</h2>
  <ul class="plain inline">${SECS.map(([k, l]) => `<li><button type="button" data-recsec="${k}" ${k === sec ? 'aria-current="page"' : ''}>${l}</button></li>`).join('')}</ul>`;
  if (sec === 'career') html += careerSec(world);
  if (sec === 'club') html += clubSec(world, a.club);
  if (sec === 'awards') html += awardsSec(world, a.k);
  if (sec === 'world') html += worldSec(world);
  if (sec === 'hof') html += hofSec(world);
  return html;
}

function careerSec(world) {
  const m = world.mgr, r = myRec(world);
  if (!r) return '<p>Start a career to keep records.</p>';
  const honours = m.hist.flatMap(h => h.honours.map(t => `${t} (${h.name})`));
  const trophies = r.trophies.map(t => `${t.name} with ${t.team}`);
  const all = [...honours, ...trophies];
  const countries = new Set(m.hist.map(h => h.code).filter(Boolean));
  const best = {};
  for (const s of r.seasons) { const k = s.div; if (!best[k] || s.pos < best[k].pos) best[k] = s; }
  const most = r.seasons.slice().sort((x, y) => y.pts - x.pts)[0];
  const f = r.firsts, firstPromo = honours.find(t => t.startsWith('Promoted'));
  let html = `<p>${r.g} ${r.g === 1 ? 'match' : 'matches'}: ${r.w} won, ${r.d} drawn, ${r.l} lost (${pct(r.w, r.g)}% won). ${all.length} ${all.length === 1 ? 'trophy or promotion' : 'trophies and promotions'}.</p>
  <h3>Totals</h3><table><caption>Career totals</caption><tbody>
  <tr><th scope="row">Matches</th><td>${r.g}${r.nt ? `, ${r.nt} with national teams` : ''}</td></tr>
  <tr><th scope="row">Won, drawn, lost</th><td>${r.w}, ${r.d}, ${r.l}</td></tr>
  <tr><th scope="row">Goals for and against</th><td>${r.gf} and ${r.ga}</td></tr>
  <tr><th scope="row">Seasons in charge</th><td>${r.seasons.length}</td></tr>
  <tr><th scope="row">Clubs managed</th><td>${new Set(m.hist.map(h => h.club)).size}</td></tr>
  <tr><th scope="row">Countries managed in</th><td>${countries.size || (m.hist.length ? 1 : 0)}</td></tr>
  <tr><th scope="row">Highest reputation</th><td>${r.repMax}</td></tr></tbody></table>
  <h3>Trophies and promotions</h3>${all.length ? `<ul>${all.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>None yet.</p>'}
  <h3>Bests</h3><table><caption>Personal bests</caption><tbody>
  <tr><th scope="row">Longest winning run</th><td>${r.bestRun}</td></tr>
  <tr><th scope="row">Longest unbeaten run</th><td>${r.bestUnb}</td></tr>
  <tr><th scope="row">Biggest win</th><td>${r.big ? esc(r.big.t) : 'None yet'}</td></tr>
  <tr><th scope="row">Heaviest defeat</th><td>${r.worst ? esc(r.worst.t) : 'None yet'}</td></tr>
  <tr><th scope="row">Most league points in a season</th><td>${most ? `${most.pts}, ${esc(most.club)}, ${esc(most.s)}` : 'None yet'}</td></tr></tbody></table>
  ${Object.keys(best).length ? `<table><caption>Best finish in each league</caption><thead><tr><th scope="col">League</th><th scope="col">Finish</th><th scope="col">Club and season</th></tr></thead><tbody>${Object.values(best).sort((x, y) => x.lvl - y.lvl).map(s => `<tr><th scope="row">${esc(s.div)}</th><td>${s.pos} of ${s.n}</td><td>${esc(s.club)}, ${esc(s.s)}</td></tr>`).join('')}</tbody></table>` : ''}
  <h3>Firsts</h3><ul>
  <li>First win: ${f.win ? esc(f.win) : 'not yet'}</li><li>First trophy: ${f.trophy ? esc(f.trophy) : 'not yet'}</li>
  <li>First promotion: ${firstPromo ? esc(firstPromo) : 'not yet'}</li><li>First continental match: ${f.cont ? esc(f.cont) : 'not yet'}</li>
  ${f.nt ? `<li>First international match: ${esc(f.nt)}</li>` : ''}</ul>
  <h3>Your awards</h3>${r.aw.length ? `<ul>${r.aw.map(([k, w]) => `<li>${AWARDS[k]}, ${esc(w)}</li>`).join('')}</ul>` : '<p>None yet.</p>'}`;
  return html;
}

function clubSec(world, cid) {
  const R = rec(world), ids = Object.keys(R.club);
  if (!ids.length) return '<p>Records are kept at every club you manage, from the day you arrive.</p>';
  const id = cid && R.club[cid] ? cid : (R.club[world.followed] ? String(world.followed) : ids[ids.length - 1]);
  const C = R.club[id];
  const pl = Object.values(C.pl);
  const goals = pl.slice().sort((a, b) => b[2] - a[2]).slice(0, 10).filter(x => x[2] > 0), apps = pl.slice().sort((a, b) => b[1] - a[1]).slice(0, 10);
  return `${ids.length > 1 ? `<label for="rec-club">Club</label><select id="rec-club">${ids.map(k => `<option value="${k}" ${k === id ? 'selected' : ''}>${esc(R.club[k].name)}</option>`).join('')}</select>` : ''}
  <p>${esc(C.name)}: records since you first arrived.</p>
  <table><caption>${esc(C.name)} records</caption><tbody>
  <tr><th scope="row">Biggest win</th><td>${C.big ? esc(C.big.t) : 'None yet'}</td></tr>
  <tr><th scope="row">Heaviest defeat</th><td>${C.worst ? esc(C.worst.t) : 'None yet'}</td></tr>
  <tr><th scope="row">Record home crowd</th><td>${C.crowd ? `${C.crowd.n.toLocaleString('en-GB')}, ${esc(C.crowd.t)}` : 'None yet'}</td></tr>
  <tr><th scope="row">Record fee paid</th><td>${C.paid ? `${money(C.paid.n)}: ${esc(C.paid.t)}` : 'None yet'}</td></tr>
  <tr><th scope="row">Record fee received</th><td>${C.got ? `${money(C.got.n)}: ${esc(C.got.t)}` : 'None yet'}</td></tr>
  <tr><th scope="row">Best league finish</th><td>${C.best ? esc(C.best.t) : 'None yet'}</td></tr></tbody></table>
  ${goals.length ? `<table><caption>Top scorers</caption><thead><tr><th scope="col">Player</th><th scope="col">Goals</th><th scope="col">Games</th></tr></thead><tbody>${goals.map(x => `<tr><th scope="row">${esc(x[0])}</th><td>${x[2]}</td><td>${x[1]}</td></tr>`).join('')}</tbody></table>` : ''}
  ${apps.length ? `<table><caption>Most appearances</caption><thead><tr><th scope="col">Player</th><th scope="col">Games</th><th scope="col">Goals</th></tr></thead><tbody>${apps.map(x => `<tr><th scope="row">${esc(x[0])}</th><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('')}</tbody></table>` : ''}`;
}

function awardsSec(world, key) {
  const R = rec(world);
  const keys = [...new Set([...Object.keys(R.months), ...Object.keys(R.seasons)])];
  const lab = k => (R.seasons[k] && R.seasons[k].length ? R.seasons[k][R.seasons[k].length - 1].label : R.tally[k] ? R.tally[k].label : k);
  if (!keys.length) return '<p>Awards are given in every league played in full: monthly awards from the end of the first month, season awards when each league\'s season ends.</p>';
  const c = world.clubs[world.followed];
  const mineK = c ? (c.abroad ? `${c.abroad}-${c.lt ?? 0}` : `ENG-${c.tier}-${c.slot}`) : null;
  const k = key && keys.includes(key) ? key : keys.includes(mineK) ? mineK : keys[0];
  const months = R.months[k] || [], seasons = (R.seasons[k] || []).slice().reverse();
  let html = `<label for="rec-league">League</label><select id="rec-league">${keys.sort((a, b) => lab(a).localeCompare(lab(b))).map(x => `<option value="${x}" ${x === k ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</select>`;
  html += `<h3>This season's monthly awards</h3>${months.length ? `<ul>${months.map(mo => `<li>${esc(mo.m)}: ${mo.list.map(e => `${AWARDS[e.a]}, ${esc(e.name)} (${esc(e.club)})`).join('; ')}</li>`).join('')}</ul>` : '<p>None yet this season.</p>'}`;
  html += `<h3>Season awards</h3>`;
  if (!seasons.length) html += '<p>None yet.</p>';
  for (const s of seasons.slice(0, 10)) html += `<h4>${esc(s.label)}, ${esc(s.s)}</h4>${awardTable(s.list, `${s.label} awards, ${s.s}`)}${teamList(s.team, `Team of the Season, ${s.s}`)}`;
  return html;
}

function worldSec(world) {
  const R = rec(world);
  if (!R.world.length) return '<p>The world awards are given each year: shortlists of three on 20 November, winners on 15 December. Ability counts for a great deal, and so does what a player does in a strong league and the trophies he wins.</p>';
  let html = '';
  for (const W of R.world.slice().reverse()) {
    html += `<h3>${W.y}</h3>`;
    if (W.list.length) html += awardTable(W.list, `World awards ${W.y}`) + teamList(W.team, `World Team of the Year ${W.y}`);
    else html += `<p>Shortlists (winners on 15 December):</p><ul>${Object.entries(W.short).filter(([, v]) => v.length).map(([k, v]) => `<li>${AWARDS[k]}: ${v.map(([n, t]) => `${esc(n)} (${esc(t)})`).join(', ')}</li>`).join('')}</ul>`;
  }
  return html;
}

function hofSec(world) {
  const R = rec(world);
  if (!R.hof.length) return '<p>Players who win a world award, or Player of the Season in a top division, join the hall of fame when they retire.</p>';
  return `<table><caption>Hall of fame</caption><thead><tr><th scope="col">Player</th><th scope="col">Retired</th><th scope="col">Career</th><th scope="col">Awards</th></tr></thead><tbody>
  ${R.hof.slice().reverse().map(h => `<tr><th scope="row">${esc(h.name)}, ${esc(POSITIONS[h.pos].name.toLowerCase())}, ${esc(natName(h.nat))}</th><td>${h.y}, age ${h.age}, last at ${esc(h.last)}</td><td>${h.apps} games, ${h.g} goals, ${h.a} assists${h.caps ? `, ${h.caps} caps` : ''}</td><td>${esc(awardSummary(h.aw))}</td></tr>`).join('')}</tbody></table>`;
}

const NAME_OF = k => AWARDS[k === 'pots1' ? 'pots' : k];
function awardSummary(aw) {
  const n = {};
  for (const [k] of aw) n[NAME_OF(k)] = (n[NAME_OF(k)] || 0) + 1;
  return Object.entries(n).map(([k, c]) => (c > 1 ? `${k} ${c} times` : k)).join('; ');
}

// A player's career, for his page.
export function playerCareer(world, p) {
  const h = p.hist || [], aw = p.aw || [];
  const st = p.st || {};
  const rows = h.map(r => `<tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5].toFixed(2)}</td>${p.pos === 'GK' ? `<td>${r[6]}</td>` : ''}</tr>`).join('');
  return `<h3>Career history</h3>
  <p>${p.car.apps} ${p.car.apps === 1 ? 'game' : 'games'}, ${p.car.g} ${p.car.g === 1 ? 'goal' : 'goals'}${p.car.a !== undefined ? `, ${p.car.a} assists` : ''} in league, cup and continental matches${p.caps ? `; ${p.caps} caps` : ''}.${st.cs ? ` ${st.cs} clean sheets this season.` : ''}</p>
  ${h.length ? `<table><caption>Season by season</caption><thead><tr><th scope="col">Season</th><th scope="col">Club</th><th scope="col">Games</th><th scope="col">Goals</th><th scope="col">Assists</th><th scope="col">Average rating</th>${p.pos === 'GK' ? '<th scope="col">Clean sheets</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>` : ''}
  ${aw.length ? `<h4>Awards</h4><ul>${aw.map(([k, w]) => `<li>${NAME_OF(k)}, ${esc(w)}</li>`).join('')}</ul>` : ''}`;
}

export function handleClick(b) {
  const d = b.dataset;
  if (d.recsec) { X.go('records', { sec: d.recsec }); return true; }
  return false;
}
export function handleChange(el) {
  if (el.id === 'rec-league') { X.go('records', { sec: 'awards', k: el.value }, false); const s = document.getElementById('rec-league'); if (s) s.focus(); return true; }
  if (el.id === 'rec-club') { X.go('records', { sec: 'club', club: el.value }, false); const s = document.getElementById('rec-club'); if (s) s.focus(); return true; }
  return false;
}
