// Screens for the transfer market: window and budgets, offers for our players, searching,
// bids, loans, contract talks, renewals and releases.
import { hgText } from './homegrown.js';
import { ruleText, counts } from './foreign.js';
import { COUNTRY, formatDate, shortDate } from './world.js';
import { POSITIONS, POS_ORDER, playerName, squadKey } from './players.js';
import {
  windowFor, nextWindow, askingPrice, clubResponse, playerDemand, playerResponse, completeTransfer, completeLoan, releasePlayer,
  acceptOffer, counterOffer, canRegister, estimateText, knowsExactly, startScouting, loanEndDay, STATUS, STATUS_ORDER, money,
  playerValue, marketWage, yearsLeft, turnedDown,
} from './transfers.js';
import { totalWages, currencyName, toLocal, fromLocal } from './money.js';
import { CFG } from './lite.js';
import { scoutClub } from './abroad.js';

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
    const what = o.type === 'loan' ? `want ${esc(playerName(p))} on loan, paying ${o.share}% of his wages` : `bid ${money(o.fee)} for ${esc(playerName(p))}`;
    return `<li>${esc(b.name)} (${esc(COUNTRY.tiers[b.tier] ? COUNTRY.tiers[b.tier].name : '')}) ${what}. Expires ${shortDate(o.expires)}.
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
  <h3>Find players</h3>${searchForm()}${searchResults()}
  <h3>Scouting</h3>${scouting}<p><button type="button" data-nav="scouting">Go to the scouting network</button></p>
  <h3>Your contracts</h3>${contractsTable(c)}
  <h3>Latest moves around the country</h3><ul>${recent || '<li>None yet.</li>'}</ul>`;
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

// Clubs in countries at results level have no squads to search: scouting a club gives it one.
function scoutAbroadForm() {
  const world = W();
  const codes = Object.keys(world.lite.c).filter(k => !(world.full && world.full[k])).sort((a, b) => CFG[a].name.localeCompare(CFG[b].name));
  const code = scoutC && codes.includes(scoutC) ? scoutC : '';
  const L = code && world.lite.c[code];
  const clubs = L ? Object.values(L.clubs).filter(c => c.t < CFG[code].tiers.length).sort((a, b) => a.t - b.t || a.name.localeCompare(b.name)) : [];
  return `<h4>Scout a club abroad</h4>
  <p>Clubs in countries run at results level have no squads to look at until your scouts visit. Choose a club and its players appear in your searches.</p>
  <label for="s-acountry">Country</label><select id="s-acountry" data-trc="acountry"><option value="">Choose a country</option>${codes.map(k => `<option value="${k}" ${k === code ? 'selected' : ''}>${esc(CFG[k].name)}</option>`).join('')}</select>
  ${code ? `<label for="s-aclub">Club</label><select id="s-aclub">${clubs.map(c => `<option value="${c.id}">${esc(c.name)}${world.clubs[c.id] ? ' (scouted)' : ''}, ${esc(CFG[code].tiers[c.t].name)}</option>`).join('')}</select>
  <button type="button" data-tr="scoutclub">Send the scouts</button>` : ''}`;
}

