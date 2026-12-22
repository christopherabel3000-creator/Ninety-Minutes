// Screens for the cups and for the other countries.
import { COUNTRY, formatDate, shortDate, seasonLabel } from './world.js';
import { CFG, liteTable, isSeriesDiv, liteRules, liteName, liteKOText, overallDiv, salaryBudget, annualDiv, averages } from './lite.js';
import { tieText, tieLeg } from './ko.js';
import { roundRule, ENGLISH_CUPS } from './cups.js';
import { loadNames, exportNames, renameLeague, renameGroup, renameCup, renameClub, renameLiteClub, renameComp, resetNames, countryNames, COMPETITIONS } from './names.js';
import { COMP_NAMES, compName } from './continental.js';
import { NAT_COMP_NAMES } from './national.js';

let X = null;
export function initWorldUI(ctx) { X = ctx; }
const W = () => X.world();
const esc = s => X.esc(s);

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ---------- Country choice on the tables screen ----------

export function countrySelect(code) {
  const world = W();
  const opts = [[COUNTRY.code, `${COUNTRY.name} (your league, full detail)`], ...Object.keys((world.lite && world.lite.c) || {}).map(k => [k, CFG[k].name]).sort((a, b) => a[1].localeCompare(b[1]))];
  return `<label for="country-select">Country</label><select id="country-select">${opts.map(([k, n]) => `<option value="${k}" ${k === code ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
}

const lbtn = (L, id) => `<button type="button" class="link" data-lclub="${L.code}-${id}">${esc(liteName(L, id))}</button>`;

export function liteTablesView(code, i) {
  const world = W(), L = world.lite.c[code], C = CFG[code];
  const annualTiers = C.tiers.map((tr, t) => tr.apcl ? t : -1).filter(t => t >= 0);
  let div;
  if (C.mls && (i === -1 || i === undefined)) div = overallDiv(L);
  else if (i <= -10) div = annualDiv(L, -10 - i);
  else div = L.divs[i || 0] || L.divs[0];
  const opts = (C.mls ? [[-1, `${C.tiers[0].name}, all clubs`]] : [])
    .concat(annualTiers.map(t => [-10 - t, `${C.tiers[t].name}, overall table${C.tiers.length > 1 ? `, level ${t + 1}` : ''}`]))
    .concat(L.divs.map((d, k) => [k, `${d.name}${C.tiers.length > 1 ? `, level ${d.t + 1}` : ''}`]));
  const isSel = k => k === -1 ? div.g === -1 : k <= -10 ? (div.annual && div.t === -10 - k) : L.divs[k] === div;
  const sel = `<label for="ldiv-select">Table</label><select id="ldiv-select" data-country="${code}">${opts.map(([k, n]) => `<option value="${k}" ${isSel(k) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const series = isSeriesDiv(L, div);
  const rows = liteTable(L, div, series);
  const tableHtml = `<table>
    <caption>${esc(div.name)} ${series ? 'Division Series standings (the ten games against division rivals only)' : 'table'}, ${esc(L.label)}</caption>
    <thead><tr><th scope="col">Pos</th><th scope="col">Club</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Drawn</th><th scope="col">Lost</th><th scope="col">For</th><th scope="col">Against</th><th scope="col">GD</th><th scope="col">Points</th><th scope="col">Status</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td>${r.pos}</td><th scope="row">${lbtn(L, r.id)}</th><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.f}</td><td>${r.a}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td>${r.pts}</td><td>${r.zone}</td></tr>`).join('')}</tbody>
  </table>`;
  const inDiv = new Set(div.clubs);
  const allFx = L.divs.filter(d => d.t === div.t).flatMap(d => d.fx).filter(f => inDiv.has(f[1]) || inDiv.has(f[2])).sort((p, q) => p[0] - q[0]);
  const played = allFx.filter(f => f[3] >= 0);
  let latest = '';
  if (played.length) {
    const day = played[played.length - 1][0];
    latest = `<h3>Latest results, ${formatDate(day)}</h3><ul>${played.filter(f => f[0] === day).map(f => `<li>${esc(liteName(L, f[1]))} ${f[3]}, ${esc(liteName(L, f[2]))} ${f[4]}</li>`).join('')}</ul>`;
  } else if (allFx.length) latest = `<p>The season starts on ${formatDate(allFx[0][0])}.</p>`;
  const kos = L.ko.filter(K => K.t === div.t && (!K.key.startsWith('out') || K.key === `out${div.t}-${div.g}`) && (!C.mls || div.g === -1) && (K.kind !== 'apcl' || div.annual || K.phase === div.phase));
  let avgHtml = '';
  if (div.annual && C.tiers[div.t].apcl.rel) {
    const av = averages(L, div.t), low = av.slice(-5).reverse();
    avgHtml = `<h3>Lowest points averages (${C.tiers[div.t].apcl.rel.years} seasons)</h3><ul>${low.map(x => `<li>${esc(liteName(L, x.id))}: ${x.avg.toFixed(3)} (${x.pts} points from ${x.games} games)</li>`).join('')}</ul>`;
  }
  const koHtml = kos.map(K => {
    let h = `<h3>${esc(K.label)}</h3>`;
    if (K.log.length) h += `<ul>${K.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
    if (!K.done && K.rounds[K.r]) {
      const R = K.rounds[K.r];
      h += `<p>${esc(R.name)}${R.days.length > 1 ? `, ${K.leg ? 'next match' : 'first match'}` : ''} on ${formatDate(R.days[K.leg] ?? R.days[0])}:</p><ul>${R.ties.filter(t => !t.winner).map(t => `<li>${esc(liteName(L, t.h))} against ${esc(liteName(L, t.a))}</li>`).join('')}</ul>`;
    } else if (!K.done && K.wait) h += '<p>The final is played when the division above has finished.</p>';
    return h;
  }).join('');
  const cup = L.cups[0];
  const cupHtml = cup ? `<h3>${esc(cup.name)}</h3><p>${cup.done ? `Won by ${esc(liteName(L, cup.winner))}, beating ${esc(liteName(L, cup.runnerUp))} in the final.` : `${esc(cup.rounds[cup.r].name)} on ${formatDate(cup.rounds[cup.r].days[cup.leg])}.`} <button type="button" data-cups="${code}-0">See the ${esc(cup.name)}</button></p>` : '';
  const hist = L.history.length ? `<h3>Past champions</h3><ul>${L.history.slice().reverse().slice(0, 10).map(h => `<li>${esc(h.s)}: ${lbtn(L, h.champ)}${h.cup ? `; cup: ${lbtn(L, h.cup)}` : ''}</li>`).join('')}</ul>` : '';
  return `<h2>Tables</h2>${countrySelect(code)}${sel}
  <p>${esc(C.name)} is simulated at results level: real league rules, but matches are played from each club's overall strength rather than full squads.</p>
  ${tableHtml}${liteRules(L, div)}${avgHtml}${rosterRules(L)}${koHtml}${latest}${cupHtml}${hist}`;
}

