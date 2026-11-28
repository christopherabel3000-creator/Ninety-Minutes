// Other countries, simulated at results level: every league, play-off and cup tie is played with real
// rules, but clubs are a single playing strength rather than full squads. Your own country is in full detail.
import { rand, normal, shuffle, poisson } from './rng.js';
import { COUNTRIES } from './data/countries.js';
import { allocate } from './geo.js';
import { dayNumber, seasonLabel } from './world.js';
import { tieLeg, applyLeg, tieText, roundNames } from './ko.js';

export const CFG = Object.fromEntries(COUNTRIES.map(c => [c.code, c]));
const D = 0, H = 1, A = 2, HG = 3, AG = 4;
const wd = day => new Date(day * 86400000).getUTCDay();
const onOrAfter = (day, w) => { while (wd(day) !== w) day++; return day; };
const dn = (y, md) => dayNumber(y, md[0], md[1]);

// ---------- Creating the clubs ----------

export function createLite(world) {
  world.lite = world.lite || { nextId: 100000, c: {} };
  for (const C of COUNTRIES) {
    if (world.lite.c[C.code]) continue;
    const L = genCountry(world, C);
    world.lite.c[C.code] = L;
    const y = seasonFor(C, world.date);
    newSeason(world, L, y);
    liteStep(world, L, world.date);
  }
}

function genCountry(world, C) {
  const needed = C.tiers.reduce((s, t) => s + t.size * (t.groups ? t.groups.length : 1), 0) + (C.feeder ? C.feeder.size : 0);
  // Places get clubs by size; big cities get more than one.
  const copies = [];
  C.towns.forEach(t => { for (let k = 0; k < t.w; k++) copies.push({ town: t, k }); });
  while (copies.length < needed) {
    const t = C.towns[Math.floor(Math.pow(rand(), 1.6) * C.towns.length)];
    copies.push({ town: t, k: copies.filter(c => c.town === t).length });
  }
  shuffle(copies);
  copies.sort((x, y) => x.k - y.k);
  copies.length = needed;
  const blocked = new Set(C.blocked.toLowerCase().split('|'));
  const used = new Set();
  const L = { code: C.code, clubs: {}, divs: [], ko: [], cups: [], history: [], review: null };
  for (const { town, k } of copies) {
    let name = null;
    for (const pat of shuffle(C.suffix.slice())) {
      const n = pat.replace('{T}', town.name);
      if (!used.has(n) && !blocked.has(n.toLowerCase())) { name = n; break; }
    }
    if (!name) name = `${town.name} ${used.size}`;
    used.add(name);
    const id = world.lite.nextId++;
    const size = Math.max(5, Math.min(100, Math.round(14 + town.w * (k === 0 ? 10 : 4) + rand() * 34 - k * 6)));
    L.clubs[id] = { id, name, town: town.name, lat: town.lat + normal() * 0.02, lon: town.lon + normal() * 0.03, size, str: 0, t: -1, g: 0, hist: [], hon: [0, 0] };
  }
  const list = Object.values(L.clubs).sort((a, b) => (b.size + normal() * 8) - (a.size + normal() * 8));
  let i = 0;
  C.tiers.forEach((tier, t) => {
    const n = tier.size * (tier.groups ? tier.groups.length : 1);
    list.slice(i, i + n).forEach((c, j) => {
      c.t = t;
      c.str = tier.quality + tier.spread * (1 - 2 * j / Math.max(1, n - 1)) + normal() * 1.2;
    });
    i += n;
  });
  list.slice(i).forEach(c => { c.t = C.tiers.length; c.str = C.feeder.quality + normal() * 2; });
  return L;
}

// ---------- Calendars ----------

function calendar(C, y) {
  if (C.mls) {
    if (y <= 2026) return { start: dayNumber(2027, 2, 20), end: dayNumber(2027, 5, 22), sprint: true, label: '2027 sprint season' };
    return { start: onOrAfter(dayNumber(y, 7, 17), 6), end: dayNumber(y + 1, 5, 8), breaks: [[12, 13, 2, 5]], label: seasonLabel(y) };
  }
  return { start: onOrAfter(dn(y, C.start), 6), end: dn(y + 1, C.end), breaks: C.breaks || [], label: seasonLabel(y) };
}

// The season a country is playing (or about to play) on a given day: the one whose window,
// from shortly after the previous season ends to shortly after its own end, contains the day.
function seasonFor(C, day) {
  const year = new Date(day * 86400000).getUTCFullYear();
  for (let y = year + 1; y >= year - 2; y--) {
    if (C.mls && y < 2026) break;
    const prevEnd = C.mls && y === 2026 ? -Infinity : calendar(C, y - 1).end;
    if (day > prevEnd + 20 && day <= calendar(C, y).end + 20) return y;
  }
  return C.mls ? Math.max(2026, year) : year;
}

function inBreak(cal, day) {
  const d = new Date(day * 86400000), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
  return (cal.breaks || []).some(([m1, d1, m2, d2]) => {
    const v = m * 100 + dd, a = m1 * 100 + d1, b = m2 * 100 + d2;
    return a <= b ? v >= a && v <= b : v >= a || v <= b;
  });
}

function dates(cal, start, end, n) {
  const sats = [], mids = [];
  for (let d = start; d <= end; d++) {
    if (inBreak(cal, d)) continue;
    if (wd(d) === 6) sats.push(d);
    else if (wd(d) === 3 && d > start + 14 && d < end - 14) mids.push(d);
  }
  let out;
  if (sats.length >= n) {
    out = [];
    for (let i = 0; i < n; i++) out.push(sats[Math.round(i * (sats.length - 1) / Math.max(1, n - 1))]);
  } else {
    const extra = n - sats.length, mid = [];
    for (let i = 0; i < extra && mids.length; i++) mid.push(mids[Math.round((i + 0.5) * mids.length / extra) % mids.length]);
    out = [...new Set([...sats, ...mid])].sort((a, b) => a - b);
    while (out.length < n) out.push(out[out.length - 1] + 3);
  }
  return out.sort((a, b) => a - b);
}

