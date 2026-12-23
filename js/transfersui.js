// Screens for the transfer market: window and budgets, offers for our players, searching,
// bids, loans, contract talks, renewals and releases.
import { hgText } from './homegrown.js';
import { ruleText, counts } from './foreign.js';
import { COUNTRY, formatDate, shortDate } from './world.js';
import { POSITIONS, POS_ORDER, playerName, squadKey } from './players.js';
import {
  windowFor, nextWindow, askingPrice, clubResponse, playerDemand, playerResponse, completeTransfer, completeLoan, releasePlayer,
  acceptOffer, counterOffer, canRegister, estimateText, knowsExactly, startScouting, loanEndDay, STATUS, STATUS_ORDER, money,
  playerValue, marketWage, yearsLeft, turnedDown, buyOut, buyoutsLeft, wageText,
} from './transfers.js';
import { totalWages, currencyName, toLocal, fromLocal } from './money.js';
import { CFG } from './lite.js';
import { scoutClub } from './abroad.js';
import { releaseClause, hasClause, addonText, addonWorth, optionText, ADDON_KINDS, parseAddon } from './deals.js';
import { draftSection, toggleDraft, moveUp } from './draft.js';
import { isMLS, plan, budgetState, setDP, buyDown, proposeTrade, noFeeInLeague, onWaivers, claim, ROSTER, islotsOf, cashLeft } from './mls.js';
import { reentryPlayers, toggleReentry } from './reentry.js';
import { bigMoves } from './playersui.js';
import { ensureList, listLimit, listText, setListed, isListed } from './registration.js';

let X = null;
export function initTransfersUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
const mine = () => W().clubs[W().followed];
const weeklyM = v => `${money(v)} a week`;

let search = { pos: '', age: 40, price: 0, level: '', expiring: false, results: null };
let scoutC = ''; // the country chosen for scouting a club abroad
let talk = null; // the current contract talk

function pbtn(p) { return `<button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>`; }
function clubOf(p) { const world = W(); return p.club ? world.clubs[p.club] : null; }

function windowLine() {
  const world = W(), w = windowFor(world);
  if (w) return `The ${w.kind === 'summer' ? 'summer' : 'January'} transfer window is open until ${formatDate(w.close, false)}.`;
  const n = nextWindow(world);
  return `The transfer window is closed${n ? `; the ${n.kind} window opens on ${formatDate(n.day, false)}` : ''}. Free agents can be signed at any time.`;
}

function budgetLine() {
  const world = W(), c = mine(), f = c.fin;
  return `Balance ${money(f.bal)}. Transfer budget ${money(f.tBudget)}. Wages ${weeklyM(totalWages(world, c))} of a ${weeklyM(f.wBudget)} budget.`;
}

export function homeLine() {
  const world = W();
  const open = world.offers.filter(o => o.status === 'open' && world.players[o.pid] && world.players[o.pid].club === world.followed);
  return `${windowLine()}${open.length ? ` You have ${open.length} ${open.length === 1 ? 'offer' : 'offers'} for your players waiting.` : ''}`;
}

// ---------- Main transfers page ----------

export function transfersView() {
  const world = W(), c = mine();
  const offers = world.offers.filter(o => o.status === 'open' && world.players[o.pid] && world.players[o.pid].club === world.followed);
  const offerHtml = offers.length ? `<ul>${offers.map(o => {
    const p = world.players[o.pid], b = world.clubs[o.from];
    const what = o.type === 'loan' ? `want ${esc(playerName(p))} on loan, paying ${o.share}% of his wages${o.opt ? `, with ${optionText(o.opt)}` : ''}` : `bid ${money(o.fee)}${o.addon ? `, plus ${addonText(o.addon)},` : ''} for ${esc(playerName(p))}`;
    return `<li>${esc(b.name)} (${esc(b.abroad ? CFG[b.abroad].name : COUNTRY.tiers[b.tier] ? COUNTRY.tiers[b.tier].name : '')}) ${what}. Expires ${shortDate(o.expires)}.
      <button type="button" data-offer-accept="${o.id}">Accept</button> <button type="button" data-offer-reject="${o.id}">Reject</button>
      ${o.type === 'buy' ? `<label for="ctr-${o.id}">Counter-offer in ${currencyName()}</label><input id="ctr-${o.id}" type="number" min="0" step="1000" value="${toLocal(askingPrice(world, p))}"> <button type="button" data-offer-counter="${o.id}">Send counter-offer</button>` : ''}</li>`;
  }).join('')}</ul>` : '<p>No offers for your players right now.</p>';
  const scouting = world.scouting.length ? `<ul>${world.scouting.map(s => { const p = world.players[s.pid]; return p ? `<li>${pbtn(p)}: report due ${shortDate(s.done)}</li>` : ''; }).join('')}</ul>` : '<p>No scouting in progress.</p>';
  const recent = world.transfers.slice(0, 15).map(t => `<li>${shortDate(t.d)}: ${esc(t.name)}, ${esc(t.from)} to ${esc(t.to)}, ${t.loan ? 'loan' : t.fee ? money(t.fee) : 'free'}</li>`).join('');
  return `<h2>Transfers</h2>
  <p>${windowLine()}</p>
  <p>${budgetLine()}</p>
  ${foreignRuleLine()}
  <h3>Offers for your players</h3>${offerHtml}
  <h3>Find players</h3><p>This search covers clubs your staff follow in full detail. To look at every player in the world, use <button type="button" class="link" data-nav="players">Players worldwide</button>.</p>${searchForm()}${searchResults()}
  <h3>Scouting</h3>${scouting}<p><button type="button" data-nav="scouting">Go to the scouting network</button></p>
  <h3>Your contracts</h3>${contractsTable(c)}
  ${squadListSection(c)}
  ${draftSection(world, esc, estimateText)}
  ${rosterSection(c)}
  <h3>Latest moves around the country</h3><ul>${recent || '<li>None yet.</li>'}</ul>
  ${bigMoves()}`;
}

