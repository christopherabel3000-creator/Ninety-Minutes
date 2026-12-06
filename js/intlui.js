// Screens for continental club competitions and international football.
import { digestHtml } from './news.js';
import { formatDate, shortDate } from './world.js';
import { CFG } from './lite.js';
import { stageTable, compDays } from './comp.js';
import { tieText } from './ko.js';
import { compName, CONF_NAMES, clubName, parseKey, ranking, confCountries, contFixtures, coefficient, seasonCoef, ckey, englishStatus } from './continental.js';
import { youthSidesOf, youthLimit, ourYouthSquad, ourYouthComp, ntToggleYouthPick, ntToggleYouthRun, runsSide, youthPicks, NO_OLYMPICS } from './national.js';
import { natCompName, nationName, natRanking, modelled, followedNations, eloOvr, eligible, natElo, ntRep, ntApply, ntResign, ntTogglePick, fedOf, fedCost, fedBuild, FED_KINDS, wouldPlayFor, ntObjectiveFor, fedStaff, fedHire, NT_ROLES, YOUTH_KEYS } from './national.js';
import { POSITIONS } from './players.js';
import { ROLES } from './club.js';
import { money } from './money.js';
import { ntUserMatch, nextNtDay } from './ntplay.js';
import { NATION } from './data/nations.js';
const nth = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

let X = null;
// Continental screen: show every club, or only clubs from England.
let onlyOurs = false;
// Our country: England, or the country of our club abroad.
const ourCode = () => { const w = W(), c = w.followed && w.clubs[w.followed]; return c && c.abroad ? c.abroad : 'ENG'; };
export function initIntlUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);

const countryName = code => code === 'ENG' ? 'England' : (CFG[code] ? CFG[code].name : code);
const confOrder = ['UEFA', 'CONMEBOL', 'CONCACAF', 'AFC', 'CAF', 'FIFA'];
const confLabel = c => c === 'FIFA' ? 'Intercontinental' : CONF_NAMES[c];

function sel(id, label, options, value, data = '') {
  return `<label for="${id}">${label}</label><select id="${id}" data-iv="${id}" ${data}>${options.map(([v, t]) => `<option value="${esc(String(v))}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
}

function tableHtml(rows, caption, nameOf, extra = () => '') {
  return `<table><caption>${esc(caption)}</caption><thead><tr><th scope="col">Position</th><th scope="col">Team</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Drawn</th><th scope="col">Lost</th><th scope="col">Goals for</th><th scope="col">Goals against</th><th scope="col">Goal difference</th><th scope="col">Points</th></tr></thead><tbody>${rows.map(r => `<tr${extra(r)}><td>${r.pos}</td><th scope="row">${esc(nameOf(r.key))}</th><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.f}</td><td>${r.a}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td>${r.pts}</td></tr>`).join('')}</tbody></table>`;
}

