// Career screens: starting a career, the manager's page, and life between jobs.
import { digestHtml } from './news.js';
import { NATION } from './data/nations.js';
import { COUNTRY, formatDate, shortDate, divisionName } from './world.js';
import { money } from './money.js';
import {
  BADGES, BADGE_ORDER, LANGUAGES, LESSON_COST, badgeOk, badgeNeedText, repWord, confWord, levelRep, salaryFor,
  newManager, takeJob, leaveJob, acceptMgrOffer, startBadge, startLanguage, startThreshold,
  START_AGE, MIN_AGE, MAX_AGE,
} from './manager.js';
import { CFG } from './lite.js';
import { leagueText, cupText } from './board.js';
import { loadNames, copyNames } from './names.js';
import { startCountries, startDivisions, towardsOffseason, longWait } from './start.js';
import { clubStyle } from './manager.js';
import { STYLE_OPTIONS, FORMATION_LABEL } from './tactics.js';
import { POS_ORDER, playerName } from './players.js';
import { estimateText } from './transfers.js';
import { arrivalFam, famWord, clubSystem } from './familiar.js';
import { ABILITIES, GROUPS, KEYS, BACKGROUNDS, abWord, ceilingOf, xpCost, spendXp, courseCost, startCourse, studying, langFactor, ensureAbilities, abilityAverage, STYLE_AB } from './ability.js';
import { jobClub, languageOf, attach as attachAbroad } from './abroad.js';

let X = null;
export function initCareerUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

function clubLine(c) {
  if (c.abroad) { const L = W().lite.c[c.abroad]; return `${esc(c.name)}, ${esc(CFG[c.abroad].tiers[c.lt].name)}, level ${c.lt + 1} in ${esc(CFG[c.abroad].name)}`; void L; }
  const t = COUNTRY.tiers[c.tier];
  return `${esc(c.name)}, ${t ? `${esc(divisionName(c.tier, c.slot))}, level ${t.level}` : 'feeder leagues'}`;
}

// Keep what has been filled in on the start page while it is redrawn or another page is open.
export function keepStartForm() {
  const v = (id, d) => (document.getElementById(id) || {}).value || d;
  X.pendingName = v('mgr-name', '');
  X.pendingAge = +v('mgr-age', START_AGE);
  X.pendingBg = v('mgr-bg', 'sunday');
  X.pendingStyle = v('mgr-style', 'balanced');
}

// A names list chosen on the start page is loaded straight away, so the offers show the new names.
export async function loadStartNames(input) {
  const file = input.files[0];
  if (!file) return;
  if (X.start.busy) { input.value = ''; X.announce('Wait until the clubs are ready, then choose the file again.'); return; }
  let msg;
  try {
    const text = await file.text();
    const r = loadNames(X.start.base, text);
    msg = r.clubs + r.leagues + r.groups + r.cups + r.comps
      ? `Names loaded: ${r.clubs} clubs, ${r.leagues} leagues, ${r.cups} cups and ${r.comps} competitions.${r.bad.length ? ` ${r.bad.length} lines were not understood.` : ''}`
      : 'No names were found in that file. Choose a Ninety Minutes names list, which is a text file.';
  } catch { msg = 'That file could not be read.'; }
  keepStartForm();
  const s = X.start;
  copyNames(s.base, W());
  if (s.ready) {
    const key = (s.divs[s.div] || {}).key;
    X.withRng(() => { s.divs = startDivisions(W(), s.ready); });
    s.div = Math.max(0, s.divs.findIndex(d => d.key === key));
  }
  X.startNamesMsg = msg;
  X.go('newcareer', null, false);
  const el = document.getElementById('start-names'); if (el) el.focus();
  X.announce(msg);
}

// Start choosing: a new world, with England's clubs shown first.
export async function beginStart(base) {
  X.startNamesMsg = '';
  X.start = { base, countries: startCountries(base), code: 'ENG', ready: null, divs: [], div: 0, club: null };
  X.start.cont = Object.keys(X.start.countries).find(k => X.start.countries[k].some(c => c.code === 'ENG'));
  await prepareCountry('ENG');
}