function doubleRR(ids) {
  const t = shuffle(ids.slice());
  if (t.length % 2) t.push(null);
  const n = t.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const g = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i], b = t[n - 1 - i];
      if (a === null || b === null) continue;
      g.push((i === 0 ? r % 2 === 1 : (r + i) % 2 === 1) ? [b, a] : [a, b]);
    }
    rounds.push(g);
    t.splice(1, 0, t.pop());
  }
  return shuffle(rounds).concat(shuffle(rounds.map(g => g.map(([h, a]) => [a, h]))));
}

function rrRounds(ids, rr) {
  const half = ids.length % 2 ? ids.length : ids.length - 1;
  let out = [];
  for (let k = 0; k < Math.floor(rr / 2); k++) out = out.concat(doubleRR(ids));
  if (rr % 2) out = out.concat(doubleRR(ids).slice(0, half));
  return out;
}

// ---------- A new season ----------

function newSeason(world, L, y) {
  const C = CFG[L.code], cal = calendar(C, y);
  L.season = y; L.label = cal.label; L.sprint = !!cal.sprint;
  L.divs = []; L.ko = []; L.made = {}; L.tdone = C.tiers.map(() => null); L.over = false;
  const clubs = Object.values(L.clubs);
  C.tiers.forEach((tier, t) => {
    const mine = clubs.filter(c => c.t === t);
    const groups = tier.groups || [{ name: tier.name }];
    if (tier.groups && !(tier.closed && mine.every(c => c.gset))) {
      const cap = groups.map(() => tier.size);
      const map = allocate(mine, groups, cap, cap, cap);
      mine.forEach(c => { c.g = map.get(c.id); c.gset = true; });
    } else if (!tier.groups) mine.forEach(c => { c.g = 0; });
    const end = tier.end ? dn(y + 1, tier.end) : cal.end;
    groups.forEach((gr, g) => {
      const ids = mine.filter(c => c.g === g).map(c => c.id);
      const st = {};
      ids.forEach(id => { st[id] = [0, 0, 0, 0, 0, 0, 0]; });
      L.divs.push({ t, g, name: tier.groups ? `${tier.name}, ${gr.name}` : tier.name, clubs: ids, fx: [], st, ptr: 0, split: null });
    });
    const divs = L.divs.filter(d => d.t === t);
    if (C.mls) {
      // Conference games home and away (one round in the sprint season), plus six against the other conference.
      const rr = divs.map(d => rrRounds(d.clubs, cal.sprint ? 1 : 2));
      const nr = Math.max(...rr.map(r => r.length));
      const rounds = Array.from({ length: nr }, (_, i) => rr.flatMap(r => r[i] || []));
      if (!cal.sprint) {
        const E = shuffle(divs[0].clubs.slice()), W = shuffle(divs[1].clubs.slice());
        const off = Math.floor(rand() * E.length);
        const cross = [];
        for (let k = 0; k < 6; k++) cross.push(E.map((e, i) => (k % 2 ? [W[(i + k + off) % W.length], e] : [e, W[(i + k + off) % W.length]])));
        rounds.push(...cross);
        shuffle(rounds);
      }
      const ds = dates(cal, cal.start, cal.end, rounds.length);
      rounds.forEach((g, r) => g.forEach(([h, a]) => divs[0].fx.push([ds[r], h, a, -1, -1])));
    } else {
      for (const d of divs) {
        const rounds = rrRounds(d.clubs, tier.rr || 2);
        const splitRounds = tier.split ? tier.size / 2 - 1 : 0;
        const ds = dates(cal, cal.start, end - splitRounds * 7, rounds.length);
        rounds.forEach((g, r) => g.forEach(([h, a]) => d.fx.push([ds[r], h, a, -1, -1])));
      }
    }
    divs.forEach(d => d.fx.sort((p, q) => p[D] - q[D]));
  });
  L.cups = (C.cups || []).map(cu => makeCup(L, C, cu, cal, y));
}

// ---------- Matches ----------

const pois = l => poisson(Math.max(0.05, l));

function sim(L, host, away, neutral, ko) {
  const a = L.clubs[host], b = L.clubs[away];
  const d = a.str - b.str + normal() * 1.6;
  const k = 0.07;
  const lh = (neutral ? 1.31 : 1.48) * Math.exp(k * d), la = (neutral ? 1.31 : 1.14) * Math.exp(-k * d);
  const hg = pois(lh), ag = pois(la);
  const res = { hg, ag, et: null, pens: null, winner: hg > ag ? 0 : ag > hg ? 1 : null };
  if (!ko) return res;
  const tot = () => [hg + ko.agg[0] + (res.et ? res.et[0] : 0), ag + ko.agg[1] + (res.et ? res.et[1] : 0)];
  let t = tot();
  if (t[0] === t[1] && !ko.noET) { res.et = [pois(lh / 3), pois(la / 3)]; t = tot(); }
  if (t[0] !== t[1]) res.winner = t[0] > t[1] ? 0 : 1;
  else if (!ko.noPens) {
    const p = [0, 0];
    for (let i = 0; i < 5; i++) { if (rand() < 0.76) p[0]++; if (rand() < 0.75) p[1]++; }
    while (p[0] === p[1]) { if (rand() < 0.76) p[0]++; if (rand() < 0.75) p[1]++; }
    res.pens = p; res.winner = p[0] > p[1] ? 0 : 1;
  } else res.winner = null;
  return res;
}

function divOfClub(L, id) { return L.divs.find(d => d.st[id]); }