export function liteClubView(arg) {
  const world = W();
  const [code, sid] = arg.split('-'), id = +sid;
  const L = world.lite.c[code], c = L.clubs[id], C = CFG[code];
  let div = L.divs.find(d => d.st[id]);
  let where = 'in the feeder leagues, below the modelled levels';
  if (div && C.mls) div = overallDiv(L);
  if (div) {
    const r = liteTable(L, div).find(x => x.id === id);
    where = `in ${esc(div.name)} (level ${div.t + 1}): ${ordinal(r.pos)} of ${div.clubs.length}, ${r.pts} points from ${r.p} ${r.p === 1 ? 'game' : 'games'}`;
  }
  return `<h2>${esc(c.name)}</h2>
  <p>${esc(c.dtown || c.town)}, ${esc(C.name)}. Currently ${where}.</p>
  ${clubRenameField(code, id, c)}
  <p>Playing strength ${Math.round(c.str)} (on the same scale as squad ratings at home). ${C.mls ? 'Cup play-off wins' : 'League titles'}: ${c.hon[0]}.${C.cups && C.cups.length ? ` Cup wins: ${c.hon[1]}.` : ''}${c.chon && c.chon.length ? ` Continental titles: ${c.chon.map(([l, k]) => `${compName(k)} ${l}`).join(', ')}.` : ''}</p>
  ${C.roster ? `<p>Designated Players: ${c.dp.length} of ${C.roster.dpMax}. U22 Initiative players: ${c.u22} of ${C.roster.u22Max}. Salary budget this season: ${money(salaryBudget(C, L.season))}.</p>` : ''}
  <h3>History</h3>
  ${c.hist.length ? `<table><caption>Season by season</caption><thead><tr><th scope="col">Season</th><th scope="col">Division</th><th scope="col">Finish</th><th scope="col">Points</th><th scope="col">Outcome</th></tr></thead>
  <tbody>${c.hist.slice().reverse().map(h => `<tr><th scope="row">${esc(h.s)}</th><td>${esc(h.div)}</td><td>${h.pos ? `${ordinal(h.pos)} of ${h.n}` : ''}</td><td>${h.pos ? h.pts : ''}</td><td>${esc(h.note)}</td></tr>`).join('')}</tbody></table>` : '<p>No completed seasons yet.</p>'}
  <p><button type="button" data-ltables="${code}">Back to the ${esc(C.name)} tables</button></p>`;
}

