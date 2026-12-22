// The league table, the same everywhere: a summary of what each place leads to, then the table with the lines
// between those places drawn across it. Each line is a row of its own with its meaning in words, so it is seen and
// also met when reading down the table with a screen reader.
import { rowZones, tableLines, bandList } from './places.js';

const COLS = ['Pos', 'Club', 'Played', 'Won', 'Drawn', 'Lost', 'For', 'Against', 'GD', 'Points', 'Status'];

export function leagueTable(world, code, div, rows, { caption, button, esc, mine }) {
  const { zones, notes } = rowZones(world, code, div, rows);
  const lines = tableLines(zones), bands = bandList(zones);
  const key = bands.length || notes.length ? `<h3>Places</h3><ul>${bands.map(b => `<li>${esc(b)}</li>`).join('')}${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  return `${key}<table class="league">
  <caption>${esc(caption)}</caption>
  <thead><tr>${COLS.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r, i) => `<tr class="${[r.id === mine ? 'mine' : '', zones[i].key && zones[i].kind ? `z-${zones[i].kind}` : ''].filter(Boolean).join(' ')}"><td>${r.pos}</td><th scope="row">${button(r.id)}</th><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.f}</td><td>${r.a}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td>${r.pts}</td><td>${esc(zones[i].label)}</td></tr>${lines[i] ? `<tr class="line l-${lines[i].kind || 'plain'}"><td colspan="${COLS.length}">${esc(lines[i].text)}</td></tr>` : ''}`).join('')}</tbody></table>`;
}