function runSearch() {
  const world = W();
  const out = [];
  for (const p of Object.values(world.players)) {
    if (p.club === world.followed) continue;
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
  <tbody>${search.results.map(({ p, ask, est }) => { const c = clubOf(p); return `<tr><th scope="row">${pbtn(p)}</th><td>${c ? esc(c.name) + (c.abroad ? `, ${esc(CFG[c.abroad].name)}` : '') : 'Free agent'}</td><td>${POSITIONS[p.pos].short}</td><td>${p.age}</td><td>${est}</td><td>${c ? money(ask) : 'Free'}</td></tr>`; }).join('')}</tbody></table>`;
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
  if (p.club === world.followed && !p.loan) {
    return `<h3>Contract</h3>
    <p>${p.con ? `${weeklyM(p.con.wage)} until June ${p.con.end}, ${STATUS[p.con.status].toLowerCase()}.` : ''} Value ${money(playerValue(world, p))}.</p>
    <div class="actions"><button type="button" data-tr-renew="${p.id}">Offer a new contract</button> <button type="button" data-tr-release="${p.id}">Release him</button></div>`;
  }
  if (p.club === world.followed) return `<p>On loan from ${esc(world.clubs[p.loan.from].name)} until ${formatDate(p.loan.until, false)}; we pay ${p.loan.share}% of his wages.</p>`;
  const scouted = knowsExactly(world, p);
  const scouting = world.scouting.some(s => s.pid === p.id);
  let html = `<h3>Transfer</h3><p>Rating ${estimateText(world, p)}${scouted ? '' : ' (not scouted)'}.`;
  if (c) html += ` Contract until June ${p.con.end}. Asking price about ${money(askingPrice(world, p))}.`;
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
      <div><button type="button" data-tr-bid="${p.id}">Make an offer</button></div></div>
      <div class="grid"><div><label for="ls-${p.id}">Wages we pay on loan</label><select id="ls-${p.id}"><option value="100">100%</option><option value="75">75%</option><option value="50" selected>50%</option><option value="25">25%</option></select></div>
      <div><label for="ld-${p.id}">Loan length</label><select id="ld-${p.id}"><option value="full">Until the end of the season</option><option value="half">Until January</option></select></div>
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
      p.con = { wage, end: Math.max(p.con.end, world.season + years), status };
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
      completeTransfer(world, p, me, talk.mode === 'buy' ? talk.fee : 0, { wage, years, status }, { sellOn: talk.sellOn ? null : null });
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
    if (fee > me.fin.tBudget) { X.announce(`That is more than your transfer budget of ${money(me.fin.tBudget)}.`); return true; }
    const reg = canRegister(world, me, p, false);
    if (!reg.ok) { X.announce(`We could not register him: ${reg.reason}.`); return true; }
    // A sell-on clause makes the selling club a little more willing.
    const r = clubResponse(world, p, fee * (1 + sellOn / 100));
    const seller = clubOf(p);
    if (r.result === 'accept') {
      talk = { pid: p.id, mode: 'buy', fee, sellOn, seller: seller.id };
      X.go('talk'); X.announce(`${seller.name} accept ${money(fee)}. Now agree personal terms.`); return true;
    }
    X.announce(r.result === 'counter' ? `${seller.name} want about ${money(r.ask)}.` : `${seller.name} reject the offer. They value him at about ${money(r.ask)}.`);
    return true;
  }
  if (d.trLoan) {
    const p = world.players[+d.trLoan], owner = clubOf(p);
    const share = +document.getElementById(`ls-${p.id}`).value, len = document.getElementById(`ld-${p.id}`).value;
    const reg = canRegister(world, me, p, true);
    if (!reg.ok) { X.announce(`We could not register him: ${reg.reason}.`); return true; }
    const rank = owner.squad.map(id => world.players[id]).filter(x => x.ovr > p.ovr).length;
    const ok = (rank >= 14 || (p.age <= 21 && rank >= 10) || p.loanListed) && share >= (p.age <= 21 ? 25 : 50) && me.tier >= owner.tier;
    if (!ok) { X.announce(`${owner.name} will not loan him${rank < 14 ? '; he is part of their plans' : share < 50 ? '; they want more of his wages covered' : ''}.`); return true; }
    if (totalWages(world, me) + p.con.wage * share / 100 > me.fin.wBudget * 1.1) { X.announce('The board will not approve the wages.'); return true; }
    completeLoan(world, p, me, share, loanEndDay(world, len === 'half'));
    X.go('player', p.id, false); X.announce(`${playerName(p)} joins on loan.`); X.autosave(); return true;
  }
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
  if (d.tlist) { const p = world.players[+d.tlist]; p.listed = el.checked; X.announce(el.checked ? `${p.l} is on the transfer list.` : `${p.l} is off the transfer list.`); return true; }
  if (d.llist) { const p = world.players[+d.llist]; p.loanListed = el.checked; X.announce(el.checked ? `${p.l} is available for loan.` : `${p.l} is no longer available for loan.`); return true; }
  return false;
}

export { squadKey };
