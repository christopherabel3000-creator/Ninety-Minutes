// Batch 5: Africa's main leagues (2026-27). Generic league and cup names; fictional clubs in real towns.

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });
const ARAB = ['{T} Club', '{T} SC', 'Al-Ittihad {T}', 'Al-Nasr {T}', 'Al-Masry {T}', 'Al-Sharq {T}', 'Al-Nil {T}', 'Al-Amal {T}', 'Al-Shams {T}', 'Al-Majd {T}', 'Al-Fajr {T}', 'Al-Hilal {T}', 'Tala\'ea {T}', 'Nogoom {T}'];
const FR = ['{T} AC', 'AS {T}', 'CS {T}', 'Olympique {T}', 'Union Sportive {T}', 'Club Athlétique {T}', 'Étoile {T}', 'Stade {T}', 'Racing {T}', 'Jeunesse {T}', 'Avenir {T}', 'Espérance {T}', 'Renaissance {T}', 'Wydad {T}'];

export const BATCH5 = [
  {
    // 20 clubs meet once, then the top six play home and away for the title and the other fourteen once each,
    // keeping their points; four go down. (The league is shrinking toward 18; the game keeps it at 20.)
    code: 'EGY', name: 'Egypt', conf: 'Africa', start: [8, 21], end: [5, 28],
    tiers: [
      { name: 'Premier League', size: 20, rr: 1, split: { groups: [[1, 6], [7, 20]], rr: [2, 1], names: ['Championship group', 'Relegation group'] }, down: 4, quality: 60, spread: 5 },
      { name: 'Second Division', size: 20, up: 3, down: 4, quality: 49, spread: 3 },
    ],
    feeder: { size: 10, quality: 43 },
    cups: [{ name: 'Egyptian Cup', final: [6, 3] }],
    suffix: ARAB,
    blocked: 'Al Ahly|Zamalek|Pyramids FC|Al Masry|Al-Masry Port Said|Ismaily|Al Ittihad Alexandria|Al-Ittihad Alexandria|Smouha|ENPPI|Future FC|ZED FC|Ceramica Cleopatra|National Bank of Egypt|Ghazl El Mahalla|El Gouna|Pharco|Haras El Hodoud|Kahrabaa Ismailia|Wadi Degla|Tala\'ea El Gaish|El Mokawloon|Arab Contractors|Petrojet|Modern Sport|Misr Lel Makkasa|El Dakhleya|Aswan SC|El Sekka El Hadid|Tersana|Olympic Club|Al Nasr|El Qanah|Baladiyat El Mahalla|Al Mansoura|Asyut Petroleum|Al-Nasr Cairo|Nogoom FC',
    towns: T(`Cairo:30.04:31.24:6;Giza:30.01:31.21:2;Alexandria:31.20:29.92:3;Port Said:31.26:32.30:2;Ismailia:30.60:32.27:2;Suez:29.97:32.53;Mansoura:31.04:31.38;El Mahalla:30.97:31.17;Tanta:30.79:31.00;Zagazig:30.59:31.50;Damanhur:31.03:30.47;Kafr El Sheikh:31.11:30.94;Damietta:31.42:31.81;Faiyum:29.31:30.84;Beni Suef:29.07:31.10;Minya:28.11:30.75;Asyut:27.18:31.18;Sohag:26.56:31.69;Qena:26.16:32.73;Luxor:25.69:32.64;Aswan:24.09:32.90;Hurghada:27.26:33.81;El Gouna:27.39:33.68;Banha:30.47:31.18;Shibin El Kom:30.55:31.01;Marsa Matruh:31.35:27.24;Arish:31.13:33.80;6th of October:29.94:30.91;New Cairo:30.03:31.47;Helwan:29.85:31.33;Sharm El Sheikh:27.92:34.33;Kafr El Dawwar:31.13:30.13`),
  },
  {
    // 16th goes down; 15th plays 2nd in the level below (simplified from the real three-club play-off).
    code: 'RSA', name: 'South Africa', conf: 'Africa', start: [8, 8], end: [5, 23],
    tiers: [
      { name: 'Premiership', size: 16, down: 1, quality: 58, spread: 4.5 },
      { name: 'Championship', size: 16, up: 1, down: 2, relWith: { source: 'pos', pairs: [[15, 2]], legs: 2 }, quality: 48, spread: 3 },
    ],
    feeder: { size: 8, quality: 42 },
    cups: [{ name: 'South African Cup', final: [5, 9] }],
    suffix: ['{T} FC', '{T} United', '{T} City', '{T} Stars', '{T} Rovers', '{T} Swallows', '{T} Arrows', '{T} Leopards', '{T} Eagles', '{T} Celtic', '{T} Spurs', '{T} Callies', '{T} Wanderers', '{T} Lions'],
    blocked: 'Kaizer Chiefs|Orlando Pirates|Mamelodi Sundowns|SuperSport United|Stellenbosch FC|Cape Town City|Cape Town Spurs|AmaZulu|Golden Arrows|Lamontville Golden Arrows|Sekhukhune United|TS Galaxy|Polokwane City|Chippa United|Richards Bay|Royal AM|Magesi FC|Marumo Gallants|Moroka Swallows|Bloemfontein Celtic|Durban City|Siwelele FC|Orbit College|Black Leopards|Baroka FC|Jomo Cosmos|Platinum Stars|Free State Stars|Highlands Park|Maritzburg United|Bidvest Wits|Ajax Cape Town|University of Pretoria|Pretoria Callies|Upington City|Venda Football Academy|Hungry Lions|Casric Stars|Milford FC|JDR Stars|Kruger United|Leicesterford City|Black Leopards FC|Durban United|Johannesburg Stars',
    towns: T(`Johannesburg:-26.20:28.05:4;Soweto:-26.27:27.86:2;Pretoria:-25.75:28.19:3;Cape Town:-33.92:18.42:3;Durban:-29.86:31.02:3;Pietermaritzburg:-29.60:30.38;Port Elizabeth:-33.96:25.60;East London:-33.02:27.91;Bloemfontein:-29.12:26.21;Polokwane:-23.90:29.45;Nelspruit:-25.47:30.97;Rustenburg:-25.67:27.24;Stellenbosch:-33.93:18.86;Richards Bay:-28.78:32.04;Kimberley:-28.74:24.76;Thohoyandou:-22.95:30.48;Witbank:-25.87:29.23;Tembisa:-25.99:28.23;Germiston:-26.22:28.17;Benoni:-26.19:28.32;Vereeniging:-26.67:27.93;Welkom:-27.98:26.74;Mthatha:-31.59:28.78;George:-33.96:22.46;Upington:-28.45:21.24;Mahikeng:-25.86:25.64;Sekhukhune:-24.83:29.97;Ladysmith:-28.56:29.78;Newcastle KZN:-27.76:29.93;Klerksdorp:-26.85:26.67`),
  },
  {
    code: 'MAR', name: 'Morocco', conf: 'Africa', start: [8, 29], end: [6, 6],
    tiers: [
      { name: 'Botola Pro', size: 16, down: 2, quality: 59, spread: 4.5 },
      { name: 'Botola Deux', size: 16, up: 2, down: 2, quality: 49, spread: 3 },
    ],
    feeder: { size: 8, quality: 43 },
    cups: [{ name: 'Moroccan Cup', final: [6, 13] }],
    suffix: FR,
    blocked: 'Wydad Casablanca|Wydad AC|Raja Casablanca|Raja CA|AS FAR|FAR Rabat|RS Berkane|Renaissance Berkane|FUS Rabat|Fath Union Sport|Maghreb Fès|MAS Fès|Wydad Fès|Hassania Agadir|Ittihad Tanger|IR Tanger|Olympique Safi|Olympic Safi|Moghreb Tétouan|Difaâ El Jadida|DH El Jadida|Chabab Mohammédia|SCC Mohammédia|Kawkab Marrakech|KAC Marrakech|Union Touarga|Renaissance Zemamra|Mouloudia Oujda|Youssoufia Berrechid|CODM Meknès|Rapide Oued Zem|Olympique Khouribga|OC Khouribga|Jeunesse Soualem|Stade Marocain|Racing Casablanca|Union Sidi Kacem|Chabab Rif Al Hoceima|KAC Kénitra|Wydad Témara|Union Yacoub El Mansour|Olympique Dcheira|Hassania US Agadir',
    towns: T(`Casablanca:33.57:-7.59:4;Rabat:34.02:-6.84:3;Fès:34.03:-5.00:2;Marrakech:31.63:-8.01:2;Tangier:35.76:-5.83:2;Agadir:30.43:-9.60:2;Meknès:33.90:-5.55;Oujda:34.68:-1.91;Kénitra:34.26:-6.58;Tétouan:35.57:-5.37;Safi:32.30:-9.24;El Jadida:33.25:-8.51;Mohammédia:33.69:-7.38;Berkane:34.92:-2.32;Khouribga:32.88:-6.91;Beni Mellal:32.34:-6.36;Nador:35.17:-2.93;Settat:33.00:-7.62;Berrechid:33.27:-7.59;Témara:33.93:-6.91;Salé:34.04:-6.80;Oued Zem:32.86:-6.57;Al Hoceima:35.25:-3.94;Sidi Kacem:34.22:-5.71;Taza:34.21:-4.01;Laâyoune:27.15:-13.20;Errachidia:31.93:-4.42;Larache:35.19:-6.16;Zemamra:32.63:-8.70;Dcheira:30.37:-9.53`),
  },
  {
    code: 'TUN', name: 'Tunisia', conf: 'Africa', start: [8, 15], end: [5, 23],
    tiers: [
      { name: 'Ligue Professionnelle 1', size: 16, down: 2, quality: 56, spread: 4.5 },
    ],
    feeder: { size: 10, quality: 45 },
    cups: [{ name: 'Tunisian Cup', final: [6, 1] }],
    suffix: FR,
    blocked: 'Espérance de Tunis|Espérance Sportive de Tunis|Club Africain|Étoile du Sahel|CS Sfaxien|Club Sportif Sfaxien|US Monastir|Union Sportive Monastirienne|Stade Tunisien|CA Bizertin|Club Athlétique Bizertin|US Ben Guerdane|AS Marsa|JS Kairouan|Jeunesse Sportive Kairouanaise|AS Soliman|ES Métlaoui|CS Hammam-Lif|Olympique Béja|ES Zarzis|US Tataouine|AS Gabès|Stade Gabésien|EGS Gafsa|JS Omrane|ES Hammam-Sousse|AS Rejiche|CS Chebba|Olympique Médenine|Avenir Marsa|Stade Nabeulien|CO Médenine|Espérance Zarzis',
    towns: T(`Tunis:36.81:10.18:4;Sfax:34.74:10.76:2;Sousse:35.83:10.64:2;Monastir:35.78:10.83;Bizerte:37.27:9.87;Kairouan:35.68:10.10;Ben Guerdane:33.14:11.22;La Marsa:36.88:10.32;Soliman:36.70:10.49;Métlaoui:34.32:8.40;Hammam-Lif:36.73:10.34;Béja:36.73:9.18;Zarzis:33.50:11.11;Tataouine:32.93:10.45;Gabès:33.88:10.10;Gafsa:34.43:8.78;Médenine:33.35:10.51;Nabeul:36.45:10.74;Rejiche:35.47:11.04;Chebba:35.24:11.12;Hammam-Sousse:35.86:10.60;Mahdia:35.50:11.06;Kasserine:35.17:8.84;Jendouba:36.50:8.78;Ariana:36.86:10.19;Ben Arous:36.75:10.23`),
  },
  {
    code: 'ALG', name: 'Algeria', conf: 'Africa', start: [8, 22], end: [5, 30],
    tiers: [
      { name: 'Ligue 1', size: 16, down: 3, quality: 56, spread: 4.5 },
    ],
    feeder: { size: 10, quality: 45 },
    cups: [{ name: 'Algerian Cup', final: [7, 3] }],
    suffix: FR,
    blocked: 'MC Alger|Mouloudia Club d\'Alger|USM Alger|CR Belouizdad|JS Kabylie|ES Sétif|Entente Sportive de Sétif|CS Constantine|MC Oran|USM Bel Abbès|JS Saoura|Paradou AC|NC Magra|ASO Chlef|Olympique Akbou|MB Rouissat|ES Mostaganem|US Biskra|NA Hussein Dey|USM Khenchela|CR Témouchent|RC Arbaâ|ES Ben Aknoun|MC El Bayadh|HB Chelghoum Laïd|MC Saïda|JSM Béjaïa|MO Béjaïa|USM El Harrach|WA Tlemcen|RC Kouba|AS Khroub|USM Annaba|Hamra Annaba|CA Batna|MSP Batna|JSM Skikda|ES Guelma|US Chaouia|RC Relizane|GC Mascara|OM Arzew|SA Mohammadia|IRB El Kerma|WR Bentalha|Olympique Médéa',
    towns: T(`Algiers:36.75:3.06:5;Oran:35.70:-0.63:2;Constantine:36.37:6.61:2;Sétif:36.19:5.41;Annaba:36.90:7.77;Blida:36.47:2.83;Batna:35.56:6.17;Béjaïa:36.75:5.08;Tizi Ouzou:36.71:4.05;Tlemcen:34.88:-1.32;Chlef:36.17:1.33;Sidi Bel Abbès:35.19:-0.64;Mostaganem:35.93:0.09;Biskra:34.85:5.73;Béchar:31.62:-2.22;Skikda:36.88:6.91;Guelma:36.46:7.43;Khenchela:35.44:7.14;Relizane:35.74:0.56;Mascara:35.40:0.14;Médéa:36.26:2.75;El Bayadh:33.68:1.02;Saïda:34.83:0.15;Ouargla:31.95:5.33;Témouchent:35.30:-1.14;Akbou:36.46:4.53;Magra:35.61:5.10;Chelghoum Laïd:36.16:6.17`),
  },
  {
    code: 'NGA', name: 'Nigeria', conf: 'Africa', start: [8, 29], end: [6, 13],
    tiers: [
      { name: 'Professional League', size: 20, down: 4, quality: 52, spread: 4 },
    ],
    feeder: { size: 12, quality: 43 },
    cups: [{ name: 'Nigerian Cup', final: [6, 27] }],
    suffix: ['{T} FC', '{T} United', '{T} Stars', '{T} Rangers', '{T} Warriors', '{T} Pillars', '{T} Tornadoes', '{T} Sharks', '{T} Lions', '{T} Rovers', '{T} City', '{T} Kings', '{T} Queens Park', '{T} Strikers'],
    blocked: 'Enyimba|Enugu Rangers|Kano Pillars|Rivers United|Shooting Stars|Remo Stars|Plateau United|Kwara United|Lobi Stars|Akwa United|Bendel Insurance|Heartland FC|Abia Warriors|Niger Tornadoes|Katsina United|Nasarawa United|Sunshine Stars|Bayelsa United|El-Kanemi Warriors|Ikorodu City|Wikki Tourists|Sporting Lagos|Doma United|Gombe United|Kun Khalifat|Barau FC|Warri Wolves|Dakkada FC|Jigawa Golden Stars|Kogi United|Adamawa United|Gateway United|Insurance FC|Ijebu United|Osun United|Beyond Limits|Crown FC|Mighty Jets|Wolves FC|Ranchers Bees|Sharks FC|Nembe City',
    towns: T(`Lagos:6.52:3.38:3;Ikorodu:6.62:3.51;Ibadan:7.38:3.95;Abeokuta:7.15:3.35;Ijebu Ode:6.82:3.92;Sagamu:6.84:3.65;Ilorin:8.50:4.55;Osogbo:7.77:4.56;Akure:7.25:5.19;Ado Ekiti:7.62:5.22;Benin City:6.34:5.63;Warri:5.52:5.75;Asaba:6.20:6.73;Port Harcourt:4.82:7.03:2;Yenagoa:4.92:6.26;Uyo:5.04:7.91;Calabar:4.96:8.33;Aba:5.12:7.37;Umuahia:5.53:7.49;Owerri:5.48:7.03;Enugu:6.45:7.51;Onitsha:6.15:6.79;Awka:6.21:7.07;Abakaliki:6.32:8.11;Makurdi:7.73:8.54;Lafia:8.49:8.52;Jos:9.90:8.86;Abuja:9.08:7.40;Minna:9.58:6.55;Lokoja:7.80:6.74;Kaduna:10.52:7.44;Zaria:11.09:7.71;Kano:12.00:8.52:2;Katsina:12.99:7.60;Dutse:11.76:9.34;Bauchi:10.31:9.84;Gombe:10.29:11.17;Maiduguri:11.83:13.15;Yola:9.20:12.48;Sokoto:13.06:5.24`),
  },
];
