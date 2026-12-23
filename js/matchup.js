// Tactical match-ups. The engine plays every possession man against man; this adds what the two plans do to each
// other. The result is one number for each side: how much better (or worse) its attacks go, and by how much the other
// side's suffer. Nothing here is good against everything: whatever helps against one plan costs something against
// another. The numbers were set by playing every option against every other at equal strength (DESIGN.md section 42).

// Style against style. Read across: possession against a bus is good for possession. Each pair is a gain for one side
// and the same loss for the other.
//  - Possession wears down a bus and keeps the ball away from direct sides; a press disturbs it, and it leaves room to counter.
//  - Counter-attacks punish sides that push up (possession, high press) and find no room behind a bus or a direct side.
//  - Direct play goes over a press, and gives a counter-attacking side nothing to break from.
//  - A press unsettles possession and balanced sides.
//  - A bus smothers counters and long balls, but gives patient and balanced sides time to find a way through.
const BEATS = {
  possession: { bus: 1, direct: 1 },
  counter: { possession: 1, press: 1 },
  direct: { press: 1, counter: 1 },
  press: { possession: 1, balanced: 1 },
  bus: { counter: 1, direct: 1 },
  balanced: { bus: 1 },
};
export const X = {
  style: 0.12,
  shape: 0.4, // how much a plan that hangs together is worth
  // What each choice is worth by itself, so that none is better than the others on average.
  base: {
    formation: { '4-4-2': 0.02, '4-3-3': 0.007, '4-2-3-1': 0.041, '4-1-4-1': 0.0, '4-4-1-1': -0.019, '4-3-1-2': -0.008, '3-5-2': 0.009, '3-4-3': 0.008, '5-3-2': 0.007, '5-4-1': -0.01, '4-5-1': -0.02, '4-2-2-2': 0.011, '4-3-2-1': -0.018, '3-4-2-1': -0.037, '3-4-1-2': -0.032 },
    style: { balanced: 0.01, possession: -0.066, counter: -0.008, direct: 0.027, press: 0.057, bus: -0.018 },
    mentality: { 0: -0.004, 1: -0.04, 2: -0.029, 3: 0.011, 4: 0.064 },
    press: { 0: -0.026, 1: -0.012, 2: 0.039 },
    line: { 0: -0.042, 1: -0.015, 2: 0.058 },
    tempo: { 0: -0.028, 1: -0.004, 2: 0.031 },
    width: { 0: -0.018, 1: 0.0, 2: 0.019 },
    build: { short: 0.015, mixed: -0.0, long: -0.015 },
    lose: { regroup: -0.008, counterpress: 0.008 },
    trap: 0.125,
  },
};
if (globalThis.__X) Object.assign(X, globalThis.__X);
export const beats = (a, b) => !!(BEATS[a] && BEATS[a][b]);

// What plan a gains from the way plan b is set up.
function against(a, b) {
  const line = b.line - 1, wide = b.width - 1, press = b.press - 1;
  let g = 0;
  // Width: wide play stretches deep and narrow defences; narrow play goes through the gaps in a wide side, and in behind a high line.
  g += 0.05 * (a.width - 1) * -(line + wide);
  // Tempo: fast play catches a high line or an attacking side out of shape; patience draws a press out, but lets a deep side settle.
  if (a.tempo === 2) g += 0.05 * line + 0.05 * Math.max(-1, Math.min(1, b.mentality - 2));
  if (a.tempo === 0) g += 0.05 * press + (b.line === 0 ? -0.05 : 0) - (b.style === 'bus' ? 0.03 : 0);
  // Build-up: long balls beat a high press and a high line, and come straight back from a deep one. Short passing
  // needs time on the ball.
  if (a.build === 'long') g += 0.05 * press + 0.05 * line;
  if (a.build === 'short') g -= 0.05 * press;
  // A counter-press only stops sides that want to break.
  if (a.lose === 'counterpress') g += b.style === 'counter' || b.style === 'bus' ? 0.05 : b.build === 'long' || b.style === 'direct' ? -0.04 : 0;
  // The trap is for runners and early balls; patient and wide sides play round it.
  if (a.trap === 'on') g += 0.04 * (b.tempo - 1) - 0.03 * wide + (b.build === 'long' ? 0.03 : 0);
  return g;
}

const NO_WIDTH = new Set(['4-3-1-2', '4-2-2-2', '4-3-2-1']);

// How well a plan hangs together.
function coherent(a) {
  let g = 0;
  const S = a.style;
  if (S === 'possession') g += (a.tempo === 0 ? 0.03 : a.tempo === 2 ? -0.03 : 0) + (a.build === 'short' ? 0.03 : a.build === 'long' ? -0.09 : 0);
  if (S === 'direct') g += (a.build === 'long' ? 0.03 : a.build === 'short' ? -0.07 : 0) + (a.tempo === 0 ? -0.05 : 0);
  if (S === 'press') g += (a.press === 2 ? 0.05 : a.press === 0 ? -0.1 : 0) + (a.line === 0 ? -0.07 : 0);
  if (S === 'counter') g += (a.tempo === 2 ? 0.03 : a.tempo === 0 ? -0.04 : 0) + (a.line === 2 ? -0.06 : 0);
  if (S === 'bus') g += (a.line === 2 ? -0.1 : 0) + (a.press === 2 ? -0.07 : 0) + (a.mentality >= 3 ? -0.05 * (a.mentality - 2) : 0);
  // A gap between the lines: pressing high in front of a deep defence, or a high line with nobody on the ball.
  if (a.press === 2 && a.line === 0) g -= 0.07;
  if (a.press === 0 && a.line === 2) g -= 0.06;
  if (a.trap === 'on' && a.line === 0) g -= 0.03;
  // Nobody out wide: a formation without wide midfielders, wingers or wing-backs, told to stay narrow, is open down
  // both sides, and the more men it sends forward the worse it gets.
  if (NO_WIDTH.has(a.formation) && a.width === 0) g -= 0.12 + 0.08 * Math.max(0, a.mentality - 2);
  // Passing it around with everyone already ahead of the ball: no way through, and nobody behind it.
  if (a.mentality === 4 && a.tempo === 0) g -= 0.1;
  if (a.mentality === 4 && S === 'possession') g -= 0.08;
  // Long balls with everyone already forward: nobody is left to win the second ball.
  if (a.mentality === 4 && (S === 'direct' || a.build === 'long')) g -= S === 'direct' && a.build === 'long' ? 0.15 : 0.07;
  return g;
}

const base = (a, trap) => {
  const B = X.base;
  let g = 0;
  for (const k of ['style', 'mentality', 'press', 'line', 'tempo', 'width', 'build', 'lose']) if (B[k]) g += B[k][a[k]] || 0;
  if (B.formation) g += B.formation[a.formation] || 0;
  // The trap is only worth anything to a side that has learned it.
  if (a.trap === 'on' && B.trap) g += B.trap * Math.max(0, Math.min(1.25, (trap - 48) / 20));
  return g;
};

// How far plan a gets the better of plan b (positive) or the other way round (negative). ta, tb: how good each side's
// offside trap is.
export function edge(a, b, ta = 60, tb = 60) {
  const s = X.style * (beats(a.style, b.style) ? 1 : beats(b.style, a.style) ? -1 : 0);
  return s + against(a, b) - against(b, a) + X.shape * (coherent(a) - coherent(b)) + base(a, ta) - base(b, tb);
}