// Everything in a stage, readable: tables for groups and leagues, ties for knockout rounds.
function stageHtml(comp, st, nameOf, me, ri) {
  const oc = ourCode(), ours = k => !onlyOurs || (k && k.startsWith(`${oc}:`));
  if (st.type === 'ko') {
    const i = ri === undefined || ri === null || !st.rounds[ri] ? st.rounds.length - 1 : ri;
    const R = st.rounds[i];
    const rsel = st.rounds.length > 1 ? sel('iv-round', 'Round', st.rounds.map((x, k) => [k, x.name]), i, `data-comp="${comp.id}" data-stage="${comp.stages.indexOf(st)}"`) : '';
    const dates = R.days.map(d => formatDate(d)).join(' and ');
    const shown = R.ties.filter(t => ours(t.h) || ours(t.a));
    if (!shown.length) return `${rsel}<h4>${esc(R.name)}, ${dates}</h4><p>No clubs of ours in this round.</p>`;
    const ties = shown.map(t => {
      const mine = me && (t.h === me || t.a === me);
      let txt;
      if (t.winner) txt = tieText(nameOf, t);
      else if (t.legs === 2 && t.l1) txt = `${nameOf(t.h)} against ${nameOf(t.a)}: first leg ${nameOf(t.a)} ${t.l1[1]}, ${nameOf(t.h)} ${t.l1[0]}; second leg to play`;
      else txt = `${nameOf(t.h)} against ${nameOf(t.a)}${t.neutral ? ', at a neutral venue' : ''}${t.legs === 2 ? ', two legs' : ''}`;
      return `<li${mine ? ' class="mine"' : ''}>${esc(txt)}${mine ? ' (our tie)' : ''}</li>`;
    }).join('');
    return `${rsel}<h4>${esc(R.name)}, ${dates}</h4><ul>${ties}</ul>`;
  }
  const out = [];
  if (st.noDraw) out.push('<p>Level matches go straight to penalties: 2 points for the shoot-out winner and 1 for the loser, both counted as drawn.</p>');
  st.groups.forEach((g, gi) => {
    const rows = stageTable(st, gi);
    const cap = st.names && st.names[gi] ? `${st.name}: ${st.names[gi]}` : st.name;
    const keep = rows.filter(r => ours(r.key));
    if (onlyOurs && !keep.length) return;
    out.push(tableHtml(keep, cap + (onlyOurs ? ', our country\'s clubs only' : ''), nameOf, r => (me && r.key === me ? ' class="mine"' : '')));
  });
  if (onlyOurs && !out.length) out.push('<p>No clubs of ours in this stage.</p>');
  const next = st.fx.filter(f => f[3] < 0);
  if (next.length) {
    const d = next[0][0];
    const day = next.filter(f => f[0] === d && (ours(f[1]) || ours(f[2])));
    if (day.length) out.push(`<h4>Next matches, ${formatDate(d)}</h4><ul>${day.slice(0, 40).map(f => `<li>${esc(nameOf(f[1]))} against ${esc(nameOf(f[2]))}</li>`).join('')}${day.length > 40 ? `<li>and ${day.length - 40} more</li>` : ''}</ul>`);
  }
  return out.join('');
}

// ---------- Continental club competitions ----------

export function continentalView(arg) {
  const world = W();
  if (!world.cont) return '<h2>Continental</h2><p>Continental football has not started.</p>';
  const comps = world.cont.comps;
  const conf = (arg && arg.conf) || (world.followed && comps.some(c => !c.done && c.entered[ckey('ENG', world.followed)]) ? comps.find(c => !c.done && c.entered[ckey('ENG', world.followed)]).conf : 'UEFA');
  const list = comps.filter(c => c.conf === conf).sort((a, b) => b.y - a.y || a.id.localeCompare(b.id));
  const me = world.followed ? ckey('ENG', world.followed) : null;
  const pick = list.find(c => c.id === (arg && arg.id)) || list.find(c => me && !c.done && c.entered[me]) || list.find(c => !c.done) || list[0];
  const confSel = sel('iv-conf', 'Confederation', confOrder.map(c => [c, confLabel(c)]), conf);
  const ocName = ourCode() === 'ENG' ? 'English' : `${CFG[ourCode()].name}'s`;
  const filterSel = sel('iv-filter', 'Show', [['all', 'All clubs'], ['ENG', `${ocName} clubs only`]], onlyOurs ? 'ENG' : 'all');
  // Where England's clubs stand in this season's European competitions.
  const status = englishStatus(world, ourCode());
  const summary = status.length ? `<h3>${ocName} clubs</h3><ul>${status.map(x => `<li${me && x.key === me ? ' class="mine"' : ''}>${esc(x.text)}</li>`).join('')}</ul>` : '';
  let body = '';
  if (!pick) body = `<p>No competitions drawn yet.</p>`;
  else {
    const nameOf = k => { const [code] = parseKey(k); return `${clubName(world, k)} (${countryName(code)})`; };
    const compSel = sel('iv-comp', 'Competition', list.map(c => [c.id, `${compName(c.key)} ${c.label}${c.done ? ', finished' : ''}`]), pick.id, `data-conf="${conf}"`);
    let status;
    if (pick.done) status = `<p>${esc(nameOf(pick.winner))} won, beating ${esc(nameOf(pick.runnerUp))} in the final.</p>`;
    else { const d = compDays(pick)[0]; status = d ? `<p>Next matches: ${formatDate(d)}.</p>` : '<p>Waiting for the draw.</p>'; }
    let mine = '';
    if (me && pick.entered[me]) {
      const fx = contFixtures(world, world.followed).filter(f => f.comp === pick.key);
      mine = `<h3>Our matches</h3><ul>${fx.map(f => `<li>${shortDate(f.d)}, ${esc(f.stage)}: ${esc(f.opp)}${f.home === null ? ', neutral venue' : f.home ? ', home' : ', away'}${f.score ? `, ${f.score[0]}–${f.score[1]}` : ''}</li>`).join('') || '<li>Waiting for the draw.</li>'}</ul>`;
    }
    const sIdx = arg && arg.stage !== undefined && pick.stages[arg.stage] ? arg.stage : pick.stages.length - 1;
    const st = pick.stages[sIdx];
    const stageSel = pick.stages.length > 1 ? sel('iv-stage', 'Stage', pick.stages.map((s, i) => [i, s.name]), sIdx, `data-comp="${pick.id}"`) : '';
    body = `${compSel}${status}${mine}${stageSel}${st ? `<h3>${esc(st.name)}</h3>${stageHtml(pick, st, nameOf, me, arg && arg.round)}` : ''}`;
  }
  // Coefficients and past winners.
  let coef = '';
  if (conf !== 'FIFA') {
    const y = world.season - 1;
    const rk = ranking(world, conf, Math.max(...Object.keys(world.cont.coef[conf] || { 0: 0 }).map(Number)));
    coef = `<h3>Country coefficients</h3><p>Five seasons of results; the ranking decides each country's places.</p><table><caption>${esc(confLabel(conf))} coefficients</caption><thead><tr><th scope="col">Rank</th><th scope="col">Country</th><th scope="col">Five seasons</th><th scope="col">Latest season</th></tr></thead><tbody>${rk.map((r, i) => `<tr${r.code === 'ENG' ? ' class="mine"' : ''}><td>${i + 1}</td><th scope="row">${esc(countryName(r.code))}</th><td>${r.v.toFixed(2)}</td><td>${seasonCoef(world, conf, r.code, Math.max(...Object.keys(world.cont.coef[conf] || { 0: 0 }).map(Number))).toFixed(2)}</td></tr>`).join('')}</tbody></table>`;
    void y; void confCountries; void coefficient;
  }
  const hist = world.cont.hist.filter(h => (pick ? h.key === pick.key : false)).slice(-12).reverse();
  const past = hist.length ? `<h3>Recent winners</h3><ul>${hist.map(h => `<li>${esc(h.label)}: ${esc(h.wname)} beat ${esc(h.rname)}</li>`).join('')}</ul>` : '';
  return `<h2>Continental</h2>${summary}${confSel}${filterSel}${body}${past}${coef}`;
}

