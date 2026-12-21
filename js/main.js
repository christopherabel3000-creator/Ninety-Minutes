import { seedRng, rngState } from './rng.js';
import { setWorld } from './ability.js';
import { createWorld, migrate, COUNTRY, formatDate, shortDate, seasonLabel, divKey, divisionName, SAVE_VERSION } from './world.js';
import { advanceDay, table, divisionOf, clubFixtures, tieText, NOTE_CODES, nextEventDay, prepareDay, D, H, A, HG, AG } from './season.js';
import { initMatchday, matchdayView, tacticsView, liveView, reportView, skillsView, userMatchOn, handleClick as mdClick, handleChange as mdChange, liveActive, onLiveRendered } from './matchday.js';
import { POSITIONS, POS_ORDER, playerName } from './players.js';
import { NAT_NAMES } from './data/names.js';
import { initSquadUI, squadTable, playerView, trainingView, topScorers, handleClick as sqClick, handleChange as sqChange } from './squadui.js';
import { initTransfersUI, transfersView, talkView, playerTransferBlock, homeLine, handleClick as trClick, handleChange as trChange } from './transfersui.js';
import { windowFor } from './transfers.js';
import { dayNumber } from './world.js';
import { initCareerUI, newCareerView, jobPreviewView, careerView, unemployedHome, startingOffers, handleClick as crClick } from './careerui.js';
import { makePress, answer as pressAnswer } from './press.js';
import { confWord } from './manager.js';
import { initClubUI, clubView, handleClick as clClick } from './clubui.js';
import { saveGame, loadGame, listSaves, exportSave, readSaveFile, saveErrorText, keepSaves } from './storage.js';
import { compName, contFixtures } from './continental.js';
import { initIntlUI, continentalView, internationalView, intlChange, intlReviewHtml, intlClick, ntHomeView } from './intlui.js';
import { nationName } from './national.js';
import { setCurrency } from './money.js';
import { promoteCountry, demoteCountry, abroadOffers, abroadPosition, liteUserMatch, nextLiteUserDay } from './abroad.js';
import { CFG, liteName } from './lite.js';
import { initWorldUI, countrySelect, liteTablesView, liteClubView, cupsView, worldReview, cupsReview, namesView, namesClick, namesChange, clubRenameField } from './worldui.js';
import { applyLabels } from './names.js';
import { initScoutUI, scoutingView, handleClick as scClick } from './scoutui.js';
import { initDressingUI, dressingView, talkView as ptalkView, playerDressing, dressingHomeLine, handleClick as drClick, handleChange as drChange } from './dressingui.js';
import { CUP_NAMES } from './cups.js';
import { digestHtml, markSeen, isNew, stampNews } from './news.js';
import { bTeamPlayerBlock } from './bteam.js';
import { guideView, handleGuideClick } from './guide.js';
import { initSearchUI, searchView, handleClick as srClick, handleSubmit as srSubmit } from './search.js';
import { tieText as koText } from './ko.js';
import { initRecordsUI, recordsView, playerCareer, handleClick as rcClick, handleChange as rcChange } from './recordsui.js';

let world = null;
let view = 'title';
let viewArg = null;

const $main = document.getElementById('main');
const $nav = document.getElementById('nav');
const $status = document.getElementById('status');

// ---------- Helpers ----------

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const club = id => world.clubs[id];
const cname = id => club(id).name;
function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
function announce(text) {
  $status.textContent = '';
  setTimeout(() => { $status.textContent = text; }, 50);
}
// Queued announcements for the live match, so quick events are all read out in order.
const $log = document.getElementById('live-log');
function announceAppend(text) {
  const p = document.createElement('p');
  p.textContent = text;
  $log.appendChild(p);
  while ($log.childNodes.length > 6) $log.removeChild($log.firstChild);
}
function withRng(fn) {
  seedRng(world.rng);
  const out = fn();
  world.rng = rngState();
  return out;
}
function clubButton(id) {
  const mine = id === world.followed;
  return `<button type="button" class="link" data-club="${id}">${esc(cname(id))}</button>${mine ? ' <span class="you">(your club)</span>' : ''}`;
}
function levelOf(t) { return COUNTRY.tiers[t] ? COUNTRY.tiers[t].level : COUNTRY.tiers.length + 1; }
function divLabel(t, s) {
  if (!COUNTRY.tiers[t]) return `Feeder leagues (below level ${COUNTRY.tiers.length})`;
  return `${divisionName(t, s)}, level ${levelOf(t)}`;
}

// ---------- Saving ----------

let saving = null;
let saveFail = null; // why the last autosave failed, until one works again
function saveWarning() { return saveFail ? `<p class="warn" role="alert"><strong>Not saved:</strong> the last autosave failed because ${esc(saveFail)}. Export a save file from Save and load to keep your progress.</p>` : ''; }
function refreshSaveWarning() { if (view === 'home' || view === 'saves') render(); }
function meta() {
  const c = world.followed ? club(world.followed) : null;
  const who = world.mgr ? world.mgr.name : '';
  const nt = !c && world.mgr && world.mgr.nt ? `${who}, ${nationName(world.mgr.nt.code)}` : null;
  return { club: c ? `${who}, ${c.name}` : nt || `${who}, out of work`, season: seasonLabel(world.season), date: formatDate(world.date, false) };
}
function autosave() {
  if (!world) return;
  clearTimeout(saving);
  saving = setTimeout(() => {
    saveGame('auto', world, meta()).then(() => {
      if (saveFail) { saveFail = null; announce('Saving works again. Your game is saved.'); refreshSaveWarning(); }
    }).catch(e => {
      // Said once, not after every action; the warning stays on the Home and Save and load pages until it works.
      const first = !saveFail;
      saveFail = saveErrorText(e);
      if (first) { announce(`Warning: the game could not be saved, because ${saveFail}. Your progress since the last save may be lost. Export a save file from Save and load to keep it.`); refreshSaveWarning(); }
    });
  }, 300);
}

// ---------- Navigation ----------

const NAV = [
  ['home', 'Home'], ['search', 'Search'], ['tables', 'Tables'], ['fixtures', 'Fixtures'], ['cups', 'Cups'], ['continental', 'Continental'], ['international', 'International'], ['club', 'Squad'], ['tactics', 'Tactics'], ['dressing', 'Dressing room'], ['training', 'Training'], ['transfers', 'Transfers'], ['scouting', 'Scouting'], ['clubpage', 'Club'],
  ['career', 'Career'], ['records', 'Records and awards'], ['review', 'Season review'], ['news', 'News'], ['names', 'Names'], ['saves', 'Save and load'], ['guide', 'How to play'],
];
const NAV_NO_CLUB = ['home', 'search', 'tables', 'cups', 'continental', 'international', 'career', 'records', 'review', 'news', 'names', 'saves', 'guide'];

function renderNav() {
  if (!world || !world.mgr || view === 'live' || view === 'report' || view === 'press' || view === 'newcareer') { $nav.hidden = true; return; }
  $nav.hidden = false;
  const items = world.followed ? NAV : NAV.filter(([k]) => NAV_NO_CLUB.includes(k));
  $nav.innerHTML = '<ul>' + items.map(([k, label]) =>
    `<li><button type="button" data-nav="${k}" ${view === k ? 'aria-current="page"' : ''}>${label}</button></li>`).join('') + '</ul>';
}

