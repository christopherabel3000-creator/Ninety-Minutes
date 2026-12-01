import { learnFactor, STYLE_AB } from './ability.js';
import { aiStyle } from './tactics.js';
// How well our team knows each formation and team style (0 to 100). A shape the players know plays to their level;
// one they are still learning costs them a little. It grows with matches and with the Tactics training focus, and
// fades slowly when unused. Computer-run clubs know their own shape well (85).
export const AI_FAM = 85;
const FLOOR = 20;

// What a club's players know when a new manager arrives: the shape and style they have been playing.
export function arrivalFam(world, club) {
  const st = aiStyle(world, club).style || 'balanced';
  const tf = { f: { [club.formation || '4-4-2']: 80 }, s: { balanced: 70 } };
  if (st !== 'balanced') tf.s[st] = 70;
  return tf;
}
export function tfOf(world, club) {
  if (!club.tf) club.tf = arrivalFam(world, club);
  return club.tf;
}
export function famValue(world, club, formation, style) {
  if (!club || club.nt || club.id !== world.followed) return { f: AI_FAM, s: AI_FAM };
  const tf = tfOf(world, club);
  return { f: tf.f[formation] ?? 30, s: tf.s[style || 'balanced'] ?? 40 };
}
// The effect on the pitch: up to about 4% below a side that knows its shape perfectly.
export function famFactor(world, club, formation, style) {
  const v = famValue(world, club, formation, style);
  return 0.96 + 0.04 * ((v.f + v.s) / 2) / 100;
}
export function famWord(v) { return v >= 85 ? 'very well' : v >= 65 ? 'well' : v >= 45 ? 'fairly well' : v >= 30 ? 'a little' : 'hardly at all'; }

// After a match: the shape and style the team finished with.
export function noteMatchFam(world, club, formation, style) {
  if (!club || club.nt || club.id !== world.followed) return;
  const tf = tfOf(world, club);
  tf.f[formation] = Math.min(100, (tf.f[formation] ?? 30) + 4 * learnFactor(world, club, 'teach'));
  tf.s[style] = Math.min(100, (tf.s[style] ?? 40) + 4 * learnFactor(world, club, STYLE_AB[style] || 's_balanced'));
}

// Once a week: everything fades a little; the Tactics focus works on the chosen shape and style, and a little on the
// other saved tactics.
export function famWeek(world, club, tactics) {
  if (!club || club.id !== world.followed) return;
  const tf = tfOf(world, club);
  for (const o of [tf.f, tf.s]) for (const k of Object.keys(o)) o[k] = Math.max(FLOOR, o[k] - 0.5);
  if (!tactics) return;
  // How fast they learn: tactical teaching for formations, the manager's ability in each style for styles.
  const ft = learnFactor(world, club, 'teach');
  const add = (f, s, n) => { if (f) tf.f[f] = Math.min(100, (tf.f[f] ?? 30) + n * ft); if (s) tf.s[s] = Math.min(100, (tf.s[s] ?? 40) + n * learnFactor(world, club, STYLE_AB[s] || 's_balanced')); };
  add(tactics.main.formation, tactics.main.style, 7);
  for (const o of tactics.others) add(o.formation, o.style, 2);
}
