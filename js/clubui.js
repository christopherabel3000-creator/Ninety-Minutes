// The club page: finances, stadium and supporters, facilities, staff, and the youth academy.
import { COUNTRY, shortDate, formatDate } from './world.js';
import { POSITIONS, POS_ORDER, playerName } from './players.js';
import { money, totalWages } from './money.js';
import {
  ROLES, ROLE_NOTES, staffWages, FACILITY, facilityWord, projectCost, projectDays, boardVerdict, startProject,
  fansWord, potentialGuess, promote, releaseYouth, COST_LIMIT, newLedger, staffWage, commercial, tvMoney, RESERVE,
} from './club.js';
import { bTeamOf, bTeamLite, sendDown, bringUp, FREE_AGE } from './bteam.js';
import { liteTable } from './lite.js';

let X = null;
export function initClubUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
const mine = () => W().clubs[W().followed];
const wk = v => `${money(v)} a week`;

function ledgerTable(led, caption) {
  const l = led || newLedger();
  const inc = [['Gate receipts', l.gate], ['TV and central payments', l.tv], ['Commercial and sponsorship', l.comm], ['Prize money', l.prize], ['Player sales', l.sales]];
  const out = [['Player wages', l.wages], ['Staff wages', l.staff], ['Manager', l.mgr], ['Running costs', l.running], ['Transfer fees', l.fees], ['Building work', l.works], ['Interest on debt', l.interest], ['Paid to the owners', l.owners || 0]];
  const ti = inc.reduce((a, x) => a + x[1], 0), to = out.reduce((a, x) => a + x[1], 0);
  return `<table><caption>${caption}</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
  ${inc.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${money(v)}</td></tr>`).join('')}
  <tr><th scope="row">Total income</th><td>${money(ti)}</td></tr>
  ${out.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${money(v)}</td></tr>`).join('')}
  <tr><th scope="row">Total spending</th><td>${money(to)}</td></tr>
  <tr><th scope="row">Profit or loss</th><td>${money(ti - to)}</td></tr></tbody></table>`;
}