// ---------- International ----------

export function internationalView(arg) {
  const world = W();
  if (!world.intl) return '<h2>International</h2><p>International football has not started.</p>';
  const tab = (arg && arg.tab) || 'comps';
  const tabSel = sel('iv-tab', 'Show', [['comps', 'Competitions'], ['rank', 'World ranking'], ['results', 'Recent results'], ['players', 'Our international players'], ['job', 'National team job']], tab);
  let body = '';
  if (tab === 'rank') {
    const rk = natRanking(world);
    const show = rk.slice(0, 60);
    const mod = new Set(followedNations(world));
    const extra = rk.map((r, i) => ({ ...r, i })).filter(r => r.i >= 60 && mod.has(r.code));
    body = `<table><caption>World ranking (points as in FIFA's ranking)</caption><thead><tr><th scope="col">Rank</th><th scope="col">Nation</th><th scope="col">Confederation</th><th scope="col">Points</th></tr></thead><tbody>${[...show.map((r, i) => ({ ...r, i })), ...extra].map(r => `<tr${mod.has(r.code) ? ' class="mine"' : ''}><td>${r.i + 1}</td><th scope="row">${esc(nationName(r.code))}</th><td>${esc(r.conf === 'OFC' ? 'Oceania' : (CONF_NAMES[r.conf] || r.conf))}</td><td>${r.pts.toFixed(2)}</td></tr>`).join('')}</tbody></table><p>${rk.length} nations in all. The ranking starts from FIFA's of 25 November 2026 and moves the way FIFA's does after every full international.</p>`;
  } else if (tab === 'results') {
    const rs = world.intl.recent.slice(0, 60);
    body = `<ul>${rs.map(r => `<li>${shortDate(r[0])}, ${esc(natCompName(r[1]))}: ${esc(nationName(r[2]))} ${r[4]}, ${esc(nationName(r[3]))} ${r[5]}${r[6] ? ` (${esc(nationName(r[6]))} win on penalties)` : ''}</li>`).join('') || '<li>No international matches yet.</li>'}</ul>`;
  } else if (tab === 'job') {
    body = jobHtml(world);
  } else if (tab === 'players') {
    const me = world.followed;
    const ps = Object.values(world.players).filter(p => !p.guest && (p.caps || p.intl) && (!me || p.club === me));
    const top = Object.values(world.players).filter(p => !p.guest && p.caps).sort((a, b) => b.caps - a.caps).slice(0, 20);
    const line = p => `<li>${esc(`${p.f} ${p.l}`)}, ${esc(nationName(p.nat))}: ${p.caps || 0} caps, ${p.igoals || 0} goals${p.intl ? ', away on international duty' : ''}${world.clubs[p.club] ? `, ${esc(world.clubs[p.club].name)}` : ''}</li>`;
    body = `${me ? `<h3>Our players</h3><ul>${ps.map(line).join('') || '<li>None of our players has been capped.</li>'}</ul>` : ''}<h3>Most capped players in the English game</h3><ul>${top.map(line).join('') || '<li>No caps yet.</li>'}</ul>
    <p>The national teams of England, Scotland, Wales and the Republic of Ireland pick from players in the English game. Called-up players miss club matches during international windows and tournaments, and can come back tired or injured.</p>`;
  } else {
    const comps = world.intl.comps.slice().sort((a, b) => (a.done - b.done) || a.y - b.y || a.id.localeCompare(b.id));
    const pick = comps.find(c => c.id === (arg && arg.id)) || comps.find(c => !c.done && c.stages.length) || comps[0];
    if (!pick) body = '<p>Nothing drawn yet.</p>';
    else {
      const title = c => `${natCompName(c.key)} ${c.label}${c.done ? ', finished' : ''}`;
      const compSel = sel('iv-icomp', 'Competition', comps.map(c => [c.id, title(c)]), pick.id);
      let status;
      if (pick.done) status = pick.winner ? `<p>${esc(nationName(pick.winner))} won, beating ${esc(nationName(pick.runnerUp))} in the final.</p>` : `<p>Qualified: ${esc((pick.data.qualified || []).map(nationName).join(', '))}.</p>`;
      else { const d = compDays(pick)[0]; status = d ? `<p>Next matches: ${formatDate(d)}.</p>` : ''; }
      const sIdx = arg && arg.stage !== undefined && pick.stages[arg.stage] ? arg.stage : pick.stages.length - 1;
      const st = pick.stages[sIdx];
      const stageSel = pick.stages.length > 1 ? sel('iv-istage', 'Stage', pick.stages.map((s, i) => [i, s.name]), sIdx, `data-comp="${pick.id}"`) : '';
      const ours = [...followedNations(world)].filter(c => pick.stages.some(s => s.groups ? s.groups.some(g => g.includes(c)) : s.rounds.some(R => R.ties.some(t => t.h === c || t.a === c))));
      body = `${compSel}${status}${ours.length ? `<p>Nations we follow taking part: ${esc(ours.map(nationName).join(', '))}.</p>` : ''}${stageSel}${st ? `<h3>${esc(st.name)}</h3>${stageHtml(pick, st, nationName, null, arg && arg.round)}` : ''}`;
    }
    const hist = world.intl.hist.filter(h => h.winner).slice(-12).reverse();
    if (hist.length) body += `<h3>Recent winners</h3><ul>${hist.map(h => `<li>${esc(natCompName(h.key))} ${esc(h.label)}: ${esc(nationName(h.winner))} beat ${esc(nationName(h.runnerUp))}</li>`).join('')}</ul>`;
  }
  void NATION;
  return `<h2>International</h2>${tabSel}${body}`;
}