// North American league: salary budget, designated players, allocation money and trades.
let tradeWith = null;
function rosterSection(c) {
  const world = W();
  if (!isMLS(c)) return '';
  const st = budgetState(world, c), r = st.r;
  const yr = x => money(x);
  const others = Object.values(world.clubs).filter(o => isMLS(o) && o.id !== c.id).sort((a, b) => a.name.localeCompare(b.name));
  const other = tradeWith && world.clubs[tradeWith];
  const ours = c.squad.map(id => world.players[id]).filter(p => p && !p.loan).sort((a, b) => b.ovr - a.ovr);
  const theirs = other ? other.squad.map(id => world.players[id]).filter(p => p && !p.loan).sort((a, b) => b.ovr - a.ovr) : [];
  const opt = p => `<option value="${p.id}">${esc(playerName(p))}, ${POSITIONS[p.pos].short}, ${p.age}, ${p.ovr}, value ${money(playerValue(world, p))}</option>`;
  return `<h3>Salary budget and allocation money</h3>
  <p>The 20 best-paid players count ${yr(st.total)} a year against a salary budget of ${yr(r.budget)} (${st.room >= 0 ? `${yr(st.room)} to spare` : `${yr(-st.room)} over`}). Maximum budget charge ${yr(r.maxCharge)}. Designated players ${st.dps} of ${r.dpMax}. U22 Initiative players ${st.u22} of 3. Allocation money ${money(st.alloc)}.</p>
  <p>Roster ${st.size} of ${ROSTER}, counting players sent to the Next Pro side. International slots: ${c.squad.filter(id => world.players[id] && counts(c, world.players[id])).length} used of ${st.islots}. Off the budget (supplemental): ${st.supp.length ? st.supp.map(p => `${esc(playerName(p))} (${p.ga && p.con && p.con.end <= p.ga ? 'Generation' : (p.tk && p.tk[c.id] >= 2) ? 'homegrown' : 'below the top 20'})`).join(', ') : 'nobody'}.</p>
  <p>Homegrown players paid no more than the maximum charge, and Generation players (the best draft picks, on their first contract), take supplemental places that do not count. A U22 Initiative player (22 or under when he joins, at most three) counts $200,000 if 20 or under, otherwise the maximum charge, until the year he turns 25; the game uses a free U22 place for a young signing who would cost more than the maximum. A designated player counts the maximum charge whatever he earns. Anyone else paid more than the maximum must be bought down with allocation money. Buy-downs last until the new year, when the next grant arrives. When you sign a player or agree a contract, the game uses a free designated place or allocation money if it needs to.</p>
  <table><caption>Budget charges</caption><thead><tr><th scope="col">Player</th><th scope="col">Pay a year</th><th scope="col">Charge</th><th scope="col">Change</th></tr></thead>
  <tbody>${st.list.map(x => `<tr><th scope="row">${esc(playerName(x.p))}${x.p.dp ? ', designated player' : ''}${x.p.u22 && x.p.age < 25 ? ', U22 Initiative' : ''}${x.over ? ', over the maximum' : ''}</th><td>${yr(x.pay)}</td><td>${yr(x.charge)}${x.p.bd ? `, ${yr(x.p.bd)} bought down` : ''}</td>
  <td>${x.p.dp ? `<button type="button" data-mlsdp="${x.p.id}" data-on="0">Remove ${esc(x.p.l)}'s designated status</button>` : `<button type="button" data-mlsdp="${x.p.id}" data-on="1">Make ${esc(x.p.l)} a designated player</button> <button type="button" data-mlsbd="${x.p.id}">Buy ${esc(x.p.l)} down</button>`}</td></tr>`).join('')}</tbody></table>
  <div><label for="mls-bd">Amount to buy down, in ${currencyName()}</label><input id="mls-bd" type="number" min="0" step="10000" value="100000"></div>
  <h3>Trades</h3>
  <p>Clubs in this league do not sell players to each other outright: they trade players, allocation money and international slots, and each club can bring in two players and send out two a year with cash added (cash paid counts against the salary budget; half of cash received becomes allocation money). This year we can still bring in ${cashLeft(world, c).in} and send out ${cashLeft(world, c).out} for cash. The other club must come out ahead on value.</p>
  <div class="grid">
    <div><label for="tr-with">Trade with</label><select id="tr-with" data-tradewith><option value="">Choose a club</option>${others.map(o => `<option value="${o.id}" ${other && o.id === other.id ? 'selected' : ''}>${esc(o.name)}, allocation money ${money(o.alloc || 0)}</option>`).join('')}</select></div>
    ${other ? `<div><label for="tr-give">We give</label><select id="tr-give"><option value="">No player</option>${ours.map(opt).join('')}</select></div>
    <div><label for="tr-get">We get</label><select id="tr-get"><option value="">No player</option>${theirs.map(opt).join('')}</select></div>
    <div><label for="tr-aout">Allocation money we send, in ${currencyName()}</label><input id="tr-aout" type="number" min="0" step="10000" value="0"></div>
    <div><label for="tr-ain">Allocation money we ask for, in ${currencyName()}</label><input id="tr-ain" type="number" min="0" step="10000" value="0"></div>
    <div><label for="tr-cout">Cash we pay for their player, in ${currencyName()}</label><input id="tr-cout" type="number" min="0" step="10000" value="0"></div>
    <div><label for="tr-cin">Cash we ask for our player, in ${currencyName()}</label><input id="tr-cin" type="number" min="0" step="10000" value="0"></div>
    <div><label for="tr-sout">International slots we send</label><input id="tr-sout" type="number" min="0" max="${islotsOf(c)}" step="1" value="0"></div>
    <div><label for="tr-sin">International slots we ask for</label><input id="tr-sin" type="number" min="0" step="1" value="0"></div>
    <div><button type="button" data-tr="trade">Propose the trade</button></div>` : ''}
  </div>
  ${waiversList(world, c)}`;
}

