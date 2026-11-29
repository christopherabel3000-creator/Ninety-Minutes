// The Scouting page: our scouts, their assignments, knowledge by region, reports and hiring.
import { POSITIONS, POS_ORDER, playerName } from './players.js';
import { money } from './money.js';
import { staffWages } from './club.js';
import { CFG } from './lite.js';
import { shortDate } from './world.js';
import {
  REGIONS, regionOf, knowledge, knowledgeWord, maxScouts, FOCUS, LENGTHS, assign, recall, hireScout, releaseCost, topUpScoutPool,
} from './scouting.js';

let X = null;
export function initScoutUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
const wk = v => `${money(v)} a week`;
const ourClub = () => W().clubs[W().followed];

function bestRegions(s) {
  return Object.entries(s.know).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([r, v]) => `${REGIONS[r]} (${knowledgeWord(v * 0.5 + s.rating * 0.5)})`).join(', ');
}
function taskText(world, s) {
  const t = s.task;
  if (!t) return 'Free';
  const left = Math.max(1, Math.round((t.until - world.date) / 7));
  return `${REGIONS[t.region]}: ${t.pos ? POSITIONS[t.pos].name.toLowerCase() + 's' : 'any position'}, up to age ${t.age}, ${FOCUS[t.focus].toLowerCase()}; ${left} ${left === 1 ? 'week' : 'weeks'} left, ${t.found} found`;
}
function countryName(c) { return c && c.abroad ? (CFG[c.abroad] ? CFG[c.abroad].name : c.abroad) : 'England'; }