function record(L, h, a, hg, ag) {
  for (const [id, f, ag2] of [[h, hg, ag], [a, ag, hg]]) {
    const s = divOfClub(L, id).st[id];
    s[0]++; s[4] += f; s[5] += ag2;
    if (f > ag2) { s[1]++; s[6] += 3; } else if (f < ag2) s[3]++; else { s[2]++; s[6]++; }
  }
}

// ---------- Tables ----------

export function liteTable(L, div) {
  const C = CFG[L.code];
  const rows = div.clubs.map(id => { const s = div.st[id]; return { id, p: s[0], w: s[1], d: s[2], l: s[3], f: s[4], a: s[5], gd: s[4] - s[5], pts: s[6] }; });
  const tb = C.tiebreak;
  if (tb === 'h2h') {
    rows.sort((x, y) => y.pts - x.pts);
    for (let i = 0; i < rows.length;) {
      let j = i + 1;
      while (j < rows.length && rows[j].pts === rows[i].pts) j++;
      if (j - i > 1) {
        const ids = new Set(rows.slice(i, j).map(r => r.id)), hp = {}, hd = {};
        ids.forEach(id => { hp[id] = 0; hd[id] = 0; });
        for (const f of div.fx) {
          if (f[HG] < 0 || !ids.has(f[H]) || !ids.has(f[A])) continue;
          hd[f[H]] += f[HG] - f[AG]; hd[f[A]] += f[AG] - f[HG];
          if (f[HG] > f[AG]) hp[f[H]] += 3; else if (f[HG] < f[AG]) hp[f[A]] += 3; else { hp[f[H]]++; hp[f[A]]++; }
        }
        const grp = rows.slice(i, j).sort((x, y) => hp[y.id] - hp[x.id] || hd[y.id] - hd[x.id] || y.gd - x.gd || y.f - x.f || x.id - y.id);
        rows.splice(i, j - i, ...grp);
      }
      i = j;
    }
  } else if (tb === 'wins') rows.sort((x, y) => y.pts - x.pts || y.w - x.w || y.gd - x.gd || y.f - x.f || x.id - y.id);
  else rows.sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.f - x.f || y.w - x.w || x.id - y.id);
  if (div.split) {
    const top = new Set(div.split);
    const t = rows.filter(r => top.has(r.id)), b = rows.filter(r => !top.has(r.id));
    rows.length = 0; rows.push(...t, ...b);
  }
  rows.forEach((r, i) => { r.pos = i + 1; r.zone = zoneFor(L, div, i + 1, rows.length); });
  return rows;
}

function upperRel(C, t) { const low = C.tiers[t + 1]; return low && low.relWith ? low.relWith.upperPos : null; }

export function zoneFor(L, div, pos, n) {
  const C = CFG[L.code], tier = C.tiers[div.t];
  if (C.mls) return pos <= (L.sprint ? 8 : 9) ? 'Play-offs' : '';
  if (div.t === 0 && pos === 1) return 'Champions';
  if (div.t > 0 && tier.up && pos <= tier.up) return 'Promotion';
  if (tier.po && tier.po.seeds && tier.po.seeds.includes(pos)) return 'Play-offs';
  if (tier.po && tier.po.template === 'cross8' && pos >= 2 && pos <= 5) return 'Play-offs';
  if (tier.po && tier.po.template === 'national8' && pos >= 2 && pos <= 4) return 'Play-offs';
  if (tier.relWith && tier.relWith.source === 'pos3' && pos === 3) return 'Promotion play-off';
  if (upperRel(C, div.t) === pos) return 'Relegation play-off';
  if (tier.playout && tier.playout.pairs.some(p => p.includes(pos))) return 'Play-out';
  if (tier.pyramid && pos === n) return 'Pyramid play-off';
  if (tier.down && pos > n - tier.down) return 'Relegation';
  if (div.split) return pos <= C.tiers[div.t].split.top ? 'Top half' : 'Bottom half';
  return '';
}

// ---------- Advancing ----------

export function liteAdvance(world, day) {
  if (!world.lite) return;
  for (const L of Object.values(world.lite.c)) liteStep(world, L, day);
}

function liteStep(world, L, day) {
  const C = CFG[L.code];
  for (let guard = 0, progress = true; progress && guard < 400; guard++) {
    progress = false;
    for (const div of L.divs) {
      while (div.ptr < div.fx.length && div.fx[div.ptr][D] <= day) {
        const f = div.fx[div.ptr++];
        const r = sim(L, f[H], f[A], false, null);
        f[HG] = r.hg; f[AG] = r.ag;
        record(L, f[H], f[A], r.hg, r.ag);
        progress = true;
      }
    }
    C.tiers.forEach((tier, t) => {
      if (L.tdone[t] !== null) return;
      const divs = L.divs.filter(d => d.t === t);
      if (!divs.every(d => d.ptr >= d.fx.length)) return;
      const last = Math.max(...divs.map(d => d.fx.length ? d.fx[d.fx.length - 1][D] : 0));
      if (tier.split && !divs[0].split) { makeSplit(L, divs[0], tier, last); progress = true; return; }
      L.tdone[t] = last;
      progress = true;
    });
    if (makePost(L, C)) progress = true;
    for (const K of L.ko) if (stepKO(L, K, day)) progress = true;
    for (const cup of L.cups) if (stepCup(L, cup, day)) progress = true;
    if (!L.over && L.tdone.every(x => x !== null) && L.ko.every(K => K.done) && postComplete(L, C) && L.cups.every(c => c.done)) {
      finishSeason(world, L);
      progress = true;
    }
  }
}