function reentrySection(world, c) {
  const ps = reentryPlayers(world).filter(p => p.reent.stage < 3).sort((a, b) => b.ovr - a.ovr);
  const list = (world.reentryList || []).map(id => world.players[id]).filter(p => p && p.reent);
  const rights = Object.values(world.players).filter(p => p.rights && p.rights.club === c.id);
  return `<h3>Re-Entry Draft</h3>
  <p>Out-of-contract players aged 22 or over with a year in the league go into the Re-Entry Draft in July instead of free agency. Stage 1, a week after contracts end: a pick joins at his last wage. Stage 2, a week later: a pick gives seven days to agree terms. Clubs pick in reverse order of the table; we take the highest player left on our list. We cannot take our own former players in Stage 1, and in Stage 2 only after every other club has passed. Anyone left becomes a free agent.</p>
  ${rights.length ? `<p>Rights we hold: ${rights.map(p => `<button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button> until ${formatDate(p.rights.until, false)}`).join(', ')}.</p>` : ''}
  ${ps.length ? `<h4>Our re-entry list, ${list.length}</h4>${list.length ? `<ol>${list.map(p => `<li>${esc(playerName(p))}</li>`).join('')}</ol>` : '<p>Empty: we will pass.</p>'}
  <h4>Eligible players, ${ps.length}</h4><ul>${ps.map(p => `<li><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>, ${POSITIONS[p.pos].name.toLowerCase()}, ${p.age}, ${p.ovr}, Stage ${p.reent.stage} on ${formatDate(p.reent.on, false)}, last wage ${weeklyM(p.reent.wage)}${p.reent.from === c.id ? ', ours' : ` <button type="button" data-reent="${p.id}">${(world.reentryList || []).includes(p.id) ? `Take ${esc(p.l)} off our list` : `Add ${esc(p.l)} to our list`}</button>`}</li>`).join('')}</ul>` : '<p>Nobody is in the Re-Entry Draft at the moment.</p>'}`;
}

function waiversList(world, c) {
  const ps = onWaivers(world);
  return `<h3>Waivers</h3>${ps.length ? `<ul>${ps.map(p => `<li><button type="button" class="link" data-player="${p.id}">${esc(playerName(p))}</button>, ${POSITIONS[p.pos].name.toLowerCase()}, ${p.age}, ${p.ovr}, waived by ${esc(world.clubs[p.waiv.from] ? world.clubs[p.waiv.from].name : 'a club')} (${weeklyM(p.con.wage)} until June ${p.con.end})${p.waiv.from !== c.id ? ` <button type="button" data-waive="${p.id}">${p.waiv.claims.includes(c.id) ? `Withdraw our claim for ${esc(p.l)}` : `Claim ${esc(p.l)}`}</button>` : ''}</li>`).join('')}</ul>` : '<p>Nobody is on waivers.</p>'}
  ${reentrySection(world, c)}
  <p>A player released while under contract goes on waivers for three days. Any club in the league can claim him and take over his contract; the club with the worst record wins. Unclaimed, he becomes a free agent.</p>`;
}

// The league squad list: tick a player to register him (only while a window is open).
function squadListSection(c) {
  const world = W(), w = !!windowFor(world);
  const reg = ensureList(world, c);
  if (!reg) return '';
  const seniors = c.squad.map(id => world.players[id]).filter(p => p.age >= 21).sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  return `<h3>League squad list</h3>
  <p>${esc(listText(world, c, w))}</p>
  <fieldset><legend id="rg-legend">Registered for league matches, ${reg.length} of ${listLimit(c)}</legend>
  ${seniors.map(p => `<div><input type="checkbox" id="rg-${p.id}" data-reg="${p.id}" ${isListed(world, c, p) ? 'checked' : ''} ${w ? '' : 'disabled'}><label for="rg-${p.id}">${esc(playerName(p))}, ${esc(POSITIONS[p.pos].name.toLowerCase())}, ${p.ovr}</label></div>`).join('')}
  </fieldset>`;
}

// The club's foreign-player rule and how many of its places are used.
function foreignRuleLine() {
  const world = W(), club = world.clubs[world.followed];
  const hg = `<p>${esc(hgText(world, club))}</p>`;
  if (!club.abroad) return '<p>Foreign players: players from outside Britain and Ireland need a work permit, which depends on their standard and the club\'s level.</p>' + hg;
  const t = ruleText(club);
  if (!t) return '<p>Foreign players: no limit in this country is modelled.</p>' + hg;
  const n = club.squad.filter(id => world.players[id] && counts(club, world.players[id])).length;
  return `<p>Foreign players: ${esc(t)} You have ${n} who count.</p>` + hg;
}

