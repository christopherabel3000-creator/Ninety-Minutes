// How strong each league really is, for the target ratings of every level in the game.
// Numbers are league ratings on a 0-100 world scale, from the Global Football Rankings league table of
// 28 November 2026 (which follows the Opta-style approach: every club rated on one scale from its results).
// Leagues that table does not list are estimated (marked est.), placed by their clubs' results in continental
// competition against listed leagues. null: a level not rated; it keeps the gap to the level above that it had
// before. A league rating G becomes a level's target team rating in the game as 76 + 1.04 x (G - 90.9), which
// puts England's levels where they were and the weakest leagues in the world at about 15 to 25.
export const STRENGTH_DATE = '28 November 2026';
export const toGame = g => Math.round((76 + 1.04 * (g - 90.9)) * 10) / 10;

export const LEAGUE_STRENGTH = {
  ENG: [90.9, 81.1, 75.3, 70.2, 62.6],
  // Big five and their second levels.
  ESP: [86.1, 78.6, null], GER: [86.3, 78.8, null], ITA: [85.5, 76.0, null], FRA: [85.0, 76.4, null],
  // Rest of Europe.
  POR: [81.8, 74.5], BEL: [82.8, 71.7], NED: [80.5, 69.1], TUR: [79.5, null, null], GRE: [78.2, null],
  AUT: [78.8, 68.7], SUI: [79.0, 71.7], DEN: [79.0, null], SWE: [77.2, null], NOR: [80.4, null],
  POL: [79.8, null], CZE: [79.7, 69.8], CRO: [78.6, null], SRB: [74.2, 65.0], ROU: [75.7, 65.9],
  UKR: [74.6, 61.5], RUS: [78.8, 70.7], ISR: [75.9, 68.2], CYP: [77.8, 64.0], HUN: [76.9, null],
  SVK: [74.5, null], SVN: [74.4, 62.5], BUL: [74.9, null], SCO: [76.7, 66.7, 59.7, null],
  IRL: [70.5, null], NIR: [63.0, null], WAL: [57.0], FIN: [72.7, 62.9], ISL: [66.5, null],
  BIH: [72.6], ALB: [67.0], KOS: [65.0], MKD: [64.0], MNE: [63.5], GEO: [70.9], ARM: [66.0], AZE: [75.4],
  KAZ: [71.5], BLR: [68.0], MDA: [63.0], LVA: [69.4], LTU: [64.0], EST: [62.0], LUX: [60.0], MLT: [61.0],
  FRO: [56.0], AND: [42.0], SMR: [41.5], GIB: [41.0],
  // North and Central America and the Caribbean.
  USA: [80.1], MNP: [64.0 /* est. */], USL: [68.6, 63.0 /* est. */], MEX: [80.0], CAN: [68.1],
  CRC: [75.5], HON: [73.6], GUA: [70.0], SLV: [66.0], PAN: [68.5], JAM: [62.0], TRI: [57.0], NCA: [61.0],
  BLZ: [52.0], DOM: [57.0], HAI: [54.0], SUR: [52.5],
  // South America.
  BRA: [84.0, 72.4, null], ARG: [81.6, null], COL: [79.8, 72.6], ECU: [79.6, 72.5], CHI: [78.7, 73.8],
  PAR: [78.5, 70.0], URU: [78.1, 68.5], PER: [76.2, 68.9], BOL: [75.6], VEN: [75.5],
  // Asia.
  JPN: [77.4, null, null], KOR: [75.8, 68.3], KSA: [76.5, 65.9], CHN: [69.2, null], AUS: [72.5],
  QAT: [71.9], UAE: [73.2], IRN: [73.4, null], THA: [68.0, null], IND: [64.5], IDN: [66.5], MAS: [63.5],
  VIE: [63.0], UZB: [69.5], JOR: [64.5], IRQ: [67.0], KUW: [61.5], BHR: [60.5], OMA: [61.0], SGP: [57.0],
  HKG: [55.0],
  // Africa.
  EGY: [76.0, null], MAR: [76.2, null], RSA: [73.5, null], TUN: [70.5], ALG: [75.3], NGA: [64.0],
  GHA: [63.0], SEN: [61.5], CIV: [64.0], CMR: [60.5], KEN: [58.0], TAN: [68.0], UGA: [59.0], ZAM: [63.0],
  COD: [67.0], ANG: [64.0], ETH: [55.5], ZIM: [58.0],
  // Oceania.
  OPL: [58.0],
};

// Leagues that are estimates rather than taken from the table.
export const ESTIMATED = new Set(['IRL', 'NIR', 'WAL', 'ISL', 'ALB', 'KOS', 'MKD', 'MNE', 'ARM', 'KAZ', 'BLR', 'MDA',
  'LTU', 'EST', 'LUX', 'MLT', 'FRO', 'AND', 'SMR', 'GIB', 'MNP', 'GUA', 'SLV', 'PAN', 'JAM', 'TRI', 'NCA', 'BLZ', 'DOM',
  'HAI', 'SUR', 'THA', 'IDN', 'MAS', 'VIE', 'UZB', 'JOR', 'IRQ', 'KUW', 'BHR', 'OMA', 'SGP', 'HKG', 'NGA', 'GHA', 'SEN',
  'CIV', 'CMR', 'KEN', 'TAN', 'UGA', 'ZAM', 'COD', 'ANG', 'ETH', 'ZIM', 'OPL']);

// Set each level's target rating from the table. OLD keeps what the levels were before, for converting saves.
export const OLD_QUALITY = {};
export function applyStrength(code, tiers, feeder, setFeeder) {
  const g = LEAGUE_STRENGTH[code];
  if (!g || OLD_QUALITY[code]) return;
  const old = tiers.map(t => t.quality);
  const oldF = feeder;
  OLD_QUALITY[code] = { tiers: old.slice(), feeder: oldF };
  let prevNew = null, prevOld = null;
  tiers.forEach((t, i) => {
    const q = g[i] != null ? toGame(g[i]) : prevNew - (prevOld - old[i]);
    prevNew = q; prevOld = old[i];
    t.quality = Math.round(q * 10) / 10;
  });
  if (oldF != null) setFeeder(Math.round((prevNew - (prevOld - oldF)) * 10) / 10);
}