// Change events from the selects on these screens: returns [view, arg] or null.
export function intlChange(el, current) {
  const id = el.dataset.ntpick ? 'ntpick' : el.dataset.ntypick ? 'ntypick' : el.dataset.ntyrun ? 'ntyrun' : el.dataset.iv;
  if (!id) return null;
  const v = el.value;
  if (id === 'iv-filter') { onlyOurs = v === 'ENG'; return ['continental', { ...(current || {}) }]; }
  if (id === 'iv-conf') return ['continental', { conf: v }];
  if (id === 'iv-comp') return ['continental', { conf: el.dataset.conf, id: v }];
  if (id === 'iv-stage') { const c = W().cont.comps.find(x => x.id === el.dataset.comp); return ['continental', { conf: c && c.conf, id: el.dataset.comp, stage: +v }]; }
  if (id === 'iv-round') {
    const c = W().cont && W().cont.comps.find(x => x.id === el.dataset.comp);
    if (c) return ['continental', { conf: c.conf, id: c.id, stage: +el.dataset.stage, round: +v }];
    return ['international', { tab: 'comps', id: el.dataset.comp, stage: +el.dataset.stage, round: +v }];
  }
  if (id === 'ntpick') { ntTogglePick(W(), +el.dataset.ntpick); return ['international', { tab: 'job' }]; }
  if (id === 'ntypick') { ntToggleYouthPick(W(), +el.dataset.ntypick, el.dataset.side || 'main'); return ['international', { tab: 'job' }]; }
  if (id === 'ntyrun') { ntToggleYouthRun(W(), el.dataset.ntyrun); return ['international', { tab: 'job' }]; }
  if (id === 'iv-tab') return ['international', { tab: v }];
  if (id === 'iv-icomp') return ['international', { tab: 'comps', id: v }];
  if (id === 'iv-istage') return ['international', { tab: 'comps', id: el.dataset.comp, stage: +v }];
  void current;
  return null;
}

