// Batch 2: the rest of Europe's main leagues (2026-27 formats). Generic league and cup names; fictional clubs in
// real towns. Depth follows the game's rule: down to the last professional level, or the first level below it
// where players are still on contracts and transfers happen. Below that, a pool of feeder clubs.
//
// Extra tier fields used here:
//   split: { groups: [[from, to], ...], rr: [times each pair meets in each group], names, halve: 'up' | 'down' }
//   relWith: { source: 'pos', pairs: [[upperPos, lowerPos], ...], legs } (relegation/promotion play-offs between levels)
//   po.template 'step4': 4th v 7th and 5th v 6th, a two-legged semi-final, then a one-off final against 3rd
//   po.one / po.neutral: cross-group play-off with a single winner, one-off ties at neutral grounds
// calYear: the season is played within one calendar year (spring to autumn).

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });

export const BATCH2 = [
  {
    code: 'NED', name: 'Netherlands', conf: 'Europe', start: [8, 8], end: [5, 16],
    tiers: [
      { name: 'Eerste Klasse', size: 18, down: 2, quality: 71, spread: 6.5 },
      // No relegation from level 2 for the time being (KNVB decision of 2022); the period-winner play-off is
      // modelled as the six best-placed clubs below the top two.
      { name: 'Tweede Klasse', size: 20, end: [4, 23], up: 2, po: { seeds: [3, 4, 5, 6, 7, 8], template: 'qf6', legs: [2, 2, 2] }, relWith: { upperPos: 16, source: 'po', legs: 2 }, quality: 60, spread: 3 },
    ],
    // Reserve sides in the league pyramid: they must play below their first team, never above level top + 1,
    // and do not enter the cup.
    bteams: { top: 1, n: 4, name: 'Jong {P}' },
    feeder: null,
    cups: [{ name: 'Dutch Cup', final: [4, 18] }],
    suffix: ['{T} FC', 'FC {T}', 'SC {T}', 'VV {T}', 'SV {T}', 'Sparta {T}', 'Go Ahead {T}', 'Quick {T}', 'Velocitas {T}', 'HFC {T}', 'Excelsior {T}', 'Fortuna {T}', 'Holland {T}', 'Unitas {T}'],
    blocked: 'Ajax|Ajax Amsterdam|Feyenoord|Feyenoord Rotterdam|Sparta Rotterdam|Excelsior Rotterdam|PSV Eindhoven|FC Eindhoven|FC Utrecht|FC Groningen|Willem II Tilburg|Almere City|NAC Breda|NEC Nijmegen|Vitesse Arnhem|FC Twente|HFC Haarlem|PEC Zwolle|SC Heerenveen|AZ Alkmaar|SC Cambuur|MVV Maastricht|VVV Venlo|Fortuna Sittard|Roda JC|Roda JC Kerkrade|FC Den Bosch|TOP Oss|Helmond Sport|RKC Waalwijk|Go Ahead Eagles|Go Ahead Deventer|De Graafschap|FC Emmen|Telstar|FC Volendam|FC Dordrecht|ADO Den Haag|Heracles Almelo|FC Zwolle|Quick Den Haag|HFC Haarlem|Sparta Nijkerk|SC Telstar|FC Lisse|Katwijk|AFC Amsterdam|Holland Sport',
    towns: T(`Amsterdam:52.37:4.90:3;Rotterdam:51.92:4.48:3;The Hague:52.08:4.31:2;Utrecht:52.09:5.12:2;Eindhoven:51.44:5.47:2;Groningen:53.22:6.57;Tilburg:51.56:5.09;Almere:52.37:5.21;Breda:51.59:4.78;Nijmegen:51.84:5.85;Arnhem:51.98:5.91;Enschede:52.22:6.89;Haarlem:52.38:4.64;Zwolle:52.52:6.08;Heerenveen:52.96:5.92;Alkmaar:52.63:4.75;Leeuwarden:53.20:5.80;Maastricht:50.85:5.69;Venlo:51.37:6.17;Sittard:51.00:5.87;Kerkrade:50.87:6.06;Den Bosch:51.69:5.30;Oss:51.77:5.52;Helmond:51.48:5.66;Waalwijk:51.68:5.07;Deventer:52.25:6.16;Doetinchem:51.96:6.29;Emmen:52.79:6.90;Velsen:52.46:4.63;Volendam:52.50:5.07;Dordrecht:51.81:4.67;Leiden:52.16:4.49;Apeldoorn:52.21:5.97;Amersfoort:52.16:5.39;Zaandam:52.44:4.83;Almelo:52.36:6.66`),
  },
  {
    code: 'TUR', name: 'Turkey', conf: 'Europe', start: [8, 8], end: [5, 23], tiebreak: 'h2h',
    tiers: [
      { name: 'Süper Lig', size: 18, down: 3, quality: 70, spread: 6.5 },
      // 3rd goes straight to the final; 4th v 7th and 5th v 6th, a two-legged semi-final, then a one-off final at a neutral ground.
      { name: 'Birinci Lig', size: 20, end: [5, 8], up: 2, down: 3, po: { seeds: [3, 4, 5, 6, 7], template: 'step4', legs: [1, 2, 1], neutralFinal: true }, quality: 61, spread: 3 },
      // Two groups: winners promoted; 2nd to 5th play off across the groups at neutral grounds for one more place.
      { name: 'İkinci Lig', size: 18, groups: [{ name: 'White Group', lat: 39.8, lon: 28.8 }, { name: 'Red Group', lat: 38.8, lon: 36.5 }], up: 1, down: 3, po: { seeds: [2, 3, 4, 5], template: 'cross8', legs: [1, 1, 1], one: true, neutral: true }, quality: 54, spread: 3 },
    ],
    feeder: { size: 12, quality: 48 },
    cups: [{ name: 'Turkish Cup', final: [5, 14] }],
    suffix: ['{T} Gücü', '{T} Sportif', '{T} Birlikspor', '{T} Yıldızspor', '{T} Futbol Kulübü', '{T} Gençlik', '{T} Anadolu', '{T} Atletik', '{T} Dinamo', '{T} Yurdu', '{T} Ekspres', '{T} Doğanspor', '{T} Akınspor', '{T} Kartallar'],
    blocked: 'Galatasaray|Fenerbahçe|Beşiktaş|Trabzonspor|Başakşehir|Kasımpaşa|Fatih Karagümrük|Eyüpspor|Pendikspor|Ümraniyespor|Sarıyer|Tuzlaspor|Kartalspor|Bakırköyspor|Zeytinburnuspor|Beykozspor|Esenler Erokspor|Ankaragücü|Gençlerbirliği|Göztepe|Karşıyaka|Altay|Bucaspor|Bursaspor|Antalyaspor|Adana Demirspor|Adanaspor|Konyaspor|Gaziantep FK|Kayserispor|Mersin İdmanyurdu|Amedspor|Samsunspor|Eskişehirspor|Denizlispor|Sakaryaspor|Kocaelispor|Malatyaspor|Erzurumspor|Sivasspor|Manisa FK|Hatayspor|Kahramanmaraşspor|Şanlıurfaspor|Vanspor|Balıkesirspor|Bodrumspor|Alanyaspor|Çorum FK|Rizespor|Giresunspor|Orduspor|Zonguldakspor|Boluspor|Düzcespor|Kırklarelispor|Isparta 32 Spor|Afyonspor|Uşakspor|Kütahyaspor|Elazığspor|Batman Petrolspor|Mardin 1969|Iğdır FK|Karabükspor|Bandırmaspor|İnegölspor|Serikspor|Menemen FK|Gebzespor|Fethiyespor|Osmaniyespor|Adıyamanspor|Erzincanspor|Artvin Hopaspor|Kastamonuspor|Sinopspor|Muğlaspor|Tokatspor|Amasyaspor|Nevşehirspor|Aksarayspor|Niğdespor|Yozgatspor|Kırıkkalespor|Karamanspor',
    towns: T(`Kadıköy:40.99:29.03;Üsküdar:41.02:29.02;Bakırköy:40.98:28.87;Fatih:41.02:28.95;Kartal:40.90:29.19;Pendik:40.88:29.25;Ümraniye:41.03:29.10;Sarıyer:41.17:29.05;Esenler:41.04:28.88;Zeytinburnu:40.99:28.90;Başakşehir:41.09:28.80;Tuzla:40.82:29.30;Beykoz:41.13:29.10;Eyüp:41.05:28.93;Beşiktaş:41.04:29.01;Ankara:39.93:32.86:3;İzmir:38.42:27.14:3;Bursa:40.19:29.06:2;Antalya:36.90:30.70:2;Adana:37.00:35.32:2;Konya:37.87:32.48:2;Gaziantep:37.07:37.38:2;Kayseri:38.73:35.48;Mersin:36.80:34.63;Diyarbakır:37.91:40.24;Samsun:41.29:36.33;Trabzon:41.00:39.72;Eskişehir:39.78:30.52;Denizli:37.78:29.09;Sakarya:40.78:30.40;Kocaeli:40.77:29.92;Malatya:38.36:38.31;Erzurum:39.90:41.27;Sivas:39.75:37.02;Manisa:38.61:27.43;Hatay:36.20:36.16;Kahramanmaraş:37.58:36.94;Şanlıurfa:37.16:38.80;Van:38.49:43.38;Balıkesir:39.65:27.88;Aydın:37.85:27.85;Muğla:37.22:28.36;Bodrum:37.04:27.43;Alanya:36.54:32.00;Tekirdağ:40.98:27.51;Edirne:41.68:26.56;Çorum:40.55:34.95;Rize:41.03:40.52;Giresun:40.91:38.39;Ordu:40.98:37.88;Zonguldak:41.45:31.79;Bolu:40.74:31.61;Düzce:40.84:31.16;Kırklareli:41.73:27.22;Çanakkale:40.15:26.41;Isparta:37.76:30.55;Afyon:38.76:30.54;Uşak:38.68:29.41;Kütahya:39.42:29.98;Elazığ:38.67:39.22;Batman:37.89:41.13;Mardin:37.31:40.73;Iğdır:39.92:44.05;Amasya:40.65:35.83;Tokat:40.31:36.55;Karaman:37.18:33.22;Niğde:37.97:34.68;Aksaray:38.37:34.03;Nevşehir:38.62:34.71;Yozgat:39.82:34.81;Kırıkkale:39.85:33.51;Karabük:41.20:32.63;Bandırma:40.35:27.98;İnegöl:40.08:29.51;Serik:36.92:31.10;Menemen:38.61:27.07;Gebze:40.80:29.43;Fethiye:36.62:29.12;Osmaniye:37.07:36.25;Adıyaman:37.76:38.28;Erzincan:39.75:39.49;Kastamonu:41.38:33.78`),
  },
  {
    code: 'GRE', name: 'Greece', conf: 'Europe', start: [8, 22], end: [5, 20],
    tiers: [
      // After 26 games: 1st to 4th play for the title, 5th to 8th for a European place, 9th to 14th to stay up,
      // all home and away, keeping their points; the bottom two go down.
      { name: 'Proti Ethniki', size: 14, split: { groups: [[1, 4], [5, 8], [9, 14]], rr: [2, 2, 2], names: ['Championship play-off', 'Europe play-off', 'Relegation play-out'] }, down: 2, quality: 66, spread: 6 },
      // From 2026-27 a single league of 16: home and away, the top two up, the bottom four down.
      { name: 'Defteri Ethniki', size: 16, up: 2, down: 4, quality: 55, spread: 3 },
    ],
    feeder: { size: 10, quality: 49 },
    cups: [{ name: 'Greek Cup', twoLegSemis: true, final: [5, 9] }],
    suffix: ['AE {T}', 'AO {T}', 'GS {T}', 'PAE {T}', '{T} FC', 'Ethnikos {T}', 'Apollon {T}', 'Doxa {T}', 'Niki {T}', 'Thyella {T}', 'Asteras {T}', 'Atromitos {T}', 'Panionios {T}', 'Iraklis {T}'],
    blocked: 'Olympiacos Piraeus|Panathinaikos Athens|AEK Athens|PAOK Thessaloniki|Aris Thessaloniki|Iraklis Thessaloniki|OFI Heraklion|Ergotelis Heraklion|Asteras Tripolis|PAS Ioannina|AE Larissa|Panetolikos Agrinio|Atromitos Peristeri|AE Kifisia|Levadiakos Levadia|Volos FC|Panserraikos Serres|Doxa Drama|Niki Volos|Apollon Smyrnis|Kallithea FC|Panionios Nea Smyrni|Ethnikos Piraeus|Proodeftiki Nikaia|Kalamata FC|AO Xanthi|Xanthi FC|Kavala FC|Veria FC|Lamia FC|Chania FC|Rodos FC|Trikala FC|Kozani FC|Thyella Patras|Panachaiki Patras|AO Kerkyra|Apollon Larissa|Asteras Vlachioti|Anagennisi Karditsa|Athens Kallithea|Marko|Egaleo|Ilisiakos',
    towns: T(`Athens:37.98:23.73:3;Piraeus:37.94:23.65:2;Thessaloniki:40.64:22.94:3;Patras:38.25:21.73;Heraklion:35.34:25.13:2;Larissa:39.64:22.42;Volos:39.36:22.94;Ioannina:39.66:20.85;Chania:35.51:24.02;Agrinio:38.62:21.41;Kalamata:37.04:22.11;Serres:41.09:23.55;Xanthi:41.14:24.89;Kavala:40.94:24.41;Drama:41.15:24.15;Katerini:40.27:22.50;Veria:40.52:22.20;Lamia:38.90:22.43;Tripoli:37.51:22.37;Rhodes:36.43:28.22;Chalkida:38.46:23.60;Kozani:40.30:21.79;Trikala:39.56:21.77;Karditsa:39.36:21.92;Komotini:41.12:25.40;Alexandroupoli:40.85:25.87;Giannitsa:40.79:22.41;Kallithea:37.96:23.70;Peristeri:38.01:23.69;Nea Smyrni:37.95:23.71;Marousi:38.05:23.81;Kifisia:38.07:23.81;Levadia:38.44:22.88;Corfu:39.62:19.92;Rethymno:35.37:24.47;Pyrgos:37.67:21.44;Nafplio:37.57:22.80;Florina:40.78:21.41;Edessa:40.80:22.05;Kilkis:40.99:22.88;Sparta:37.07:22.43`),
  },
  {
    code: 'AUT', name: 'Austria', conf: 'Europe', start: [7, 25], end: [5, 23], breaks: [[12, 14, 2, 6]],
    tiers: [
      // After 22 games the table splits into two groups of six, points halved (rounded down), home and away;
      // the bottom club of the qualifying group goes down.
      { name: 'Bundesliga', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [2, 2], names: ['Championship group', 'Qualifying group'], halve: 'down' }, down: 1, quality: 65, spread: 5.5 },
      { name: 'Zweite Liga', size: 16, end: [5, 22], up: 1, down: 2, quality: 56, spread: 3 },
    ],
    feeder: { size: 8, quality: 50 },
    cups: [{ name: 'Austrian Cup', lowerHosts: true, final: [5, 1] }],
    suffix: ['SK {T}', 'SV {T}', 'FC {T}', 'ASK {T}', 'SC {T}', 'Union {T}', 'Admira {T}', 'Sturm {T}', 'Rapid {T}', 'Wacker {T}', 'Vorwärts {T}', 'Blau-Weiß {T}', 'Austria {T}', 'Sportunion {T}'],
    blocked: 'Austria Wien|Austria Vienna|Rapid Wien|Rapid Vienna|Sturm Graz|SK Sturm Graz|Grazer AK|ASK Graz|LASK Linz|Blau-Weiß Linz|Red Bull Salzburg|RB Salzburg|Austria Salzburg|SV Austria Salzburg|Wacker Innsbruck|WSG Tirol|Austria Klagenfurt|SK Austria Klagenfurt|Wolfsberger AC|TSV Hartberg|SCR Altach|SC Rheindorf Altach|SV Ried|Austria Lustenau|SC Austria Lustenau|FC Dornbirn|SV Horn|SKN St. Pölten|First Vienna|Admira Wacker|Admira Mödling|FC Liefering|Kapfenberger SV|SV Kapfenberg|Floridsdorfer AC|Vorwärts Steyr|SK Vorwärts Steyr|FC Wels|SC Wiener Neustadt|DSV Leoben|FC Kufstein|SV Mattersburg|SC Bregenz|Austria Kärnten|FC Kärnten|SV Stripfing|SV Lafnitz|ASK Klagenfurt|Union Gurten|SC Schwaz|SV Wörgl',
    towns: T(`Vienna:48.21:16.37:4;Graz:47.07:15.44:2;Linz:48.31:14.29:2;Salzburg:47.81:13.04:2;Innsbruck:47.27:11.40;Klagenfurt:46.62:14.31;Villach:46.61:13.85;Wels:48.17:14.03;St. Pölten:48.20:15.62;Dornbirn:47.41:9.74;Steyr:48.04:14.42;Wolfsberg:46.84:14.84;Hartberg:47.28:15.97;Altach:47.35:9.65;Ried:48.21:13.49;Lustenau:47.43:9.66;Wiener Neustadt:47.81:16.24;Kapfenberg:47.44:15.29;Amstetten:48.12:14.87;Horn:48.66:15.66;Leoben:47.38:15.09;Bregenz:47.50:9.75;Kufstein:47.58:12.17;Mödling:48.09:16.29;Traiskirchen:48.01:16.29;Hohenems:47.37:9.69;Lienz:46.83:12.77;Gleisdorf:47.10:15.71;Weiz:47.22:15.62;Pasching:48.26:14.21;Baden:48.01:16.23;Eisenstadt:47.85:16.52;Schwechat:48.14:16.48;Feldkirch:47.24:9.60;Spittal:46.80:13.49`),
  },
  {
    code: 'SUI', name: 'Switzerland', conf: 'Europe', start: [7, 25], end: [5, 23], breaks: [[12, 21, 1, 24]],
    tiers: [
      // After 33 games: top six and bottom six, five more games each, keeping their points. 12th goes down;
      // 11th plays 2nd in the level below over two legs.
      { name: 'Super League', size: 12, rr: 3, split: { groups: [[1, 6], [7, 12]], rr: [1, 1], names: ['Championship group', 'Relegation group'] }, down: 1, quality: 66, spread: 5.5 },
      { name: 'Challenge League', size: 10, rr: 4, end: [5, 22], up: 1, down: 1, relWith: { source: 'pos', pairs: [[11, 2]], legs: 2 }, quality: 56, spread: 3 },
    ],
    feeder: { size: 6, quality: 50 },
    cups: [{ name: 'Swiss Cup', lowerHosts: true, final: [5, 30] }],
    suffix: ['FC {T}', '{T} FC', 'SC {T}', 'AC {T}', 'Racing {T}', 'Étoile {T}', 'Concordia {T}', 'Sportclub {T}', 'Union {T}', 'Olympique {T}', 'FC Stade {T}', 'SV {T}', 'Young Fellows {T}', 'Red Star {T}'],
    blocked: 'FC Zürich|FC Basel|FC Luzern|FC St. Gallen|FC Lugano|FC Winterthur|FC Sion|FC Thun|FC Aarau|FC Schaffhausen|FC Wil|AC Bellinzona|FC Lausanne|FC Lausanne-Sport|Yverdon-Sport|FC Baden|SC Kriens|FC Biel|FC Chiasso|Neuchâtel Xamax|FC Vaduz|FC Stade Lausanne|FC Stade Nyonnais|Étoile Carouge|FC La Chaux-de-Fonds|FC Grenchen|FC Solothurn|FC Chur|FC Zug|FC Schwyz|SR Delémont|FC Fribourg|Grasshopper Zürich|Young Boys Bern|Servette Geneva|FC Servette|SC Brühl|Young Fellows Zürich|Red Star Zürich|FC Bern|FC Geneva',
    towns: T(`Zürich:47.38:8.54:3;Geneva:46.20:6.14:2;Basel:47.56:7.59:2;Bern:46.95:7.45:2;Lausanne:46.52:6.63:2;Lucerne:47.05:8.31;St. Gallen:47.42:9.38;Lugano:46.01:8.96;Winterthur:47.50:8.72;Sion:46.23:7.36;Thun:46.76:7.63;Aarau:47.39:8.04;Schaffhausen:47.70:8.63;Wil:47.46:9.05;Bellinzona:46.19:9.02;Yverdon:46.78:6.64;Neuchâtel:46.99:6.93;Baden:47.47:8.31;Kriens:47.03:8.28;Biel:47.14:7.25;Chiasso:45.83:9.03;Fribourg:46.81:7.16;Grenchen:47.19:7.40;Solothurn:47.21:7.54;Chur:46.85:9.53;Zug:47.17:8.52;Schwyz:47.02:8.65;Delémont:47.36:7.34;La Chaux-de-Fonds:47.10:6.83;Nyon:46.38:6.24;Carouge:46.18:6.14`),
  },
  {
    code: 'DEN', name: 'Denmark', conf: 'Europe', start: [7, 17], end: [5, 24], breaks: [[12, 8, 2, 13]],
    tiers: [
      // After 22 games: two groups of six, home and away, keeping their points; the bottom two go down.
      { name: 'Superligaen', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [2, 2], names: ['Championship round', 'Qualification round'] }, down: 2, quality: 66, spread: 5.5 },
      { name: 'Første Division', size: 12, split: { groups: [[1, 6], [7, 12]], rr: [2, 2], names: ['Promotion group', 'Relegation group'] }, up: 2, down: 2, quality: 57, spread: 3 },
    ],
    feeder: { size: 8, quality: 50 },
    cups: [{ name: 'Danish Cup', lowerHosts: true, twoLegSemis: true, final: [5, 14] }],
    suffix: ['{T} Boldklub', 'BK {T}', '{T} IF', '{T} FC', 'FC {T}', 'AC {T}', '{T} Fremad', 'IK {T}', 'Boldklubben {T}', '{T} United', '{T} BK', '{T} Fodbold', 'B {T}', '{T} GIF'],
    blocked: 'FC Copenhagen|FC København|Brøndby IF|Aarhus GF|OB Odense|Odense Boldklub|Aalborg BK|Esbjerg fB|Randers FC|Kolding IF|AC Horsens|Vejle Boldklub|Vejle BK|FC Midtjylland|Silkeborg IF|Viborg FF|Lyngby Boldklub|Lyngby BK|Hvidovre IF|HB Køge|FC Roskilde|Næstved BK|Næstved Boldklub|FC Helsingør|Hillerød Fodbold|FC Fredericia|Hobro IK|Skive IK|Sønderjyske|FC Nordsjælland|Vendsyssel FF|AB Gladsaxe|KB Copenhagen|BK Frem|Thisted FC|Middelfart Boldklub|Nykøbing FC|Fremad Amager|Svendborg fB|Holstebro Boldklub|Herning Fremad|Ballerup IF|Hellerup IK|Slagelse BI',
    towns: T(`Copenhagen:55.68:12.57:4;Aarhus:56.16:10.20:2;Odense:55.40:10.39:2;Aalborg:57.05:9.92:2;Esbjerg:55.48:8.45;Randers:56.46:10.04;Kolding:55.49:9.47;Horsens:55.86:9.85;Vejle:55.71:9.54;Herning:56.14:8.97;Silkeborg:56.17:9.55;Viborg:56.45:9.40;Brøndby:55.65:12.42;Lyngby:55.77:12.50;Hvidovre:55.64:12.48;Køge:55.46:12.18;Roskilde:55.64:12.08;Næstved:55.23:11.76;Helsingør:56.04:12.61;Hillerød:55.93:12.31;Fredericia:55.57:9.75;Hobro:56.64:9.79;Skive:56.57:9.03;Haderslev:55.25:9.49;Sønderborg:54.91:9.79;Hjørring:57.46:9.98;Frederikshavn:57.44:10.54;Holstebro:56.36:8.62;Middelfart:55.51:9.73;Nykøbing:54.77:11.87;Slagelse:55.40:11.35;Ballerup:55.73:12.36;Hellerup:55.73:12.57;Thisted:56.96:8.70;Svendborg:55.06:10.61`),
  },
  {
    code: 'SWE', name: 'Sweden', conf: 'Europe', calYear: true, start: [4, 4], end: [11, 8],
    tiers: [
      // Calendar-year season. 15th and 16th go down; 14th plays 3rd in the level below over two legs.
      { name: 'Allsvenskan', size: 16, down: 2, quality: 62, spread: 5 },
      // Simplified: the play-offs against the level below (13th and 14th) are not modelled; the bottom two go down.
      { name: 'Superettan', size: 16, up: 2, down: 2, relWith: { source: 'pos', pairs: [[14, 3]], legs: 2 }, quality: 54, spread: 3 },
    ],
    feeder: { size: 8, quality: 48 },
    // Simplified: the real cup final is in May of the following year; here it ends with the league season.
    cups: [{ name: 'Swedish Cup', final: [11, 1] }],
    suffix: ['{T} IF', '{T} FF', '{T} BK', 'IFK {T}', 'IK {T}', '{T} AIK', '{T} SK', '{T} FK', 'BK {T}', '{T} United', 'IF {T}', '{T} GoIF', '{T} BoIS', '{T} IS'],
    blocked: 'IFK Göteborg|IFK Norrköping|Malmö FF|AIK|Djurgårdens IF|Hammarby IF|IK Sirius|Kalmar FF|Örebro SK|Halmstads BK|GIF Sundsvall|Östersunds FK|IFK Värnamo|Jönköpings Södra|Västerås SK|IF Elfsborg|Degerfors IF|Varbergs BoIS|Trelleborgs FF|Landskrona BoIS|Falkenbergs FF|Mjällby AIF|BK Häcken|GAIS|Örgryte IS|IF Brommapojkarna|IFK Luleå|Umeå FC|Gefle IF|Sandvikens IF|Utsiktens BK|Östers IF|Skövde AIK|Helsingborgs IF|Ljungskile SK|AFC Eskilstuna|Dalkurd FF|Norrby IF|IK Brage|Motala AIF|Linköping City|Karlstad BK|IFK Malmö|Uppsala IF',
    towns: T(`Stockholm:59.33:18.07:4;Gothenburg:57.71:11.97:3;Malmö:55.60:13.00:2;Uppsala:59.86:17.64;Norrköping:58.59:16.18;Helsingborg:56.05:12.69;Kalmar:56.66:16.36;Örebro:59.27:15.21;Halmstad:56.67:12.86;Sundsvall:62.39:17.31;Östersund:63.18:14.64;Värnamo:57.19:14.04;Jönköping:57.78:14.16;Västerås:59.61:16.55;Linköping:58.41:15.62;Borås:57.72:12.94;Eskilstuna:59.37:16.51;Umeå:63.83:20.26;Luleå:65.58:22.15;Gävle:60.67:17.14;Degerfors:59.24:14.43;Varberg:57.11:12.25;Trelleborg:55.38:13.16;Landskrona:55.87:12.83;Falkenberg:56.90:12.49;Sölvesborg:56.05:14.58;Sollentuna:59.43:17.95;Södertälje:59.20:17.63;Karlstad:59.40:13.51;Växjö:56.88:14.81;Skövde:58.39:13.85;Kristianstad:56.03:14.16;Ljungskile:58.22:11.92;Falun:60.61:15.63;Motala:58.54:15.04`),
  },
  {
    code: 'NOR', name: 'Norway', conf: 'Europe', calYear: true, start: [4, 6], end: [11, 29],
    tiers: [
      { name: 'Eliteserien', size: 16, down: 2, quality: 62, spread: 5 },
      // 3rd to 6th play off; the winner meets 14th in the level above over two legs.
      { name: 'Førstedivisjon', size: 16, up: 2, down: 2, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [1, 1] }, relWith: { upperPos: 14, source: 'po', legs: 2 }, quality: 53, spread: 3 },
    ],
    feeder: { size: 8, quality: 47 },
    cups: [{ name: 'Norwegian Cup', lowerHosts: true, final: [12, 5] }],
    suffix: ['{T} IL', '{T} FK', '{T} BK', 'IF {T}', '{T} SK', 'FK {T}', '{T} Fotball', '{T} IF', 'SK {T}', '{T} Kameratene', '{T} Ballklubb', '{T} Turn', '{T} Idrettslag', '{T} Sportsklubb'],
    blocked: 'Rosenborg BK|Molde FK|FK Bodø/Glimt|SK Brann|Viking FK|Vålerenga|Lillestrøm SK|Strømsgodset IF|Sarpsborg 08|Fredrikstad FK|Tromsø IL|Aalesunds FK|FK Haugesund|Sandefjord Fotball|Hamarkameratene|Odds BK|IK Start|Kristiansund BK|Stabæk|Sandnes Ulf|Kongsvinger IL|FK Jerv|Mjøndalen IF|Raufoss IL|Ranheim IL|Åsane Fotball|Moss FK|Egersund IK|FK Lyn|Lyn Oslo|Skeid|Sogndal IL|Bryne FK|Levanger FK|Hønefoss BK|Tromsdalen UIL|Lillehammer FK|Steinkjer FK|Florø SK|KFUM Oslo|Kristiansund FK|Tønsberg FK|Larvik Turn|Skien FK|Drammen FK|Bergen FK|Oslo FK|Stavanger IF|Trondheim FK',
    towns: T(`Oslo:59.91:10.75:4;Bergen:60.39:5.32:2;Trondheim:63.43:10.40:2;Stavanger:58.97:5.73:2;Kristiansand:58.15:8.00;Drammen:59.74:10.20;Fredrikstad:59.22:10.93;Sarpsborg:59.28:11.11;Tromsø:69.65:18.96;Bodø:67.28:14.40;Molde:62.74:7.16;Ålesund:62.47:6.15;Haugesund:59.41:5.27;Sandefjord:59.13:10.22;Lillestrøm:59.96:11.05;Hamar:60.79:11.07;Lillehammer:61.12:10.47;Skien:59.21:9.61;Sandnes:58.85:5.74;Kongsvinger:60.19:12.00;Grimstad:58.34:8.59;Mjøndalen:59.75:10.02;Raufoss:60.73:10.61;Ranheim:63.42:10.53;Moss:59.43:10.66;Egersund:58.45:6.00;Florø:61.60:5.03;Steinkjer:64.01:11.50;Tønsberg:59.27:10.41;Larvik:59.05:10.03;Kristiansund:63.11:7.73;Hønefoss:60.17:10.25;Sogndal:61.23:7.10;Levanger:63.75:11.30;Bryne:58.73:5.65`),
  },
  {
    code: 'POL', name: 'Poland', conf: 'Europe', start: [7, 18], end: [5, 23], breaks: [[12, 21, 1, 31]],
    tiers: [
      { name: 'Ekstraklasa', size: 18, down: 3, quality: 64, spread: 5 },
      // 3rd to 6th play one-off semi-finals and a final at the higher-placed club.
      { name: 'Pierwsza Liga', size: 18, up: 2, down: 3, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [1, 1] }, quality: 56, spread: 3 },
    ],
    feeder: { size: 12, quality: 50 },
    cups: [{ name: 'Polish Cup', lowerHosts: true, final: [5, 2] }],
    suffix: ['KS {T}', '{T} KS', 'MKS {T}', 'GKS {T}', 'Stal {T}', 'Górnik {T}', 'Polonia {T}', 'Sparta {T}', 'Olimpia {T}', 'Unia {T}', 'Zagłębie {T}', 'Motor {T}', 'Pogoń {T}', 'Odra {T}'],
    blocked: 'Legia Warszawa|Legia Warsaw|Polonia Warszawa|Polonia Warsaw|Wisła Kraków|Wisła Płock|Cracovia|Lech Poznań|Warta Poznań|Lechia Gdańsk|Arka Gdynia|Pogoń Szczecin|Zawisza Bydgoszcz|Motor Lublin|Jagiellonia Białystok|GKS Katowice|Ruch Chorzów|Górnik Zabrze|Piast Gliwice|Podbeskidzie Bielsko-Biała|Korona Kielce|Stal Rzeszów|Resovia Rzeszów|Radomiak Radom|Raków Częstochowa|Zagłębie Sosnowiec|GKS Tychy|ROW Rybnik|Odra Opole|Stomil Olsztyn|Elana Toruń|Miedź Legnica|Zagłębie Lubin|Bruk-Bet Termalica Nieciecza|Stal Mielec|Górnik Łęczna|Chrobry Głogów|Stal Stalowa Wola|Warta Grodzisk|Puszcza Niepołomice|Znicz Pruszków|Olimpia Elbląg|Polonia Bytom|Widzew Łódź|ŁKS Łódź|Śląsk Wrocław|GKS Jastrzębie|Sandecja Nowy Sącz|Unia Tarnów|Pogoń Siedlce|Olimpia Grudziądz|GKS Bełchatów|Stal Gorzów|Unia Rybnik|Gwarek Zabrze|Polonia Gdańsk|Górnik Wałbrzych|Motor Lubawa|Sparta Wrocław',
    towns: T(`Warsaw:52.23:21.01:3;Kraków:50.06:19.94:2;Łódź:51.76:19.46:2;Wrocław:51.11:17.03:2;Poznań:52.41:16.93:2;Gdańsk:54.35:18.65;Gdynia:54.52:18.53;Szczecin:53.43:14.55;Bydgoszcz:53.12:18.01;Lublin:51.25:22.57;Białystok:53.13:23.16;Katowice:50.26:19.02;Chorzów:50.30:18.95;Zabrze:50.32:18.79;Gliwice:50.29:18.67;Bielsko-Biała:49.82:19.04;Kielce:50.87:20.63;Rzeszów:50.04:22.00;Radom:51.40:21.15;Płock:52.55:19.70;Częstochowa:50.81:19.12;Sosnowiec:50.29:19.10;Tychy:50.12:19.00;Rybnik:50.10:18.55;Opole:50.67:17.92;Olsztyn:53.78:20.48;Toruń:53.01:18.60;Legnica:51.21:16.16;Lubin:51.40:16.20;Nieciecza:50.03:20.88;Mielec:50.29:21.42;Łęczna:51.30:22.88;Głogów:51.66:16.08;Stalowa Wola:50.58:22.05;Grodzisk:52.11:16.37;Niepołomice:50.03:20.22;Pruszków:52.17:20.81;Elbląg:54.16:19.40;Koszalin:54.19:16.17;Zielona Góra:51.94:15.51;Gorzów:52.73:15.24;Siedlce:52.17:22.29;Nowy Sącz:49.62:20.69;Tarnów:50.01:20.99;Jastrzębie:49.95:18.59`),
  },
  {
    code: 'CZE', name: 'Czech Republic', conf: 'Europe', start: [7, 18], end: [5, 23], breaks: [[12, 20, 2, 1]],
    tiers: [
      // After 30 games: championship group (1st to 6th), play-off group (7th to 10th) and relegation group
      // (11th to 16th), each playing once more, keeping their points. 16th goes down; 15th and 14th play
      // 2nd and 3rd in the level below over two legs. (The real 7th-10th stage is a knockout; simplified.)
      { name: 'První Liga', size: 16, split: { groups: [[1, 6], [7, 10], [11, 16]], rr: [1, 1, 1], names: ['Championship group', 'Play-off group', 'Relegation group'] }, down: 1, quality: 65, spread: 5 },
      { name: 'Druhá Liga', size: 16, up: 1, down: 2, relWith: { source: 'pos', pairs: [[15, 2], [14, 3]], legs: 2 }, quality: 55, spread: 3 },
    ],
    feeder: { size: 8, quality: 49 },
    cups: [{ name: 'Czech Cup', lowerHosts: true, final: [5, 20] }],
    suffix: ['FK {T}', 'SK {T}', 'FC {T}', 'Baník {T}', 'Slavoj {T}', 'Viktoria {T}', 'Dukla {T}', 'Slovan {T}', 'Bohemians {T}', 'Tatran {T}', 'Jiskra {T}', 'Spartak {T}', 'Dynamo {T}', 'Sigma {T}'],
    blocked: 'Sparta Prague|Slavia Prague|Bohemians Prague|Dukla Prague|Viktoria Žižkov|Viktoria Plzeň|Baník Ostrava|Baník Sokolov|Slovan Liberec|Sigma Olomouc|Zbrojovka Brno|FC Zbrojovka Brno|Hradec Králové|FK Pardubice|FC Zlín|FK Jablonec|FK Teplice|FK Mladá Boleslav|MFK Karviná|Dynamo České Budějovice|FK Ústí nad Labem|FC Vysočina Jihlava|SFC Opava|1. FK Příbram|FC Slovácko|SK Prostějov|FC Táborsko|FC Sellier & Bellot Vlašim|FK Třinec|MFK Chrudim|FK Varnsdorf|SK Líšeň|Hanácká Slavia Kroměříž|Baník Most|SK Kladno|FC Karlovy Vary|1. SC Znojmo|FK Frýdek-Místek|MFK Havířov|FC Chomutov|FK Viktoria Žižkov|SK Slavia Praha|AC Sparta Praha|Spartak Trnava',
    towns: T(`Prague:50.08:14.44:4;Brno:49.20:16.61:2;Ostrava:49.82:18.26:2;Plzeň:49.75:13.38;Liberec:50.77:15.06;Olomouc:49.59:17.25;Hradec Králové:50.21:15.83;Pardubice:50.04:15.78;Zlín:49.23:17.67;Jablonec:50.72:15.17;Teplice:50.64:13.82;Mladá Boleslav:50.41:14.90;Karviná:49.85:18.54;České Budějovice:48.97:14.47;Ústí nad Labem:50.66:14.03;Jihlava:49.40:15.59;Opava:49.94:17.90;Příbram:49.69:14.01;Uherské Hradiště:49.07:17.46;Prostějov:49.47:17.11;Tábor:49.41:14.68;Vlašim:49.71:14.90;Třinec:49.68:18.67;Chrudim:49.95:15.80;Varnsdorf:50.91:14.62;Kroměříž:49.30:17.39;Most:50.50:13.64;Kladno:50.15:14.10;Karlovy Vary:50.23:12.87;Znojmo:48.86:16.05;Sokolov:50.18:12.64;Frýdek-Místek:49.68:18.35;Havířov:49.78:18.43;Chomutov:50.46:13.42`),
  },
  {
    code: 'CRO', name: 'Croatia', conf: 'Europe', start: [7, 18], end: [5, 23], breaks: [[12, 21, 1, 24]],
    tiers: [
      // Ten clubs meet four times. 10th goes down; 9th plays 2nd in the level below over two legs.
      { name: 'Prva Liga', size: 10, rr: 4, down: 1, quality: 63, spread: 5 },
      { name: 'Druga Liga', size: 16, up: 1, down: 3, relWith: { source: 'pos', pairs: [[9, 2]], legs: 2 }, quality: 53, spread: 3 },
    ],
    feeder: { size: 6, quality: 47 },
    cups: [{ name: 'Croatian Cup', lowerHosts: true, final: [5, 20] }],
    suffix: ['NK {T}', 'HNK {T}', '{T} NK', 'FC {T}', 'Croatia {T}', 'Jadran {T}', 'Slaven {T}', 'Lokomotiva {T}', 'Dinamo {T}', 'Istra {T}', 'Marsonia {T}', 'Zrinski {T}', 'Sloga {T}', 'Polet {T}'],
    blocked: 'Dinamo Zagreb|GNK Dinamo Zagreb|Hajduk Split|HNK Hajduk Split|HNK Rijeka|NK Osijek|NK Varaždin|HNK Šibenik|NK Zadar|HNK Gorica|NK Lokomotiva|Lokomotiva Zagreb|NK Istra 1961|Istra Pula|NK Slaven Belupo|Slaven Koprivnica|NK Rudeš|NK Solin|NK Dugopolje|HNK Vukovar|NK Sesvete|NK Zagreb|NK Inter Zaprešić|NK Karlovac|HNK Cibalia|NK Sisak|NK Dubrovnik|NK Bjelovar|NK Međimurje|NK Marsonia|NK Segesta|NK Pomorac|NK Croatia Zmijavci|NK Jarun|NK Kustošija|HNK Orijent|NK Opatija|NK Zrinski|HNK Split|NK Split|NK Rijeka|NK Pula|Jadran Poreč|NK Jadran',
    towns: T(`Zagreb:45.81:15.98:4;Split:43.51:16.44:2;Rijeka:45.33:14.44:2;Osijek:45.55:18.69:2;Zadar:44.12:15.23;Pula:44.87:13.85;Slavonski Brod:45.16:18.02;Karlovac:45.49:15.55;Varaždin:46.31:16.34;Šibenik:43.73:15.90;Sisak:45.47:16.38;Velika Gorica:45.71:16.08;Vukovar:45.35:19.00;Koprivnica:46.16:16.83;Vinkovci:45.29:18.80;Dubrovnik:42.65:18.09;Bjelovar:45.90:16.84;Čakovec:46.38:16.43;Solin:43.54:16.49;Dugopolje:43.58:16.60;Zaprešić:45.86:15.81;Sesvete:45.83:16.11;Požega:45.34:17.68;Đakovo:45.31:18.41;Virovitica:45.83:17.38;Makarska:43.30:17.02;Knin:44.04:16.20;Poreč:45.23:13.59`),
  },
  {
    code: 'SRB', name: 'Serbia', conf: 'Europe', start: [7, 18], end: [5, 23], breaks: [[12, 21, 2, 7]],
    tiers: [
      // 14 clubs in 2026-27: after 26 games the top six play home and away again and the bottom eight once more,
      // keeping their points. Simplified: two go down (the real season sends four down to reach 12 clubs in 2027-28).
      { name: 'Superliga', size: 14, split: { groups: [[1, 6], [7, 14]], rr: [2, 1], names: ['Championship round', 'Relegation round'] }, down: 2, quality: 61, spread: 5.5 },
      { name: 'Prva Liga', size: 16, split: { groups: [[1, 8], [9, 16]], rr: [1, 1], names: ['Promotion round', 'Relegation round'] }, up: 2, down: 2, quality: 51, spread: 3 },
    ],
    feeder: { size: 8, quality: 45 },
    cups: [{ name: 'Serbian Cup', lowerHosts: true, final: [5, 20] }],
    suffix: ['FK {T}', 'OFK {T}', 'Radnički {T}', 'Spartak {T}', 'Proleter {T}', 'Sloga {T}', 'Jedinstvo {T}', 'Metalac {T}', 'Borac {T}', 'Mladost {T}', 'Napredak {T}', 'Železničar {T}', 'Dinamo {T}', 'Rudar {T}'],
    blocked: 'Red Star Belgrade|Crvena Zvezda|Partizan Belgrade|OFK Beograd|Rad Belgrade|Čukarički|Voždovac|Vojvodina Novi Sad|Proleter Novi Sad|Radnički Niš|Radnički Kragujevac|Radnički 1923|Spartak Subotica|Spartak Zlatibor Voda|Banat Zrenjanin|Proleter Zrenjanin|Železničar Pančevo|Borac Čačak|Sloga Kraljevo|Novi Pazar|FK Novi Pazar|Smederevo 1924|FK Smederevo|Dubočica Leskovac|Radnički Valjevo|Mačva Šabac|Sloboda Užice|Dinamo Vranje|Napredak Kruševac|Radnik Surdulica|Mladost Lučani|Javor Ivanjica|TSC Bačka Topola|Inđija|FK Inđija|Radnički Sremska Mitrovica|Mladost Novi Sad|Metalac Gornji Milanovac|Jagodina|FK Jagodina|Bor|Timok Zaječar|OFK Kikinda|Vršac|Jedinstvo Ub|Kolubara|IMT Belgrade|Grafičar Belgrade|Zemun|Sinđelić Niš',
    towns: T(`Belgrade:44.79:20.45:4;Novi Sad:45.27:19.83:2;Niš:43.32:21.90:2;Kragujevac:44.01:20.91:2;Subotica:46.10:19.67;Zrenjanin:45.38:20.39;Pančevo:44.87:20.64;Čačak:43.89:20.35;Kraljevo:43.72:20.69;Novi Pazar:43.14:20.52;Smederevo:44.66:20.93;Leskovac:42.99:21.95;Valjevo:44.27:19.89;Šabac:44.75:19.69;Užice:43.86:19.84;Vranje:42.55:21.90;Kruševac:43.58:21.33;Sombor:45.77:19.11;Loznica:44.53:19.22;Jagodina:43.98:21.26;Bačka Topola:45.82:19.63;Ivanjica:43.58:20.23;Lučani:43.86:20.14;Inđija:45.05:20.08;Sremska Mitrovica:44.97:19.61;Požarevac:44.62:21.19;Zaječar:43.90:22.27;Bor:44.07:22.10;Kikinda:45.83:20.47;Vršac:45.12:21.30;Paraćin:43.86:21.41;Aranđelovac:44.31:20.56`),
  },
  {
    code: 'ROU', name: 'Romania', conf: 'Europe', start: [7, 11], end: [5, 23], breaks: [[12, 21, 1, 16]],
    tiers: [
      // After 30 games: the top six play home and away for the title, the other ten once each, with points
      // halved (rounded up). 15th and 16th go down; 13th and 14th play 4th and 3rd in the level below.
      { name: 'Liga Unu', size: 16, split: { groups: [[1, 6], [7, 16]], rr: [2, 1], names: ['Championship play-off', 'Relegation play-out'], halve: 'up' }, down: 2, quality: 62, spread: 5.5 },
      // 22 clubs play each other once; the top six then play home and away for promotion and the rest play two
      // play-out groups of eight (simplified: split by table position); the bottom four go down.
      { name: 'Liga Doi', size: 22, rr: 1, split: { groups: [[1, 6], [7, 14], [15, 22]], rr: [2, 2, 2], names: ['Promotion play-off', 'Play-out group A', 'Play-out group B'] }, up: 2, down: 4, relWith: { source: 'pos', pairs: [[14, 3], [13, 4]], legs: 2 }, quality: 52, spread: 3 },
    ],
    feeder: { size: 10, quality: 46 },
    cups: [{ name: 'Romanian Cup', twoLegSemis: true, final: [5, 13] }],
    suffix: ['FC {T}', 'CS {T}', 'ACS {T}', 'Sportul {T}', 'Unirea {T}', 'Progresul {T}', 'Metalul {T}', 'Petrolul {T}', 'Gloria {T}', 'Olimpia {T}', 'Viitorul {T}', 'Concordia {T}', 'Politehnica {T}', 'CSM {T}'],
    blocked: 'FCSB|Steaua Bucharest|Steaua București|Dinamo Bucharest|Dinamo București|Rapid Bucharest|Rapid București|Sportul Studențesc|Progresul București|Universitatea Cluj|CFR Cluj|Politehnica Timișoara|Politehnica Iași|CSM Iași|Farul Constanța|Viitorul Constanța|Universitatea Craiova|FC U Craiova|FC Brașov|SR Brașov|Oțelul Galați|Petrolul Ploiești|FC Bihor Oradea|Dacia Unirea Brăila|UTA Arad|FC Argeș|FC Argeș Pitești|FC Hermannstadt|FC Sibiu|FCM Bacău|ASA Târgu Mureș|FC Baia Mare|Gloria Buzău|FC Botoșani|Olimpia Satu Mare|Foresta Suceava|Ceahlăul Piatra Neamț|CSM Reșița|Metalul Reșița|Chindia Târgoviște|CS Mioveni|FC Voluntari|Unirea Slobozia|Gloria Bistrița|Corvinul Hunedoara|Unirea Alba Iulia|CSM Slatina|Concordia Chiajna|Sepsi OSK|Sepsi Sfântu Gheorghe|FC Unirea Urziceni|Unirea Urziceni|Universitatea Cluj-Napoca|Metaloglobus Bucharest|Progresul Spartac|CS Afumați',
    towns: T(`Bucharest:44.43:26.10:5;Cluj-Napoca:46.77:23.59:2;Timișoara:45.75:21.23:2;Iași:47.16:27.59:2;Constanța:44.18:28.65:2;Craiova:44.32:23.80:2;Brașov:45.66:25.61;Galați:45.44:28.05;Ploiești:44.94:26.03;Oradea:47.07:21.92;Brăila:45.27:27.96;Arad:46.18:21.31;Pitești:44.86:24.87;Sibiu:45.79:24.15;Bacău:46.57:26.91;Târgu Mureș:46.54:24.56;Baia Mare:47.66:23.58;Buzău:45.15:26.82;Botoșani:47.75:26.67;Satu Mare:47.79:22.89;Suceava:47.65:26.26;Piatra Neamț:46.93:26.37;Drobeta-Turnu Severin:44.63:22.66;Târgoviște:44.93:25.46;Focșani:45.70:27.18;Bistrița:47.13:24.50;Reșița:45.30:21.89;Slatina:44.43:24.37;Hunedoara:45.75:22.90;Mioveni:44.96:24.94;Voluntari:44.49:26.18;Medgidia:44.25:28.27;Sfântu Gheorghe:45.87:25.78;Slobozia:44.56:27.37;Alba Iulia:46.07:23.58;Deva:45.88:22.90;Zalău:47.19:23.06`),
  },
  {
    code: 'UKR', name: 'Ukraine', conf: 'Europe', start: [8, 1], end: [5, 30], breaks: [[12, 14, 2, 20]],
    tiers: [
      // 15th and 16th go down; 13th and 14th play 4th and 3rd in the level below over two legs.
      { name: 'Premier Liha', size: 16, down: 2, quality: 63, spread: 5.5 },
      { name: 'Persha Liha', size: 16, up: 2, down: 2, relWith: { source: 'pos', pairs: [[14, 3], [13, 4]], legs: 2 }, quality: 53, spread: 3 },
    ],
    feeder: { size: 8, quality: 47 },
    cups: [{ name: 'Ukrainian Cup', lowerHosts: true, final: [5, 20] }],
    suffix: ['FC {T}', 'FK {T}', 'SK {T}', 'Avanhard {T}', 'Lokomotyv {T}', 'Spartak {T}', 'Zirka {T}', 'Enerhiya {T}', 'Kolos {T}', 'Nyva {T}', 'Hirnyk {T}', 'Sokil {T}', 'Atlet {T}', 'Metalurh {T}'],
    blocked: 'Dynamo Kyiv|Shakhtar Donetsk|Arsenal Kyiv|Obolon Kyiv|CSKA Kyiv|Metalist Kharkiv|Metalist 1925 Kharkiv|Chornomorets Odesa|Dnipro-1|SC Dnipro-1|FC Dnipro|Karpaty Lviv|Rukh Lviv|Metalurh Zaporizhzhia|Zorya Luhansk|Kryvbas Kryvyi Rih|MFC Mykolaiv|Vorskla Poltava|Nyva Vinnytsia|Desna Chernihiv|Cherkaskyi Dnipro|LNZ Cherkasy|Alians Sumy|Polissya Zhytomyr|Podillya Khmelnytskyi|Bukovyna Chernivtsi|Veres Rivne|Prykarpattia Ivano-Frankivsk|Nyva Ternopil|Volyn Lutsk|Mynai|Hoverla Uzhhorod|Zirka Kropyvnytskyi|FC Oleksandriya|Kremin Kremenchuk|Kolos Kovalivka|Inhulets Petrove|Livyi Bereh Kyiv|Epitsentr Kamianets-Podilskyi|Karpaty Halych|Chornomorets Odessa|Metalurh Donetsk|Olimpik Donetsk|FC Lviv|FC Uzhhorod|Avanhard Kramatorsk|Hirnyk-Sport Horishni Plavni|Kudrivka',
    towns: T(`Kyiv:50.45:30.52:4;Kharkiv:49.99:36.23:2;Odesa:46.48:30.72:2;Dnipro:48.46:35.05:2;Lviv:49.84:24.03:2;Zaporizhzhia:47.84:35.14;Kryvyi Rih:47.91:33.39;Mykolaiv:46.98:31.99;Poltava:49.59:34.55;Vinnytsia:49.23:28.47;Chernihiv:51.50:31.29;Cherkasy:49.44:32.06;Sumy:50.91:34.80;Zhytomyr:50.25:28.66;Khmelnytskyi:49.42:26.99;Chernivtsi:48.29:25.94;Rivne:50.62:26.25;Ivano-Frankivsk:48.92:24.71;Ternopil:49.55:25.59;Lutsk:50.75:25.33;Uzhhorod:48.62:22.29;Kropyvnytskyi:48.51:32.26;Oleksandriya:48.67:33.12;Kremenchuk:49.07:33.42;Bila Tserkva:49.80:30.11;Irpin:50.52:30.25;Bucha:50.54:30.22;Kamianets-Podilskyi:48.68:26.58;Mukachevo:48.44:22.72;Kolomyia:48.53:25.04;Brovary:50.51:30.79;Boryspil:50.35:30.95;Kalush:49.03:24.37`),
  },
];
