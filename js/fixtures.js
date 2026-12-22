// Fixture lists that share home and away matches out evenly. Every league, in England and abroad, uses these.
//
// A round robin is made so that clubs alternate home and away with as few repeats as possible. The rounds must then
// stay in order: shuffling them (as the game used to) gives some clubs seven or eight home matches in a row. The
// variety comes from drawing which club takes which place in the pattern instead.
import { shuffle, rand } from './rng.js';

const flip = rounds => rounds.map(g => g.map(([h, a]) => [a, h]));

// Everyone once. The circle method, with the pattern that has the fewest possible repeats.
export function singleRR(ids) {
  const t = shuffle(ids.slice());
  if (t.length % 2) t.push(null);
  const m = t.length - 1, out = [];
  for (let r = 0; r < m; r++) {
    const g = [], put = (h, a) => { if (h !== null && a !== null) g.push([h, a]); };
    // The null (a week off, with an odd number of clubs) is always the fixed place.
    if (r % 2) put(t[m], t[r]); else put(t[r], t[m]);
    for (let k = 1; k <= (m - 1) / 2; k++) {
      const x = t[(r + k) % m], y = t[(r - k + m) % m];
      if (k % 2) put(y, x); else put(x, y);
    }
    out.push(g);
  }
  return rand() < 0.5 ? flip(out) : out;
}

// How uneven a list of rounds is: runs of three or more at home (or away) count heavily, and so does an unequal
// share of home matches. lead: rounds already played.
export function unevenness(rounds, lead = []) {
  const last = new Map(), run = new Map(), bal = new Map();
  let cost = 0;
  const see = (id, side) => {
    const n = last.get(id) === side ? run.get(id) + 1 : 1;
    last.set(id, side); run.set(id, n);
    bal.set(id, (bal.get(id) || 0) + side);
    if (n === 2) cost += 0.2; else if (n > 2) cost += 5 * (n - 2) * (n - 2);
  };
  for (const g of lead) for (const [h, a] of g) { see(h, 1); see(a, -1); }
  for (const g of rounds) for (const [h, a] of g) { see(h, 1); see(a, -1); }
  for (const v of bal.values()) cost += Math.max(0, Math.abs(v) - 1) * 2;
  return cost;
}

// The most even of several lists, one of the best at random.
function best(lists, lead = []) {
  let b = [], bc = Infinity;
  for (const l of lists) {
    const c = unevenness(l, lead);
    if (c < bc - 1e-9) { b = [l]; bc = c; } else if (c <= bc + 1e-9) b.push(l);
  }
  return b[Math.floor(rand() * b.length)];
}

// The same matches with the venues swapped, starting from whichever round keeps things most even (never bringing
// the same two clubs together again too soon).
export function returnRounds(first, lead = first) {
  const back = flip(first), n = back.length, max = Math.floor(n / 2);
  return best(Array.from({ length: max + 1 }, (_, k) => back.slice(k).concat(back.slice(0, k))), lead);
}

export function doubleRR(ids) { const a = singleRR(ids); return a.concat(returnRounds(a)); }

// Everyone rr times. lead: rounds already played (before a league splits, say).
export function rrRounds(ids, rr, lead = []) {
  let out = [];
  for (let left = rr; left > 0;) {
    const two = left >= 2;
    const before = lead.concat(out);
    out = out.concat(best(Array.from({ length: before.length ? 40 : 1 }, () => (two ? doubleRR(ids) : singleRR(ids))), before));
    left -= two ? 2 : 1;
  }
  return out;
}

// Swap rounds about (only within the same group) until the list is as even as it will go.
export function smooth(rounds, groupOf, tries = 3000) {
  const r = rounds.slice();
  let c = unevenness(r);
  for (let i = 0; i < tries && c > 0; i++) {
    const a = Math.floor(rand() * r.length), b = Math.floor(rand() * r.length);
    if (a === b || groupOf(a) !== groupOf(b)) continue;
    [r[a], r[b]] = [r[b], r[a]];
    const c2 = unevenness(r);
    if (c2 <= c) c = c2; else [r[a], r[b]] = [r[b], r[a]];
  }
  return r;
}

// Fixtures [day, home, away, ...] as rounds, for use as a lead.
export function asRounds(fx) {
  const by = new Map();
  for (const f of fx) { if (!by.has(f[0])) by.set(f[0], []); by.get(f[0]).push([f[1], f[2]]); }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