function makeSplit(L, div, tier, last) {
  const rows = liteTable(L, div);
  const top = rows.slice(0, tier.split.top).map(r => r.id), bottom = rows.slice(tier.split.top).map(r => r.id);
  div.split = top;
  const add = (ids) => {
    const rounds = doubleRR(ids).slice(0, ids.length - 1);
    rounds.forEach((g, r) => g.forEach(([h, a]) => div.fx.push([last + 7 * (r + 1), h, a, -1, -1])));
  };
  add(top); add(bottom);
  div.fx.sort((p, q) => p[D] - q[D]);
}

// ---------- Play-offs, play-outs and relegation play-offs ----------

const seedOf = (rows, pos) => ({ id: rows[pos - 1].id, pos });

function newKO(L, key, t, label, kind, rule, seeds, first, legsByRound, tpl) {
  const K = { key, t, label, kind, rule, seeds, rounds: [], r: 0, leg: 0, done: false, log: [], tpl, legsByRound: (legsByRound || []).slice(), winners: [], losers: [] };
  L.ko.push(K); L.made[key] = true;
  pushRound(K, first.name, first.ties, first.day);
  return K;
}

function pushRound(K, name, pairs, day) {
  const r = K.rounds.length;
  const legs = (K.legsByRound && (K.legsByRound[r] ?? K.legsByRound[K.legsByRound.length - 1])) || 1;
  const bo3 = pairs.bo3;
  const ties = pairs.map(([x, y, extra]) => ({ h: x.id, a: y.id, hp: x.pos, ap: y.pos, hc: x.conf, legs: bo3 ? 1 : legs, bo3: bo3 || undefined, neutral: extra && extra.neutral, winner: null }));
  const n = bo3 ? 3 : legs;
  K.rounds.push({ name, ties, days: Array.from({ length: n }, (_, i) => day + i * 4) });
}

function better(x, y) { return x.pos <= y.pos ? [x, y] : [y, x]; }

function tableOf(L, t, g = 0) { return liteTable(L, L.divs.find(d => d.t === t && d.g === g)); }

function makePost(L, C) {
  let made = false;
  C.tiers.forEach((tier, t) => {
    const ready = L.tdone[t];
    if (ready === null) return;
    const day = ready + 4;
    // MLS play-offs.
    if (C.mls && !L.made.mls) { makeMLS(L, day); made = true; return; }
    if (tier.po && !L.made[`po${t}`]) {
      const po = tier.po;
      const rule = { seedWins: !!po.seedWins, etThenSeed: po.template === 'cross8' };
      if (po.template === 'cross8') {
        const g1 = tableOf(L, t, 0), g2 = tableOf(L, t, 1);
        const s = (rows, p, gi) => ({ id: rows[p - 1].id, pos: p, conf: gi });
        const pairs = [[s(g1, 2, 0), s(g2, 5, 1)], [s(g1, 3, 0), s(g2, 4, 1)], [s(g2, 2, 1), s(g1, 5, 0)], [s(g2, 3, 1), s(g1, 4, 0)]];
        newKO(L, `po${t}`, t, `${tier.name} promotion play-offs`, 'po', rule, [], { name: 'Semi-finals', ties: pairs, day }, po.legs, 'cross8');
        made = true;
      } else if (po.template === 'national8') {
        const ng = tier.groups.length, cand = [];
        for (let g = 0; g < ng; g++) tableOf(L, t, g).slice(1, 4).forEach(r => cand.push({ id: r.id, pos: r.pos, pts: r.pts, gd: r.gd }));
        cand.sort((a, b) => a.pos - b.pos || b.pts - a.pts || b.gd - a.gd);
        const eight = cand.slice(0, 8).map((c, i) => ({ id: c.id, pos: i + 1 }));
        const pairs = [[eight[0], eight[7]], [eight[3], eight[4]], [eight[1], eight[6]], [eight[2], eight[5]]];
        newKO(L, `po${t}`, t, `${tier.name} promotion play-offs, national phase`, 'po', rule, eight, { name: 'Quarter-finals', ties: pairs, day }, po.legs, 'tree');
        made = true;
      } else {
        if (tier.relWith && tier.relWith.source === 'joinPo' && L.tdone[t - 1] === null) return;
        const rows = tableOf(L, t);
        let seeds = po.seeds.map(p => seedOf(rows, p));
        if (tier.relWith && tier.relWith.source === 'joinPo') {
          const up = tableOf(L, t - 1);
          seeds = [{ id: up[tier.relWith.upperPos - 1].id, pos: 0, upper: true }, ...seeds];
        }
        if (po.directGap && rows[2].pts - rows[3].pts >= po.directGap) {
          // Third place is promoted outright when far enough clear of fourth.
          L.ko.push({ key: `po${t}`, t, label: `${tier.name} promotion play-offs`, kind: 'po', done: true, rounds: [], log: [`Not played: ${L.clubs[rows[2].id].name} finished ${po.directGap} or more points clear of fourth and are promoted.`], winners: [rows[2].id], losers: [] });
          L.made[`po${t}`] = true; made = true; return;
        }
        let first;
        if (po.template === 'sf4') first = { name: 'Semi-finals', ties: [[seeds[0], seeds[3]], [seeds[1], seeds[2]]] };
        else if (po.template === 'step3') first = { name: seeds.length === 3 ? 'Quarter-final' : 'First round', ties: [[seeds[1], seeds[2]]] };
        else if (po.template === 'qf6') first = { name: 'Preliminary round', ties: [[seeds[2], seeds[5]], [seeds[3], seeds[4]]] };
        const K = newKO(L, `po${t}`, t, `${tier.name} promotion play-offs`, 'po', rule, seeds, { ...first, day }, po.legs, po.template);
        if (tier.relWith && tier.relWith.source === 'po') K.relFinal = { upperPos: tier.relWith.upperPos, legs: tier.relWith.legs };
        made = true;
      }
    }
    if (tier.relWith && tier.relWith.source === 'pos3' && !L.made[`rel${t}`] && L.tdone[t - 1] !== null) {
      const up = tableOf(L, t - 1), low = tableOf(L, t);
      const d = Math.max(L.tdone[t - 1], ready) + 4;
      newKO(L, `rel${t}`, t, `${C.tiers[t - 1].name} relegation play-off`, 'rel', {}, [], { name: 'Play-off', ties: [[{ id: up[tier.relWith.upperPos - 1].id, pos: 0, upper: true }, seedOf(low, 3)]], day: d }, [tier.relWith.legs], 'one');
      made = true;
    }
    if (tier.playout && !L.made[`out${t}`]) {
      L.made[`out${t}`] = true; made = true;
      const groups = tier.groups ? tier.groups.length : 1;
      for (let g = 0; g < groups; g++) {
        const rows = tableOf(L, t, g);
        const pairs = [], direct = [];
        for (const [p, q] of tier.playout.pairs) {
          if (tier.playout.gap && rows[p - 1].pts - rows[q - 1].pts > tier.playout.gap) direct.push(rows[q - 1].id);
          else pairs.push([seedOf(rows, p), seedOf(rows, q)]);
        }
        const name = `${tier.groups ? `${tier.name}, ${tier.groups[g].name}` : tier.name} play-out`;
        if (pairs.length) { const K = newKO(L, `out${t}-${g}`, t, name, 'out', { seedWins: true }, [], { name: 'Play-out', ties: pairs, day }, [2], 'one'); K.losers.push(...direct); K.direct = direct; }
        else L.ko.push({ key: `out${t}-${g}`, t, label: name, kind: 'out', done: true, rounds: [], log: [`Not played: the gap was more than ${tier.playout.gap} points, so the lower club goes down.`], winners: [], losers: direct });
      }
    }
    if (tier.pyramid && !L.made[`pyr${t}`]) {
      const rows = tableOf(L, t);
      const f = feederClubs(L).sort((a, b) => (b.str + normal() * 2) - (a.str + normal() * 2)).slice(0, 2);
      const seeds = [{ id: rows[rows.length - 1].id, pos: 0, upper: true }, { id: f[0].id, pos: 1 }, { id: f[1].id, pos: 2 }];
      newKO(L, `pyr${t}`, t, `${tier.name} pyramid play-off`, 'pyr', {}, seeds, { name: 'Semi-final', ties: [[seeds[1], seeds[2]]], day }, [2], 'step3');
      made = true;
    }
  });
  return made;
}

