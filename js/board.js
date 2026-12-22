// What the board want, exactly: a league place, and a round to reach in each cup and continental competition.
// The league target is set for every club (manager.js and abroad.js); the cup targets are for our own club, set
// when we enter a competition and judged when we go out or get there.
import { compName, keyOfClub, contClub } from './continental.js';
import { ENGLISH_CUPS } from './cups.js';
import { boardPlace, ord } from './places.js';
import { stageTable } from './comp.js';
import { addXp } from './ability.js';

// ---------- The league ----------

// { obj, pos } for a club ranked `rank` of `n` in its division.
//   up / po: the last automatic promotion and play-off places; safe: the last safe place (n: nobody goes down).
export function leagueTarget({ world, code, top, rank, n, up = 0, po = 0, poName = 'the play-offs', safe = n, overall = false }) {
  const where = overall ? ' in the overall table' : '';
  const say = (pos, why) => ({ pos, obj: pos === 1 && top ? `Win the title${where ? ', finishing 1st' + where : ''}` : `Finish ${pos === 1 ? '1st' : `${ord(pos)} or higher`}${where}${why ? `, ${why}` : ''}` });
  if (top && rank <= 2) return say(1);
  if (up && rank <= up) return say(up, 'for automatic promotion');
  if (!top && po && rank <= po) return say(po, `to reach ${poName}`);
  const cont = top ? boardPlace(world, code, rank) : null;
  if (cont && cont.pos < safe) return say(cont.pos, `to qualify for the ${compName(cont.comp)}`);
  if (top && po && rank <= po) return say(po, `to reach ${poName}`);
  if (safe < n && rank > safe - 3) return say(safe, 'to avoid relegation');
  if (safe === n && rank > n - 2) return say(n - 1, 'to avoid finishing bottom');
  // In between: about where the club should be, with a little room.
  return say(Math.max(1, Math.min(rank <= n / 2 ? Math.floor(n / 2) : safe, rank + (rank <= n / 2 ? 2 : 1))));
}

// Older saves: put the league targets already set (win promotion, finish mid-table) as exact places.
export function exactTargets(world) {
  const why = { 'Win promotion': ', for automatic promotion', 'Reach the play-offs': ', to reach the play-offs', 'Avoid relegation': ', to avoid relegation', 'Finish in the top six': '', 'Finish in the top half': '', 'Finish mid-table': '' };
  for (const c of Object.values(world.clubs || {})) {
    const b = c.board;
    if (b && b.obj in why && b.objPos) b.obj = `Finish ${b.objPos === 1 ? '1st' : `${ord(b.objPos)} or higher`}${why[b.obj]}`;
  }
}

// ---------- Cups ----------

// How far a club ranked r among the entrants should get. rounds: [{ name, left }] in order, left: clubs still in.
function expected(rounds, r, after) {
  let i = -1;
  rounds.forEach((x, k) => { if (x.left >= r * 1.6 || (x.left === 2 && r <= 1)) i = k; });
  return Math.min(rounds.length - 1, Math.max(after, i));
}