// Make a copy of the new world, move it on to the country's offseason, and find the clubs open to us.
async function prepareCountry(code) {
  const s = X.start;
  s.busy = true; s.ready = null;
  X.setWorld(structuredClone(s.base));
  let done = false, month = 5;
  while (!done) {
    const until = Date.now() + 150;
    X.withRng(() => { while (!done && Date.now() < until) done = towardsOffseason(W(), code); });
    if (done) break;
    const d = new Date(W().date * 86400000), m = d.getUTCMonth();
    const line = document.getElementById('start-progress');
    if (m !== month && line) { month = m; line.textContent = `Playing out the season: ${d.toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })}.`; }
    await new Promise(r => setTimeout(r, 0));
  }
  X.withRng(() => { s.divs = startDivisions(W(), code); });
  s.ready = code; s.div = 0; s.club = null; s.busy = false;
}

const countryOptions = () => X.start.countries[X.start.cont].map(c => `<option value="${c.code}"${c.code === X.start.code ? ' selected' : ''}>${esc(c.name)}, ${c.n} ${c.n === 1 ? 'club' : 'clubs'}</option>`).join('');
const clubOptions = () => ((X.start.divs[X.start.div] || {}).clubs || []).map(id => `<option value="${id}"${id === X.start.club ? ' selected' : ''}>${esc(W().clubs[id].name)}, team rating ${Math.round(W().clubs[id].str)}</option>`).join('');
const countryName = code => (code === 'ENG' ? 'England' : CFG[code].name);

function startClubsHtml() {
  const s = X.start;
  if (s.busy) return '<p id="start-progress">Preparing the clubs.</p>';
  if (s.ready !== s.code) return `<p><button type="button" data-start-show>Show clubs in ${esc(countryName(s.code))}</button></p>`;
  return `<h3 id="start-clubs-h" tabindex="-1">Clubs in ${esc(countryName(s.code))}</h3>
  <p>The offseason is just starting there. Your career would begin on ${formatDate(W().date)}.</p>
  <label for="start-div">Division</label>
  <select id="start-div">${s.divs.map((d, i) => `<option value="${i}"${i === s.div ? ' selected' : ''}>${esc(d.name)}, level ${d.level}, ${d.clubs.length} ${d.clubs.length === 1 ? 'club' : 'clubs'}</option>`).join('')}</select>
  <label for="start-club">Club</label>
  <select id="start-club">${clubOptions()}</select>
  <p><button type="button" data-start-look>Look at this club</button></p>`;
}

// The continent, country, division and club lists. Only the parts below the list that changed are redrawn, so
// arrowing through a list is never interrupted.
export function startChange(el) {
  const s = X.start;
  if (!s) return false;
  const clubs = () => { document.getElementById('start-clubs').innerHTML = startClubsHtml(); };
  if (el.id === 'start-cont') {
    s.cont = el.value;
    const list = s.countries[s.cont];
    s.code = (list.find(c => c.code === s.ready) || list[0]).code;
    document.getElementById('start-country').innerHTML = countryOptions();
    clubs();
  } else if (el.id === 'start-country') { s.code = el.value; clubs(); }
  else if (el.id === 'start-div') { s.div = +el.value; s.club = null; document.getElementById('start-club').innerHTML = clubOptions(); }
  else if (el.id === 'start-club') s.club = +el.value;
  else return false;
  return true;
}

async function showStartClubs() {
  const s = X.start, code = s.code;
  if (s.busy) return;
  const long = longWait(s.base, code);
  X.announce(long ? `${countryName(code)} is in mid-season. Playing it out to the offseason, which can take up to half a minute.` : `Preparing ${countryName(code)}.`);
  const work = prepareCountry(code);
  document.getElementById('start-clubs').innerHTML = startClubsHtml();
  await work;
  const box = document.getElementById('start-clubs');
  if (!box || X.start !== s) return;
  box.innerHTML = startClubsHtml();
  const h = document.getElementById('start-clubs-h');
  if (h) h.focus();
  else X.announce(`${countryName(code)} is ready. You have chosen another country since: press Show clubs.`);
}