function postComplete(L, C) {
  if (C.mls) return !!L.made.mls;
  return C.tiers.every((tier, t) => (!tier.po || L.made[`po${t}`]) && (!tier.playout || L.made[`out${t}`]) && (!tier.pyramid || L.made[`pyr${t}`]) &&
    (!(tier.relWith && tier.relWith.source === 'pos3') || L.made[`rel${t}`]));
}

function makeMLS(L, day) {
  L.made.mls = true;
  const n = L.sprint ? 8 : 9;
  const confs = [0, 1].map(g => tableOf(L, 0, g).slice(0, n).map(r => ({ id: r.id, pos: r.pos, conf: g, pts: r.pts, w: r.w })));
  const K = { key: 'mls', t: 0, label: 'Cup play-offs', kind: 'mls', rule: {}, seeds: confs, rounds: [], r: 0, leg: 0, done: false, log: [], tpl: 'mls', winners: [], losers: [] };
  L.ko.push(K);
  if (L.sprint) pushRound(K, 'Conference quarter-finals', confs.flatMap(c => [[c[0], c[7]], [c[3], c[4]], [c[1], c[6]], [c[2], c[5]]]), day);
  else {
    K.wild = true;
    pushRound(K, 'Wild card', confs.map(c => [c[7], c[8]]), day);
    K.rules = [{ noET: true }];
  }
}

function roundRule(K, r) {
  if (K.tpl === 'mls') return K.wild && r === 0 ? { noET: true } : {};
  return K.rule || {};
}

function stepKO(L, K, day) {
  if (K.done) return false;
  let prog = false;
  if (K.wait) { if (!tryRelFinal(L, K)) return false; prog = true; }
  let R = K.rounds[K.r];
  while (!K.done && !K.wait && R && R.days[K.leg] !== undefined && R.days[K.leg] <= day) {
    const rule = roundRule(K, K.r);
    for (const t of R.ties) {
      const lg = tieLeg(t, K.leg, rule);
      if (!lg) continue;
      applyLeg(t, K.leg, rule, lg, sim(L, lg.host, lg.away, lg.neutral, lg.ko));
    }
    K.leg++;
    prog = true;
    if (K.leg < R.days.length && !R.ties.every(t => t.winner)) continue;
    K.leg = 0;
    R.ties.forEach(t => K.log.push(`${R.name}: ${tieText(id => L.clubs[id].name, t)}`));
    nextKORound(L, K, R);
    R = K.rounds[K.r];
  }
  return prog;
}

