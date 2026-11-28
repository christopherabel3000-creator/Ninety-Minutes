// Batch 10: the last Central American and Caribbean leagues with continental places, and Oceania's
// professional league (2025-26, 2026-27 or 2026 rules). Generic league and cup names; fictional clubs in real
// towns. These leagues are semi-professional below the top level, so each has one modelled level and no
// relegation (simplification: the real leagues relegate to amateur divisions that are not modelled).

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });
const S = {
  EN: ['{T} FC', '{T} United', '{T} City', '{T} Athletic', '{T} Rovers', '{T} Wanderers', 'Real {T}', '{T} Stars', '{T} SC', 'Inter {T}', '{T} Town', 'Sporting {T}', '{T} Rangers', '{T} Warriors'],
  ES: ['Club Deportivo {T}', 'Deportivo {T}', 'Atlético {T}', 'Real {T}', 'Municipal {T}', 'Unión {T}', 'Sporting {T}', 'Club {T}', 'Juventud {T}', 'Independiente {T}', 'Racing {T}', 'Social {T}', 'Club Sport {T}', 'Atlético Municipal {T}'],
  FR: ['AS {T}', 'US {T}', 'Olympique de {T}', 'Stade {T}', 'FC {T}', 'Racing {T}', 'Union {T}', 'Étoile de {T}', 'Jeunesse {T}', 'Espoir de {T}', 'Sporting {T}', 'Avenir {T}', 'Renaissance {T}', 'Club {T}'],
  NL: ['SV {T}', '{T} Boys', 'VV {T}', 'Sport {T}', 'FC {T}', 'Excelsior {T}', 'Victoria {T}', 'Unie {T}', 'Jong {T}', 'Real {T}', 'Inter {T}', 'Sparta {T}', 'Vitesse {T}', 'Olympia {T}'],
};