// For the season review: continental and international winners of the past year.
export function intlReviewHtml() {
  const world = W();
  const since = world.date - 370;
  const c = world.cont ? world.cont.hist.filter(h => (h.d ?? 0) >= since) : [];
  const n = world.intl ? world.intl.hist.filter(h => h.winner && (h.d ?? 0) >= since) : [];
  if (!c.length && !n.length) return '';
  return `${c.length ? `<h3>Continental winners</h3><ul>${c.map(h => `<li>${esc(compName(h.key))} ${esc(h.label)}: ${esc(h.wname)} beat ${esc(h.rname)}</li>`).join('')}</ul>` : ''}${n.length ? `<h3>International winners</h3><ul>${n.map(h => `<li>${esc(natCompName(h.key))} ${esc(h.label)}: ${esc(nationName(h.winner))} beat ${esc(nationName(h.runnerUp))}</li>`).join('')}</ul>` : ''}`;
}

function natFixtures(world, code, youth = false) {
  const out = [];
  for (const comp of world.intl.comps) for (const st of comp.stages) {
    if (youth ? !(ourYouthComp(world, comp) && (youth === true || ourYouthComp(world, comp).id === youth)) : comp.youth) continue;
    if (st.fx) for (const f of st.fx) if (f[3] < 0 && (f[1] === code || f[2] === code)) out.push([f[0], comp.key, f[1], f[2]]);
    if (st.rounds) for (const R of st.rounds) if (!R.done) for (const t of R.ties) if (t.h === code || t.a === code) R.days.forEach((d, i) => { if (i >= R.leg) out.push([d, comp.key, i ? t.h : t.a, i ? t.a : t.h]); });
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 8);
}