// The ladder of a continental competition: the stages a club can reach, with the clubs left at each.
const LADDER = {
  UEFA: [['League phase', 36], ['Knockout play-off', 24], ['Round of 16', 16], ['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
  G32: [['Group stage', 32], ['Round of 16', 16], ['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
  G16: [['Group stage', 16], ['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
};
const LADDERS = {
  ucl: LADDER.UEFA, uel: LADDER.UEFA, uecl: LADDER.UEFA, lib: LADDER.G32, sud: [['Group stage', 32], ['Knockout play-off', 24], ...LADDER.G32.slice(1)],
  acle: [['League phase', 32], ...LADDER.G32.slice(1)], acl2: LADDER.G32, cwc: LADDER.G32, cafcl: LADDER.G16, cafcc: LADDER.G16,
  ccc: [['Round one', 27], ...LADDER.G32.slice(1)], cac: [['Group stage', 20], ['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
  cbc: [['Group stage', 9], ['Semi-finals', 4], ['Final', 2]], lgc: [['Phase One', 36], ['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
  usoc: [['Round of 64', 64], ['Round of 32', 32], ['Round of 16', 16], ['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
  cch: [['Quarter-finals', 8], ['Semi-finals', 4], ['Final', 2]],
};

// Every cup and continental competition a club is in, or has been in this season:
// [{ id, name, rounds, rank, at (furthest rung reached, -1 before the first), out, won }]
function competitions(world, id) {
  const c = world.clubs[id], out = [];
  if (!c) return out;
  const cupState = (cup, cid, name, rounds, rank) => {
    let at = -1, gone = false, entry = -1;
    cup.rounds.forEach((R, i) => {
      if (R.enter && R.enter.includes(id) && entry < 0) entry = i;
      const t = R.ties.find(x => x.h === id || x.a === id);
      if (t || R.bye === id) { at = i; if (t && t.winner && t.winner !== id) gone = true; }
    });
    if (entry < 0) return; // not in this cup
    out.push({ id: cid, name, rounds, rank, at: Math.max(at, entry - 1), entry, out: gone || (cup.done && cup.winner !== id), won: cup.done && cup.winner === id });
  };
  const sizes = R => R.map((x, i) => ({ name: x.name, left: 2 ** (R.length - i) }));
  if (!c.abroad) {
    for (const cup of world.cups || []) {
      const ids = [...new Set(cup.rounds.flatMap(R => R.enter || []))];
      const rank = ids.filter(x => world.clubs[x] && world.clubs[x].str > c.str).length + 1;
      cupState(cup, `ENG:${cup.key}:${world.season}`, () => (ENGLISH_CUPS.find(x => x.key === cup.key) || cup).name, sizes(cup.rounds), rank);
    }
  } else {
    const L = world.lite.c[c.abroad];
    (L.cups || []).forEach((cup, i) => {
      const ids = [...new Set(cup.rounds.flatMap(R => R.enter || []))];
      const rank = ids.filter(x => L.clubs[x] && L.clubs[x].str > c.str).length + 1;
      cupState(cup, `${c.abroad}:${i}:${L.season}`, () => cup.name, sizes(cup.rounds), rank);
    });
  }
  if (!world.cont) return out;
  const me = keyOfClub(world, id);
  for (const comp of world.cont.comps) {
    const lad = LADDERS[comp.key];
    if (!lad || !comp.entered[me]) continue;
    const newer = world.cont.comps.some(x => x.key === comp.key && x.y > comp.y);
    const over = comp.done && (world.cont.hist.find(h => h.id === comp.id) || { d: 0 }).d < world.date - 45;
    if (comp.done && (newer || over)) continue;
    let at = -1, lost = false, inNow = false;
    comp.stages.forEach((st, si) => {
      const last = si === comp.stages.length - 1;
      if (st.type === 'ko') st.rounds.forEach((R, ri) => {
        const t = R.ties.find(x => x.h === me || x.a === me);
        if (!t) return;
        const k = lad.findIndex(x => x[0] === R.name || (R.name === 'Semi-finals and play-in' && x[0] === 'Semi-finals' && !t.playin) || (/^Final and/.test(R.name) && x[0] === 'Final' && !t.third));
        if (k > at) at = k;
        lost = !!(t.winner && t.winner !== me);
        if (last && ri === st.rounds.length - 1 && !t.winner) inNow = true;
      });
      else if (st.groups.some(g => g.includes(me))) { at = Math.max(at, 0); lost = false; if (!st.done) inNow = true; }
    });
    // Out: beaten, or the league phase or group finished outside the places that go on (allowing for clubs with a
    // place kept for them in a later round).
    let gone = lost && !inNow;
    const cur = comp.stages[comp.stages.length - 1];
    if (!inNow && !lost && cur && at >= 0) {
      const phase = comp.stages.filter(s => s.type !== 'ko' && s.done && s.groups.some(g => g.includes(me))).pop();
      if (phase && cur !== phase && cur.type === 'ko') {
        const g = phase.groups.findIndex(x => x.includes(me)), pos = stageTable(phase, g).find(r => r.key === me).pos;
        const through = { ucl: 24, uel: 24, uecl: 24, acle: 8, lgc: 4, lib: 2, sud: 2 }[comp.key] || 2;
        if (pos > through) gone = true;
      }
    }
    if (comp.done && comp.winner !== me) gone = true;
    // The rest of the qualifying field is much weaker than the clubs already through: rank among all entrants.
    const mine = contClub(world, me).str, rank = Object.keys(comp.entered).filter(k => contClub(world, k).str > mine).length + 1;
    out.push({ id: comp.id, name: () => compName(comp.key), rounds: lad.map(([name, left]) => ({ name, left })), rank, at, entry: at < 0 ? 0 : at, out: gone, won: comp.done && comp.winner === me });
  }
  return out;
}

function targetText(g) {
  const name = g.name, r = g.need;
  return r === 'Win' ? `win the ${name}` : `reach the ${r.toLowerCase()} of the ${name}`;
}

// The targets for a club just now: [{ id, name, need, idx }]. (idx: the rung; one past the last means winning it.)
export function cupTargets(world, id) {
  return competitions(world, id).filter(c => !c.out && !c.won).map(c => {
    // Always at least one more round than they are in now.
    let idx = expected(c.rounds, c.rank, c.at + 1 + (c.at < c.entry && c.entry > 0 ? 1 : 0));
    let need = c.rounds[Math.min(idx, c.rounds.length - 1)].name;
    if (c.at >= c.rounds.length - 1) { idx = c.rounds.length; need = 'Win'; }
    else if (idx === c.rounds.length - 1 && c.rank === 1) { idx = c.rounds.length; need = 'Win'; }
    return { id: c.id, name: c.name(), need, idx, st: 'open' };
  });
}

// Set new targets for our club and judge the ones that have been settled. Called as time passes.
export function boardGoals(world) {
  const id = world.followed, c = id && world.clubs[id];
  if (!c || !c.board || !world.mgr) return;
  const now = competitions(world, id);
  let goals = (c.board.goals || []).filter(g => now.some(x => x.id === g.id));
  for (const t of cupTargets(world, id)) if (!goals.some(g => g.id === t.id)) goals.push(t);
  for (const g of goals) {
    const x = now.find(y => y.id === g.id);
    g.name = x.name(); // follow any renaming
    if (g.st !== 'open') continue;
    const met = g.need === 'Win' ? x.won : x.at >= g.idx || x.won;
    if (met) {
      g.st = 'met';
      c.board.conf = Math.min(100, c.board.conf + (g.need === 'Win' ? 14 : 7));
      addXp(world, g.need === 'Win' ? 15 : 6);
      world.news.unshift({ d: world.date, text: `The ${c.name} board are pleased: you were asked to ${targetText(g)}, and you have done it.` });
    } else if (x.out) {
      g.st = 'missed';
      c.board.conf = Math.max(0, c.board.conf - 5);
      world.news.unshift({ d: world.date, text: `The ${c.name} board are disappointed: they wanted you to ${targetText(g)}.` });
    }
  }
  c.board.goals = goals;
}

const low = s => s.charAt(0).toLowerCase() + s.slice(1);
const list = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

// "finish 8th or higher, to reach the play-offs"
export function leagueText(c) { return low((c.board && c.board.obj) || 'do well'); }

// Sentences for the home, career and job pages.
export function cupText(world, c, preview = false) {
  const goals = preview ? cupTargets(world, c.id) : (c.board && c.board.goals) || [];
  const open = goals.filter(g => g.st === 'open'), met = goals.filter(g => g.st === 'met'), missed = goals.filter(g => g.st === 'missed');
  const out = [];
  if (open.length) out.push(`${preview ? 'They would also want' : 'They also want'} you to ${list(open.map(targetText))}.`);
  if (met.length) out.push(`Cup ${met.length === 1 ? 'target' : 'targets'} met: ${list(met.map(targetText))}.`);
  if (missed.length) out.push(`Cup ${missed.length === 1 ? 'target' : 'targets'} missed: ${list(missed.map(targetText))}.`);
  return out.join(' ');
}