export function clubView(section) {
  const world = W(), c = mine(), f = c.fin;
  const tier = COUNTRY.tiers[c.tier];
  const tabs = [['finances', 'Finances'], ['facilities', 'Stadium and facilities'], ['staff', 'Staff'], ['academy', 'Academy']];
  if (bTeamLite(world, c)) tabs.push(['bteam', 'B team']);
  const sec = section || 'finances';
  let html = `<h2>${esc(c.name)}: ${tabs.find(t => t[0] === sec)[1]}</h2>
  <ul class="plain inline">${tabs.map(([k, l]) => `<li><button type="button" data-clubsec="${k}" ${k === sec ? 'aria-current="page"' : ''}>${l}</button></li>`).join('')}</ul>`;
  if (sec === 'finances') {
    const lim = c.abroad ? null : COST_LIMIT[c.tier];
    const led = f.led || newLedger();
    const inc = led.gate + led.tv + led.comm + led.prize + led.sales;
    const ratio = inc > 0 ? led.wages / inc : 0;
    html += `<p>Balance ${money(f.bal)}${f.bal < 0 ? ', in debt: interest is charged and the board will not approve new wages' : ''}. Transfer budget ${money(f.tBudget)}. Player wages ${wk(totalWages(world, c))} of a ${wk(f.wBudget)} budget. Staff wages ${wk(staffWages(c))} of ${wk(f.sBudget || 0)}.</p>
    <p>Expected income this season about ${money(f.income)}: ${money(tvMoney(c))} from TV and central payments, ${money(commercial(c))} commercial.</p>
    <p>${lim ? `${esc(tier.name)} cost rules: player wages may be at most ${Math.round(lim * 100)}% of income. This season so far: ${Math.round(ratio * 100)}%.` : c.abroad === 'USA' ? 'The league\'s salary budget applies: see the Transfers page.' : 'There is no wage-to-income rule at this level.'}${c.embargo === world.season ? ' The club is under a transfer embargo this season: no fees can be paid.' : ''}</p>
    <p>At the end of each season the board keep a reserve of about ${money(f.income * RESERVE)}. Money above that goes to the next season's transfer and wage budgets, building work and the owners.${f.plan ? ` This season's budgets include ${money(f.plan.transfers)} for transfers and ${money(f.plan.wages)} for wages from last year's surplus.` : ''}</p>
    ${ledgerTable(f.led, 'This season so far')}
    ${f.lastLed ? ledgerTable(f.lastLed, 'Last season') : ''}`;
  }
  if (sec === 'facilities') {
    const projects = c.projects.map(p => `<li>${FACILITY[p.kind]}: finishes ${formatDate(p.done, false)} (${money(p.cost)})</li>`).join('');
    html += `<p>Stadium capacity ${c.stadium.cap.toLocaleString('en-GB')}${c.lastCrowd ? `; last home crowd ${c.lastCrowd.toLocaleString('en-GB')}` : ''}. The supporters are ${fansWord(c.fans)}.</p>
    <p>Training ground: ${facilityWord(c.facilities.train)}, ${c.facilities.train} out of 20. Better facilities, with better coaches, help every player develop faster and reach a higher level.</p>
    <p>Youth academy facilities: ${facilityWord(c.facilities.youth)}, ${c.facilities.youth} out of 20. Better facilities, with a better head of youth development, bring better youngsters and a better chance of a potential superstar.</p>
    ${projects ? `<h3>Work under way</h3><ul>${projects}</ul>` : ''}
    <h3>Ask the board</h3>
    <ul class="plain">${['train', 'youth', 'stadium'].map(k => `<li><button type="button" data-project="${k}">${k === 'stadium' ? 'Expand the stadium' : `Upgrade the ${FACILITY[k].toLowerCase()}`}: about ${money(projectCost(c, k))}, ${Math.round(projectDays(k) / 30)} months${k !== 'stadium' ? `, up one level from ${c.facilities[k]}` : ''}</button></li>`).join('')}</ul>`;
  }
  if (sec === 'staff') {
    html += `<p>Staff wages ${wk(staffWages(c))}; the board allows ${wk(f.sBudget || 0)}.</p>
    <table><caption>Backroom staff</caption><thead><tr><th scope="col">Role</th><th scope="col">Name</th><th scope="col">Ability</th><th scope="col">Wage</th><th scope="col">Contract</th><th scope="col">Change</th></tr></thead>
    <tbody>${Object.keys(ROLES).map(r => { const s = c.staff[r]; return `<tr><th scope="row">${ROLES[r]}</th><td>${s ? esc(s.name) : 'Vacant'}</td><td>${s ? s.rating : ''}</td><td>${s ? wk(s.wage) : ''}</td><td>${s ? `June ${s.end}` : ''}</td><td><button type="button" data-staffrole="${r}">${s ? 'Look for a replacement' : 'Appoint someone'}</button></td></tr>`; }).join('')}</tbody></table>
    ${X.staffRole ? staffCandidates(X.staffRole) : `<ul>${Object.keys(ROLES).map(r => `<li>${ROLES[r]}: ${ROLE_NOTES[r]}</li>`).join('')}</ul>`}`;
  }
  if (sec === 'academy') {
    const ps = c.academy.map(id => world.players[id]).filter(Boolean).sort((a, b) => b.age - a.age || POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos));
    html += `<p>${ps.length} ${ps.length === 1 ? 'player' : 'players'} in the academy. New youngsters arrive each summer. Players aged 18 or over on 1 July must be given a professional contract or they leave. Potential is your head of youth development's estimate.</p>
    ${ps.length ? `<table><caption>Academy</caption><thead><tr><th scope="col">Player</th><th scope="col">Age</th><th scope="col">Position</th><th scope="col">Rating</th><th scope="col">Potential</th><th scope="col">Decide</th></tr></thead>
    <tbody>${ps.map(p => `<tr><th scope="row"><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button></th><td>${p.age}</td><td>${POSITIONS[p.pos].name}</td><td>${p.ovr}</td><td>about ${potentialGuess(world, c, p)}</td>
    <td><button type="button" data-promote="${p.id}">Give him a contract</button> <button type="button" data-ryouth="${p.id}">Release</button></td></tr>`).join('')}</tbody></table>` : ''}`;
  }
  if (sec === 'bteam') html += bTeamSection(world, c);
  return html;
}

function bTeamSection(world, c) {
  const bx = bTeamLite(world, c), b = bTeamOf(world, c);
  if (!b) return `<p>${esc(bx.lc.name)} will be ready to work with within a week.</p>`;
  const L = world.lite.c[bx.code];
  const div = L.divs.find(d => liteTable(L, d).some(r => r.id === b.id));
  const pos = div ? liteTable(L, div).findIndex(r => r.id === b.id) + 1 : 0;
  const ps = b.squad.map(id => world.players[id]).filter(Boolean).sort((a, b2) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b2.pos) || b2.ovr - a.ovr);
  const mineYoung = c.squad.map(id => world.players[id]).filter(p => p && !p.loan).sort((a, b2) => a.age - b2.age || b2.ovr - a.ovr);
  const row = p => `<tr><th scope="row"><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>${p.bt === c.id ? ', sent by us' : ''}</th><td>${p.age}</td><td>${POSITIONS[p.pos].name}</td><td>${p.ovr}</td>
    <td><button type="button" data-bup="${p.id}">${p.bt === c.id ? `Bring ${esc(p.l)} back` : `Promote ${esc(p.l)}`}</button></td></tr>`;
  return `<p>${esc(b.name)}${div ? ` play in ${esc(div.name)}, ${pos ? `${pos}${['th', 'st', 'nd', 'rd'][(pos % 100 > 10 && pos % 100 < 14) || pos % 10 > 3 ? 0 : pos % 10]}` : ''}` : ''}. A B team must play below its first team and cannot enter the cup.</p>
  <p>Players under ${FREE_AGE} can move between the sides at any time; older players only while a window is open. Players we send down stay ours: we pay their wages, and they come back at the end of June. Promoting one of the B team's own players makes him ours on his current contract.</p>
  <div class="grid"><div><label for="bt-send">Send a player to ${esc(b.name)}</label><select id="bt-send">${mineYoung.map(p => `<option value="${p.id}">${esc(playerName(p))}, ${p.age}, ${POSITIONS[p.pos].short}, ${p.ovr}</option>`).join('')}</select></div>
  <div><button type="button" data-bsend>Send him down</button></div></div>
  <table><caption>${esc(b.name)}, ${ps.length} players</caption><thead><tr><th scope="col">Player</th><th scope="col">Age</th><th scope="col">Position</th><th scope="col">Rating</th><th scope="col">Move</th></tr></thead>
  <tbody>${ps.map(row).join('')}</tbody></table>`;
}