function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

// The salary and roster rules of a capped league, as they apply this season.
function rosterRules(L) {
  const C = CFG[L.code], r = C.roster;
  if (!r) return '';
  const y = L.season;
  const pick = (o) => o[y] ?? o[Math.max(...Object.keys(o).map(Number).filter(k => k <= y))];
  return `<h3>Salary and roster rules</h3>
  <ul>
  <li>Rosters of up to ${r.size} players: ${r.senior} senior players count against the salary budget, the other ${r.supplemental} are supplemental (young, homegrown and minimum-salary players) outside it.</li>
  <li>Salary budget: ${money(salaryBudget(C, y))} per club this season. No single player can count for more than ${money(pick(r.maxCharge))}; the senior minimum salary is ${money(pick(r.seniorMin))}.</li>
  <li>Up to ${r.dpMax} Designated Players, whose pay and transfer fees can go beyond the budget, and up to ${r.u22Max} U22 Initiative players at a reduced budget charge. Allocation money lets clubs pay some players above the maximum charge.</li>
  <li>Because every club works to the same budget, the gaps between clubs are small. Here the differences come mainly from each club's Designated and U22 players.</li>
  </ul>`;
}

// ---------- Cups ----------

function allCups() {
  const world = W(), out = [];
  (world.cups || []).forEach((cup, i) => out.push({ key: `ENG-${i}`, cup, name: `${cup.name} (${COUNTRY.name})`, nm: id => world.clubs[id] ? world.clubs[id].name : 'Unknown', full: true }));
  for (const [code, L] of Object.entries((world.lite && world.lite.c) || {})) L.cups.forEach((cup, i) => out.push({ key: `${code}-${i}`, cup, name: `${cup.name} (${CFG[code].name})`, nm: id => liteName(L, id) }));
  return out;
}

