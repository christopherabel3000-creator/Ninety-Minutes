// Foreign-player rules for the leagues where they were checked against current sources (late 2026).
// reg: most foreign players registered; nonEU: most from outside the exempt group; young: extra foreign places
// for players of at most maxAge; newNonEU: most new non-EU players arriving from abroad in a season (Italy,
// plus one British player outside the quota); squad: most foreign players in a matchday squad; pitch: most on the
// pitch (in the starting eleven here). byYear: limits that change by season.
export const EU = 'AUT BEL BUL CRO CYP CZE DEN EST FIN FRA GER GRE HUN IRL ITA LVA LTU LUX MLT NED POL POR ROU SVK SVN ESP SWE'.split(' ');
export const EEA = [...EU, 'ISL', 'NOR'];
export const RULES = {
  ESP: { nonEU: 3, exempt: EEA, text: 'At most three players from outside the European Union (and the wider European Economic Area) in the squad.' },
  FRA: { nonEU: 4, exemptConf: ['CAF', 'OFC'], exempt: [...EEA, 'SUI', 'JAM', 'TRI', 'HAI', 'DOM', 'SUR', 'GUY', 'BRB', 'CUB', 'BAH'], text: 'At most four players under contract from countries outside the European Union and the European Economic Area that have no association or cooperation agreement with it (players from African and Caribbean countries are covered by such agreements).' },
  ITA: { newNonEU: 2, britExtra: 1, exempt: [...EEA, 'SUI', 'ALB'], text: 'Each season at most two new non-EU players arriving from abroad, plus one British player outside that quota; non-EU players already playing in Italy do not count.' },
  TUR: { reg: 10, young: { n: 4, maxAge: 22 }, text: 'At most 14 foreign players: 10 of any age and 4 aged 22 or under (the 10+4 rule).' },
  KSA: { reg: 8, young: { n: 2, maxAge: 23 }, squad: 8, text: 'At most 10 foreign players registered (8 of any age and 2 aged 23 or under), and 8 in a matchday squad.' },
  JPN: { squad: 5, text: 'Any number of foreign players can be registered, but at most five in a matchday squad (players from the league\'s partner nations do not count; not modelled).' },
  KOR: { squad: 5, text: 'Any number of foreign players can be registered, but at most five on the pitch or in the matchday squad.' },
  IDN: { squad: 9, pitch: 7, text: 'At most nine foreign players in a matchday squad, seven of them in the starting eleven.' },
  MEX: { reg: 9, pitch: 7, text: 'At most nine players not trained in Mexico registered, and seven on the pitch.' },
  BRA: { squad: 9, byYear: { 2027: 8, 2028: 7, 2029: 6, 2030: 5 }, text: 'At most nine foreign players in a matchday squad in 2026, falling by one a year to five from 2030.' },
  ARG: { reg: 6, squad: 5, text: 'At most six foreign players registered, five of them in a matchday squad.' },
  ECU: { reg: 8, text: 'At most eight foreign players per club.' },
  PER: { reg: 7, text: 'At most seven foreign players per club.' },
  RUS: { reg: 12, pitch: 7, text: 'At most 12 foreign players registered and seven on the pitch (from 2026-27).' },
  CHN: { reg: 6, squad: 5, pitch: 5, text: 'At most six foreign players registered in a season, five in a matchday squad and on the pitch.' },
  USA: { reg: 8, text: 'Eight international roster slots per club (the real slots can be traded, so some clubs have more; here every club has eight). Players from the United States and Canada are domestic.' },
  QAT: { reg: 10, pitch: 5, text: 'At most ten foreign players in the 28-man list, five of them on the pitch.' },
  UAE: { squad: 7, text: 'At most seven foreign players in a matchday squad.' },
  EGY: { reg: 5, young: { n: 3, maxAge: 21 }, squad: 5, text: 'At most five senior foreign players plus three young ones, and five in a matchday squad.' },
  ALG: { reg: 4, noGK: true, text: 'At most four foreign players, and no foreign goalkeepers (from 2026-27).' },
  GRE: { nonEU: 7, overAge: 23, pitch: 5, exempt: EEA, text: 'At most seven players over 23 from outside the European Union and the European Economic Area, and five of them on the pitch at once.' },
  CZE: { pitch: 5, exempt: EEA, text: 'At most five players from outside the European Union and the European Economic Area on the pitch.' },
  GER: { text: 'No limit on foreign players (the real rule asks for a number of German-trained players, which is not modelled).' },
  POL: { text: 'No limit on players from outside the European Union.' },
  SCO: { permit: [62, 58, 56, 54], text: 'Clubs in Scotland need a work permit for players from outside Britain and Ireland, as in England (here a lower standard than English clubs need at the same level).' },
};
// Countries whose players count as home players for a league that covers more than one nation.
export const HOME_OF = { USA: ['USA', 'CAN'], USL: ['USA'], AUS: ['AUS', 'NZL'], OPL: ['FIJ', 'SOL', 'VAN', 'NCL', 'TAH', 'PNG', 'SAM', 'TGA', 'NZL'], ENG: ['ENG', 'SCO', 'WAL', 'NIR', 'IRL'], SCO: ['ENG', 'SCO', 'WAL', 'NIR', 'IRL'] };