function nextKORound(L, K, R) {
  const ws = R.ties.map(t => ({ id: t.winner, pos: t.winner === t.h ? t.hp : t.ap, conf: t.hc }));
  const day = R.days[R.days.length - 1] + 4;
  const done = (winners, losers = []) => { K.r++; K.done = true; K.winners = winners; K.losers.push(...losers); };
  const next = (name, pairs) => { K.r++; pushRound(K, name, pairs, day); };
  const final = R.ties.length === 1;
  switch (K.tpl) {
    case 'one': done(ws.map(w => w.id), R.ties.map(t => t.loser)); return;
    case 'sf4': case 'step3':
      if (K.tpl === 'step3' && K.rounds.length === 1) return next(K.kind === 'pyr' ? 'Final' : 'Semi-final', [better(K.seeds[0], ws[0])]);
      if (K.tpl === 'sf4' && K.rounds.length === 1) return next('Final', [better(ws[0], ws[1])]);
      if (K.relFinal && !K.relDone) { K.pending = ws[0]; K.r++; K.wait = true; tryRelFinal(L, K); return; }
      return done([ws[0].id], [R.ties[0].loser]);
    case 'qf6':
      if (K.rounds.length === 1) {
        const [w1, w2] = ws.slice().sort((a, b) => a.pos - b.pos);
        return next('Semi-finals', [[K.seeds[0], w2], [K.seeds[1], w1]]);
      }
      if (K.rounds.length === 2) return next('Final', [better(ws[0], ws[1])]);
      return done([ws[0].id]);
    case 'cross8':
      if (K.rounds.length === 1) return next('Finals', [better(ws[0], ws[1]), better(ws[2], ws[3])]);
      return done(ws.map(w => w.id));
    case 'tree':
      if (!final) { const pairs = []; for (let i = 0; i < ws.length; i += 2) pairs.push(better(ws[i], ws[i + 1])); return next(roundNames(Math.log2(ws.length))[0], pairs); }
      return done([ws[0].id]);
    case 'mls': return nextMLS(L, K, R, ws, day);
  }
}

function tryRelFinal(L, K) {
  const up = K.t - 1;
  if (L.tdone[up] === null) { K.wait = true; return false; }
  const rows = tableOf(L, up);
  const u = { id: rows[K.relFinal.upperPos - 1].id, pos: 0, upper: true };
  K.wait = false; K.relDone = true;
  K.r = K.rounds.length;
  K.legsByRound[K.rounds.length] = K.relFinal.legs;
  const last = K.rounds[K.rounds.length - 1];
  const day = Math.max(last.days[last.days.length - 1], L.tdone[up]) + 4;
  pushRound(K, 'Play-off final', [[u, K.pending]], day);
  K.tpl = 'one';
  return true;
}

function nextMLS(L, K, R, ws, day) {
  const confSeeds = K.seeds;
  const rn = K.rounds.length;
  const next = (name, pairs, bo3) => { K.r++; if (bo3) pairs.bo3 = true; pushRound(K, name, pairs, day); };
  if (K.wild && rn === 1) {
    const pairs = [0, 1].flatMap(g => { const c = confSeeds[g], wc = ws[g]; return [[c[0], wc], [c[3], c[4]], [c[1], c[6]], [c[2], c[5]]]; });
    return next('Round one, best of three', pairs, true);
  }
  if (ws.length === 8) return next('Conference semi-finals', [0, 2, 4, 6].map(i => better(ws[i], ws[i + 1])));
  if (ws.length === 4) return next('Conference finals', [better(ws[0], ws[1]), better(ws[2], ws[3])]);
  if (ws.length === 2) {
    const pts = id => { const r = [0, 1].flatMap(g => confSeeds[g]).find(s => s.id === id); return r ? r.pts * 1000 + r.w : 0; };
    const [x, y] = pts(ws[0].id) >= pts(ws[1].id) ? [ws[0], ws[1]] : [ws[1], ws[0]];
    return next('Cup final', [[{ ...x, pos: 1 }, { ...y, pos: 2 }]]);
  }
  K.r++; K.done = true; K.winners = [ws[0].id];
}

// ---------- Cups ----------

function feederClubs(L) { const n = CFG[L.code].tiers.length; return Object.values(L.clubs).filter(c => c.t === n); }

function makeCup(L, C, cu, cal, y) {
  const entrants = Object.values(L.clubs).sort((a, b) => a.t - b.t || b.str - a.str).map(c => c.id);
  const N = entrants.length;
  let P = 1; while (P * 2 <= N) P *= 2;
  const main = Math.log2(P);
  const names = roundNames(main);
  const rounds = [];
  const final = onOrAfter(dn(y + 1, cu.final), 6);
  const first = cal.start + 28;
  const total = main + (N > P ? 1 : 0);
  const gap = (final - 21 - first) / Math.max(1, total - 1);
  const wed = d => onOrAfter(Math.round(d), 3);
  if (N > P) rounds.push({ name: 'Preliminary round', days: [wed(first)], ties: [], drawn: false, enter: entrants.slice(N - 2 * (N - P)) });
  names.forEach((name, i) => {
    const idx = rounds.length;
    const day = name === 'Final' ? final : wed(first + gap * idx);
    const two = name === 'Semi-finals' && cu.twoLegSemis;
    rounds.push({ name, days: two ? [day, day + 21] : [day], ties: [], drawn: false, enter: idx === 0 && N <= P ? entrants : (idx === 1 && N > P ? entrants.slice(0, N - 2 * (N - P)) : []) });
  });
  const cup = { name: cu.name, lowerHosts: !!cu.lowerHosts, rounds, r: 0, leg: 0, done: false, winner: null, runnerUp: null, log: [], prev: [] };
  drawCup(L, cup);
  return cup;
}

function drawCup(L, cup) {
  const R = cup.rounds[cup.r];
  const pool = shuffle([...cup.prev, ...R.enter]);
  const final = R.name === 'Final';
  const legs = R.days.length;
  for (let i = 0; i + 1 < pool.length; i += 2) {
    let h = pool[i], a = pool[i + 1];
    if (cup.lowerHosts && L.clubs[a].t > L.clubs[h].t) [h, a] = [a, h];
    R.ties.push({ h, a, hp: 1, ap: 2, legs, neutral: final, winner: null });
  }
  R.drawn = true;
}