// The youth sides of a national manager: the Olympic age group (always ours) and the younger sides (ours if we take
// charge). Each with its next matches and squad.
function youthHtml(world, c) {
  const sides = youthSidesOf(c);
  if (!sides.length) return '';
  const job = world.mgr.nt, noOly = NO_OLYMPICS.includes(c);
  const out = [];
  for (const side of sides) {
    const main = side.id === 'main', runs = runsSide(world, side);
    const rec = main ? job.y || {} : (job.ys && job.ys[side.id]) || {};
    const key = side.keys.find(k => k !== 'oly') || side.keys[0];
    const L = youthLimit(key);
    let h = `<h4>${esc(side.name)}</h4>`;
    if (main) h += `<p>You run the ${esc(side.name)}${noOly ? '' : ' and the Olympic team'}.${noOly ? ' Great Britain does not enter the Olympic tournament, so there is no Olympic team.' : ''}</p>`;
    else h += `<p><input type="checkbox" id="nty-run-${side.id}" data-ntyrun="${side.id}" ${runs ? 'checked' : ''}> <label for="nty-run-${side.id}">Take charge of the ${esc(side.name)} yourself</label>. ${runs ? '' : 'Your staff pick the squad and play the matches.'}</p>`;
    if (runs) {
      const fx = natFixtures(world, c, side.id);
      const chosen = new Set(youthPicks(world, c, side.id) || ourYouthSquad(world, c, key).map(p => p.id));
      const young = eligible(world, c).filter(p => p.age <= L.age);
      const over = main && !noOly && side.keys.includes('oly') ? eligible(world, c).filter(p => p.age > L.age).slice(0, 12) : [];
      const row = p => `<li><input type="checkbox" id="nty-${side.id}-${p.id}" data-ntypick="${p.id}" data-side="${side.id}" ${chosen.has(p.id) ? 'checked' : ''}> <label for="nty-${side.id}-${p.id}">${esc(`${p.f} ${p.l}`)}, ${esc(p.pos)}, rating ${p.ovr}, age ${p.age}, ${esc(world.clubs[p.club] ? world.clubs[p.club].name : '')}${p.inj ? ', injured' : ''}${p.ycaps ? `, ${p.ycaps} youth caps` : ''}</label></li>`;
      h += `<p>Record: won ${rec.w || 0}, drawn ${rec.d || 0}, lost ${rec.l || 0}.</p>
      <h5>Next ${esc(side.name)} matches</h5><ul>${fx.map(f => `<li>${shortDate(f[0])}, ${esc(natCompName(f[1]))}: ${esc(nationName(f[2]))} against ${esc(nationName(f[3]))}</li>`).join('') || '<li>None drawn yet.</li>'}</ul>
      <h5>${esc(side.name)} squad (${chosen.size} chosen; ${L.age} and under${over.length ? ', plus up to three older players for the Olympics, in a squad of 18' : ''})</h5>
      <p>${young.length} eligible players in the game are ${L.age} or under. Places you leave are filled with the best of the rest.</p>
      <ul>${young.slice(0, 40).map(row).join('') || '<li>None.</li>'}</ul>
      ${over.length ? `<h5>Older players for the Olympics</h5><ul>${over.map(row).join('')}</ul>` : ''}`;
    }
    out.push(h);
  }
  return `${out.join('\n')}<p>Youth matches are played on the match day screen. When two of your teams play on the same day, you take the senior team, then the oldest youth side, and your staff take the others.</p>`;
}