export function newCareerView() {
  const s = X.start, name = X.pendingName || '';
  const lim = startThreshold(s.base);
  return `<h2>Start your career</h2>
  <p>You hold the UEFA A Licence, and nobody has heard of you yet. Your first club can be no stronger than a typical side in England's fifth level (a team rating of about ${Math.round(lim)}).</p>
  <h3>About you</h3>
  <label for="mgr-name">Your name</label>
  <input id="mgr-name" type="text" autocomplete="name" value="${esc(name)}">
  <label for="mgr-age">Your age</label>
  <select id="mgr-age">${Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => MIN_AGE + i).map(a => `<option value="${a}"${(X.pendingAge || START_AGE) === a ? ' selected' : ''}>${a}</option>`).join('')}</select>
  <label for="mgr-bg">Your background</label>
  <select id="mgr-bg">${Object.entries(BACKGROUNDS).map(([k, b]) => `<option value="${k}"${(X.pendingBg || 'sunday') === k ? ' selected' : ''}>${esc(b.name)}: ${esc(b.note)}</option>`).join('')}</select>
  <label for="mgr-style">The style you know best</label>
  <select id="mgr-style">${Object.entries(STYLE_OPTIONS.style.values).map(([k, v]) => `<option value="${k}"${(X.pendingStyle || 'balanced') === k ? ' selected' : ''}>${esc(v[0])}</option>`).join('')}</select>
  <p>Your background sets your starting abilities. You also get some XP to spend on the Career page once you have a club (twice as much as a Sunday league coach).</p>
  <h3>Team names (optional)</h3>
  <p>The game uses made-up names. If you have a names list with real team names, choose the file here and it loads straight away, before you pick a club. You can also do this later from the Names page.</p>
  <label for="start-names">Load a names file</label>
  <input type="file" id="start-names" accept=".txt,text/plain">
  ${X.startNamesMsg ? `<p>${esc(X.startNamesMsg)}</p>` : ''}
  <h3>Choose your club</h3>
  <p>Countries with no club weak enough are not listed.</p>
  <label for="start-cont">Continent</label>
  <select id="start-cont">${Object.entries(s.countries).map(([k, l]) => `<option value="${esc(k)}"${k === s.cont ? ' selected' : ''}>${esc(k)}, ${l.length} ${l.length === 1 ? 'country' : 'countries'}</option>`).join('')}</select>
  <label for="start-country">Country</label>
  <select id="start-country">${countryOptions()}</select>
  <div id="start-clubs">${startClubsHtml()}</div>`;
}

// A look at a club before taking the job: the board, the money, the shape the players know, and the squad.
export function jobPreviewView(arg) {
  const world = W();
  const o = arg.offer !== undefined ? (world.mgrOffers || [])[arg.offer] : null;
  const c = world.clubs[o ? o.club : arg.club];
  if (!c) return '<h2>That offer is no longer open</h2><p><button type="button" data-nav="career">Back</button></p>';
  const salary = o ? o.salary : salaryFor(world, c, 18), years = o ? o.years : 2;
  const fam = arrivalFam(world, c);
  const st = clubSystem(world, c).s || 'balanced';
  const stName = STYLE_OPTIONS.style.values[st][0].toLowerCase();
  const fm = Object.keys(fam.f)[0];
  const ps = (c.squad || []).map(id => world.players[id]).filter(Boolean)
    .sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || b.ovr - a.ovr);
  const f = c.fin || {};
  const back = arg.offer !== undefined ? '<button type="button" data-nav="career">Back to your offers</button>' : '<button type="button" data-start-back>Back to the club list</button>';
  const take = arg.offer !== undefined ? `<button type="button" data-moffer-accept="${arg.offer}">Accept the job</button> <button type="button" data-moffer-decline="${arg.offer}">Decline</button>` : `<button type="button" data-start-job="${c.id}">Accept the job</button>`;
  return `<h2>${esc(c.name)}: the job</h2>
  <p>${clubLine(c)}. Team rating ${Math.round(c.str)}. The board want you to ${esc(leagueText(c))}. ${esc(cupText(world, c, true))}</p>
  <p>Salary ${money(salary)} a week for ${years} years. Transfer budget ${money(f.tBudget || 0)}; player wage budget ${money(f.wBudget || 0)} a week.</p>
  <div class="actions">${take} ${back}</div>
  <h3>Tactics</h3>
  <p>They play ${esc(FORMATION_LABEL[fm] || fm)} with a ${esc(stName)} style. The players know ${esc(fm)} ${famWord(fam.f[fm])} and the ${esc(stName)} style ${famWord(fam.s[st])}${st !== 'balanced' ? `, and a balanced style ${famWord(fam.s.balanced)}` : ''}. Any other formation or style they would have to learn.</p>
  <h3>Squad</h3>
  <table><caption>${ps.length} players. Ratings are estimates until you work with them.</caption>
  <thead><tr><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Age</th><th scope="col">Rating</th></tr></thead>
  <tbody>${ps.map(p => `<tr><th scope="row">${esc(playerName(p))}</th><td>${p.pos}</td><td>${p.age}</td><td>${world.followed ? estimateText(world, p) : `about ${Math.round(p.ovr / 5) * 5}`}</td></tr>`).join('')}</tbody></table>
  <div class="actions">${take} ${back}</div>`;
}