export function scoutingView() {
  const world = W(), c = ourClub();
  if (!c) return '<h2>Scouting</h2><p>You are not managing a club.</p>';
  if (!world.scoutPool || !world.scoutPool.length) X.withRng(() => topUpScoutPool(world));
  const scouts = c.scouts || [], chief = c.staff && c.staff.scout;
  const free = scouts.filter(s => !s.task);
  const know = Object.keys(REGIONS).map(r => ({ r, k: knowledge(world, r) })).sort((a, b) => b.k - a.k);
  const reports = (world.reports || []).filter(r => world.players[r.pid] && world.players[r.pid].club !== c.id);
  const ind = world.scouting || [];
  const sname = id => { const s = scouts.find(x => x.id === id); return s ? s.name : 'a former scout'; };
  const sel = (id, label, opts) => `<div><label for="${id}">${label}</label><select id="${id}">${opts}</select></div>`;
  return `<h2>Scouting</h2>
  <p>${scouts.length} of ${maxScouts(c)} scouts, plus your chief scout${chief ? `, ${esc(chief.name)} (${chief.rating})` : ''}. ${free.length ? `${free.length} ${free.length === 1 ? 'scout is' : 'scouts are'} free to send out.` : scouts.length ? 'Every scout is on an assignment.' : 'Hire scouts below to build a network.'} You know ${REGIONS[know[0].r]} best and ${REGIONS[know[know.length - 1].r]} least.</p>
  <h3>Your scouts</h3>
  ${scouts.length ? `<table><caption>Scouting network</caption><thead><tr><th scope="col">Scout</th><th scope="col">Rating</th><th scope="col">Knows best</th><th scope="col">Assignment</th><th scope="col">Wage</th><th scope="col">Actions</th></tr></thead>
  <tbody>${scouts.map(s => `<tr><th scope="row">${esc(s.name)}</th><td>${s.rating}</td><td>${esc(bestRegions(s))}</td><td>${esc(taskText(world, s))}</td><td>${wk(s.wage)}, until June ${s.end}</td>
  <td>${s.task ? `<button type="button" data-sc-recall="${s.id}">Call ${esc(s.name.split(' ').pop())} back</button>` : ''} <button type="button" data-sc-release="${s.id}">Release ${esc(s.name.split(' ').pop())}</button></td></tr>`).join('')}</tbody></table>` : '<p>You have no scouts besides the chief scout.</p>'}
  ${free.length ? `<h3>Send a scout</h3>
  <div class="grid">
    ${sel('sc-who', 'Scout', free.map(s => `<option value="${s.id}">${esc(s.name)}, ${s.rating}, knows ${esc(REGIONS[Object.entries(s.know).sort((a, b) => b[1] - a[1])[0][0]])}</option>`).join(''))}
    ${sel('sc-region', 'Region', Object.keys(REGIONS).map(r => `<option value="${r}">${REGIONS[r]}, our knowledge ${knowledgeWord(knowledge(world, r))}</option>`).join(''))}
    ${sel('sc-pos', 'Position', `<option value="">Any position</option>${POS_ORDER.map(r => `<option value="${r}">${POSITIONS[r].name}</option>`).join('')}`)}
    ${sel('sc-age', 'Maximum age', [40, 30, 27, 24, 21, 19].map(a => `<option value="${a}">${a === 40 ? 'Any age' : a}</option>`).join(''))}
    ${sel('sc-focus', 'Looking for', Object.entries(FOCUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join(''))}
    ${sel('sc-weeks', 'For', LENGTHS.map(n => `<option value="${n}" ${n === 8 ? 'selected' : ''}>${n} weeks</option>`).join(''))}
    <div><button type="button" data-sc="send">Send him</button></div>
  </div>` : ''}
  <h3>Reports</h3>
  ${reports.length ? `<table><caption>Players recommended by your scouts, newest first</caption><thead><tr><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Age</th><th scope="col">Rating</th><th scope="col">Could reach</th><th scope="col">Club</th><th scope="col">Scout and date</th></tr></thead>
  <tbody>${reports.map(r => { const p = world.players[r.pid], pc = world.clubs[p.club]; return `<tr><th scope="row"><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button></th><td>${POSITIONS[p.pos].name}</td><td>${p.age}</td><td>${p.ovr}</td><td>about ${r.pot}</td><td>${pc ? `${esc(pc.name)}, ${esc(countryName(pc))}` : 'Free agent'}</td><td>${esc(sname(r.s))}, ${shortDate(r.d)}</td></tr>`; }).join('')}</tbody></table>
  <button type="button" data-sc="clear">Clear the reports</button>` : '<p>No reports yet. Send a scout out to get recommendations.</p>'}
  ${ind.length ? `<h3>Players being watched</h3><ul>${ind.map(x => { const p = world.players[x.pid]; return p ? `<li>${esc(playerName(p))}: report due ${shortDate(x.done)}</li>` : ''; }).join('')}</ul>` : ''}
  <h3>Knowledge by region</h3>
  <table><caption>How well your scouts know each region</caption><thead><tr><th scope="col">Region</th><th scope="col">Knowledge</th></tr></thead>
  <tbody>${know.map(x => `<tr><th scope="row">${REGIONS[x.r]}</th><td>${knowledgeWord(x.k)} (${x.k})</td></tr>`).join('')}</tbody></table>
  <h3>Scouts available</h3>
  <p>Staff wages ${wk(staffWages(c))}; the board allows ${wk((c.fin && c.fin.sBudget) || 0)}.</p>
  <table><caption>Scouts looking for work</caption><thead><tr><th scope="col">Scout</th><th scope="col">Age</th><th scope="col">Rating</th><th scope="col">Knows best</th><th scope="col">Wage</th><th scope="col">Hire</th></tr></thead>
  <tbody>${(world.scoutPool || []).slice().sort((a, b) => b.rating - a.rating).map(s => `<tr><th scope="row">${esc(s.name)}</th><td>${s.age}</td><td>${s.rating}</td><td>${esc(bestRegions(s))}</td><td>${wk(s.wage)}</td><td><button type="button" data-sc-hire="${s.id}">Hire ${esc(s.name.split(' ').pop())}</button></td></tr>`).join('')}</tbody></table>
  <details><summary>About scouting</summary>
  <p>Players at other clubs show an estimated rating until they are scouted. The better your scouts know a player's region, the closer the estimate and the quicker a report. Your chief scout knows your own region; other scouts each know one or two regions well, and learn more about a region while they work there.</p>
  <p>On an assignment a scout sends back the best one or two players he finds each week that match what you asked for; their ratings become known. Where a region's leagues are not yet followed in detail, he also goes to watch clubs there so their players appear.</p>
  </details>`;
}

export function handleClick(b) {
  const d = b.dataset;
  if (!d.sc && !d.scRecall && !d.scRelease && !d.scHire) return false;
  const world = W(), c = ourClub();
  if (d.sc === 'send') {
    const s = (c.scouts || []).find(x => x.id === +document.getElementById('sc-who').value);
    if (!s) return true;
    const region = document.getElementById('sc-region').value;
    assign(world, s, { region, pos: document.getElementById('sc-pos').value, age: +document.getElementById('sc-age').value, focus: document.getElementById('sc-focus').value, weeks: +document.getElementById('sc-weeks').value });
    X.autosave(); X.go('scouting', null, false);
    X.announce(`${s.name} is off to scout ${REGIONS[region]}.`);
    return true;
  }
  if (d.sc === 'clear') { world.reports = []; X.autosave(); X.go('scouting', null, false); X.announce('Reports cleared.'); return true; }
  if (d.scRecall) { const s = c.scouts.find(x => x.id === +d.scRecall); recall(s); X.autosave(); X.go('scouting', null, false); X.announce(`${s.name} is back at the club.`); return true; }
  if (d.scRelease) {
    const s = c.scouts.find(x => x.id === +d.scRelease), cost = releaseCost(world, s);
    c.scouts = c.scouts.filter(x => x !== s);
    if (c.fin) c.fin.bal -= cost;
    X.autosave(); X.go('scouting', null, false);
    X.announce(`${s.name} has been released${cost ? `; paying up his contract cost ${money(cost)}` : ''}.`);
    return true;
  }
  if (d.scHire) {
    const r = hireScout(world, c, +d.scHire);
    if (!r.ok) { X.announce(r.text); return true; }
    if (staffWages(c) + r.s.wage > ((c.fin && c.fin.sBudget) || 0) * 1.05) { X.announce('The board will not approve that wage for staff.'); return true; }
    world.scoutPool = world.scoutPool.filter(x => x !== r.s);
    r.s.end = world.season + 2;
    (c.scouts = c.scouts || []).push(r.s);
    X.autosave(); X.go('scouting', null, false);
    X.announce(`${r.s.name} has joined as a scout until June ${r.s.end}.`);
    return true;
  }
  return false;
}

export { regionOf };