export function cupsView(arg) {
  const world = W();
  const cups = allCups();
  if (!cups.length) return `<h2>Cups</h2><p>The cups start with the new season.</p>`;
  let key = arg && arg.key, ri = arg && arg.r;
  if (typeof arg === 'string') key = arg;
  const pick = cups.find(c => c.key === key) || cups[0];
  const cup = pick.cup;
  if (ri === undefined || ri === null || !cup.rounds[ri] || !cup.rounds[ri].ties.length) ri = cup.done ? cup.rounds.length - 1 : cup.r;
  const R = cup.rounds[ri];
  const me = world.followed;
  const sel = `<label for="cup-select">Competition</label><select id="cup-select">${cups.map(c => `<option value="${c.key}" ${c === pick ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
  <label for="cupround-select">Round</label><select id="cupround-select" data-cup="${pick.key}">${cup.rounds.map((x, k) => `<option value="${k}" ${k === ri ? 'selected' : ''} ${x.ties.length ? '' : 'disabled'}>${esc(x.name)}${x.ties.length ? '' : ' (not drawn yet)'}</option>`).join('')}</select>`;
  let status;
  if (cup.done) status = `<p>${esc(pick.nm(cup.winner))} won the ${esc(cup.name)}, beating ${esc(pick.nm(cup.runnerUp))} in the final.</p>`;
  else status = `<p>Next: ${esc(cup.rounds[cup.r].name)} on ${formatDate(cup.rounds[cup.r].days[cup.leg])}.</p>`;
  let mine = '';
  if (pick.full && me) {
    const lines = cup.rounds.flatMap(x => x.ties.filter(t => t.h === me || t.a === me).map(t => ({ x, t })));
    if (lines.length) mine = `<h3>Our ties</h3><ul>${lines.map(({ x, t }) => `<li>${esc(x.name)}: ${t.winner ? esc(tieText(pick.nm, t)) : `${esc(pick.nm(t.h))} against ${esc(pick.nm(t.a))}, ${shortDate(x.days[0])}`}</li>`).join('')}</ul>`;
    else if (cup.rounds.some(x => x.enter.includes(me))) mine = `<p>We enter in the ${esc(cup.rounds.find(x => x.enter.includes(me)).name.toLowerCase())}.</p>`;
  }
  const rule = pick.full ? roundRule(cup, ri) : {};
  const dates = R.days.map(d => formatDate(d)).join(R.days.length === 2 && !rule.replay ? ' and ' : '; replays ');
  const ties = R.ties.map(t => {
    const mineT = me && pick.full && (t.h === me || t.a === me);
    let txt;
    if (t.winner) txt = tieText(pick.nm, t);
    else if (t.legs === 2 && t.l1) txt = `${pick.nm(t.h)} against ${pick.nm(t.a)}: first leg ${pick.nm(t.a)} ${t.l1[1]}, ${pick.nm(t.h)} ${t.l1[0]}; second leg to play`;
    else if (t.replay) txt = `${pick.nm(t.h)} ${t.l2[0]}, ${pick.nm(t.a)} ${t.l2[1]}; replay to play at ${pick.nm(t.a)}`;
    else txt = `${pick.nm(t.h)} against ${pick.nm(t.a)}${t.neutral ? ', at the national stadium' : ''}${t.legs === 2 ? ', two legs' : ''}`;
    return `<li${mineT ? ' class="mine"' : ''}>${esc(txt)}${mineT ? ' (our tie)' : ''}</li>`;
  }).join('');
  void tieLeg;
  return `<h2>Cups</h2>${sel}${status}${mine}
  <h3>${esc(R.name)}, ${dates}</h3>
  <p>${R.ties.length} ${R.ties.length === 1 ? 'tie' : 'ties'}${R.bye ? `; ${esc(pick.nm(R.bye))} had a bye` : ''}.</p>
  <ul>${ties}</ul>
  ${pick.full ? cupRules(cup) : ''}`;
}

function cupRules(cup) {
  const txt = {
    cup: 'Clubs from the National Conference and the feeder leagues start in the fourth qualifying round, where drawn ties are replayed. The Third and Fourth Divisions join in the first round, and the top two divisions in the third round. From the first round, level ties go to extra time and penalties. The semi-finals and final are at the national stadium. Gate receipts are shared between the two clubs.',
    lc: 'The 92 clubs of the top four divisions. The first two rounds are drawn in northern and southern sections. Most Premier Division clubs join in the second round; the top eight from last season, standing in for the clubs in European competition, join in the third. Level ties go straight to penalties until the final. The semi-finals are over two legs, and the final is at the national stadium.',
    trophy: 'For the National Conference and the feeder leagues. Conference clubs join in the third round. Level ties go straight to penalties until the final at the national stadium.',
  };
  return `<p>${txt[cup.key] || ''}</p>`;
}

// ---------- Around the world (season review) ----------

export function worldReview() {
  const world = W();
  if (!world.lite) return '';
  const parts = [];
  for (const [code, L] of Object.entries(world.lite.c)) {
    if (!L.review) continue;
    const r = L.review, top = r.divisions.find(d => d.t === 0);
    const mls = L.ko.length && CFG[code].mls;
    const champ = (L.history[L.history.length - 1] || {}).champ || top.champion;
    parts.push(`<li>${esc(CFG[code].name)}, ${esc(r.label)}: ${L.ko.some(K => K.kind === 'mls') ? 'play-off winners' : 'champions'} ${lbtn(L, champ)}${r.cup ? `; ${esc(r.cup.name)} won by ${lbtn(L, r.cup.winner)}` : ''}.</li>`);
    void mls;
  }
  return parts.length ? `<h3>Around the world</h3><ul>${parts.join('')}</ul>` : '';
}

export function cupsReview() {
  const r = W().review;
  if (!r || !r.cups || !r.cups.length) return '';
  return `<h3>Cups</h3><ul>${r.cups.map(c => `<li>${esc(c.name)}: ${X.clubButton(c.winner)} beat ${X.clubButton(c.runnerUp)} in the final. ${esc(c.final.replace(/^Final: /, ''))}</li>`).join('')}</ul>`;
}

export function seasonsLabel(y) { return seasonLabel(y); }

// ---------- Names ----------


export function namesView(arg) {
  const world = W();
  const code = (arg && arg.c) || COUNTRY.code;
  const C = code === COUNTRY.code ? null : CFG[code];
  const sel = `<label for="names-country">Country</label><select id="names-country">${countryNames().map(([k, n]) => `<option value="${k}" ${k === code ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const field = (kind, key, label, value) => `<p><label for="nm-${kind}-${key}">${esc(label)}</label> <input type="text" id="nm-${kind}-${key}" data-rename="${kind}" data-code="${code}" data-key="${key}" value="${esc(value)}"></p>`;
  let fields = '';
  const tiers = C ? C.tiers : COUNTRY.tiers;
  tiers.forEach((t, i) => {
    fields += field('league', i + 1, `Level ${i + 1}`, t.name);
    (t.groups || []).forEach((g, k) => { fields += field('group', `${i + 1}.${k + 1}`, `Level ${i + 1}, group ${k + 1}`, g.name); });
  });
  const cups = C ? (C.cups || []).map((c, i) => [i === 0 ? 'cup' : `cup${i + 1}`, c.name]) : ENGLISH_CUPS.map(c => [c.key, c.name]);
  cups.forEach(([k, n], i) => { fields += field('cup', k, `Cup ${i + 1}`, n); });
  const compFields = COMPETITIONS.map(([k, def, kind]) => `<p><label for="nm-comp-${k}">${esc(def)} (${kind === 'club' ? 'club competition' : 'national teams'})</label> <input type="text" id="nm-comp-${k}" data-rename="comp" data-key="${k}" value="${esc(COMP_NAMES[k] || NAT_COMP_NAMES[k])}"></p>`).join('');
  return `<h2>Names</h2>
  <p>The game uses made-up league, cup and club names. You can rename any of them: leagues and cups here, clubs from their own pages, or everything at once by loading a names list. Clearing a box goes back to the game's own name.</p>
  <h3>Load a names list</h3>
  <p>Paste a list, or choose a text file. Club lines rename the clubs at each level from the strongest down, so a list fits best at the start of a career.</p>
  <p><label for="names-in">Names list</label><br><textarea id="names-in" rows="6" cols="60"></textarea></p>
  <p><label for="names-file">Or choose a file</label> <input type="file" id="names-file" accept=".txt,text/plain"></p>
  <p><button type="button" data-names="load">Load the list</button></p>
  <h3>Leagues and cups</h3>
  ${sel}
  ${fields}
  <h3>Continental and international competitions</h3>
  ${compFields}
  <h3>Your names list</h3>
  <p>Every league, group, cup and club as they are now, in the same format, to keep, share or move to another device.</p>
  <p><label for="names-out">Your list</label><br><textarea id="names-out" rows="6" cols="60" readonly>${esc(exportNames(world))}</textarea></p>
  <p><button type="button" data-names="copy">Copy the list</button> <button type="button" data-names="download">Download the list</button> <button type="button" data-names="reset">Go back to the game's own names</button></p>`;
}

// Returns a message to announce, or null.
export async function namesClick(b) {
  const world = W(), act = b.dataset.names;
  if (act === 'load') {
    let text = document.getElementById('names-in').value;
    const f = document.getElementById('names-file').files[0];
    if (!text.trim() && f) text = await f.text();
    if (!text.trim()) return 'Paste a list or choose a file first.';
    const r = loadNames(world, text);
    return `Loaded: ${r.leagues} league names, ${r.groups} group names, ${r.cups} cup names, ${r.comps} competition names and ${r.clubs} club names.${r.bad.length ? ` ${r.bad.length} lines were not understood.` : ''}`;
  }
  if (act === 'copy') {
    try { await navigator.clipboard.writeText(exportNames(world)); return 'List copied.'; } catch { return 'Copying is not allowed here; select the text in the box instead.'; }
  }
  if (act === 'download') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportNames(world)], { type: 'text/plain' }));
    a.download = 'ninety-minutes-names.txt';
    a.click();
    return 'List downloaded.';
  }
  if (act === 'reset') {
    if (b.dataset.sure !== 'yes') { b.dataset.sure = 'yes'; b.textContent = 'Press again to go back to the game\'s own names'; return 'Press the button again to confirm.'; }
    resetNames(world);
    return 'All names are back to the game\'s own.';
  }
  return null;
}

export function namesChange(el) {
  const world = W(), d = el.dataset;
  if (!d.rename) return false;
  if (d.rename === 'league') renameLeague(world, d.code, +d.key, el.value);
  if (d.rename === 'group') renameGroup(world, d.code, d.key, el.value);
  if (d.rename === 'cup') renameCup(world, d.code, d.key, el.value);
  if (d.rename === 'comp') renameComp(world, d.key, el.value);
  if (d.rename === 'club') {
    if (d.code === COUNTRY.code) renameClub(world.clubs[+d.key], el.value);
    else renameLiteClub(world, world.lite.c[d.code].clubs[+d.key], el.value);
  }
  return true;
}

export function clubRenameField(code, id, c) {
  return `<p><label for="nm-club-${id}">Rename this club</label> <input type="text" id="nm-club-${id}" data-rename="club" data-code="${code}" data-key="${id}" value="${esc(c.name)}"> (clear the box to go back to its original name)</p>`;
}