export const BATCH10 = [
  {
    // Eight clubs. Opening (August to December) and Closing (January to May) seasons, each home and away, each
    // followed by two-legged semi-finals (1st against 4th, 2nd against 3rd) and a two-legged final.
    code: 'BLZ', name: 'Belize', conf: 'Central America', start: [8, 16], end: [5, 23],
    tiers: [{ name: 'Premier League', size: 8, closed: true, quality: 35, spread: 4, apcl: {
      phases: [{ name: 'Opening', from: [8, 16], to: [11, 22] }, { name: 'Closing', from: [1, 17, 1], to: [4, 25, 1] }],
      split: 'mirror2',
      po: { n: 4, legs: [2, 2], desc: 'two-legged semi-finals (1st against 4th, 2nd against 3rd) and a two-legged final' },
    } }],
    feeder: null,
    cups: [],
    suffix: S.EN,
    blocked: 'Verdes|Verdes FC|Port Layola|Altitude FC|Belmopan Bandits|Progresso FC|Benque Viejo United|San Pedro Pirates|Wagiya|Wagiya SC|Police United|Belize Defence Force',
    towns: T('Belize City:17.50:-88.20;Belmopan:17.25:-88.77;San Ignacio:17.16:-89.07;Orange Walk:18.08:-88.56;Benque Viejo:17.07:-89.14;San Pedro:17.92:-87.96;Dangriga:16.97:-88.22;Independence:16.53:-88.40'),
  },
  {
    // Ten clubs. Apertura and Clausura, each a single round (every club once); the top four play two-legged
    // semi-finals and a final. The champions of both tournaments and the best club over both reach the
    // Caribbean cup.
    code: 'DOM', name: 'Dominican Republic', conf: 'Caribbean', start: [8, 15], end: [5, 24],
    tiers: [{ name: 'Primera División', size: 10, closed: true, quality: 39, spread: 4, apcl: {
      phases: [{ name: 'Apertura', from: [8, 15], to: [11, 15] }, { name: 'Clausura', from: [1, 24, 1], to: [4, 25, 1] }],
      split: 'mirror',
      po: { n: 4, legs: [2, 2], desc: 'two-legged semi-finals (1st against 4th, 2nd against 3rd) and a two-legged final' },
    } }],
    feeder: null,
    cups: [{ name: 'Dominican Cup', final: [5, 9] }],
    suffix: S.ES,
    blocked: 'Cibao FC|Cibao|Atlético Vega Real|Vega Real|Moca FC|Atlántico FC|Atlético San Cristóbal|CA San Cristóbal|Delfines del Este|Universidad O&M|O&M FC|Atlético Pantoja|CA Pantoja|Jarabacoa FC|Salcedo FC|Club Barcelona Atlético|Inter RD|Atlético Romana',
    towns: T('Santo Domingo:18.49:-69.93:3;Santiago:19.45:-70.70;La Vega:19.22:-70.53;Moca:19.39:-70.52;Puerto Plata:19.79:-70.69;San Cristóbal:18.42:-70.11;Jarabacoa:19.12:-70.64;Salcedo:19.38:-70.42;La Romana:18.43:-68.97'),
  },
  {
    // Twelve clubs (2026-27). Ouverture and Clôture, each a single round, each followed by two-legged
    // semi-finals and a final.
    code: 'HAI', name: 'Haiti', conf: 'Caribbean', start: [11, 8], end: [5, 31],
    tiers: [{ name: 'Championnat National', size: 12, closed: true, quality: 36, spread: 4, apcl: {
      phases: [{ name: 'Ouverture', from: [11, 8], to: [2, 14, 1] }, { name: 'Clôture', from: [2, 28, 1], to: [5, 10, 1] }],
      split: 'mirror',
      po: { n: 4, legs: [2, 2], desc: 'two-legged semi-finals (1st against 4th, 2nd against 3rd) and a two-legged final' },
    } }],
    feeder: null,
    cups: [],
    suffix: S.FR,
    blocked: 'Violette AC|Violette|FICA|Tempête FC|Racing FC|America des Cayes|America FC|FC Juventus|Juventus des Cayes|Don Bosco FC|Racing Club Haïtien|Racing CH|Ouanaminthe FC|AS Capoise|Real Hope FA|Cavaly AS|Arcahaie FC|Baltimore SC|AS Mirebalais|Triomphe Liancourt|Cosmopolites SC',
    towns: T('Port-au-Prince:18.54:-72.34:2;Cap-Haïtien:19.76:-72.20:3;Les Cayes:18.19:-73.75:2;Saint-Marc:19.11:-72.69;Gonaïves:19.45:-72.69;Pétion-Ville:18.51:-72.29;Ouanaminthe:19.55:-71.72;Léogâne:18.51:-72.63'),
  },
  {
    // Ten clubs, home and away (18 games); no promotion or relegation.
    code: 'SUR', name: 'Suriname', conf: 'Caribbean', start: [10, 3], end: [5, 30],
    tiers: [{ name: 'Major League', size: 10, closed: true, quality: 34, spread: 4 }],
    feeder: null,
    cups: [],
    suffix: S.NL,
    blocked: 'Robinhood|SV Robinhood|Leo Victor|Voorwaarts|SV Voorwaarts|Inter Moengotapoe|Transvaal|SV Transvaal|Notch|Flora|Inter Wanica|PVV|Broki|SNL|Santos|Slee Juniors',
    towns: T('Paramaribo:5.85:-55.20:5;Moengo:5.62:-54.40:2;Wanica:5.79:-55.27;Nieuw Nickerie:5.93:-56.99;Abrabroki:5.83:-55.18'),
  },
  {
    // Oceania's professional league (from 2026), January to May: eight clubs from six countries, home and away
    // (14 games); then the top four play each other once for three semi-final places and the bottom four for
    // the last one; one-off semi-finals and grand final. Its champions are Oceania's club for the
    // intercontinental cup and the club world cup (the Australian club cannot represent Oceania).
    code: 'OPL', name: 'Oceania (OFC Pro League)', conf: 'Oceania', calYear: true, start: [1, 17], end: [5, 2],
    tiers: [{ name: 'Oceania Professional League', size: 8, rr: 2, closed: true, quality: 50, spread: 5,
      split: { groups: [[1, 4], [5, 8]], rr: [1, 1], names: ['Leaders group', 'Challengers group'] },
      po: { seeds: [1, 2, 3, 5], template: 'sf4', legs: [1, 1], champion: 'Champions (grand final winners)', label: 'finals', names: ['Semi-finals', 'Grand final'],
        desc: 'the top three of the Leaders group and the winner of the Challengers group play one-off semi-finals and a grand final' } }],
    feeder: null,
    cups: [],
    suffix: S.EN,
    blocked: 'Auckland FC|Bula FC|PNG Hekari|Hekari United|Solomon Kings|South Island United|Christchurch United|South Melbourne|South Melbourne FC|Tahiti United|Vanuatu United',
    towns: T('Auckland:-36.85:174.76;Suva:-18.14:178.44;Port Moresby:-9.44:147.18;Honiara:-9.43:159.95;Christchurch:-43.53:172.64;Melbourne:-37.81:144.96;Pirae:-17.53:-149.55;Port Vila:-17.73:168.32'),
  },
];