function searchForm() {
  const world = W();
  const levels = COUNTRY.tiers.map((t, i) => `<option value="${i}" ${search.level === String(i) ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  // Countries with clubs in full detail (whole countries, top divisions or scouted clubs).
  const fullCodes = [...new Set(Object.values(world.clubs).filter(c => c.abroad).map(c => c.abroad))].sort((a, b) => CFG[a].name.localeCompare(CFG[b].name));
  const abroadOpts = fullCodes.map(k => `<option value="c:${k}" ${search.level === `c:${k}` ? 'selected' : ''}>Clubs in ${esc(CFG[k].name)}</option>`).join('');
  const prices = [[0, 'Any price'], ...[10000, 50000, 100000, 250000, 500000, 1e6, 5e6, 2e7, 5e7].map(v => [v, money(v)])];
  return `<div class="grid">
    <div><label for="s-pos">Position</label><select id="s-pos"><option value="">Any position</option>${POS_ORDER.map(r => `<option value="${r}" ${search.pos === r ? 'selected' : ''}>${POSITIONS[r].name}</option>`).join('')}</select></div>
    <div><label for="s-age">Maximum age</label><input id="s-age" type="number" min="16" max="40" value="${search.age}"></div>
    <div><label for="s-price">Maximum asking price</label><select id="s-price">${prices.map(([v, l]) => `<option value="${v}" ${search.price === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label for="s-level">Where</label><select id="s-level"><option value="">Every club</option>${levels}<option value="abroad" ${search.level === 'abroad' ? 'selected' : ''}>Every club abroad</option>${abroadOpts}<option value="free" ${search.level === 'free' ? 'selected' : ''}>Free agents only</option></select></div>
    <div><label><input type="checkbox" id="s-exp" ${search.expiring ? 'checked' : ''}> Contract ends this summer</label></div>
    <div><button type="button" data-tr="search">Search</button></div>
  </div>
  ${scoutAbroadForm()}`;
}

// Scouting a club abroad brings it, with the players it really has, into full detail.
function scoutAbroadForm() {
  const world = W();
  const codes = Object.keys(world.lite.c).filter(k => !(world.full && world.full[k])).sort((a, b) => CFG[a].name.localeCompare(CFG[b].name));
  const code = scoutC && codes.includes(scoutC) ? scoutC : '';
  const L = code && world.lite.c[code];
  const clubs = L ? Object.values(L.clubs).filter(c => c.t < CFG[code].tiers.length).sort((a, b) => a.t - b.t || a.name.localeCompare(b.name)) : [];
  return `<h4>Scout a club abroad</h4>
  <p>Choose a club and its players join your searches, ready for offers. You can also open any player from Players worldwide or his club's page and scout him from there.</p>
  <label for="s-acountry">Country</label><select id="s-acountry" data-trc="acountry"><option value="">Choose a country</option>${codes.map(k => `<option value="${k}" ${k === code ? 'selected' : ''}>${esc(CFG[k].name)}</option>`).join('')}</select>
  ${code ? `<label for="s-aclub">Club</label><select id="s-aclub">${clubs.map(c => `<option value="${c.id}">${esc(c.name)}${world.clubs[c.id] ? ' (scouted)' : ''}, ${esc(CFG[code].tiers[c.t].name)}</option>`).join('')}</select>
  <button type="button" data-tr="scoutclub">Send the scouts</button>` : ''}`;
}

function runSearch() {
  const world = W();
  const out = [];
  for (const p of Object.values(world.players)) {
    if (p.club === world.followed || (p.draft && !p.club) || p.acad || p.waiv || p.reent || (p.rights && p.rights.club !== world.followed)) continue;
    if (search.pos && p.pos !== search.pos && p.pos2 !== search.pos) continue;
    if (p.age > search.age) continue;
    const c = clubOf(p);
    if (search.level === 'free' && c) continue;
    if (search.level === 'abroad' && (!c || !c.abroad)) continue;
    if (search.level.startsWith('c:') && (!c || c.abroad !== search.level.slice(2))) continue;
    if (/^\d+$/.test(search.level) && (!c || c.abroad || String(c.tier) !== search.level)) continue;
    if (search.expiring && (!p.con || yearsLeft(world, p) !== 1)) continue;
    if (c && c.tier >= COUNTRY.tiers.length && search.level !== '') continue;
    const ask = c ? askingPrice(world, p) : 0;
    if (search.price && ask > search.price) continue;
    // Rank by what our scouts believe he is.
    const est = estimateText(world, p);
    const mid = knowsExactly(world, p) ? p.ovr : (() => { const m = est.match(/(\d+) to (\d+)/); return m ? (+m[1] + +m[2]) / 2 : p.ovr; })();
    out.push({ p, ask, mid, est });
  }
  out.sort((a, b) => b.mid - a.mid);
  search.results = out.slice(0, 40);
}

function searchResults() {
  if (!search.results) return '';
  if (!search.results.length) return '<p>Nobody matches that search.</p>';
  return `<table><caption>${search.results.length} players, best first</caption>
  <thead><tr><th scope="col">Player</th><th scope="col">Club</th><th scope="col">Position</th><th scope="col">Age</th><th scope="col">Rating</th><th scope="col">Asking price</th></tr></thead>
  <tbody>${search.results.map(({ p, ask, est }) => { const c = clubOf(p); return `<tr><th scope="row">${pbtn(p)}${p.unh && p.unh.ai ? (p.req ? ', transfer request' : ', unsettled') : ''}</th><td>${c ? esc(c.name) + (c.abroad ? `, ${esc(CFG[c.abroad].name)}` : '') : 'Free agent'}</td><td>${POSITIONS[p.pos].short}</td><td>${p.age}</td><td>${est}</td><td>${c ? money(ask) : 'Free'}</td></tr>`; }).join('')}</tbody></table>`;
}

function contractsTable(c) {
  const world = W();
  const ps = c.squad.map(id => world.players[id]).sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  const out = (c.loanedOut || []).map(id => world.players[id]).filter(Boolean);
  return `<table><caption>Contracts</caption>
  <thead><tr><th scope="col">Player</th><th scope="col">Rating</th><th scope="col">Wage</th><th scope="col">Contract ends</th><th scope="col">Role</th><th scope="col">Value</th><th scope="col">Transfer list</th><th scope="col">Loan list</th></tr></thead>
  <tbody>${ps.map(p => `<tr><th scope="row">${pbtn(p)}${p.loan ? ' (on loan here)' : ''}</th><td>${p.ovr}</td><td>${p.con ? weeklyM(p.con.wage) : ''}</td><td>${p.con ? `June ${p.con.end}` : ''}</td><td>${p.con ? STATUS[p.con.status] : ''}</td><td>${money(playerValue(world, p))}</td>
  <td>${p.loan ? '' : `<label class="sr" for="tl-${p.id}">Transfer list ${esc(playerName(p))}</label><input type="checkbox" id="tl-${p.id}" data-tlist="${p.id}" ${p.listed ? 'checked' : ''}>`}</td>
  <td>${p.loan ? '' : `<label class="sr" for="ll-${p.id}">Loan list ${esc(playerName(p))}</label><input type="checkbox" id="ll-${p.id}" data-llist="${p.id}" ${p.loanListed ? 'checked' : ''}>`}</td></tr>`).join('')}</tbody></table>
  ${out.length ? `<p>Out on loan: ${out.map(p => `${pbtn(p)} at ${esc(world.clubs[p.club].name)} until ${shortDate(p.loan.until)}`).join('; ')}.</p>` : ''}`;
}

// ---------- On a player's page ----------

export function playerTransferBlock(p) {
  const world = W(), c = clubOf(p), me = mine();
  const w = windowFor(world);
  if (p.acad) return '<p>In the academy. Give him a professional contract from the Academy section of the Club page.</p>';
  // Our B team's players move by promotion, not transfer (see the B team buttons above).
  if (me && c && (p.bt === me.id || (c.pa === me.id))) return '';
  if (p.reent && p.reent.stage < 3) {
    const from = world.clubs[p.reent.from];
    const on = me && isMLS(me);
    const listed = (world.reentryList || []).includes(p.id);
    return `<p>In the Re-Entry Draft, Stage ${p.reent.stage}, on ${formatDate(p.reent.on, false)} (last club ${esc(from ? from.name : 'unknown')}, last wage ${weeklyM(p.reent.wage)}). ${p.reent.stage === 1 ? 'A Stage 1 pick joins at his last wage.' : 'A Stage 2 pick gives seven days to agree terms.'}${listed ? ` Number ${world.reentryList.indexOf(p.id) + 1} on our re-entry list.` : ''}</p>${on && p.reent.from !== me.id ? `<div class="actions"><button type="button" data-reent="${p.id}">${listed ? `Take ${esc(p.l)} off our re-entry list` : `Add ${esc(p.l)} to our re-entry list`}</button></div>` : ''}`;
  }
  if (p.rights && p.rights.club === (me && me.id)) {
    return `<p>We hold his rights from the Re-Entry Draft until ${formatDate(p.rights.until, false)}: agree a contract by then or he becomes a free agent.</p><div class="actions"><button type="button" data-tr-talk="${p.id}" data-mode="free">Offer him a contract</button></div>`;
  }
  if (p.rights) return `<p>${esc(world.clubs[p.rights.club] ? world.clubs[p.rights.club].name : 'Another club')} hold his rights from the Re-Entry Draft until ${formatDate(p.rights.until, false)}.</p>`;
  if (p.waiv) {
    const from = world.clubs[p.waiv.from];
    const canClaim = me && isMLS(me) && p.waiv.from !== me.id;
    return `<p>On waivers from ${esc(from ? from.name : 'his club')} until ${formatDate(p.waiv.until, false)}: a club in the league can claim him and take over his contract (${weeklyM(p.con.wage)} until June ${p.con.end}); the club with the worst record wins.${p.waiv.claims.includes(me && me.id) ? ' We have put in a claim.' : ''}</p>${canClaim ? `<div class="actions"><button type="button" data-waive="${p.id}">${p.waiv.claims.includes(me.id) ? `Withdraw our claim for ${esc(p.l)}` : `Claim ${esc(p.l)} off waivers`}</button></div>` : ''}`;
  }
  if (p.draft && !p.club) return `<p>A college player in the SuperDraft, in the middle of January.${world.draft && world.draft.list.includes(p.id) ? ` Number ${world.draft.list.indexOf(p.id) + 1} on our draft list.` : ''}</p>${world.draft && !world.draft.done && world.draft.pool.includes(p.id) && world.clubs[world.followed] && world.clubs[world.followed].abroad === 'USA' ? `<div class="actions"><button type="button" data-draft="${p.id}">${world.draft.list.includes(p.id) ? 'Take him off our draft list' : 'Add him to our draft list'}</button></div>` : ''}`;
  if (p.club === world.followed && !p.loan) {
    return `<h3>Contract</h3>
    <p>${p.con ? `${weeklyM(p.con.wage)} until June ${p.con.end}, ${STATUS[p.con.status].toLowerCase()}.` : ''} Value ${money(playerValue(world, p))}.${hasClause(world, p) ? ` Release clause ${money(releaseClause(world, p))}: a club that pays it can sign him without our agreement.` : ''}${p.age >= 21 && !isListed(world, mine(), p) ? ' Not on the league squad list.' : ''}</p>
    <div class="actions"><button type="button" data-tr-renew="${p.id}">Offer a new contract</button> <button type="button" data-tr-release="${p.id}">${isMLS(mine()) ? 'Release him (he goes on waivers)' : 'Release him'}</button>${isMLS(mine()) ? ` <button type="button" data-tr-buyout="${p.id}">Buy out his contract (${buyoutsLeft(world, mine())} of 2 left this year)</button>` : ''}</div>`;
  }
  if (p.club === world.followed) {
    const o = p.loan.opt;
    return `<p>On loan from ${esc(world.clubs[p.loan.from].name)} until ${formatDate(p.loan.until, false)}; we pay ${p.loan.share}% of his wages.${o ? ` We have ${esc(optionText(o))}.` : ''}${o && o.take ? ' We have taken it up: he joins us permanently when the loan ends.' : ''}</p>
    ${o && !o.must && !o.take ? `<div class="actions"><button type="button" data-tr-option="${p.id}">Take up the option to buy him for ${money(o.fee)}</button></div>` : ''}`;
  }
  const scouted = knowsExactly(world, p);
  const scouting = world.scouting.some(s => s.pid === p.id);
  let html = `<h3>Transfer</h3><p>Rating ${estimateText(world, p)}${scouted ? '' : ' (not scouted)'}.`;
  if (c) html += ` On ${wageText(world, p)}, contract until June ${p.con.end}. Asking price about ${money(askingPrice(world, p))}.${hasClause(world, p) ? ` Release clause ${money(releaseClause(world, p))}: offer that and ${esc(c.name)} cannot refuse.` : ''}`;
  else html += ' Free agent.';
  html += '</p>';
  html += `<div class="actions">${!scouted && !scouting ? `<button type="button" data-tr-scout="${p.id}">Scout him (one week)</button>` : scouting ? '<span>Scouting report on the way.</span>' : ''}</div>`;
  if (p.loan) return html + `<p>He is on loan at ${esc(c.name)} until ${formatDate(p.loan.until, false)}.</p>`;
  if (!c) {
    html += `<button type="button" data-tr-talk="${p.id}" data-mode="free">Offer him a contract</button>`;
  } else {
    if (w) {
      html += `<div class="grid"><div><label for="bid-${p.id}">Fee in ${currencyName()}</label><input id="bid-${p.id}" type="number" min="0" step="1000" value="${toLocal(askingPrice(world, p) * 0.85)}"></div>
      <div><label for="sell-${p.id}">Sell-on clause</label><select id="sell-${p.id}"><option value="0">None</option><option value="10">10%</option><option value="15">15%</option><option value="20">20%</option></select></div>
      <div><label for="ao-${p.id}">Add-on in ${currencyName()}</label><input id="ao-${p.id}" type="number" min="0" step="1000" value="0"></div>
      <div><label for="aoa-${p.id}">Add-on paid</label><select id="aoa-${p.id}">${ADDON_KINDS.map(([k, t]) => `<option value="${k}" ${k === 'apps:25' ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><button type="button" data-tr-bid="${p.id}">Make an offer</button></div></div>
      <div class="grid"><div><label for="ls-${p.id}">Wages we pay on loan</label><select id="ls-${p.id}"><option value="100">100%</option><option value="75">75%</option><option value="50" selected>50%</option><option value="25">25%</option></select></div>
      <div><label for="ld-${p.id}">Loan length</label><select id="ld-${p.id}"><option value="full">Until the end of the season</option><option value="half">Until January</option></select></div>
      <div><label for="lo-${p.id}">Buying him afterwards</label><select id="lo-${p.id}"><option value="">No option to buy</option><option value="opt">An option to buy</option><option value="must">An obligation to buy</option></select></div>
      <div><label for="lf-${p.id}">Fee if we buy, in ${currencyName()}</label><input id="lf-${p.id}" type="number" min="0" step="1000" value="${toLocal(askingPrice(world, p))}"></div>
      <div><button type="button" data-tr-loan="${p.id}">Ask to borrow him</button></div></div>`;
    } else html += `<p>Bids and loans wait for the transfer window.</p>`;
    if (yearsLeft(world, p) === 1 && world.phase === 'offseason') html += `<button type="button" data-tr-talk="${p.id}" data-mode="pre">Agree a pre-contract to join on 1 July</button>`;
  }
  void me;
  return html;
}

// ---------- Contract talks ----------

export function talkView() {
  const world = W();
  if (!talk) return '<h2>No contract talks</h2>';
  const p = world.players[talk.pid], me = mine();
  const d = talk.mode === 'renew' ? renewDemand(p) : playerDemand(world, p, me);
  const title = talk.mode === 'renew' ? `New contract for ${playerName(p)}` : `Contract talks with ${playerName(p)}`;
  const intro = talk.mode === 'buy' ? `${esc(clubOf(p).name)} have accepted ${money(talk.fee)}. Now agree personal terms.` : talk.mode === 'pre' ? 'If he agrees, he joins on 1 July when his contract ends.' : talk.mode === 'free' ? 'He is a free agent.' : `His current deal: ${weeklyM(p.con.wage)} until June ${p.con.end}.`;
  const wage = talk.wage ?? d.wage;
  return `<h2>${esc(title)}</h2>
  <p>${intro}</p>
  <p>He is asking for about ${weeklyM(d.wage)}, ${d.years} years, as ${STATUS[d.status].toLowerCase()}.${d.willing === false ? ` He ${esc(d.reason)}.` : ''}</p>
  ${talk.reply ? `<p>${esc(talk.reply)}</p>` : ''}
  <p>${budgetLine()}</p>
  <div class="grid">
    <div><label for="k-wage">Weekly wage in ${currencyName()}</label><input id="k-wage" type="number" min="0" step="50" value="${toLocal(wage)}"></div>
    <div><label for="k-years">Years</label><select id="k-years">${[1, 2, 3, 4, 5].map(y => `<option ${y === (talk.years ?? d.years) ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
    <div><label for="k-status">Role</label><select id="k-status">${STATUS_ORDER.map(s => `<option value="${s}" ${s === (talk.status ?? d.status) ? 'selected' : ''}>${STATUS[s]}</option>`).join('')}</select></div>
  </div>
  <div class="actions"><button type="button" data-tr="offer-contract">Offer this contract</button> <button type="button" data-tr="end-talk">Walk away</button></div>`;
}

function renewDemand(p) {
  const world = W();
  const d = playerDemand(world, p, mine());
  // Staying put: he wants at least a rise on his current deal and his market rate.
  d.wage = Math.round(Math.max(p.con.wage * 1.08, marketWage(p)) / 50) * 50;
  d.willing = true;
  if (p.mor < 30) { d.wage = Math.round(d.wage * 1.25 / 50) * 50; }
  return d;
}

function offerContract() {
  const world = W(), me = mine(), p = world.players[talk.pid];
  const wage = Math.max(0, Math.round(fromLocal(+document.getElementById('k-wage').value || 0)));
  const years = +document.getElementById('k-years').value;
  const status = document.getElementById('k-status').value;
  talk.wage = wage; talk.years = years; talk.status = status;
  // The board's limit on wages.
  const extra = wage - (talk.mode === 'renew' ? p.con.wage : 0);
  if (totalWages(world, me) + extra > me.fin.wBudget * 1.1 && extra > 0) { talk.reply = 'The board will not approve that: it would take the wage bill too far over budget.'; return refresh(); }
  if (talk.mode === 'renew') {
    if (p.age < 24) p.offered = true;
    const d = renewDemand(p);
    let need = d.wage;
    const want = STATUS_ORDER.indexOf(d.status), got = STATUS_ORDER.indexOf(status);
    if (got > want) need *= 1 + 0.2 * (got - want);
    if (wage >= need) {
      const pl = isMLS(me) ? plan(world, me, p, wage) : null;
      if (pl && !pl.ok) { talk.reply = `The league would not register that contract: ${pl.why}.`; return refresh(); }
      p.con = { wage, end: Math.max(p.con.end, world.season + years), status };
      if (pl) { pl.apply(); if (pl.steps.length) world.news.unshift({ d: world.date, text: `Salary budget: ${pl.steps.join('; ')}.` }); }
      p.mor = Math.min(100, p.mor + 8);
      X.announce(`${playerName(p)} has signed a new contract until June ${p.con.end}.`);
      world.news.unshift({ d: world.date, text: `${playerName(p)} has signed a new contract until June ${p.con.end}.` });
      talk = null; X.autosave(); return X.go('player', p.id);
    }
    talk.reply = wage >= need * 0.8 ? `He wants ${weeklyM(Math.round(need / 50) * 50)}.` : 'He is not interested at that wage.';
    return refresh();
  }
  const r = playerResponse(world, p, me, { wage, years, status });
  if (r.result === 'accept') {
    if (talk.mode === 'pre') {
      p.pre = { club: me.id, contract: { wage, years, status } };
      X.announce(`${playerName(p)} has agreed to join on 1 July.`);
      world.news.unshift({ d: world.date, text: `${playerName(p)} has agreed a pre-contract and joins on 1 July.` });
    } else {
      const reg = canRegister(world, me, p, false);
      if (!reg.ok) { talk.reply = `We cannot register him: ${reg.reason}.`; return refresh(); }
      if (talk.mode === 'buy' && !windowFor(world)) { talk.reply = 'The transfer window has closed.'; return refresh(); }
      const pl = isMLS(me) ? plan(world, me, p, wage) : null;
      if (pl && !pl.ok) { talk.reply = `The league would not register him: ${pl.why}.`; return refresh(); }
      completeTransfer(world, p, me, talk.mode === 'buy' ? talk.fee : 0, { wage, years, status }, { addon: talk.addon || null, clause: !!talk.clause });
      if (pl) { pl.apply(); if (pl.steps.length) world.news.unshift({ d: world.date, text: `Salary budget: ${pl.steps.join('; ')}.` }); }
      if (talk.mode === 'buy' && talk.sellOn) p.sellOn = { club: talk.seller, pct: talk.sellOn };
      X.announce(`${playerName(p)} has signed.`);
    }
    talk = null; X.autosave(); return X.go('player', p.id);
  }
  talk.reply = r.result === 'counter' ? `He wants ${weeklyM(r.wage)}.` : `He has turned it down: ${r.reason}.`;
  refresh();
}

function refresh() { X.go('talk', null, false); X.announce(talk && talk.reply ? talk.reply : ''); }

// ---------- Events ----------

export function handleClick(b) {
  const world = W(), d = b.dataset;
  if (!world || !world.followed) return false;
  const me = mine();
  if (d.mlsdp) { const p = world.players[+d.mlsdp]; const msg = setDP(world, me, p, d.on === '1'); X.go('transfers', null, false); const f = document.querySelector(`[data-mlsdp="${p.id}"]`); if (f) f.focus(); X.announce(msg); X.autosave(); return true; }
  if (d.mlsbd) { const p = world.players[+d.mlsbd]; const amt = fromLocal(+document.getElementById('mls-bd').value || 0); const msg = buyDown(world, me, p, amt); X.go('transfers', null, false); const f = document.querySelector(`[data-mlsbd="${p.id}"]`); if (f) f.focus(); X.announce(msg); X.autosave(); return true; }
  if (d.reent) {
    const msg = toggleReentry(world, +d.reent);
    const onPage = X.view() === 'player';
    X.go(onPage ? 'player' : 'transfers', onPage ? +d.reent : null, false);
    const f = document.querySelector(`[data-reent="${d.reent}"]`); if (f) f.focus();
    X.announce(msg); X.autosave(); return true;
  }
  if (d.trBuyout) {
    const p = world.players[+d.trBuyout];
    const msg = buyOut(world, p);
    X.go('player', p.id, false); X.announce(msg); X.autosave(); return true;
  }
  if (d.waive) {
    const p = world.players[+d.waive];
    const msg = claim(world, me, p);
    const onPage = X.view() === 'player';
    X.go(onPage ? 'player' : 'transfers', onPage ? p.id : null, false);
    const f = document.querySelector(`[data-waive="${p.id}"]`); if (f) f.focus();
    X.announce(msg); X.autosave(); return true;
  }
  if (d.tr === 'trade') {
    const other = world.clubs[tradeWith];
    const val = id => document.getElementById(id).value;
    const r = proposeTrade(world, me, other, { give: +val('tr-give') || null, get: +val('tr-get') || null, allocOut: Math.round(fromLocal(+val('tr-aout') || 0)), allocIn: Math.round(fromLocal(+val('tr-ain') || 0)), slotsOut: Math.max(0, +val('tr-sout') || 0), slotsIn: Math.max(0, +val('tr-sin') || 0), cashOut: Math.max(0, Math.round(fromLocal(+val('tr-cout') || 0))), cashIn: Math.max(0, Math.round(fromLocal(+val('tr-cin') || 0))) });
    if (r.ok) { X.autosave(); X.go('transfers', null, false); const f = document.getElementById('tr-with'); if (f) f.focus(); }
    X.announce(r.text);
    return true;
  }
  if (d.tr === 'search') {
    search.pos = document.getElementById('s-pos').value;
    search.age = +document.getElementById('s-age').value || 40;
    search.price = +document.getElementById('s-price').value;
    search.level = document.getElementById('s-level').value;
    search.expiring = document.getElementById('s-exp').checked;
    runSearch();
    X.go('transfers', null, false);
    X.announce(`${search.results.length} players found.`);
    return true;
  }
  if (d.tr === 'scoutclub') {
    const id = +document.getElementById('s-aclub').value;
    const c = scoutClub(world, scoutC, id);
    search.level = `c:${scoutC}`; search.results = null;
    X.go('transfers', null, false);
    X.announce(c ? `Your scouts have watched ${c.name}. Their players are in your searches under clubs in ${CFG[scoutC].name}.` : 'The scouts could not get in to see that club.');
    X.autosave();
    return true;
  }
  if (d.tr === 'offer-contract') { offerContract(); return true; }
  if (d.tr === 'end-talk') { const id = talk && talk.pid; talk = null; X.go(id ? 'player' : 'transfers', id); return true; }
  if (d.offerAccept) {
    const o = world.offers.find(x => x.id === +d.offerAccept);
    const r = acceptOffer(world, o); X.go('transfers', null, false); X.announce(r.text); X.autosave(); return true;
  }
  if (d.offerReject) { const o = world.offers.find(x => x.id === +d.offerReject); o.status = 'rejected'; turnedDown(world, o); X.go('transfers', null, false); X.announce('Offer rejected.'); return true; }
  if (d.offerCounter) {
    const o = world.offers.find(x => x.id === +d.offerCounter);
    const fee = Math.round(fromLocal(+document.getElementById(`ctr-${o.id}`).value || 0));
    const r = X.withRng(() => counterOffer(world, o, fee)); X.go('transfers', null, false); X.announce(r.text); X.autosave(); return true;
  }
  if (d.trScout) {
    const p = world.players[+d.trScout];
    startScouting(world, p); X.go('player', p.id, false); X.announce(`Scouts sent to watch ${playerName(p)}. Report in a week.`); return true;
  }
  if (d.trBid) {
    const p = world.players[+d.trBid];
    const fee = Math.max(0, Math.round(fromLocal(+document.getElementById(`bid-${p.id}`).value || 0)));
    const sellOn = +document.getElementById(`sell-${p.id}`).value;
    const aoFee = Math.max(0, Math.round(fromLocal(+(document.getElementById(`ao-${p.id}`) || {}).value || 0)));
    const addon = parseAddon(aoFee, (document.getElementById(`aoa-${p.id}`) || {}).value);
    if (fee > 0 && me.embargo === world.season) { X.announce('We are under a signing ban this season: we can sign free agents and borrow players, but not pay fees.'); return true; }
    if (fee > me.fin.tBudget) { X.announce(`That is more than your transfer budget of ${money(me.fin.tBudget)}.`); return true; }
    const reg = canRegister(world, me, p, false);
    if (!reg.ok) { X.announce(`We could not register him: ${reg.reason}.`); return true; }
    const seller = clubOf(p);
    if (noFeeInLeague(me, seller)) { X.announce(`Clubs in this league do not sell to each other: propose a trade with ${seller.name} on the Transfers page.`); return true; }
    const warn = reg.warn ? ` Note: ${reg.warn}.` : '';
    // Paying the release clause: the club cannot refuse.
    if (hasClause(world, p) && fee >= releaseClause(world, p)) {
      talk = { pid: p.id, mode: 'buy', fee, sellOn: 0, seller: seller.id, clause: true };
      X.go('talk'); X.announce(`We have paid the release clause. ${seller.name} cannot refuse. Now agree personal terms.${warn}`); return true;
    }
    // A sell-on clause and add-ons make the selling club more willing.
    const r = clubResponse(world, p, fee * (1 + sellOn / 100) + addonWorth(world, p, me, addon));
    if (r.result === 'accept') {
      talk = { pid: p.id, mode: 'buy', fee, sellOn, seller: seller.id, addon };
      X.go('talk'); X.announce(`${seller.name} accept ${money(fee)}${addon ? ` plus ${addonText(addon)}` : ''}. Now agree personal terms.${warn}`); return true;
    }
    X.announce(r.result === 'counter' ? `${seller.name} want about ${money(r.ask)}.` : `${seller.name} reject the offer. They value him at about ${money(r.ask)}.`);
    return true;
  }
  if (d.trLoan) {
    const p = world.players[+d.trLoan], owner = clubOf(p);
    const share = +document.getElementById(`ls-${p.id}`).value, len = document.getElementById(`ld-${p.id}`).value;
    const kind = (document.getElementById(`lo-${p.id}`) || {}).value || '';
    const optFee = Math.max(0, Math.round(fromLocal(+(document.getElementById(`lf-${p.id}`) || {}).value || 0)));
    const opt = kind ? { fee: optFee, must: kind === 'must' } : null;
    const reg = canRegister(world, me, p, true);
    if (!reg.ok) { X.announce(`We could not register him: ${reg.reason}.`); return true; }
    const ask = askingPrice(world, p);
    if (opt && optFee < ask * (opt.must ? 0.85 : 1)) { X.announce(`${owner.name} want at least ${money(Math.round(ask * (opt.must ? 0.85 : 1) / 1000) * 1000)} as the fee for ${opt.must ? 'an obligation' : 'an option'} to buy.`); return true; }
    if (opt && opt.must && optFee > me.fin.tBudget) { X.announce(`An obligation to buy for ${money(optFee)} is more than your transfer budget of ${money(me.fin.tBudget)}.`); return true; }
    const rank = owner.squad.map(id => world.players[id]).filter(x => x.ovr > p.ovr).length;
    // An obligation to buy is a sale in all but name; an option opens the door a little wider.
    const need = opt && opt.must ? 0 : opt ? 11 : 14;
    const ok = (rank >= need || (p.age <= 21 && rank >= need - 4) || p.loanListed) && share >= (p.age <= 21 || (opt && opt.must) ? 25 : 50) && (me.tier >= owner.tier || (opt && opt.must));
    if (!ok) { X.announce(`${owner.name} will not loan him${rank < 14 ? '; he is part of their plans' : share < 50 ? '; they want more of his wages covered' : ''}.`); return true; }
    if (totalWages(world, me) + p.con.wage * share / 100 > me.fin.wBudget * 1.1) { X.announce('The board will not approve the wages.'); return true; }
    completeLoan(world, p, me, share, loanEndDay(world, len === 'half'), opt);
    X.go('player', p.id, false); X.announce(`${playerName(p)} joins on loan${opt ? `, with ${optionText(opt)}` : ''}.`); X.autosave(); return true;
  }
  if (d.trOption) {
    const p = world.players[+d.trOption], o = p.loan && p.loan.opt;
    if (!o) return true;
    if (o.fee > me.fin.bal + me.fin.tBudget) { X.announce(`We cannot afford ${money(o.fee)}.`); return true; }
    o.take = true;
    X.go('player', p.id, false); X.announce(`Option taken up. ${playerName(p)} joins permanently for ${money(o.fee)} when his loan ends.`); X.autosave(); return true;
  }
  if (d.draft) { const onPage = X.view() === 'player'; const msg = toggleDraft(world, +d.draft); X.go(onPage ? 'player' : 'transfers', onPage ? +d.draft : null, false); const b2 = document.querySelector(`[data-draft="${d.draft}"]`); if (b2) b2.focus(); X.announce(msg); X.autosave(); return true; }
  if (d.draftup) { const msg = moveUp(world, +d.draftup); X.go('transfers', null, false); const b2 = document.querySelector(`[data-draftup="${d.draftup}"]`) || document.querySelector(`[data-draft]`); if (b2) b2.focus(); X.announce(msg); X.autosave(); return true; }
  if (d.trTalk) { talk = { pid: +d.trTalk, mode: d.mode }; X.go('talk'); return true; }
  if (d.trRenew) { talk = { pid: +d.trRenew, mode: 'renew' }; X.go('talk'); return true; }
  if (d.trRelease) {
    const p = world.players[+d.trRelease];
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Press again to confirm the release'; X.announce(`Releasing him means paying half of what is left on his contract. Press again to confirm.`); return true; }
    const cost = releasePlayer(world, p, true);
    X.go('club'); X.announce(`${playerName(p)} released${cost ? `, costing ${money(cost)}` : ''}.`); X.autosave(); return true;
  }
  return false;
}

export function handleChange(el) {
  const world = W(), d = el.dataset;
  if (!world || !world.followed) return false;
  if (d.trc === 'acountry') { scoutC = el.value; X.go('transfers', null, false); const e = document.getElementById(scoutC ? 's-aclub' : 's-acountry'); if (e) e.focus(); return true; }
  if (d.tradewith !== undefined) {
    tradeWith = +el.value || null;
    X.go('transfers', null, false);
    const f = document.getElementById(tradeWith ? 'tr-give' : 'tr-with'); if (f) f.focus();
    X.announce(tradeWith ? `Trading with ${world.clubs[tradeWith].name}. Choose the players and any allocation money.` : '');
    return true;
  }
  if (d.reg) {
    const p = world.players[+d.reg];
    const msg = setListed(world, mine(), p, el.checked, !!windowFor(world));
    el.checked = isListed(world, mine(), p);
    const lg = document.getElementById('rg-legend');
    if (lg) lg.textContent = `Registered for league matches, ${ensureList(world, mine()).length} of ${listLimit(mine())}`;
    X.announce(msg);
    return true;
  }
  if (d.tlist) { const p = world.players[+d.tlist]; p.listed = el.checked; X.announce(el.checked ? `${p.l} is on the transfer list.` : `${p.l} is off the transfer list.`); return true; }
  if (d.llist) { const p = world.players[+d.llist]; p.loanListed = el.checked; X.announce(el.checked ? `${p.l} is available for loan.` : `${p.l} is no longer available for loan.`); return true; }
  return false;
}

export { squadKey };