function go(v, arg = null, focus = true) {
  view = v; viewArg = arg;
  render();
  if (focus) {
    const h = $main.querySelector('h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }
}

function render() {
  // Money in our club's country's currency.
  setCurrency(world && world.followed && world.clubs[world.followed] ? (world.clubs[world.followed].abroad || 'ENG') : 'ENG');
  renderNav();
  const fn = VIEWS[view] || VIEWS.home;
  $main.innerHTML = fn(viewArg);
  if (view === 'live') onLiveRendered();
  document.title = `${($main.querySelector('h2') || {}).textContent || 'Ninety Minutes'} – Ninety Minutes`;
}

// ---------- Views ----------

const VIEWS = {};
VIEWS.matchday = () => matchdayView();
VIEWS.live = () => liveView();
VIEWS.report = () => reportView();
VIEWS.skills = () => skillsView();
VIEWS.tactics = () => tacticsView();
VIEWS.player = (id) => playerView(id) + (world.players[id] ? playerDressing(world.players[id]) + bTeamPlayerBlock(world, world.players[id], esc) + playerTransferBlock(world.players[id]) + playerCareer(world, world.players[id]) : '');
VIEWS.dressing = () => dressingView();
VIEWS.search = (arg) => searchView(arg);
VIEWS.guide = () => guideView() + (world && world.mgr ? '' : '<div class="actions"><button type="button" data-act="title">Back</button></div>');
VIEWS.scouting = () => scoutingView();
VIEWS.ptalk = (id) => ptalkView(id);
VIEWS.transfers = () => transfersView();
VIEWS.career = () => careerView() + '<p>Your career records, trophies and awards are on the <button type="button" class="link" data-nav="records">Records and awards</button> page.</p>';
VIEWS.records = arg => recordsView(arg);
VIEWS.clubpage = (sec) => clubView(sec);
VIEWS.newcareer = (offers) => { careerCtx.pendingArg = offers; return newCareerView(offers); };
VIEWS.jobpreview = (arg) => jobPreviewView(arg);
VIEWS.press = () => pressView();
VIEWS.talk = () => talkView();
VIEWS.training = () => trainingView();
VIEWS.cups = (arg) => cupsView(arg);
VIEWS.continental = (arg) => continentalView(arg);
VIEWS.international = (arg) => internationalView(arg);
VIEWS.names = (arg) => namesView(arg);
VIEWS.lclub = (arg) => liteClubView(arg);

VIEWS.title = () => `
  <h2>Welcome</h2>
  <p>A football management career built for screen readers. Start at the lowest level of the country you choose and work your way up, at club or international level.</p>
  <h3>What is in this version</h3>
  <ul>
    <li>The world: England in full detail down to level 5, with its three cups, and 120 other leagues across every confederation with their real formats, including MLS Next Pro and the USL. Continental club competitions, all 211 national teams and the full cycle of international tournaments and qualifiers.</li>
    <li>Match day: live commentary, roles for every position, team styles, set-piece routines, opposition instructions, team talks, and changes at any stoppage.</li>
    <li>The dressing room: personalities, a captain and leaders, playing time, player talks with promises, squad meetings and press questions.</li>
    <li>Transfers and rules: scouting networks, squad registration, release clauses, add-ons, loan options, solidarity payments, B teams, and the North American league's salary budget, SuperDraft, trades, waivers and Re-Entry Draft.</li>
    <li>Your career: board expectations, finances, staff, an academy, job offers at home and abroad, and national team jobs with their youth sides.</li>
    <li>Finding your way: a news digest of what changed since you last played, and search for any player, club or competition.</li>
  </ul>
  <div class="actions">
    <button type="button" data-act="continue" id="btn-continue" hidden>Continue</button>
    <button type="button" data-act="new">New game</button>
    <button type="button" data-act="load-menu">Load a game</button>
    <button type="button" data-nav="guide">How to play</button>
  </div>`;

VIEWS.pick = (arg) => {
  const t = COUNTRY.tiers.length - 1, tier = COUNTRY.tiers[t];
  const s = arg ?? 0;
  const div = world.divisions.find(d => d.t === t && d.s === s);
  const clubs = div.clubs.slice().sort((a, b) => cname(a).localeCompare(cname(b)));
  return `
  <h2>Choose your club</h2>
  <p>You start at the lowest level: ${esc(tier.name)}, level ${tier.level}${tier.slots.length > 1 ? `. There are ${tier.slots.length} regional divisions of about ${tier.size} clubs` : `, with ${tier.size} clubs`}.</p>
  ${tier.slots.length > 1 ? `<label for="pick-div">Division</label>
  <select id="pick-div">${tier.slots.map((sl, i) => `<option value="${i}" ${i === s ? 'selected' : ''}>${esc(sl.name)}</option>`).join('')}</select>` : ''}
  <h3>Clubs in ${esc(tier.slots[s].name)}</h3>
  <ul class="plain">${clubs.map(id => `<li><button type="button" data-pick="${id}">${esc(cname(id))}</button></li>`).join('')}</ul>
  <button type="button" data-act="pick-random">Pick a random club for me</button>`;
};

const inFeeder = id => !COUNTRY.tiers[club(id).tier];

function clubSummary(id) {
  const c = club(id);
  if (c.abroad) {
    const p = abroadPosition(world, id), C = CFG[c.abroad];
    return `<p>${esc(c.name)}, ${esc(C.name)}. ${p ? `${esc(p.div.name)}: ${ordinal(p.pos)} of ${p.n}, ${p.pts} points from ${p.played} ${p.played === 1 ? 'game' : 'games'}.` : esc(C.tiers[c.lt] ? C.tiers[c.lt].name : 'Feeder leagues')}</p>`;
  }
  if (inFeeder(id)) return `<p>${esc(c.name)} in the feeder leagues below level ${COUNTRY.tiers.length}. Matches there are not played out in this version. Each summer the strongest feeder clubs in each region are promoted back to level ${COUNTRY.tiers.length}.</p>`;
  if (world.phase === 'offseason' || !divisionOf(world, id)) {
    return `<p>${esc(c.name)} will play in ${esc(divLabel(c.tier, c.slot))} in ${seasonLabel(world.season)}.</p>`;
  }
  const div = divisionOf(world, id);
  const row = table(world, div).find(r => r.id === id);
  return `<p>${esc(divLabel(div.t, div.s))}. ${ordinal(row.pos)} of ${div.clubs.length}, ${row.pts} points from ${row.p} ${row.p === 1 ? 'game' : 'games'}${row.zone && row.p ? `, in the ${row.zone.toLowerCase()} places` : ''}.</p>`;
}

function matchLine(f, id) {
  const home = f[H] === id, opp = home ? f[A] : f[H];
  if (f[HG] < 0) return `${formatDate(f[D])}, ${home ? 'at home to' : 'away to'} ${esc(cname(opp))}`;
  const us = home ? f[HG] : f[AG], them = home ? f[AG] : f[HG];
  const res = us > them ? 'Won' : us < them ? 'Lost' : 'Drew';
  return `${res} ${us}–${them} ${home ? 'at home to' : 'away to'} ${esc(cname(opp))}, ${formatDate(f[D])}`;
}

// Our next match, if it is within a week: only then does the home page go straight to match day. A match further off
// (the first game after pre-season, the end of a winter break) leaves the week-by-week buttons, so the weeks before it
// can be used for training and transfers. Play one week stops before our match anyway.
function matchSoon() {
  const nd = nextEventDay(world);
  return nd - world.date <= 7 ? userMatchOn(nd) : null;
}

// Home for a club in a country run in full detail: its own league, cups and continental matches.
function abroadHome(id) {
  const c = club(id), L = world.lite.c[c.abroad], C = CFG[c.abroad];
  const pos = abroadPosition(world, id);
  const today = matchSoon();
  const nd = nextLiteUserDay(world), nm = nd !== null ? liteUserMatch(world, nd) : null;
  const mine = L.divs.flatMap(d => d.fx).filter(f => f[3] >= 0 && (f[1] === id || f[2] === id)).sort((p, q) => p[0] - q[0]);
  const last = mine[mine.length - 1];
  const lastText = last ? `${shortDate(last[0])}: ${esc(liteName(L, last[1]))} ${last[3]}, ${esc(liteName(L, last[2]))} ${last[4]}` : '';
  const where = m => (m.neutral ? 'at a neutral ground against' : m.h === id ? 'at home to' : 'away to');
  return `
  <h2>${esc(c.name)}</h2>
  <p>Today is ${formatDate(world.date)}. ${esc(C.name)}, ${esc(L.label)} season.</p>
  <p>${pos ? `${esc(pos.div.name)}. ${ordinal(pos.pos)} of ${pos.n}, ${pos.pts} points from ${pos.played} ${pos.played === 1 ? 'game' : 'games'}${pos.row.zone && pos.played ? `, in the ${esc(pos.row.zone.toLowerCase())} places` : ''}.${pos.ser ? ` Division Series, ${esc(pos.ser.name)}: ${ordinal(pos.ser.pos)} of ${pos.ser.n}, ${pos.ser.pts} points from ${pos.ser.played} ${pos.ser.played === 1 ? 'game' : 'games'}.` : ''}` : `${esc(C.tiers[c.lt] ? C.tiers[c.lt].name : 'Feeder leagues')}.`}</p>
  ${lastText ? `<p>Last match: ${lastText}.</p>` : ''}
  ${nm ? `<p>Next match: ${esc(nm.label)}, ${where(nm)} ${esc(cname(nm.h === id ? nm.a : nm.h))}, ${formatDate(nd)}.</p>` : `<p>No matches scheduled yet.</p>`}
  ${squadNews(id)}
  ${c.board && c.board.obj ? `<p>The board want you to ${esc(c.board.obj.toLowerCase())}. They are ${confWord(c.board.conf)}.</p>` : ''}
  ${(world.mgrOffers || []).length ? '<p>You have offers waiting on the Career page.</p>' : ''}
  <div class="actions">${today ? `
    <button type="button" data-nav="matchday">Go to match day: ${esc(cname(today.h))} against ${esc(cname(today.a))}</button>` : `
    <button type="button" data-act="next-week">Play one week</button>
    <button type="button" data-act="next-match">Play to our next match</button>
    <button type="button" data-act="next-day">Play the next day of fixtures</button>`}
  </div>
  ${digestHtml(world, { esc, shortDate, nationName })}`;
}

const homeView = () => {
  if (!world.followed && world.mgr && world.mgr.nt) return ntHomeView(matchSoon());
  if (!world.followed) return unemployedHome();
  if (club(world.followed).abroad) return abroadHome(world.followed);
  const id = world.followed, c = club(id);
  const fx = clubFixtures(world, id);
  const next = fx.find(f => f[HG] < 0);
  const last = [...fx].reverse().find(f => f[HG] >= 0);
  const off = world.phase === 'offseason';
  const po = playoffFor(id);
  const today = matchSoon();
  return `
  <h2>${esc(c.name)}</h2>
  <p>Today is ${formatDate(world.date)}. Season ${seasonLabel(off ? world.season : world.season)}${off ? ' starts on 1 July' : ''}.</p>
  ${clubSummary(id)}
  ${last ? `<p>Last match: ${matchLine(last, id)}.</p>` : ''}
  ${next ? `<p>Next match: ${matchLine(next, id)}.</p>` : (!off ? '<p>No league matches left this season.</p>' : '')}
  ${po ? `<p>${po}</p>` : ''}
  ${nextCupLine(id)}
  ${squadNews(id)}
  <p>${homeLine()}</p>
  ${c.board && c.board.obj ? `<p>The board want you to ${esc(c.board.obj.toLowerCase())}. They are ${confWord(c.board.conf)}.</p>` : ''}
  ${(world.mgrOffers || []).length ? '<p>You have offers waiting on the Career page.</p>' : ''}
  <div class="actions">
    ${off && today ? `<button type="button" data-nav="matchday">Go to match day: ${esc(cname(today.h))} against ${esc(cname(today.a))}</button>` : off ? `<button type="button" data-act="next-week">Play one week</button> ` + (world.date < dayNumber(world.season, 6, 15) ? `<button type="button" data-act="start-season">Continue to 15 June, when the transfer window opens</button>` : `<button type="button" data-act="start-season">Start the ${seasonLabel(world.season)} season on 1 July</button>`) : today ? `
    <button type="button" data-nav="matchday">Go to match day: ${esc(cname(today.h))} against ${esc(cname(today.a))}</button>` : `
    <button type="button" data-act="next-week">Play one week</button>
    <button type="button" data-act="next-match">Play to our next match</button>
    <button type="button" data-act="next-day">Play the next day of fixtures</button>`}
  </div>
  ${digestHtml(world, { esc, shortDate, nationName })}`;
};

VIEWS.home = () => homeView().replace('</h2>', '</h2>' + saveWarning());

function nextCupLine(id) {
  const out = [];
  for (const cup of world.cups || []) {
    if (cup.done) continue;
    const R = cup.rounds[cup.r];
    const t = R.ties.find(x => (x.h === id || x.a === id) && !x.winner);
    if (!t) continue;
    const opp = t.h === id ? t.a : t.h;
    const leg = t.legs === 2 ? (cup.leg ? ', second leg' : ', first leg') : t.replay ? ', replay' : '';
    const day = R.days[t.replay ? 1 : cup.leg];
    const where = t.neutral ? 'at the national stadium against' : t.legs === 2 ? 'against' : (t.replay ? t.a === id : t.h === id) ? 'at home to' : 'away to';
    out.push(`${esc(cup.name)} ${esc(R.name.toLowerCase())}${leg}: ${where} ${esc(cname(opp))}, ${formatDate(day)}.`);
  }
  return out.length ? `<p>${out.join(' ')}</p>` : '';
}

// Continental seasons: European, Asian and African competitions run across two years, the rest in one.
const contLabel = (k, y) => ['lib', 'sud', 'ccc', 'cac', 'cbc', 'ic'].includes(k) ? String(y) : seasonLabel(y);
function honoursText(id) {
  const c = club(id), list = [];
  c.hist.filter(h => h[1] === 0 && h[3] === 1 && h[2] >= 0).forEach(h => list.push(`${COUNTRY.tiers[0].name} ${seasonLabel(h[0])}`));
  (c.honours || []).forEach(([y, k]) => list.push(`${CUP_NAMES[k] || compName(k)} ${CUP_NAMES[k] ? seasonLabel(y) : contLabel(k, y)}`));
  return list.length ? `<p>Honours: ${list.map(esc).join('; ')}.</p>` : '';
}

function squadNews(id) {
  const ps = club(id).squad.map(pid => world.players[pid]);
  const inj = ps.filter(p => p.inj), ban = ps.filter(p => p.ban > 0);
  const dr = id === world.followed ? dressingHomeLine() : '';
  if (!inj.length && !ban.length) return '<p>Everyone is available.</p>' + dr;
  const parts = [];
  if (inj.length) parts.push(`Injured: ${inj.map(p => esc(p.l)).join(', ')}`);
  if (ban.length) parts.push(`suspended: ${ban.map(p => esc(p.l)).join(', ')}`);
  return `<p>${parts.join('; ')}.</p>` + dr;
}

function playoffFor(id) {
  const div = divisionOf(world, id);
  if (!div || !div.po) return '';
  const po = div.po;
  if (!po.seeds.slice(0, 8).includes(id)) return '';
  const inRound = !po.winner && po.rounds[po.round].some(t => t.h === id || t.a === id);
  if (po.winner === id) return 'We won the play-offs and are promoted.';
  if (inRound) return `We are in the play-off ${po.names[po.round].toLowerCase()}.`;
  const out = po.rounds.some(r => r.some(t => (t.h === id || t.a === id) && t.winner && t.winner !== id));
  if (out) return 'We are out of the play-offs.';
  return '';
}

function divisionSelect(t, s) {
  let html = '<label for="div-select">Division</label><select id="div-select">';
  COUNTRY.tiers.forEach((tier, ti) => {
    html += `<optgroup label="Level ${tier.level}">`;
    tier.slots.forEach((sl, si) => { html += `<option value="${ti}-${si}" ${ti === t && si === s ? 'selected' : ''}>${esc(sl.name)}</option>`; });
    html += '</optgroup>';
  });
  return html + '</select>';
}

VIEWS.tables = (arg) => {
  if (!arg && world.followed && club(world.followed).abroad) {
    const c = club(world.followed), L = world.lite.c[c.abroad], i = L.divs.findIndex(d => d.st[c.id] && !d.annual);
    return liteTablesView(c.abroad, Math.max(0, i));
  }
  if (arg && arg.c && arg.c !== COUNTRY.code) return liteTablesView(arg.c, arg.i);
  if (arg && arg.c) arg = null;
  let t, s;
  if (arg) [t, s] = arg; else if (world.followed) { const c = club(world.followed); t = c.tier; s = c.slot; } else { t = 0; s = 0; }
  if (!COUNTRY.tiers[t]) { t = COUNTRY.tiers.length - 1; s = 0; }
  const div = world.divisions.find(d => d.t === t && d.s === s);
  const tier = COUNTRY.tiers[t];
  let body = '';
  if (!div || world.phase === 'offseason') {
    const ids = Object.values(world.clubs).filter(c => c.tier === t && c.slot === s).map(c => c.id).sort((a, b) => cname(a).localeCompare(cname(b)));
    body = `<p>The new season has not started. Clubs in this division for ${seasonLabel(world.season)}:</p><ul>${ids.map(id => `<li>${clubButton(id)}</li>`).join('')}</ul>`;
  } else {
    const rows = table(world, div);
    body = `
    <table>
      <caption>${esc(tier.slots[s].name)} table, ${seasonLabel(world.season)}</caption>
      <thead><tr><th scope="col">Pos</th><th scope="col">Club</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Drawn</th><th scope="col">Lost</th><th scope="col">For</th><th scope="col">Against</th><th scope="col">GD</th><th scope="col">Points</th><th scope="col">Status</th></tr></thead>
      <tbody>${rows.map(r => `<tr${r.id === world.followed ? ' class="mine"' : ''}><td>${r.pos}</td><th scope="row">${clubButton(r.id)}</th><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.f}</td><td>${r.a}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td>${r.pts}</td><td>${r.zone}</td></tr>`).join('')}</tbody>
    </table>
    ${rulesText(tier, s)}
    ${playoffBlock(div)}
    ${latestResults(div)}
    ${topScorers(div)}`;
  }
  return `<h2>Tables</h2>${countrySelect(COUNTRY.code)}${divisionSelect(t, s)}${body}`;
};

function rulesText(tier, s) {
  const parts = [];
  if (tier.up) parts.push(`${tier.up === 1 ? 'The champions are' : `The top ${tier.up} are`} promoted`);
  if (tier.playoff && !tier.slots[s].champOnly) {
    const from = tier.playoff.from, n = tier.playoff.type === 'nls6' || tier.playoff.type === 'efl6' ? 6 : 4;
    parts.push(`${ordinal(from)} to ${ordinal(from + n - 1)} play off for one more place`);
  }
  if (tier.down) parts.push(`the bottom ${tier.down} are relegated${tier.lowest ? ' to the feeder leagues' : ''}`);
  if (!tier.up) parts.unshift('The champions win the title');
  const tb = tier.tiebreak === 'efl' ? 'Clubs level on points are split by goal difference, then goals scored, then head-to-head results.' : 'Clubs level on points are split by goal difference, then goals scored, then wins.';
  return `<p>${parts.join('; ')}. ${tb}</p>`;
}

function playoffBlock(div) {
  if (!div.po) return '';
  const po = div.po;
  let html = `<h3>Play-offs</h3>`;
  if (po.log.length) html += `<ul>${po.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  if (!po.winner) {
    const ties = po.rounds[po.round];
    const day = po.dates[po.round][po.leg || 0];
    html += `<p>${po.names[po.round]}${po.dates[po.round].length > 1 ? (po.leg ? ', second leg' : ', first leg') : ''} on ${formatDate(day)}:</p><ul>${ties.map(t => `<li>${esc(cname(t.h))} against ${esc(cname(t.a))}</li>`).join('')}</ul>`;
  } else html += `<p>${esc(cname(po.winner))} won the play-offs and are promoted.</p>`;
  return html;
}

function latestResults(div) {
  const played = div.fx.filter(f => f[HG] >= 0);
  if (!played.length) {
    const first = div.fx[0];
    return first ? `<p>The first matches are on ${formatDate(first[D])}.</p>` : '';
  }
  const day = played[played.length - 1][D];
  const games = played.filter(f => f[D] === day);
  return `<h3>Latest results, ${formatDate(day)}</h3><ul>${games.map(f => `<li>${esc(cname(f[H]))} ${f[HG]}, ${esc(cname(f[A]))} ${f[AG]}</li>`).join('')}</ul>`;
}

VIEWS.fixtures = () => {
  const id = world.followed;
  if (club(id).abroad) {
    const c = club(id), L = world.lite.c[c.abroad];
    const fx = L.divs.flatMap(d => d.fx).filter(f => f[1] === id || f[2] === id).sort((p, q) => p[0] - q[0]);
    const rows = fx.map(f => {
      const home = f[1] === id, opp = home ? f[2] : f[1];
      let res = '';
      if (f[3] >= 0) { const us = home ? f[3] : f[4], them = home ? f[4] : f[3]; res = `${us > them ? 'Won' : us < them ? 'Lost' : 'Drew'} ${us}–${them}`; }
      return `<tr><td>${shortDate(f[0])}</td><th scope="row">${esc(liteName(L, opp))}</th><td>${home ? 'Home' : 'Away'}</td><td>${res || 'To play'}</td></tr>`;
    }).join('');
    const ko = L.ko.flatMap(K => K.rounds.flatMap(R => R.ties.filter(t => t.h === id || t.a === id).map(t => `<li>${esc(K.label)}, ${esc(R.name.toLowerCase())}: ${esc(liteName(L, t.h))} against ${esc(liteName(L, t.a))}${t.winner ? `, won by ${esc(liteName(L, t.winner))}` : ', to play'}</li>`)));
    const cups = L.cups.flatMap(cu => cu.rounds.flatMap(R => R.ties.filter(t => t.h === id || t.a === id).map(t => `<li>${esc(cu.name)}, ${esc(R.name.toLowerCase())}: ${esc(liteName(L, t.h))} against ${esc(liteName(L, t.a))}${t.winner ? `, won by ${esc(liteName(L, t.winner))}` : ', to play'}</li>`)));
    return `<h2>Fixtures</h2>
    ${fx.length ? `<table><caption>${esc(c.name)} league fixtures, ${esc(L.label)}</caption>
    <thead><tr><th scope="col">Date</th><th scope="col">Opponent</th><th scope="col">Venue</th><th scope="col">Result</th></tr></thead>
    <tbody>${rows}</tbody></table>` : '<p>No league fixtures yet.</p>'}
    ${ko.length ? `<h3>Play-offs</h3><ul>${ko.join('')}</ul>` : ''}${cups.length ? `<h3>Cups</h3><ul>${cups.join('')}</ul>` : ''}
    ${contFixturesHtml(id)}`;
  }
  const fx = clubFixtures(world, id);
  if (!fx.length) return `<h2>Fixtures</h2>${world.phase === 'offseason' ? `<p>The fixtures for ${seasonLabel(world.season)} are released when the season starts on 1 July.</p>` : '<p>We have no league fixtures at a modelled level this season.</p>'}${world.phase === 'offseason' ? '' : cupFixtures(id)}`;
  const rows = fx.map(f => {
    const home = f[H] === id, opp = home ? f[A] : f[H];
    let res = '';
    if (f[HG] >= 0) { const us = home ? f[HG] : f[AG], them = home ? f[AG] : f[HG]; res = `${us > them ? 'Won' : us < them ? 'Lost' : 'Drew'} ${us}–${them}`; }
    return `<tr><td>${shortDate(f[D])}</td><th scope="row">${clubButton(opp)}</th><td>${home ? 'Home' : 'Away'}</td><td>${res || 'To play'}</td></tr>`;
  }).join('');
  const div = divisionOf(world, id);
  const mine = div && div.po ? div.po.rounds.flat().filter(t => t.h === id || t.a === id) : [];
  return `<h2>Fixtures</h2>
  <table><caption>${esc(cname(id))} league fixtures, ${seasonLabel(world.season)}</caption>
  <thead><tr><th scope="col">Date</th><th scope="col">Opponent</th><th scope="col">Venue</th><th scope="col">Result</th></tr></thead>
  <tbody>${rows}</tbody></table>
  ${mine.length ? `<h3>Play-off matches</h3><ul>${mine.map(t => `<li>${t.winner ? esc(tieText(world, t)) : `${esc(cname(t.h))} against ${esc(cname(t.a))}, to play`}</li>`).join('')}</ul>` : ''}
  ${cupFixtures(id)}
  ${contFixturesHtml(id)}`;
};

function contFixturesHtml(id) {
  const fx = contFixtures(world, id);
  if (!fx.length) return '';
  return `<h3>Continental matches</h3><ul>${fx.map(f => `<li>${shortDate(f.d)}, ${esc(compName(f.comp))} ${esc(f.stage.toLowerCase())}: ${esc(f.opp)}${f.home === null ? ', neutral venue' : f.home ? ', home' : ', away'}${f.score ? `, ${f.score[0] > f.score[1] ? 'won' : f.score[0] < f.score[1] ? 'lost' : 'drew'} ${f.score[0]}–${f.score[1]}` : f.done ? ', played' : ''}</li>`).join('')}</ul>`;
}

function cupFixtures(id) {
  const items = [];
  for (const cup of world.cups || []) {
    cup.rounds.forEach((R, ri) => R.ties.filter(t => t.h === id || t.a === id).forEach(t => {
      const opp = t.h === id ? t.a : t.h;
      const txt = t.winner ? koText(cname, t) : `${t.neutral ? 'at the national stadium against' : t.legs === 2 ? 'over two legs against' : t.h === id ? 'at home to' : 'away to'} ${cname(opp)}, ${formatDate(R.days[0])}${t.replay ? ' (replay to come)' : ''}`;
      items.push(`<li>${esc(cup.name)} ${esc(R.name.toLowerCase())}: ${esc(txt)}</li>`);
      void ri;
    }));
  }
  return items.length ? `<h3>Cup ties</h3><ul>${items.join('')}</ul>` : '';
}

VIEWS.club = (arg) => {
  const id = arg ?? world.followed, c = club(id);
  const players = c.squad.map(pid => world.players[pid])
    .sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  const hist = c.hist.slice().reverse();
  const back = id !== world.followed ? `<p><button type="button" data-club="${world.followed}">Back to my club</button></p>` : '';
  return `<h2>${esc(c.name)}${id === world.followed ? ' (your club)' : ''}</h2>
  ${back}
  ${clubSummary(id)}
  <p>Home town: ${esc(c.dtown || c.town)}. Average rating of the best eleven: ${Math.round(c.str)}.</p>
  ${clubRenameField(COUNTRY.code, id, c)}
  ${honoursText(id)}
  ${squadTable(id)}
  <h3>History</h3>
  ${hist.length ? `<table><caption>Season by season</caption>
  <thead><tr><th scope="col">Season</th><th scope="col">Division</th><th scope="col">Finish</th><th scope="col">Points</th><th scope="col">Outcome</th></tr></thead>
  <tbody>${hist.map(h => {
    const [y, t, s, pos, of, note, pts] = h;
    if (s < 0) return `<tr><th scope="row">${seasonLabel(y)}</th><td>Feeder leagues</td><td>Not recorded</td><td></td><td>${NOTE_CODES[note]}</td></tr>`;
    return `<tr><th scope="row">${seasonLabel(y)}</th><td>${esc(divisionName(t, s))} (level ${levelOf(t)})</td><td>${ordinal(pos)} of ${of}</td><td>${pts}</td><td>${NOTE_CODES[note]}</td></tr>`;
  }).join('')}</tbody></table>` : '<p>No completed seasons yet.</p>'}`;
};

VIEWS.review = () => {
  const r = world.review;
  if (!r) return `<h2>Season review</h2><p>The review appears after the first season ends on 1 June.</p>`;
  let html = `<h2>Season review, ${seasonLabel(r.season)}</h2>`;
  const mine = r.divisions.find(d => [d.champion, ...d.promoted, ...d.relegated].includes(world.followed));
  const ch = world.followed ? club(world.followed).hist.slice(-1)[0] : null;
  if (ch && ch[0] === r.season && ch[2] >= 0) html += `<p>${esc(cname(world.followed))} finished ${ordinal(ch[3])} in ${esc(divisionName(ch[1], ch[2]))}${NOTE_CODES[ch[5]] ? `: ${NOTE_CODES[ch[5]].toLowerCase()}` : ''}.</p>`;
  COUNTRY.tiers.forEach((tier, t) => {
    html += `<h3>Level ${tier.level}: ${esc(tier.name)}</h3>`;
    for (const d of r.divisions.filter(x => x.t === t)) {
      if (tier.slots.length > 1) html += `<h4>${esc(d.name)}</h4>`;
      html += '<ul>';
      html += `<li>Champions: ${clubButton(d.champion)}</li>`;
      if (d.promoted.length) html += `<li>Promoted: ${d.promoted.map(clubButton).join(', ')}${d.playoffWinner ? ` (${esc(cname(d.playoffWinner))} through the play-offs)` : ''}</li>`;
      html += `<li>Relegated: ${d.relegated.map(clubButton).join(', ')}</li>`;
      if (d.playoffLog.length) html += `<li>Play-off final: ${esc(d.playoffLog[d.playoffLog.length - 1].replace(/^Final: /, ''))}</li>`;
      html += '</ul>';
    }
  });
  void mine;
  html += cupsReview();
  html += intlReviewHtml();
  html += worldReview();
  return html;
};

VIEWS.news = () => (stampNews(world), `<h2>News</h2><ul>${world.news.map(n => `<li>${isNew(world, n) ? 'New. ' : ''}${formatDate(n.d)}: ${esc(n.text)}</li>`).join('') || '<li>No news yet.</li>'}</ul>
  <h3>Past winners</h3><ul>${world.history.slice().reverse().map(h => `<li>${h.s}: ${esc(COUNTRY.tiers[0].name)} ${clubButton(h.champion)}${(h.cups || []).map(([n, id]) => `; ${esc(n)} ${clubButton(id)}`).join('')}</li>`).join('') || '<li>None yet.</li>'}</ul>`);

VIEWS.saves = (saves) => {
  const s = saves || {};
  const line = k => s[k] ? `${esc(s[k].club)}, ${esc(s[k].date)}` : 'Empty';
  return `<h2>Save and load</h2>
  ${saveWarning()}<p>The game saves itself automatically after every action. You can also keep up to three saves of your own.</p>
  <table><caption>Saves on this device</caption>
  <thead><tr><th scope="col">Save</th><th scope="col">Contents</th><th scope="col">Actions</th></tr></thead>
  <tbody>
  <tr><th scope="row">Autosave</th><td>${line('auto')}</td><td>${s.auto ? '<button type="button" data-load="auto">Load autosave</button>' : ''}</td></tr>
  ${['slot1', 'slot2', 'slot3'].map((k, i) => `<tr><th scope="row">Save ${i + 1}</th><td>${line(k)}</td><td>
    ${world && world.mgr ? `<button type="button" data-save="${k}">Save to save ${i + 1}</button>` : ''}
    ${s[k] ? `<button type="button" data-load="${k}">Load save ${i + 1}</button>` : ''}</td></tr>`).join('')}
  </tbody></table>
  <h3>Save files</h3>
  <div class="actions">
    ${world && world.followed ? '<button type="button" data-act="export">Export this game to a file</button>' : ''}
    <label for="import-file">Import a save file</label>
    <input type="file" id="import-file" accept=".json,application/json">
  </div>
  ${world && world.followed ? '<h3>Start again</h3><button type="button" data-act="new">New game</button>' : '<button type="button" data-act="title">Back</button>'}`;
};

// ---------- Actions ----------

function clubInReport(rep, id) {
  const m = rep.results.find(r => r.h === id || r.a === id);
  const ties = rep.playoffs.flatMap(p => p.ties.filter(t => t.h === id || t.a === id).map(t => ({ p, t })));
  const cups = (rep.cups || []).flatMap(c => c.played.filter(x => x.host === id || x.away === id).map(x => ({ c, x })));
  return { m, ties, cups };
}

function reportText(rep) {
  const id = world.followed;
  const bits = [];
  if (rep.seasonStarted) return `The ${seasonLabel(world.season)} season is under way. Fixtures are out.`;
  const { m, ties, cups } = clubInReport(rep, id);
  if (m) {
    const home = m.h === id, us = home ? m.hg : m.ag, them = home ? m.ag : m.hg;
    bits.push(`${shortDate(rep.day)}: ${us > them ? 'won' : us < them ? 'lost' : 'drew'} ${us}–${them} ${home ? 'at home to' : 'away to'} ${cname(home ? m.a : m.h)}.`);
  }
  for (const { p, t } of ties) {
    if (p.leg < p.legs - 1) {
      const [hg, ag] = t.l1; // higher seed, lower seed
      bits.push(`Play-off ${p.round.toLowerCase()}, first leg: ${cname(t.a)} ${ag}, ${cname(t.h)} ${hg}.`);
    } else bits.push(`Play-off ${p.round.toLowerCase()}: ${tieText(world, t)}`);
  }
  for (const { c, x } of cups) {
    const t = x.t, label = `${c.name} ${c.round.toLowerCase()}`;
    if (c.legs === 2 && c.leg === 0 && !c.replay) bits.push(`${label}, first leg: ${cname(x.host)} ${x.res.hg}, ${cname(x.away)} ${x.res.ag}.`);
    else if (!t.winner && t.replay) bits.push(`${label}: ${cname(x.host)} ${x.res.hg}, ${cname(x.away)} ${x.res.ag}. There will be a replay at ${cname(x.away)}.`);
    else bits.push(`${label}: ${koText(cname, t)}${t.winner === id ? (c.round === 'Final' ? ' We have won the cup!' : ' We are through.') : ' We are out.'}`);
  }
  if (!bits.length) bits.push(`${shortDate(rep.day)}: fixtures played elsewhere.`);
  if (m || (cups.length && divisionOf(world, id) && world.phase === 'season')) {
    const div = divisionOf(world, id), row = table(world, div).find(r => r.id === id);
    bits.push(`We are ${ordinal(row.pos)} with ${row.pts} ${row.pts === 1 ? "point" : "points"}.`);
  }
  if (rep.seasonEnded) bits.push(seasonEndText());
  return bits.join(' ');
}

function seasonEndText() {
  const r = world.review, id = world.followed;
  if (!id) return `The ${seasonLabel(r.season)} season is over. ${cname(r.divisions[0].champion)} are ${COUNTRY.tiers[0].name} champions.`;
  const h = club(id).hist.slice(-1)[0];
  const champ = cname(r.divisions[0].champion);
  let s = `The ${seasonLabel(r.season)} season is over. ${champ} are ${COUNTRY.tiers[0].name} champions.`;
  const now = club(id);
  if (h && h[0] === r.season && h[2] < 0) s += now.tier < COUNTRY.tiers.length ? ' We have been promoted from the feeder leagues back to level ' + COUNTRY.tiers.length + '.' : ' We stay in the feeder leagues for another season.';
  if (h && h[0] === r.season && h[2] >= 0) s += ` We finished ${ordinal(h[3])} in ${divisionName(h[1], h[2])}${NOTE_CODES[h[5]] ? ` and were ${NOTE_CODES[h[5]].toLowerCase().replace('champions, promoted', 'champions and promoted').replace('play-off winners, promoted', 'promoted through the play-offs')}` : ''}.`;
  return s;
}

// A national team manager: play on to our next national match (or one day).
function ntPlay(mode) {
  if (userMatchOn(nextEventDay(world))) { go('matchday'); announce('Match day.'); return; }
  let stop = false;
  withRng(() => {
    for (let g = 0; g < 400; g++) {
      advanceDay(world);
      if (!world.mgr.nt || world.followed) break;
      if (mode === 'next-day') break;
      if (userMatchOn(nextEventDay(world))) { stop = true; break; }
    }
  });
  if (stop) {
    const mi = userMatchOn(nextEventDay(world));
    go('matchday');
    announce(`Match day: ${cname(mi.h)} against ${cname(mi.a)}, ${formatDate(mi.day)}.`);
  } else {
    go('home', null, false);
    announce(world.mgr.nt ? `${formatDate(world.date)}.` : (world.news[0] ? world.news[0].text : `${formatDate(world.date)}.`));
  }
  autosave();
}

function play(mode) {
  if (!world.followed && world.mgr && world.mgr.nt) return ntPlay(mode);
  const id = world.followed;
  let rep, guard = 0;
  const texts = [];
  if (mode !== 'end-season' && userMatchOn(nextEventDay(world))) { go('matchday'); announce('Match day.'); return; }
  let stopForMatch = false;
  // Abroad, 'the season' is the club's own league season.
  const ab = club(id).abroad, L0 = ab ? world.lite.c[ab].label : null;
  withRng(() => {
    do {
      rep = advanceDay(world);
      if (mode !== 'end-season' && !rep.seasonEnded && (world.phase === 'season' || ab) && userMatchOn(nextEventDay(world)) && mode === 'next-match') { stopForMatch = true; break; }
      const mine = clubInReport(rep, id);
      if (mode === 'next-day') break;
      if (ab) { if (mode === 'end-season' && world.lite.c[ab].label !== L0) break; if (!world.followed) break; continue; }
      if (rep.seasonEnded) break;
      if (mode === 'next-match' && (mine.m || mine.ties.length || mine.cups.length)) break;
    } while (guard++ < 500);
  });
  if (!world.followed) { go('home'); announce(`${world.news[0] ? world.news[0].text : 'You have lost your job.'}`); autosave(); return; }
  if (ab) {
    const p = abroadPosition(world, id), L = world.lite.c[ab];
    texts.push(mode === 'end-season' ? `The ${L0} season is over.${club(id).lastLite ? ` ${club(id).name} finished ${ordinal(club(id).lastLite.pos)} of ${club(id).lastLite.n} in ${club(id).lastLite.div}.` : ''}` : p ? `${formatDate(world.date)}. ${club(id).name} are ${ordinal(p.pos)} of ${p.n} with ${p.pts} points.` : `${formatDate(world.date)}.`);
    void L;
  } else texts.push(mode === 'end-season' ? seasonEndText() : reportText(rep));
  if (stopForMatch) {
    go('matchday');
    const mi = userMatchOn(nextEventDay(world));
    announce(`Match day: ${cname(mi.h)} against ${cname(mi.a)}, ${formatDate(mi.day)}.`);
    autosave();
    return;
  }
  go('home', null, false);
  announce(texts.join(' '));
  autosave();
}

function startGameWith(id) {
  world.followed = id;
  world.news.unshift({ d: world.date, text: `You are now following ${cname(id)}.` });
  autosave();
  go('home');
  announce(`You are following ${cname(id)}.`);
}

async function loadSlot(slot) {
  let save;
  try { save = await loadGame(slot); }
  catch (e) { announce(`That save could not be read, because ${saveErrorText(e)}.`); return; }
  if (!save) { announce('That save is empty.'); return; }
  if (!migrate(save.data)) { announce('That save is from an incompatible version.'); return; }
  world = save.data; setWorld(world);
  applyLabels(world);
  go('home');
  announce(`Loaded. ${meta().club}, ${meta().date}.`);
}

async function openSaves() {
  const saves = await listSaves();
  go('saves', saves);
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (handleGuideClick(b)) return;
  if (mdClick(b)) return;
  if (trClick(b)) return;
  if (clClick(b)) return;
  if (drClick(b)) return;
  if (scClick(b)) return;
  if (srClick(b)) return;
  if (rcClick(b)) return;
  if (sqClick(b)) return;
  const d = b.dataset;
  if (world && ['next-match', 'next-day', 'next-week', 'start-season'].includes(d.act)) markSeen(world);
  if (d.nav) { if (d.nav === 'saves') return openSaves(); return go(d.nav); }
  if (d.club) return go('club', +d.club);
  if (d.lclub) return go('lclub', d.lclub);
  if (d.ltables) return go('tables', { c: d.ltables });
  if (d.cups) return go('cups', { key: d.cups });
  if (d.names) { const msg = await namesClick(b); if (d.names === 'load' || d.names === 'reset') autosave(); if (msg) { if (d.names !== 'copy' && d.names !== 'download' && !(d.names === 'reset' && b.dataset.sure === 'yes' && msg.startsWith('Press'))) { const keep = viewArg; go('names', keep); } announce(msg); } return; }
  if (d.ntapply || d.ntresign || d.fedbuild || d.fedhire) { const msg = intlClick(b); autosave(); go('international', { tab: 'job' }); if (msg) announce(msg); return; }
  if (crClick(b)) return;
  if (d.press !== undefined) return pressPick(+d.press);
  if (d.load) return loadSlot(d.load);
  if (d.save) {
    try { await saveGame(d.save, world, meta()); }
    catch (e) { announce(`That save failed, because ${saveErrorText(e)}. Export a save file instead to keep your progress.`); return; }
    announce('Game saved.');
    return openSaves();
  }
  switch (d.act) {
    case 'new': {
      if (world && world.followed && !confirmNew()) return;
      announce('Creating the world. This takes a moment.');
      await new Promise(r => setTimeout(r, 30));
      world = createWorld((Date.now() ^ (Math.random() * 1e9)) >>> 0); setWorld(world);
      applyLabels(world);
      go('newcareer', withRng(() => startingOffers(world)));
      return;
    }
    case 'continue': return loadSlot('auto');
    case 'load-menu': return openSaves();
    case 'title': return go('title');
    case 'pick-random': {
      const t = COUNTRY.tiers.length - 1;
      const ids = Object.values(world.clubs).filter(c => c.tier === t && !c.abroad).map(c => c.id);
      return startGameWith(ids[Math.floor(Math.random() * ids.length)]);
    }
    case 'start-season': {
      const r = withRng(() => advanceDay(world));
      go('home', null, false);
      announce(r.windowOpened ? 'It is 15 June. The summer transfer window is open.' : r.seasonStarted ? `The ${seasonLabel(world.season)} season has started. Fixtures are out.` : `${formatDate(world.date)}.`);
      autosave();
      return;
    }
    case 'next-week': {
      // One week: other fixtures play, everyone trains. Stops early for our own match.
      const target = world.date + 7, had = world.followed;
      let stopMatch = false;
      withRng(() => {
        let g = 0;
        while (g++ < 50) {
          const nd = nextEventDay(world);
          if (nd > target) break;
          if (userMatchOn(nd)) { stopMatch = true; break; }
          advanceDay(world);
          if (had && !world.followed) break;
        }
        const nd = nextEventDay(world);
        let lim = target;
        if (stopMatch) lim = Math.min(lim, nd - 1);
        if (world.date < lim && (!had || world.followed)) prepareDay(world, lim);
      });
      if (stopMatch) {
        const mi = userMatchOn(nextEventDay(world));
        go('matchday');
        announce(`Match day: ${cname(mi.h)} against ${cname(mi.a)}, ${formatDate(mi.day)}.`);
      } else {
        go('home', null, false);
        announce(had && world.followed ? `${formatDate(world.date)}. A week of training is done.` : world.followed ? `You are the new manager of ${cname(world.followed)}.` : had ? (world.news[0] ? world.news[0].text : 'You have lost your job.') : `${formatDate(world.date)}. ${world.vacancies.length} clubs are looking for a manager.`);
      }
      autosave();
      return;
    }
    case 'next-match': case 'next-day':
      b.disabled = true;
      await new Promise(r => setTimeout(r, 10));
      play(d.act);
      return;
    case 'export':
      try { exportSave(world, `ninety-minutes-${meta().club.replace(/\W+/g, '-').toLowerCase()}-${world.season}.json`); }
      catch { announce('The save file could not be made. Try again, or free some space on the device.'); return; }
      announce('Save file exported.');
      return;
  }
});

let confirmArmed = 0;
function confirmNew() {
  if (Date.now() - confirmArmed < 8000) { confirmArmed = 0; return true; }
  confirmArmed = Date.now();
  announce('Starting a new game replaces the autosave. Press New game again to confirm. Use your own save slots to keep this game.');
  return false;
}

document.addEventListener('change', async (e) => {
  // Before any game is loaded only the save import applies.
  if (!world && e.target.id !== 'import-file') return;
  if (e.target.dataset && (e.target.dataset.iv || e.target.dataset.ntpick || e.target.dataset.ntypick || e.target.dataset.ntyrun)) {
    const r = intlChange(e.target, viewArg);
    if (r) { const id = e.target.id; view = r[0]; viewArg = r[1]; render(); const el = document.getElementById(id); if (el) el.focus(); return; }
  }
  if (e.target.id === 'names-country') { view = 'names'; viewArg = { c: e.target.value }; render(); document.getElementById('names-country').focus(); return; }
  if (e.target.dataset && e.target.dataset.rename) { namesChange(e.target); autosave(); announce('Renamed.'); return; }
  if (!world) { if (e.target.id !== 'import-file') return; }
  else if (mdChange(e.target)) { autosave(); return; }
  if (world && trChange(e.target)) { autosave(); return; }
  if (world && sqChange(e.target)) { autosave(); return; }
  if (world && drChange(e.target)) { autosave(); return; }
  if (world && rcChange(e.target)) return;
  if (e.target.id === 'pick-div') return go('pick', +e.target.value, false);
  if (e.target.id === 'start-country') {
    // A country's jobs: it is brought up to full detail (and the one previewed before goes back to results level).
    const code = e.target.value, prev = viewArg && !Array.isArray(viewArg) ? viewArg.code : 'ENG';
    careerCtx.pendingName = (document.getElementById('mgr-name') || {}).value || '';
    careerCtx.pendingBg = (document.getElementById('mgr-bg') || {}).value || 'sunday';
    careerCtx.pendingStyle = (document.getElementById('mgr-style') || {}).value || 'balanced';
    if (prev !== 'ENG' && prev !== code) demoteCountry(world, prev);
    if (code !== 'ENG') announce(`Preparing ${CFG[code].name}. This takes a moment.`);
    await new Promise(r => setTimeout(r, 30));
    const offers = withRng(() => (code === 'ENG' ? startingOffers(world) : abroadOffers(world, code)));
    go('newcareer', { offers, code }, false);
    const el = document.getElementById('start-country'); if (el) el.focus();
    return;
  }
  if (e.target.id === 'country-select') {
    view = 'tables'; viewArg = { c: e.target.value }; render();
    document.getElementById('country-select').focus();
    return;
  }
  if (e.target.id === 'ldiv-select') {
    view = 'tables'; viewArg = { c: e.target.dataset.country, i: +e.target.value }; render();
    document.getElementById('ldiv-select').focus();
    return;
  }
  if (e.target.id === 'cup-select') {
    view = 'cups'; viewArg = { key: e.target.value }; render();
    document.getElementById('cup-select').focus();
    return;
  }
  if (e.target.id === 'cupround-select') {
    view = 'cups'; viewArg = { key: e.target.dataset.cup, r: +e.target.value }; render();
    document.getElementById('cupround-select').focus();
    return;
  }
  if (e.target.id === 'div-select') {
    const [t, s] = e.target.value.split('-').map(Number);
    view = 'tables'; viewArg = [t, s]; render();
    document.getElementById('div-select').focus();
    return;
  }
  if (e.target.id === 'import-file' && e.target.files[0]) {
    try {
      const data = await readSaveFile(e.target.files[0]);
      if (!data.clubs || !migrate(data)) throw new Error('bad');
      world = data; setWorld(world);
      applyLabels(world);
      autosave();
      go('home');
      announce('Save file imported.');
    } catch { announce('That file is not a Ninety Minutes save.'); }
  }
});

// ---------- Match day hooks ----------

initTransfersUI({ world: () => world, esc, announce, withRng, autosave, view: () => view, go: (v, arg, focus = true) => go(v, arg, focus) });

initSearchUI({ world: () => world, esc, go: (v, arg, focus = true) => go(v, arg, focus) });
document.addEventListener('submit', e => { if (world) srSubmit(e); else e.preventDefault(); });
initScoutUI({ world: () => world, esc, announce, withRng, autosave, go: (v, arg, focus = true) => go(v, arg, focus) });
initDressingUI({ world: () => world, esc, announce, withRng, autosave, go: (v, arg, focus = true) => go(v, arg, focus), renew: pid => trClick({ dataset: { trRenew: String(pid) } }) });
initClubUI({ world: () => world, esc, announce, autosave, go: (v, arg, focus = true) => go(v, arg, focus) });

initWorldUI({ world: () => world, esc, clubButton });
initRecordsUI({ world: () => world, esc, go: (v, arg, focus = true) => go(v, arg, focus) });
initIntlUI({ world: () => world, esc });

const careerCtx = { world: () => world, esc, announce, autosave, go: (v, arg, focus = true) => go(v, arg, focus), pendingName: '' };
initCareerUI(careerCtx);

initSquadUI({ world: () => world, esc, announce, autosave, go: (v, arg, focus = true) => go(v, arg, focus) });

initMatchday({
  world: () => world, esc, cname, withRng, announce, announceAppend, autosave,
  go: (v, arg, focus = true) => go(v, arg, focus),
  nextDay: () => nextEventDay(world),
  afterMatch: (rep, res) => {
    if (res && (world.followed || (world.mgr && world.mgr.nt))) {
      pendingPress = { ...withRng(() => makePress(world, res)), rep };
      go('press');
      return;
    }
    finishMatchDay(rep);
  },
});

let pendingPress = null;
function pressView() {
  const p = pendingPress;
  if (!p) return '<h2>No press conference</h2>';
  const q = p.qs[p.step];
  return `<h2>Press conference</h2>
  <p>${esc(q.q)}</p>
  <ul class="plain">${q.a.map((a, i) => `<li><button type="button" data-press="${i}">${esc(a.t)}</button></li>`).join('')}</ul>
  <button type="button" data-press="-1">Send your assistant instead</button>`;
}
function pressPick(i) {
  const p = pendingPress;
  const done = i < 0 || pressAnswer(world, p, i);
  if (!done) { go('press'); return; }
  const rep = p.rep;
  pendingPress = null;
  finishMatchDay(rep);
}
function finishMatchDay(rep) {
  {
    go('home');
    const id = world.followed, div = id ? divisionOf(world, id) : null;
    let msg = world.followed || (world.mgr && world.mgr.nt) ? '' : 'You have lost your job. ';
    if (!id && world.mgr && world.mgr.nt) msg = `${nationName(world.mgr.nt.code)}: won ${world.mgr.nt.w}, drawn ${world.mgr.nt.d}, lost ${world.mgr.nt.l}.`;
    if (div && world.phase === 'season') {
      const row = table(world, div).find(r => r.id === id);
      msg = `We are ${ordinal(row.pos)} with ${row.pts} ${row.pts === 1 ? 'point' : 'points'}.`;
    }
    if (rep.seasonEnded && id) msg += ' ' + seasonEndText();
    announce(msg.trim());
    autosave();
  }
}

// ---------- Start ----------

(async function init() {
  render();
  keepSaves();
  try {
    const saves = await listSaves();
    if (saves.auto) {
      const b = document.getElementById('btn-continue');
      if (b) { b.hidden = false; b.textContent = `Continue: ${saves.auto.club}, ${saves.auto.date}`; }
    }
  } catch { /* storage unavailable */ }
})();