function jobHtml(world) {
  const m = world.mgr;
  if (!m) return '<p>Start a career first.</p>';
  if (m.nt) {
    const c = m.nt.code, I = world.intl;
    const picks = I.picks && I.picks[c];
    const all = eligible(world, c);
    const pool = all.slice(0, 60);
    const auto = new Set(pool.filter(p => p.ovr >= eloOvr(natElo(world, c)) - 6).slice(0, 23).map(p => p.id));
    const chosen = new Set(picks || [...auto]);
    const fx = natFixtures(world, c);
    const sq = I.squads[c];
    const obj = m.nt.obj || ntObjectiveFor(world, c);
    const st = fedStaff(world, c);
    // The pool by position: the best dozen in each part of the team, and the dual nationals who could join us.
    const GROUPS = [['GK', 'Goalkeepers', 6], ['DF', 'Defenders', 12], ['MF', 'Midfielders', 12], ['FW', 'Forwards', 10]];
    const row = p => `<li><input type="checkbox" id="ntp-${p.id}" data-ntpick="${p.id}" ${chosen.has(p.id) ? 'checked' : ''}> <label for="ntp-${p.id}">${esc(`${p.f} ${p.l}`)}, ${esc(p.pos)}, rating ${p.ovr}, age ${p.age}, ${esc(world.clubs[p.club] ? world.clubs[p.club].name : '')}${p.inj ? ', injured' : ''}${p.caps ? `, ${p.caps} caps` : ''}${dualNote(world, p, c)}</label></li>`;
    const groups = GROUPS.map(([g, name, n]) => { const ps = all.filter(p => POSITIONS[p.pos].group === g).slice(0, n); return `<h5>${name} (${all.filter(p => POSITIONS[p.pos].group === g).length} eligible)</h5><ul>${ps.map(row).join('') || '<li>None.</li>'}</ul>`; }).join('');
    const duals = all.filter(p => p.nat !== c && !pool.slice(0, 40).includes(p)).slice(0, 10);
    return `<h3>Manager of ${esc(nationName(c))}</h3>
    <p>Since ${formatDate(m.nt.since)}: won ${m.nt.w}, drawn ${m.nt.d}, lost ${m.nt.l}. Salary ${money(m.nt.salary || 0)} a week. You pick the squad for each international window and tournament, and play the matches on the match day screen.</p>
    <p>The federation want you to ${esc(obj.text)}. They are ${confWord(m.nt.conf ?? 60)} (${Math.round(m.nt.conf ?? 60)} out of 100).</p>
    ${fedHtml(world, c)}
    <h4>National team staff</h4>
    <table><caption>Staff, paid by the federation</caption><thead><tr><th scope="col">Role</th><th scope="col">Name</th><th scope="col">Rating</th><th scope="col">Wage a week</th><th scope="col">Change</th></tr></thead><tbody>${NT_ROLES.map(r => `<tr><th scope="row">${esc(ROLES[r])}</th><td>${esc(st[r].name)}</td><td>${st[r].rating}</td><td>${money(st[r].wage)}</td><td><button type="button" data-fedhire="${r}">Look for a better ${esc(ROLES[r].toLowerCase())}</button></td></tr>`).join('')}</tbody></table>
    <h4>Next matches</h4><ul>${fx.map(f => `<li>${shortDate(f[0])}, ${esc(natCompName(f[1]))}: ${esc(nationName(f[2]))} against ${esc(nationName(f[3]))}</li>`).join('') || '<li>None drawn yet.</li>'}</ul>
    ${sq ? `<p>Current squad, called up for the ${esc(sq.why)}: ${sq.pids.length} players.</p>` : ''}
    ${youthHtml(world, c)}
    <h4>Squad for the next call-up (${chosen.size} chosen, up to 26)</h4>
    <p>${all.length} players in the game are eligible for ${esc(nationName(c))}.</p>
    ${groups}
    ${duals.length ? `<h5>Dual nationals outside the main list</h5><ul>${duals.map(row).join('')}</ul>` : ''}
    <p><button type="button" data-ntresign="1">Resign from the national team</button></p>`;
  }
  const v = Object.keys((world.intl.vacant) || {}).sort((a, b) => ntRep(world, b) - ntRep(world, a));
  const leave = m.club && world.clubs[m.club] ? ` Taking a national team job means leaving ${esc(world.clubs[m.club].name)}.` : '';
  const list = v.map(c => `<li>${esc(nationName(c))}, until ${shortDate(world.intl.vacant[c])}: they want a manager rated at least ${ntRep(world, c)} (yours is ${Math.round(m.rep)}). <button type="button" data-ntapply="${c}">Apply for the ${esc(nationName(c))} job</button></li>`).join('');
  const nations = modelled(world).length;
  return `<p>National team jobs come up from time to time, usually in the summer and more often after a team misses a tournament, with any nation whose players are in the game: England, Scotland, Wales and the Republic of Ireland, and the nations of the countries in full detail (${nations} nations at the moment). A national team job is full-time: you cannot manage a club as well.${leave}</p>${list ? `<ul>${list}</ul>` : '<p>No national team jobs are open at the moment.</p>'}${(m.ntHist || []).length ? `<h4>Previous national team jobs</h4><ul>${m.ntHist.map(h => `<li>${esc(nationName(h.code))}: won ${h.w}, drawn ${h.d}, lost ${h.l}</li>`).join('')}</ul>` : ''}`;
}

function confWord(v) { return v >= 80 ? 'delighted' : v >= 65 ? 'pleased' : v >= 45 ? 'satisfied' : v >= 28 ? 'concerned' : 'very unhappy'; }

// A dual national in our pool: who else he could play for, and whether he would come.
function dualNote(world, p, code) {
  if (!p.nat2 || p.nat2 === p.nat) return '';
  const other = p.nat === code ? p.nat2 : p.nat;
  if (p.tied === code) return `, also eligible for ${nationName(other)} but tied to us`;
  if (p.tied) return `, has played for ${nationName(p.tied)} but can still switch${wouldPlayFor(world, p, code) ? '' : ' (he is not keen)'}`;
  return `, also eligible for ${nationName(other)}${wouldPlayFor(world, p, code) ? ', would play for us' : `, would rather play for ${nationName(other)}`}`;
}