function stepCup(L, cup, day) {
  if (cup.done) return false;
  let prog = false;
  let R = cup.rounds[cup.r];
  while (!cup.done && R.days[cup.leg] <= day) {
    for (const t of R.ties) {
      const lg = tieLeg(t, cup.leg, {});
      if (lg) applyLeg(t, cup.leg, {}, lg, sim(L, lg.host, lg.away, lg.neutral, lg.ko));
    }
    cup.leg++;
    prog = true;
    if (cup.leg < R.days.length) continue;
    cup.leg = 0;
    cup.prev = R.ties.map(t => t.winner);
    if (R.name === 'Final') {
      const t = R.ties[0];
      cup.winner = t.winner; cup.runnerUp = t.loser; cup.done = true;
      cup.log.push(`Final: ${tieText(id => L.clubs[id].name, t)}`);
      L.clubs[t.winner].hon[1]++;
      break;
    }
    cup.r++;
    R = cup.rounds[cup.r];
    drawCup(L, cup);
  }
  return prog;
}

// ---------- End of season ----------

function finishSeason(world, L) {
  const C = CFG[L.code], n = C.tiers.length;
  L.over = true;
  const next = {};
  const notes = {};
  const review = { label: L.label, divisions: [], ko: L.ko.map(K => ({ label: K.label, log: K.log.slice() })), cup: null };
  const tables = L.divs.map(d => ({ d, rows: liteTable(L, d) }));
  for (const { d, rows } of tables) {
    const tier = C.tiers[d.t];
    rows.forEach(r => { next[r.id] = d.t; });
    if (!tier.closed) {
      if (d.t > 0 && tier.up) rows.slice(0, tier.up).forEach(r => { next[r.id] = d.t - 1; notes[r.id] = r.pos === 1 ? 'Champions, promoted' : 'Promoted'; });
      if (tier.down) rows.slice(rows.length - tier.down).forEach(r => { next[r.id] = d.t + 1; notes[r.id] = 'Relegated'; });
    }
    if (rows[0] && !notes[rows[0].id]) notes[rows[0].id] = d.t === 0 && !C.mls ? 'Champions' : (C.mls ? 'Best regular-season record' : 'Champions');
  }
  if (C.mls) {
    const all = tables.flatMap(x => x.rows).sort((a, b) => b.pts - a.pts || b.w - a.w || b.gd - a.gd);
    tables.forEach(x => x.rows.forEach(r => { if (notes[r.id] === 'Best regular-season record') delete notes[r.id]; }));
    notes[all[0].id] = 'Best regular-season record';
  }
  for (const K of L.ko) {
    if (K.kind === 'po') K.winners.forEach(id => {
      if (L.clubs[id].t < K.t) return; // an upper club kept its place
      next[id] = K.t - 1; notes[id] = 'Play-off winners, promoted';
    });
    if (K.kind === 'po' && K.relDone) {
      const t = K.rounds[K.rounds.length - 1].ties[0];
      if (t.winner !== t.h) { next[t.h] = K.t; notes[t.h] = 'Relegated through the play-off'; }
      else { next[t.a] = K.t; delete notes[t.a]; }
    }
    if (K.kind === 'po' && K.seeds && K.seeds[0] && K.seeds[0].upper && K.done) {
      const up = K.seeds[0].id;
      if (K.winners[0] !== up) { next[up] = K.t; notes[up] = 'Relegated through the play-offs'; }
    }
    if (K.kind === 'rel') {
      const t = K.rounds[0].ties[0];
      if (t.winner === t.a) { next[t.a] = K.t - 1; notes[t.a] = 'Promoted through the play-off'; next[t.h] = K.t; notes[t.h] = 'Relegated through the play-off'; }
    }
    if (K.kind === 'out') K.losers.forEach(id => { next[id] = K.t + 1; notes[id] = 'Relegated'; });
    if (K.kind === 'pyr') {
      const t = K.rounds[K.rounds.length - 1].ties[0];
      if (t.winner !== t.h) { next[t.h] = n; notes[t.h] = 'Relegated through the pyramid play-off'; next[t.winner] = K.t; notes[t.winner] = 'Promoted through the pyramid play-off'; }
    }
    if (K.kind === 'mls') { notes[K.winners[0]] = (notes[K.winners[0]] ? notes[K.winners[0]] + '; ' : '') + 'Cup winners'; L.clubs[K.winners[0]].hon[0]++; }
  }
  // History lines.
  for (const { d, rows } of tables) rows.forEach(r => L.clubs[r.id].hist.push({ s: L.label, t: d.t, div: d.name, pos: r.pos, n: rows.length, pts: r.pts, note: notes[r.id] || '' }));
  for (const { d, rows } of tables) {
    review.divisions.push({ name: d.name, t: d.t, champion: rows[0].id,
      promoted: rows.filter(r => next[r.id] < d.t).map(r => r.id), relegated: rows.filter(r => next[r.id] > d.t).map(r => r.id) });
    if (d.t === 0 && !C.mls && d.g === 0) L.clubs[rows[0].id].hon[0]++;
  }
  const cup = L.cups[0];
  if (cup) review.cup = { name: cup.name, winner: cup.winner, runnerUp: cup.runnerUp, final: cup.log[cup.log.length - 1] || '' };
  const champ = C.mls ? L.ko.find(K => K.kind === 'mls').winners[0] : tables[0].rows[0].id;
  L.history.push({ s: L.label, champ, cup: cup ? cup.winner : null });
  L.review = review;

  // Feeder clubs fill the places left at the lowest level.
  const fill = () => {
    for (let t = 0; t < n; t++) {
      const cap = C.tiers[t].size * (C.tiers[t].groups ? C.tiers[t].groups.length : 1);
      const ids = Object.keys(L.clubs).map(Number).filter(id => (next[id] ?? L.clubs[id].t) === t);
      if (ids.length > cap) ids.sort((a, b) => L.clubs[a].str - L.clubs[b].str).slice(0, ids.length - cap).forEach(id => { next[id] = t + 1; });
      if (ids.length < cap) {
        const below = Object.keys(L.clubs).map(Number).filter(id => (next[id] ?? L.clubs[id].t) === t + 1)
          .sort((a, b) => (L.clubs[b].str + normal() * 2) - (L.clubs[a].str + normal() * 2));
        below.slice(0, cap - ids.length).forEach(id => { next[id] = t; if (t === n - 1) notes[id] = 'Promoted from the feeder leagues'; });
      }
    }
  };
  fill();
  for (const c of Object.values(L.clubs)) {
    const was = c.t;
    c.t = next[c.id] ?? c.t;
    const tier = C.tiers[c.t];
    const target = tier ? tier.quality + tier.spread * (c.size - 50) / 50 : C.feeder.quality + (c.size - 50) / 25;
    c.str = c.str * 0.74 + target * 0.26 + normal() * 1.3 + (c.t < was ? 0.6 : c.t > was ? -0.4 : 0);
    if (c.t === n && was < n) c.hist.push({ s: L.label, t: n, div: 'Feeder leagues', pos: 0, n: 0, pts: 0, note: 'Dropped to the feeder leagues' });
    if (was === n && c.t < n) c.hist.push({ s: L.label, t: n, div: 'Feeder leagues', pos: 0, n: 0, pts: 0, note: 'Promoted from the feeder leagues' });
    if (!C.tiers[c.t] || !C.tiers[c.t].closed) c.gset = false;
  }
  if (L.history.length > 60) L.history.shift();
  newSeason(world, L, L.season + 1);
}