function staffCandidates(role) {
  const world = W(), c = mine();
  const cur = c.staff[role];
  const list = world.staffPool.filter(s => s.role === role).sort((a, b) => b.rating - a.rating).slice(0, 10);
  return `<h3>Candidates for ${ROLES[role].toLowerCase()}</h3>
  <p>${ROLE_NOTES[role]}${cur ? ` Replacing ${esc(cur.name)} means paying half of what is left on his contract.` : ''}</p>
  ${list.length ? `<ul class="plain">${list.map(s => `<li><button type="button" data-hire="${s.id}">${esc(s.name)}, age ${s.age}, ability ${s.rating}, wants ${wk(staffWage(s.rating, c.tier))}</button></li>`).join('')}</ul>` : '<p>Nobody suitable is available.</p>'}
  <button type="button" data-staffrole="">Close</button>`;
}

export function handleClick(b) {
  const world = W();
  if (!world || !world.followed) return false;
  const c = mine(), d = b.dataset;
  if (d.clubsec) { X.staffRole = null; X.go('clubpage', d.clubsec); return true; }
  if (d.bsend !== undefined || d.bdown || d.bup) {
    const onPlayer = !!(d.bdown || (d.bup && !document.getElementById('bt-send')));
    const pid = d.bdown ? +d.bdown : d.bup ? +d.bup : +document.getElementById('bt-send').value;
    const p = world.players[pid];
    const msg = d.bup ? bringUp(world, p) : sendDown(world, p);
    X.autosave();
    if (onPlayer) X.go('player', pid, false); else X.go('clubpage', 'bteam', false);
    X.announce(msg);
    return true;
  }
  if (d.staffrole !== undefined) { X.staffRole = d.staffrole || null; X.go('clubpage', 'staff', false); return true; }
  if (d.hire) {
    const s = world.staffPool.find(x => x.id === +d.hire);
    const role = s.role, cur = c.staff[role];
    const wage = staffWage(s.rating, c.tier);
    if (staffWages(c) - (cur ? cur.wage : 0) + wage > (c.fin.sBudget || 0) * 1.05) { X.announce('The board will not approve that wage for staff.'); return true; }
    if (cur) {
      const weeks = Math.max(0, (cur.end - world.season) * 52 - 26);
      const pay = Math.round(cur.wage * weeks * 0.5);
      c.fin.bal -= pay; world.staffPool.push(cur);
    }
    world.staffPool = world.staffPool.filter(x => x !== s);
    s.wage = wage; s.end = world.season + 2;
    c.staff[role] = s;
    X.staffRole = null;
    world.news.unshift({ d: world.date, text: `${s.name} has been appointed ${ROLES[role].toLowerCase()}.` });
    X.go('clubpage', 'staff', false); X.announce(`${s.name} is your new ${ROLES[role].toLowerCase()}.`); X.autosave();
    return true;
  }
  if (d.project) {
    const v = boardVerdict(world, c, d.project);
    if (!v.ok) { X.announce(v.text); return true; }
    startProject(world, c, d.project);
    X.go('clubpage', 'facilities', false); X.announce(`The board have approved the work. It will cost ${money(v.cost)}.`); X.autosave();
    return true;
  }
  if (d.promote) { const p = world.players[+d.promote]; promote(world, c, p); X.go('clubpage', 'academy', false); X.announce(`${playerName(p)} joins the first-team squad.`); X.autosave(); return true; }
  if (d.ryouth) { const p = world.players[+d.ryouth]; const n = playerName(p); releaseYouth(world, c, p); X.go('clubpage', 'academy', false); X.announce(`${n} has been released.`); X.autosave(); return true; }
  return false;
}