// The federation: money and facilities, and building work.
function fedHtml(world, code) {
  const f = fedOf(world, code);
  const rows = Object.entries(FED_KINDS).map(([k, name]) => {
    const busy = f.projects.find(p => p.kind === k);
    const act = busy ? `Being improved, ready ${shortDate(busy.done)}` : f[k] >= 20 ? 'As good as it can be' : `<button type="button" data-fedbuild="${k}">Improve for ${money(fedCost(f, k))}</button>`;
    return `<tr><th scope="row">${esc(name)}</th><td>${f[k]} out of 20</td><td>${act}</td></tr>`;
  }).join('');
  const log = f.log.slice(0, 5).map(x => `<li>${shortDate(x.d)}: ${money(x.amount)} for ${esc(x.why)}</li>`).join('');
  return `<h4>The federation</h4>
  <p>Funds ${money(f.bal)}. The federation gets a yearly grant set by the nation's standing, and prize money for qualifying and for doing well at tournaments. The training centre is where your players train while they are with you, and makes the team a little stronger; the national academy helps clubs in the country produce better homegrown players.</p>
  <table><caption>Federation facilities</caption><thead><tr><th scope="col">Facility</th><th scope="col">Level</th><th scope="col">Work</th></tr></thead><tbody>${rows}</tbody></table>
  ${log ? `<h4>Recent income</h4><ul>${log}</ul>` : ''}`;
}

// Home for a national team manager.
export function ntHomeView(today) {
  const world = W(), m = world.mgr, c = m.nt.code;
  const rk = natRanking(world), pos = rk.findIndex(r => r.code === c) + 1;
  const nd = nextNtDay(world), nm = nd !== null ? ntUserMatch(world, nd) : null;
  const f = fedOf(world, c), sq = world.intl.squads[c];
  const offers = (world.mgrOffers || []).filter(o => !o.renewal).length;
  const last = world.intl.recent.find(r => (r[2] === c || r[3] === c) && !YOUTH_KEYS.has(r[1]));
  return `<h2>Manager of ${esc(nationName(c))}</h2>
  <p>Today is ${formatDate(world.date)}. Won ${m.nt.w}, drawn ${m.nt.d}, lost ${m.nt.l}. ${pos ? `${esc(nationName(c))} are ranked ${nth(pos)} in the world, with ${rk[pos - 1].pts.toFixed(2)} ranking points.` : ''} Reputation ${Math.round(m.rep)}.</p>
  ${last ? `<p>Last match: ${esc(natCompName(last[1]))}, ${esc(nationName(last[2]))} ${last[4]}, ${esc(nationName(last[3]))} ${last[5]}, ${shortDate(last[0])}.</p>` : ''}
  <p>${nm ? `Next match: ${esc(nm.label)}, ${esc(nationName(nm.h))} against ${esc(nationName(nm.a))}, ${formatDate(nd)}.` : 'No match arranged yet.'}</p>
  <p>The federation want you to ${esc((m.nt.obj || ntObjectiveFor(world, c)).text)}; they are ${confWord(m.nt.conf ?? 60)}.</p>
  <p>${sq ? `${sq.pids.length} players are with the squad (${esc(sq.why)}).` : 'No players are with the squad.'} Federation funds ${money(f.bal)}.</p>
  ${offers ? `<p>You have ${offers} club job ${offers === 1 ? 'offer' : 'offers'} on the Career page (taking one means leaving the national team).</p>` : ''}
  <div class="actions">${today ? `<button type="button" data-nav="matchday">Go to match day: ${esc(nationName(today.hc))} against ${esc(nationName(today.ac))}</button>` : `
    <button type="button" data-act="next-match">Play to our next match</button>
    <button type="button" data-act="next-day">Play one day</button>
    <button type="button" data-act="next-week">Wait a week</button>`}
    <button type="button" data-nav="international">Squad and federation</button>
  </div>
  ${digestHtml(world, { esc, shortDate, nationName, latest: 6, ours: 'Your team' })}`;
}

// Buttons on the national team job screen: returns a message, or null.
export function intlClick(b) {
  const world = W(), d = b.dataset;
  if (d.fedbuild && world.mgr && world.mgr.nt) return fedBuild(world, world.mgr.nt.code, d.fedbuild);
  if (d.fedhire && world.mgr && world.mgr.nt) return fedHire(world, world.mgr.nt.code, d.fedhire);
  if (d.ntapply) return ntApply(world, d.ntapply);
  if (d.ntresign) return ntResign(world);
  return null;
}
