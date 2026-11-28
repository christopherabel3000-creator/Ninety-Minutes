// Batch 4: Asia and Oceania (2026-27 formats; calendar-year leagues use their current rules).
// Generic league and cup names; fictional clubs in real towns.

const T = s => s.trim().split(';').filter(Boolean).map(x => { const [n, lat, lon, w] = x.trim().split(':'); return { name: n, lat: +lat, lon: +lon, w: +(w || 1) }; });
const SEED = [{ seedWins: true }, { seedWins: true }];

export const BATCH4 = [
  {
    // First summer-to-spring season: 8 August 2026 to 5-6 June 2027 (levels 2 and 3 finish on 22-23 May).
    code: 'JPN', name: 'Japan', conf: 'Asia', start: [8, 8], end: [6, 6], breaks: [[12, 13, 2, 13]],
    tiers: [
      { name: 'J1', size: 20, down: 3, quality: 66, spread: 5 },
      // Two up; 3rd to 6th play one-off semi-finals and a final at the higher-placed club, which goes through if level.
      { name: 'J2', size: 20, end: [5, 23], up: 2, down: 3, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [1, 1], ruleByRound: SEED }, quality: 57, spread: 3 },
      { name: 'J3', size: 20, end: [5, 23], up: 2, down: 1, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [1, 1], ruleByRound: SEED }, quality: 50, spread: 3 },
    ],
    feeder: { size: 8, quality: 44 },
    cups: [{ name: 'Japanese Cup', lowerHosts: true, final: [5, 29] }],
    suffix: ['{T} FC', 'FC {T}', '{T} United', 'Sporting {T}', '{T} Athletic', '{T} SC', 'Club {T}', '{T} Stars', 'Real {T}', 'Racing {T}', 'Inter {T}', '{T} Rovers', '{T} City', 'Atlético {T}'],
    blocked: 'FC Tokyo|Yokohama FC|FC Gifu|FC Osaka|FC Imabari|FC Ryukyu|FC Machida Zelvia|Tokyo Verdy|Kyoto Sanga|Nara Club|Iwaki FC|Kochi United SC|Kagoshima United|Fukushima United|Tochigi City|Tochigi SC|Ehime FC|Fujieda MYFC|Sapporo FC|FC Gifu|Kochi United|Kagoshima United FC|Fukushima United FC|Tochigi City FC|Iwate FC|Nagano FC|Kanazawa FC|Shiga FC|Tottori FC|Sanuki FC|Miyazaki FC|Numazu FC|Toyama FC|Sagamihara FC|Hachinohe FC|Akita FC|Yamagata FC|Sendai FC|Niigata FC|Kofu FC|Gunma FC|Okayama FC|Yamaguchi FC|Kumamoto FC|Kitakyushu FC|Nagasaki FC|Oita FC|Tosu FC|Fukuoka FC|Hiroshima FC|Kobe FC|Osaka FC|Nagoya FC|Iwata FC|Shimizu FC|Shonan FC|Kawasaki FC|Kashiwa FC|Chiba FC|Omiya FC|Urawa FC|Kashima FC|Mito FC|Tokushima FC|Matsumoto FC|Imabari FC|Ryukyu FC|Gifu FC|Nara FC|Iwaki FC',
    towns: T(`Tokyo:35.68:139.69:4;Yokohama:35.44:139.64:3;Osaka:34.69:135.50:3;Nagoya:35.18:136.91:2;Sapporo:43.06:141.35;Kobe:34.69:135.20;Kyoto:35.01:135.77;Fukuoka:33.59:130.40:2;Kawasaki:35.53:139.70;Saitama:35.86:139.65:2;Hiroshima:34.39:132.46;Sendai:38.27:140.87;Chiba:35.61:140.12;Kitakyushu:33.88:130.88;Niigata:37.92:139.04;Hamamatsu:34.71:137.73;Shizuoka:34.98:138.38;Okayama:34.66:133.93;Kumamoto:32.80:130.71;Kagoshima:31.60:130.56;Matsuyama:33.84:132.77;Kanazawa:36.56:136.66;Nagano:36.65:138.18;Matsumoto:36.24:137.97;Kofu:35.66:138.57;Utsunomiya:36.56:139.88;Maebashi:36.39:139.06;Mito:36.37:140.47;Kashima:35.97:140.64;Kashiwa:35.87:139.97;Hiratsuka:35.33:139.35;Machida:35.55:139.45;Sagamihara:35.57:139.37;Numazu:35.10:138.86;Gifu:35.42:136.76;Toyama:36.70:137.21;Tottori:35.50:134.24;Yamaguchi:34.18:131.47;Tokushima:34.07:134.55;Takamatsu:34.34:134.05;Kochi:33.56:133.53;Imabari:34.07:133.00;Oita:33.24:131.61;Nagasaki:32.75:129.88;Tosu:33.38:130.51;Miyazaki:31.91:131.42;Naha:26.21:127.68;Akita:39.72:140.10;Yamagata:38.24:140.36;Morioka:39.70:141.15;Hachinohe:40.51:141.49;Fukushima:37.76:140.47;Iwaki:37.05:140.89;Kusatsu:35.02:135.96;Nara:34.69:135.80;Fujieda:34.87:138.26;Iwata:34.72:137.85`),
  },
  {
    // Calendar-year season. After 33 games: top and bottom six, five more each. 12th goes down; 11th plays 2nd in the
    // level below, and 10th the winner of the level 2 play-off (4th v 5th, then v 3rd). No relegation from level 2.
    code: 'KOR', name: 'South Korea', conf: 'Asia', calYear: true, start: [2, 27], end: [11, 29],
    tiers: [
      { name: 'K1', size: 12, rr: 3, split: { groups: [[1, 6], [7, 12]], rr: [1, 1], names: ['Final A', 'Final B'] }, down: 1, quality: 61, spread: 4.5 },
      // Simplified: 16 clubs (the real level 2 has 17).
      { name: 'K2', size: 16, up: 1, relWith: { source: 'pos', pairs: [[11, 2]], legs: 2 }, po: { seeds: [3, 4, 5], template: 'step3', legs: [1, 1], ruleByRound: SEED, relFinal: { upperPos: 10, legs: 2 } }, quality: 52, spread: 3 },
    ],
    feeder: null,
    cups: [{ name: 'Korean Cup', final: [11, 21] }],
    suffix: ['{T} FC', 'FC {T}', '{T} United', '{T} City', '{T} Citizen', '{T} Stars', '{T} Phoenix', '{T} Tigers', '{T} Dragons', '{T} Royals', '{T} Athletic', '{T} Warriors', '{T} Mariners', '{T} Falcons'],
    blocked: 'FC Seoul|Seoul E-Land|Suwon FC|Suwon Samsung Bluewings|Ulsan HD|Jeonbuk Hyundai Motors|Pohang Steelers|Daegu FC|Daejeon Hana Citizen|Daejeon Citizen|Gwangju FC|Incheon United|Jeju United|Jeju SK|Gimcheon Sangmu|Gangwon FC|FC Anyang|Anyang FC|Bucheon FC|Bucheon FC 1995|Busan IPark|Gyeongnam FC|Jeonnam Dragons|Chungnam Asan|Cheonan City|Seongnam FC|Ansan Greeners|Gimpo FC|Chungbuk Cheongju|Hwaseong FC|Paju Frontier|Gimhae FC|Yongin FC|Cheongju FC|Asan FC|Changwon City|Gangneung City|Goyang FC',
    towns: T(`Seoul:37.57:126.98:3;Busan:35.18:129.08:2;Incheon:37.46:126.71;Daegu:35.87:128.60;Daejeon:36.35:127.38;Gwangju:35.16:126.85;Ulsan:35.54:129.31;Suwon:37.26:127.03:2;Seongnam:37.42:127.13;Goyang:37.66:126.83;Yongin:37.24:127.18;Bucheon:37.50:126.78;Ansan:37.32:126.83;Anyang:37.39:126.93;Hwaseong:37.20:126.83;Gimpo:37.62:126.72;Paju:37.76:126.78;Cheongju:36.64:127.49;Cheonan:36.82:127.11;Asan:36.79:127.00;Jeonju:35.82:127.15;Pohang:36.02:129.34;Gimhae:35.23:128.89;Changwon:35.23:128.68;Jeju:33.50:126.53;Gangneung:37.75:128.88;Chuncheon:37.88:127.73;Gimcheon:36.14:128.11;Gumi:36.12:128.34;Mokpo:34.81:126.39;Yeosu:34.76:127.66;Wonju:37.34:127.92`),
  },
  {
    code: 'KSA', name: 'Saudi Arabia', conf: 'Asia', start: [8, 27], end: [5, 25],
    tiers: [
      { name: 'Professional League', size: 18, down: 3, quality: 68, spread: 6.5 },
      // Two up; 3rd to 6th play one-off semi-finals and a final for one more place.
      { name: 'First Division', size: 18, up: 2, down: 4, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [1, 1] }, quality: 54, spread: 3 },
    ],
    feeder: { size: 10, quality: 47 },
    cups: [{ name: 'Saudi National Cup', final: [5, 1] }],
    suffix: ['{T} FC', '{T} Club', 'Al-Fajr {T}', 'Al-Sahel {T}', 'Al-Badr {T}', 'Al-Amal {T}', 'Al-Majd {T}', 'Al-Nahar {T}', 'Al-Sharq {T}', 'Al-Wadi {T}', 'Al-Saqr {T}', 'Al-Ufuq {T}', 'Al-Rimal {T}', 'Al-Nakhil {T}'],
    blocked: 'Al-Hilal|Al-Nassr|Al-Ittihad|Al-Ahli|Al-Shabab|Al-Ettifaq|Al-Fateh|Al-Taawoun|Al-Fayha|Al-Raed|Al-Khaleej|Al-Wehda|Al-Riyadh|Al-Okhdood|Damac|Al-Qadsiah|Al-Kholood|Al-Najma|Neom|Al-Hazem|Abha Club|Al-Faisaly|Al-Orobah|Al-Jabalain|Al-Ain|Al-Batin|Ohod|Al-Adalah|Al-Jandal|Al-Zulfi|Al-Arabi|Jeddah Club|Al-Safa|Al-Bukayriyah|Al-Diriyah|Al-Anwar|Al-Ula FC|Al-Taqadom|Hajer|Al-Nojoom|Al-Shoulla|Al-Kawkab|Al-Sahel|Al-Washm|Al-Rawdhah|Najran Club|Al-Tai|Al-Akhdoud|Al-Qaisumah',
    towns: T(`Riyadh:24.71:46.68:4;Jeddah:21.49:39.19:3;Dammam:26.43:50.10:2;Mecca:21.39:39.86:2;Medina:24.47:39.61:2;Taif:21.27:40.42;Buraidah:26.33:43.97;Unaizah:26.08:43.99;Khobar:26.28:50.21;Dhahran:26.29:50.11;Hofuf:25.38:49.59:2;Qatif:26.56:50.01;Jubail:27.01:49.66;Tabuk:28.38:36.57;Hail:27.52:41.70;Abha:18.22:42.51;Khamis Mushait:18.30:42.73;Najran:17.49:44.13;Jizan:16.89:42.55;Al-Bahah:20.01:41.47;Al-Kharj:24.16:47.31;Al-Majmaah:25.90:45.35;Al-Rass:25.87:43.50;Bukayriyah:26.14:43.66;Sakaka:29.97:40.21;Arar:30.98:41.04;Hafar Al-Batin:28.43:45.96;Yanbu:24.09:38.06;Al-Ula:26.61:37.92;Al-Qunfudhah:19.13:41.08;Dawadmi:24.51:44.39;Zulfi:26.30:44.80;Diriyah:24.74:46.57;Mubarraz:25.43:49.58;Rabigh:22.80:39.03`),
  },
  {
    code: 'CHN', name: 'China', conf: 'Asia', calYear: true, start: [3, 6], end: [11, 7],
    tiers: [
      { name: 'Super League', size: 16, down: 2, quality: 60, spread: 5 },
      { name: 'League One', size: 16, up: 2, down: 2, quality: 50, spread: 3 },
    ],
    feeder: { size: 8, quality: 44 },
    cups: [{ name: 'Chinese Cup', final: [11, 21] }],
    suffix: ['{T} FC', '{T} United', '{T} City', '{T} Athletic', '{T} Dragons', '{T} Lions', '{T} Phoenix', '{T} Pioneers', '{T} Star', '{T} Rovers', '{T} Sporting', '{T} Tigers', '{T} Warriors', '{T} Kylin'],
    blocked: 'Shanghai Port|Shanghai Shenhua|Beijing Guoan|Chengdu Rongcheng|Shandong Taishan|Tianjin Jinmen Tiger|Zhejiang FC|Wuhan Three Towns|Henan FC|Changchun Yatai|Meizhou Hakka|Qingdao West Coast|Qingdao Hainiu|Dalian Yingbo|Shenzhen Peng City|Yunnan Yukun|Chongqing Tonglianglong|Guangzhou FC|Guangzhou City|Nantong Zhiyun|Shijiazhuang Gongfu|Qingdao Red Lions|Yanbian Longding|Suzhou Dongwu|Wuxi Wugo|Dalian Kun City|Liaoning Tieren|Jiangxi Lushan|Guangxi Pingguo|Shanghai Jiading|Heilongjiang Ice City|Nanjing City|Foshan Nanshi|Dongguan United|Guizhou Zhucheng|Shenzhen FC|Tianjin Tigers|Beijing Renhe|Hebei FC|Jiangsu FC|Dalian Pro|Wuhan FC|Chongqing Lifan|Shanghai Shenxin|Hangzhou Greentown|Dalian Professional',
    towns: T(`Shanghai:31.23:121.47:3;Beijing:39.90:116.41:3;Guangzhou:23.13:113.26:2;Shenzhen:22.54:114.06:2;Chengdu:30.57:104.07;Wuhan:30.59:114.31;Tianjin:39.34:117.36:2;Chongqing:29.56:106.55;Jinan:36.65:117.12;Qingdao:36.07:120.38:2;Dalian:38.91:121.61:2;Shenyang:41.81:123.43;Changchun:43.82:125.32;Hangzhou:30.27:120.16;Nanjing:32.06:118.80;Suzhou:31.30:120.59;Xi'an:34.34:108.94;Zhengzhou:34.75:113.63;Meizhou:24.29:116.12;Nantong:31.98:120.89;Yanji:42.90:129.51;Kunming:25.04:102.71;Guiyang:26.65:106.63;Changsha:28.23:112.94;Shijiazhuang:38.04:114.51;Taiyuan:37.87:112.55;Hohhot:40.84:111.75;Urumqi:43.83:87.62;Lanzhou:36.06:103.83;Xiamen:24.48:118.09;Fuzhou:26.07:119.30;Nanchang:28.68:115.86;Hefei:31.82:117.23;Wuxi:31.49:120.31;Dongguan:23.02:113.75;Foshan:23.02:113.12;Zibo:36.81:118.05;Harbin:45.80:126.53`),
  },
  {
    // Closed league with clubs in Australia and New Zealand. The top six reach the finals: 3rd v 6th and 4th v 5th
    // one-off, two-legged semi-finals against 1st and 2nd, and a one-off grand final at the higher-placed club.
    code: 'AUS', name: 'Australia and New Zealand', conf: 'Asia', start: [10, 17], end: [4, 25],
    tiers: [
      { name: 'National League', size: 12, rr: 2, closed: true, quality: 58, spread: 4, po: { seeds: [1, 2, 3, 4, 5, 6], template: 'qf6', legs: [1, 2, 1], champion: 'Champions (grand final winners)', label: 'finals series', names: ['Elimination finals', 'Semi-finals', 'Grand final'],
        desc: 'the top six play the finals series: 3rd v 6th and 4th v 5th one-off, then two-legged semi-finals against 1st and 2nd, then a one-off grand final at the higher-placed club; the grand final winners are the champions' } },
    ],
    feeder: null,
    cups: [],
    suffix: ['{T} FC', '{T} United', '{T} City', '{T} Stars', '{T} Wanderers', '{T} Rovers', '{T} Athletic', '{T} Strikers', '{T} Comets', '{T} Thunder', '{T} Olympic', '{T} Hearts', '{T} Knights', '{T} Rangers'],
    blocked: 'Adelaide United|Auckland FC|Brisbane Roar|Central Coast Mariners|Macarthur FC|Melbourne City|Melbourne Victory|Newcastle Jets|Perth Glory|Sydney FC|Wellington Phoenix|Western Sydney Wanderers|Western United|Canberra United|Sydney Olympic|Melbourne Knights|Wollongong Wolves|Brisbane Strikers|Sydney United|Adelaide City|Perth SC|Melbourne Heart|Gold Coast United|North Queensland Fury|Parramatta Eagles|Newcastle United|Wellington United|Auckland City|Adelaide Comets|Brisbane City|Perth Glory FC|Sydney City|Melbourne United|Auckland United',
    towns: T(`Sydney:-33.87:151.21;Parramatta:-33.82:151.00;Campbelltown:-34.07:150.82;Melbourne:-37.81:144.96:2;Brisbane:-27.47:153.03;Perth:-31.95:115.86;Adelaide:-34.93:138.60;Newcastle:-32.93:151.78;Gosford:-33.43:151.34;Auckland:-36.85:174.76;Wellington:-41.29:174.78`),
  },
  {
    code: 'QAT', name: 'Qatar', conf: 'Asia', start: [8, 14], end: [5, 2],
    tiers: [
      { name: 'Stars League', size: 12, down: 1, quality: 59, spread: 5 },
    ],
    feeder: { size: 6, quality: 47 },
    cups: [{ name: 'Qatari Cup', final: [5, 9] }],
    suffix: ['{T} Club', '{T} SC', 'Al-Fursan {T}', 'Al-Nujoom {T}', 'Al-Saqr {T}', 'Al-Bahr {T}', 'Al-Sahel {T}', 'Al-Majd {T}', 'Al-Amal {T}', 'Al-Badr {T}', 'Al-Ufuq {T}', 'Al-Rimal {T}', 'Al-Nakhil {T}', 'Al-Shams {T}'],
    blocked: 'Al Sadd|Al Duhail|Al Gharafa|Al Rayyan|Al Arabi|Qatar SC|Al Wakrah|Al Ahli|Umm Salal|Al Shamal|Al Khor|Al Sailiya|Muaither|Al Markhiya|Lusail SC|Mesaimeer|Al Shahania|Al Bidda|Al Kharaitiyat|Al Waab',
    towns: T(`Doha:25.29:51.53:3;Al Rayyan:25.29:51.42:2;Al Wakrah:25.17:51.60;Al Khor:25.68:51.50;Umm Salal:25.41:51.40;Al Shamal:26.12:51.21;Lusail:25.42:51.49;Al Daayen:25.46:51.48;Mesaieed:24.99:51.55;Dukhan:25.43:50.78;Al Shahaniya:25.37:51.22;Muaither:25.28:51.36;Al Thumama:25.23:51.55;Madinat Khalifa:25.32:51.48;Al Sadd:25.28:51.50`),
  },
  {
    code: 'UAE', name: 'United Arab Emirates', conf: 'Asia', start: [8, 22], end: [5, 16],
    tiers: [
      { name: 'Pro League', size: 14, down: 2, quality: 60, spread: 5 },
    ],
    feeder: { size: 8, quality: 47 },
    cups: [{ name: 'Emirati Cup', final: [5, 8] }],
    suffix: ['{T} Club', '{T} FC', 'Al-Fursan {T}', 'Al-Nujoom {T}', 'Al-Saqr {T}', 'Al-Bahr {T}', 'Al-Sahel {T}', 'Al-Majd {T}', 'Al-Amal {T}', 'Al-Badr {T}', 'Al-Ufuq {T}', 'Al-Rimal {T}', 'Al-Nakhil {T}', 'Al-Shams {T}'],
    blocked: 'Al Ain|Al Ain FC|Al Wahda|Shabab Al Ahli|Sharjah FC|Al Jazira|Al Wasl|Ajman Club|Khor Fakkan Club|Kalba FC|Ittihad Kalba|Baniyas Club|Al Nasr|Al Bataeh|Dibba Club|Dibba Al Fujairah|Hatta Club|Emirates Club|Al Dhafra|Fujairah FC|Al Urooba|Masafi|Al Hamriyah|Al Dhaid|Al Arabi|Gulf United|Dubai City',
    towns: T(`Dubai:25.20:55.27:4;Abu Dhabi:24.45:54.38:3;Sharjah:25.35:55.39:2;Al Ain:24.21:55.75:2;Ajman:25.41:55.44;Ras Al Khaimah:25.79:55.94;Fujairah:25.12:56.33;Umm Al Quwain:25.56:55.55;Khor Fakkan:25.34:56.35;Kalba:25.05:56.35;Dibba:25.62:56.27;Hatta:24.80:56.12;Madinat Zayed:23.68:53.70;Al Dhaid:25.29:55.88;Masafi:25.30:56.16;Ruwais:24.11:52.73;Al Hamriyah:25.48:55.52`),
  },
  {
    code: 'IRN', name: 'Iran', conf: 'Asia', start: [8, 14], end: [5, 22],
    tiers: [
      { name: 'Pro League', size: 16, down: 2, quality: 60, spread: 4.5 },
      { name: 'Azadegan League', size: 18, up: 2, down: 3, quality: 51, spread: 3 },
    ],
    feeder: { size: 8, quality: 45 },
    cups: [{ name: 'Iranian Cup', final: [5, 28] }],
    suffix: ['{T} FC', 'Shahrdari {T}', 'Pars {T}', 'Sanat {T}', 'Naft {T}', 'Foolad {T}', 'Mes {T}', 'Machine Sazi {T}', 'Nassaji {T}', 'Shahin {T}', 'Esteghlal {T}', 'Damash {T}', 'Sepid {T}', 'Arman {T}'],
    blocked: 'Persepolis|Esteghlal Tehran|Esteghlal Khuzestan|Sepahan|Tractor|Tractor Tabriz|Foolad Ahvaz|Foolad Khuzestan|Mes Rafsanjan|Mes Kerman|Mes Shahr-e Babak|Machine Sazi Tabriz|Shahin Bushehr|Naft Masjed Soleyman|Naft Abadan|Sanat Naft Abadan|Malavan|Aluminium Arak|Paykan|Havadar|Kheybar Khorramabad|Chadormalu|Gol Gohar Sirjan|Zob Ahan|Nassaji Mazandaran|Damash Gilan|Esteghlal Mollasani|Shahr Khodro|Padideh Mashhad|Saipa|Pars Jonoubi Jam|Shams Azar Qazvin|Fajr Sepasi|Sepidrood Rasht|Shahrdari Astara|Shahrdari Noshahr|Mes Sungun|Saipa Tehran|Shahrdari Tabriz|Shahrdari Bandar Abbas|Naft Tehran|Esteghlal Ahvaz',
    towns: T(`Tehran:35.69:51.39:5;Mashhad:36.30:59.61:2;Isfahan:32.65:51.67:2;Tabriz:38.08:46.29:2;Shiraz:29.59:52.58;Ahvaz:31.32:48.67:2;Karaj:35.84:50.94;Qom:34.64:50.88;Kermanshah:34.31:47.06;Rasht:37.28:49.58;Kerman:30.28:57.08;Arak:34.09:49.69;Abadan:30.34:48.30;Bushehr:28.92:50.84;Bandar Abbas:27.18:56.27;Sirjan:29.45:55.68;Rafsanjan:30.41:55.99;Khorramabad:33.49:48.36;Qazvin:36.27:50.00;Sari:36.56:53.06;Bandar Anzali:37.47:49.46;Masjed Soleyman:31.94:49.30;Yazd:31.90:54.37;Zanjan:36.67:48.48;Ardabil:38.25:48.29;Urmia:37.55:45.08;Hamadan:34.80:48.51;Gorgan:36.84:54.43;Babol:36.55:52.68;Noshahr:36.65:51.50;Astara:38.43:48.87;Zahedan:29.50:60.86;Semnan:35.58:53.39;Bojnurd:37.47:57.33;Ilam:33.64:46.42`),
  },
  {
    code: 'THA', name: 'Thailand', conf: 'Asia', start: [8, 8], end: [5, 16],
    tiers: [
      { name: 'League One', size: 16, down: 3, quality: 56, spread: 4.5 },
      // Two up; 3rd to 6th play two-legged semi-finals and a one-off final for one more place.
      { name: 'League Two', size: 18, up: 2, down: 3, po: { seeds: [3, 4, 5, 6], template: 'sf4', legs: [2, 1] }, quality: 47, spread: 3 },
    ],
    feeder: { size: 8, quality: 41 },
    cups: [{ name: 'Thai Cup', final: [5, 23] }],
    suffix: ['{T} FC', '{T} United', '{T} City', 'Police {T}', 'Port {T}', '{T} Warriors', '{T} Tigers', '{T} Power', '{T} Elephants', '{T} Dragons', '{T} Rangers', '{T} Athletic', 'Army {T}', '{T} Royal'],
    blocked: 'Buriram United|BG Pathum United|Bangkok United|Port FC|Muangthong United|Chonburi FC|Ratchaburi FC|Chiangrai United|Nakhon Ratchasima|Sukhothai FC|Khon Kaen United|Lamphun Warriors|Uthai Thani|Rayong FC|Nongbua Pitchaya|Chiang Mai United|Prachuap FC|Nakhon Pathom United|Kanchanaburi Power|Ayutthaya United|Trat FC|Suphanburi FC|Lampang FC|Phrae United|Pattaya United|Samut Prakan City|Udon Thani FC|Police Tero|Sisaket United|Chainat Hornbill|Customs United|Kasetsart FC|Navy FC|Army United|Air Force United|Bangkok FC|Nakhon Si United|Songkhla FC|Phitsanulok FC|Chiang Mai FC|Mahasarakham United|Nakhon Sawan FC|Rayong United|Krabi FC|Phuket City',
    towns: T(`Bangkok:13.76:100.50:5;Nonthaburi:13.86:100.51;Pathum Thani:14.02:100.53;Samut Prakan:13.60:100.60;Chonburi:13.36:100.98;Pattaya:12.93:100.88;Rayong:12.68:101.28;Buriram:14.99:103.10;Nakhon Ratchasima:14.97:102.10;Khon Kaen:16.43:102.84;Udon Thani:17.41:102.79;Ubon Ratchathani:15.24:104.85;Sisaket:15.12:104.32;Chiang Mai:18.79:98.98;Chiang Rai:19.91:99.83;Lampang:18.29:99.49;Lamphun:18.58:99.01;Phrae:18.14:100.14;Sukhothai:17.01:99.82;Phitsanulok:16.82:100.26;Nakhon Sawan:15.70:100.14;Uthai Thani:15.38:100.02;Suphanburi:14.47:100.12;Kanchanaburi:14.00:99.55;Ratchaburi:13.53:99.81;Nakhon Pathom:13.82:100.06;Ayutthaya:14.35:100.57;Prachuap:11.81:99.80;Hua Hin:12.57:99.96;Trat:12.24:102.52;Chainat:15.19:100.13;Songkhla:7.19:100.60;Hat Yai:7.01:100.47;Nakhon Si Thammarat:8.43:99.96;Phuket:7.88:98.39;Krabi:8.09:98.91;Surat Thani:9.14:99.33;Mahasarakham:16.18:103.30`),
  },
];