// ---------- Lookups for the screens ----------

export function liteCountry(world, code) { return world.lite && world.lite.c[code]; }
export function liteName(L, id) { return L.clubs[id] ? L.clubs[id].name : 'Unknown'; }
export function liteDivisions(L) { return L.divs; }
export function liteKOText(L, t) { return tieText(id => liteName(L, id), t); }

// A short description of a division's rules.
export function liteRules(L, div) {
  const C = CFG[L.code], tier = C.tiers[div.t], parts = [];
  const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  if (C.mls) {
    parts.push(L.sprint ? 'This short season has one round of conference games; the top 8 in each conference reach single-match play-offs'
      : 'Each club plays its conference rivals home and away plus six games against the other conference; the top 9 in each conference reach the play-offs (8th against 9th in a wild card match, then a best-of-three first round, then single matches to the cup final)');
    parts.push('there is no promotion or relegation');
    return `<p>${parts.join('; ')}. Clubs level on points are split by wins, then goal difference.</p>`;
  }
  if (tier.split) parts.push(`after ${tier.size * 3 - 3} games the league splits into top and bottom halves for ${tier.size / 2 - 1} more; no club can climb out of its half`);
  if (div.t === 0) parts.push('the champions win the title');
  if (div.t > 0 && tier.up) parts.push(`${tier.up === 1 ? (tier.groups ? 'each group winner is' : 'the champions are') : `the top ${tier.up} are`} promoted`);
  if (tier.po) {
    const po = tier.po;
    if (po.template === 'cross8') parts.push('2nd to 5th in each group play off across the groups for two more places, two legs a round, the better-placed club going through if level after extra time');
    else if (po.template === 'national8') parts.push('the runners-up and best third-placed clubs play a national play-off for one more place, two legs a round, the better-placed club going through if level');
    else {
      const join = tier.relWith && tier.relWith.source === 'joinPo';
      parts.push(`${po.seeds.map(ord).join(', ')}${join ? ` and the ${ord(tier.relWith.upperPos)}-placed club from ${C.tiers[div.t - 1].name}` : ''} play off for ${join ? 'a place in ' + C.tiers[div.t - 1].name : 'one more place'}${po.seedWins ? ', the better-placed club going through if level' : ''}${po.directGap ? ` (not played if 3rd is ${po.directGap} or more points clear of 4th)` : ''}`);
      if (tier.relWith && tier.relWith.source === 'po') parts.push(`the play-off winners then meet the ${ord(tier.relWith.upperPos)}-placed club from ${C.tiers[div.t - 1].name} over two legs`);
    }
  }
  if (tier.relWith && tier.relWith.source === 'pos3') parts.push(`3rd plays the ${ord(tier.relWith.upperPos)}-placed club from ${C.tiers[div.t - 1].name} over two legs`);
  const low = C.tiers[div.t + 1];
  if (low && low.relWith && low.relWith.source !== 'pos3' && low.relWith.source !== 'joinPo') parts.push(`${ord(low.relWith.upperPos)} faces the ${low.name} play-off winners`);
  if (low && low.relWith && low.relWith.source === 'pos3') parts.push(`${ord(low.relWith.upperPos)} plays 3rd in ${low.name}`);
  if (low && low.relWith && low.relWith.source === 'joinPo') parts.push(`${ord(low.relWith.upperPos)} joins the ${low.name} play-offs`);
  if (tier.playout) parts.push(`${tier.playout.pairs.map(([p, q]) => `${ord(p)} plays ${ord(q)}`).join(' and ')} in two-legged play-outs, the loser relegated (the higher club survives a level tie${tier.playout.gap ? `; if the gap is more than ${tier.playout.gap} points the lower club goes straight down` : ''})`);
  if (tier.pyramid) parts.push('the bottom club plays the winner of the feeder leagues\' play-off');
  if (tier.down) parts.push(`the bottom ${tier.down}${tier.groups ? ' in each group' : ''} are relegated${div.t === C.tiers.length - 1 ? ' to the feeder leagues' : ''}`);
  const tb = C.tiebreak === 'h2h' ? 'Clubs level on points are split by their head-to-head record, then goal difference.' : 'Clubs level on points are split by goal difference, then goals scored.';
  const s = parts.join('; ');
  return `<p>${s.charAt(0).toUpperCase() + s.slice(1)}. ${tb}</p>`;
}