export function unemployedHome() {
  const world = W(), m = world.mgr;
  const offers = (world.mgrOffers || []).filter(o => !o.renewal);
  return `<h2>${esc(m.name)}, out of work</h2>
  <p>Today is ${formatDate(world.date)}. You have been out of work since ${shortDate(m.unemployedSince || world.date)}. Reputation: ${lower(repWord(m.rep))} (${Math.round(m.rep)}). Savings ${money(m.savings)}.</p>
  ${offers.length ? `<p>You have ${offers.length} job ${offers.length === 1 ? 'offer' : 'offers'}. Open the Career page to answer.</p>` : ''}
  <p>${world.vacancies.length} ${world.vacancies.length === 1 ? 'club is' : 'clubs are'} looking for a manager, and ${(world.abroadVac || []).length} abroad.</p>
  <div class="actions">
    <button type="button" data-nav="career">Career and jobs</button>
    <button type="button" data-act="next-week">Wait a week</button>
  </div>
  ${digestHtml(world, { esc, shortDate, latest: 6 })}`;
}

export function careerView() {
  const world = W(), m = world.mgr;
  const c = m.club ? world.clubs[m.club] : null;
  const offers = world.mgrOffers || [];
  attachAbroad(world);
  const vac = world.vacancies.map(v => world.clubs[v.club]).filter(Boolean).sort((a, b) => a.tier - b.tier);
  const avac = (world.abroadVac || []).map(v => jobClub(world, v.club, v.code)).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
  const langNote = cl => { const l = cl.abroad && languageOf(cl.abroad); return l && !m.langs.includes(l) ? ` You do not speak ${l}; boards there count that against you.` : ''; };
  const nextBadge = BADGE_ORDER.find(b => !m.badges.includes(b));
  ensureAbilities(m);
  const styleNote = cl => { if (cl.lite) return ''; const st = clubStyle(world, cl); if (!st) return ''; const k = STYLE_AB[st]; return ` They play ${STYLE_OPTIONS.style.values[st][0].toLowerCase()} football and want a manager who is good at it (yours: ${Math.floor(m.ab[k])}).`; };
  let html = `<h2>Career: ${esc(m.name)}</h2>
  <p>Age ${m.age}. Reputation: ${lower(repWord(m.rep))} (${Math.round(m.rep)} out of 100: half your abilities, averaging ${Math.round(abilityAverage(m.ab))}, and half your standing from results, ${Math.round(m.stand)}). Savings ${money(m.savings)}.</p>`;
  if (c) html += `<p>Manager of ${clubLine(c)} since ${shortDate(m.since)}, on ${money(m.salary)} a week until June ${m.conEnd}. The board are ${confWord(c.board.conf)}.</p><h3>What the board want</h3><p>In the league: ${esc(leagueText(c))}. ${esc(cupText(world, c))}</p>`;
  else if (m.nt) html += `<p>Manager of the ${esc(NATION[m.nt.code] ? NATION[m.nt.code].name : m.nt.code)} national team since ${shortDate(m.nt.since)}, on ${money(m.nt.salary || 0)} a week. Accepting a club job means leaving the national team.</p>`;
  else html += '<p>Out of work.</p>';
  html += abilitiesHtml(world, m, c);
  html += `<h3>Offers</h3>${offers.length ? `<ul>${offers.map((o, i) => {
    const oc = o.lite ? jobClub(world, o.club, o.code) : world.clubs[o.club];
    const ok = o.renewal || badgeOk(m, oc.tier);
    return `<li>${o.renewal ? `New contract from ${esc(oc.name)}` : clubLine(oc)}: ${money(o.salary)} a week for ${o.years} years. Answer by ${shortDate(o.expires)}.${o.renewal ? '' : esc(langNote(oc) + styleNote(oc))}
      ${!o.renewal && !o.lite ? `<button type="button" data-moffer-look="${i}">Look at the club</button> ` : ''}${ok ? `<button type="button" data-moffer-accept="${i}">Accept</button>` : `<span>You need ${badgeNeedText(oc.tier)}.</span>`} <button type="button" data-moffer-decline="${i}">Decline</button></li>`;
  }).join('')}</ul>` : '<p>No offers at the moment.</p>'}`;
  html += `<h3>Jobs available</h3>${vac.length ? `<table><caption>Clubs looking for a manager</caption>
  <thead><tr><th scope="col">Club</th><th scope="col">Usually wants</th><th scope="col">Needs</th><th scope="col">Apply</th></tr></thead>
  <tbody>${vac.map(v => {
    const applied = m.applied.includes(v.id);
    const ok = badgeOk(m, v.tier);
    return `<tr><th scope="row">${clubLine(v)}</th><td>Reputation of about ${Math.round(levelRep(v.tier) - 8)} or more (yours is ${Math.round(m.rep)}).${esc(styleNote(v))}</td><td>${badgeNeedText(v.tier)}${ok ? '' : ' (you do not have it)'}</td>
    <td>${v.id === m.club ? 'Your club' : applied ? 'Applied' : ok ? `<button type="button" data-apply="${v.id}">Apply</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table>` : '<p>No vacancies right now.</p>'}`;
  html += `<h3>Jobs abroad</h3>${avac.length ? `<table><caption>Clubs abroad looking for a manager</caption>
  <thead><tr><th scope="col">Club</th><th scope="col">Usually wants</th><th scope="col">Needs</th><th scope="col">Apply</th></tr></thead>
  <tbody>${avac.map(v => {
    const applied = m.applied.includes(v.id), ok = badgeOk(m, v.tier);
    return `<tr><th scope="row">${clubLine(v)}</th><td>Reputation of about ${Math.round(levelRep(v.tier) - 8)} or more (yours is ${Math.round(m.rep)}).${esc(langNote(v))}</td><td>${badgeNeedText(v.tier)}${ok ? '' : ' (you do not have it)'}</td>
    <td>${applied ? 'Applied' : ok ? `<button type="button" data-apply="${v.id}" data-apply-code="${v.abroad}">Apply</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table>` : '<p>No clubs abroad are looking right now.</p>'}`;
  html += `<h3>Coaching badges</h3>
  <p>Held: ${m.badges.map(b => BADGES[b].name).join(', ')}.${m.study ? ` Studying for the ${BADGES[m.study.badge].name}, finishing ${shortDate(m.study.end)}.` : ''}</p>
  <p>Requirements: Premier Division managers need the UEFA Pro Licence; Second to Fourth Division managers need it or must be studying for it; National Conference managers need the A Licence.</p>
  ${!studying(m) && nextBadge ? `<p>Next: ${BADGES[nextBadge].name}, ${money(BADGES[nextBadge].cost)}, about ${Math.round(BADGES[nextBadge].days / 30)} months.${nextBadge === 'P' ? ` Needs a year as a head coach; you have ${Math.floor(m.experienceDays / 30)} months.` : ''}</p><button type="button" data-badge="${nextBadge}">Enrol</button>` : ''}`;
  html += `<h3>Languages</h3><p>You speak ${m.langs.join(', ')}.${m.learning ? ` Learning ${m.learning.lang}: ${Math.round(m.learning.prog)}%.` : ''} Boards abroad prefer a manager who speaks the language, and without it your man management, motivation and tactical teaching work at three quarters of their strength.</p>
  ${m.learning || studying(m) ? '' : `<label for="lang">Take lessons, ${money(LESSON_COST)} a week</label><select id="lang">${LANGUAGES.filter(l => !m.langs.includes(l)).map(l => `<option>${l}</option>`).join('')}</select> <button type="button" data-lang>Start lessons</button>`}`;
  html += `<h3>Agent</h3><p>${m.agent ? 'You have an agent. He takes 10% of your salary, brings more clubs to the table and gets you better terms.' : 'You have no agent. An agent takes 10% of your salary but makes clubs more likely to approach you, and negotiates about 15% more.'}</p>
  <button type="button" data-agent>${m.agent ? 'Let your agent go' : 'Hire an agent'}</button>`;
  html += `<h3>History</h3>${m.hist.length ? `<table><caption>Jobs</caption><thead><tr><th scope="col">Club</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Won</th><th scope="col">Drawn</th><th scope="col">Lost</th><th scope="col">Honours</th></tr></thead>
  <tbody>${m.hist.slice().reverse().map(h => `<tr><th scope="row">${esc(h.name)}</th><td>${shortDate(h.from)} ${new Date(h.from * 864e5).getUTCFullYear()}</td><td>${h.to ? `${shortDate(h.to)} ${new Date(h.to * 864e5).getUTCFullYear()}` : 'Now'}</td><td>${h.w}</td><td>${h.d}</td><td>${h.l}</td><td>${esc(h.honours.join('; '))}</td></tr>`).join('')}</tbody></table>` : ''}`;
  if (c) html += `<h3>Leave</h3><button type="button" data-resign>Resign</button>`;
  return html;
}

function abilitiesHtml(world, m, c) {
  const here = c || (m.nt ? { nt: m.nt.code } : null);
  const lf = here ? langFactor(world, here) : 1;
  const busy = studying(m);
  let h = `<h3>Abilities</h3>
  <p>${m.xp || 0} XP to spend. You earn XP from results, targets met, promotions and trophies; abilities also grow as you use them, and faster where your staff are better than you. Coaching, development and style abilities are limited by your licences (now ${ceilingOf(m, 'att')}).${lf < 1 ? ` You do not speak the language here, so man management, motivation and tactical teaching are at ${Math.round(lf * 100)}% of their strength.` : ''}</p>`;
  for (const g of GROUPS) {
    const ks = KEYS.filter(k => ABILITIES[k].group === g);
    if (g === 'Styles') h += '<p>Each style ability makes the team learn that style faster and play it a little better. Clubs with a style of their own prefer a manager who is good at it.</p>';
    h += `<table><caption>${g}</caption><thead><tr><th scope="col">Ability</th><th scope="col">Rating</th><th scope="col">What it does</th><th scope="col">Raise</th></tr></thead><tbody>${ks.map(k => {
      const v = Math.floor(m.ab[k]), cap = ceilingOf(m, k), cost = xpCost(v);
      return `<tr><th scope="row">${ABILITIES[k].name}</th><td>${v}, ${abWord(v).toLowerCase()}${v >= cap ? ' (at its limit)' : ''}</td><td>${g === 'Styles' ? '' : ABILITIES[k].note}</td><td>${v < cap ? `<button type="button" data-abup="${k}"${(m.xp || 0) < cost ? ' aria-disabled="true"' : ''}>Raise ${ABILITIES[k].name.toLowerCase()} for ${cost} XP</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table>`;
  }
  h += `<h4>Courses</h4><p>A course takes six weeks and adds ${4} points to one ability. You can only study one thing at a time: a licence, a language or a course.${m.course ? ` You are on the ${ABILITIES[m.course.k].name.toLowerCase()} course, finishing ${shortDate(m.course.end)}.` : busy ? ` You are on ${busy} now.` : ''}</p>`;
  if (!busy) h += `<label for="course">Course</label><select id="course">${KEYS.filter(k => m.ab[k] < ceilingOf(m, k)).map(k => `<option value="${k}">${ABILITIES[k].name}, ${money(courseCost(Math.floor(m.ab[k])))}</option>`).join('')}</select> <button type="button" data-course>Start course</button>`;
  return h;
}

export function handleClick(b) {
  const world = W();
  if (!world) return false;
  const d = b.dataset;
  if (d.startShow !== undefined) { showStartClubs(); return true; }
  if (d.startLook !== undefined) {
    keepStartForm();
    X.start.club = +document.getElementById('start-club').value;
    X.go('jobpreview', { club: X.start.club });
    return true;
  }
  if (d.startBack !== undefined) { X.go('newcareer'); return true; }
  if (d.startJob) {
    const name = (X.pendingName || '').trim() || 'The manager';
    const bg = X.pendingBg || 'sunday', st = X.pendingStyle || 'balanced';
    newManager(world, name, bg, st, X.pendingAge);
    const c = world.clubs[+d.startJob];
    X.start = null; // the untouched new world is no longer needed
    takeJob(world, c.id, salaryFor(world, c, world.mgr.rep), 2);
    world.news = world.news.filter(n => !/fixtures are out/.test(n.text)).slice(0, 5);
    X.autosave(); X.go('home'); X.announce(`Welcome to ${c.name}.`);
    return true;
  }
  if (!world.mgr) return false;
  const m = world.mgr;
  if (d.mofferAccept !== undefined) {
    const o = world.mgrOffers[+d.mofferAccept];
    const name = (o.lite ? jobClub(world, o.club, o.code) : world.clubs[o.club]).name;
    if (o.lite) X.announce(`Preparing ${CFG[o.code].name}. This takes a moment.`);
    acceptMgrOffer(world, o);
    X.autosave(); X.go(o.renewal ? 'career' : 'home'); X.announce(o.renewal ? 'New contract signed.' : `You are the new manager of ${name}.`);
    return true;
  }
  if (d.mofferDecline !== undefined) { world.mgrOffers.splice(+d.mofferDecline, 1); X.go('career', null, false); X.announce('Offer declined.'); return true; }
  if (d.mofferLook !== undefined) { X.go('jobpreview', { offer: +d.mofferLook }); return true; }
  if (d.apply) { m.applied.push(+d.apply); X.go('career', null, false); X.announce(`Application sent to ${(d.applyCode ? jobClub(world, +d.apply, d.applyCode) : world.clubs[+d.apply]).name}.`); return true; }
  if (d.badge) { const t = startBadge(world, d.badge); X.go('career', null, false); X.announce(t); return true; }
  if (d.lang !== undefined) { const t = startLanguage(world, document.getElementById('lang').value); X.go('career', null, false); X.announce(t); return true; }
  if (d.abup) { const t = spendXp(world, d.abup); X.go('career', null, false); const el = document.querySelector(`[data-abup="${d.abup}"]`); if (el) el.focus(); X.announce(t); return true; }
  if (d.course !== undefined) { const t = startCourse(world, document.getElementById('course').value, money); X.go('career', null, false); X.announce(t); return true; }
  if (d.agent !== undefined) { m.agent = !m.agent; X.go('career', null, false); X.announce(m.agent ? 'You have hired an agent.' : 'You no longer have an agent.'); return true; }
  if (d.resign !== undefined) {
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Press again to confirm you are resigning'; X.announce('Resigning means leaving with no settlement. Press again to confirm.'); return true; }
    leaveJob(world, 'resigned'); X.autosave(); X.go('home'); X.announce('You have resigned.');
    return true;
  }
  return false;
}

