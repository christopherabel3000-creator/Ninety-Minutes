// Every national team (the 211 FIFA members, plus the non-FIFA teams of the North and Central American
// confederation), with its confederation and a starting rating on an Elo-style scale. The FIFA members' ratings
// are in the order of the FIFA ranking of 25 November 2026 (the k-th ranked nation has the k-th highest rating,
// so the spread of strength is unchanged); the non-members keep their own. Real country names; the ratings move
// with results.
const RAW = `
UEFA:ESP:Spain:2150;FRA:France:2080;ENG:England:2050;POR:Portugal:2010;NED:Netherlands:1960;GER:Germany:1920;CRO:Croatia:1900;BEL:Belgium:1970;ITA:Italy:1910;SUI:Switzerland:1920;DEN:Denmark:1840;NOR:Norway:1860;AUT:Austria:1830;TUR:Turkey:1760;SRB:Serbia:1700;UKR:Ukraine:1750;GRE:Greece:1740;SCO:Scotland:1720;POL:Poland:1740;CZE:Czech Republic:1700;SWE:Sweden:1760;RUS:Russia:1750;HUN:Hungary:1750;WAL:Wales:1740;SVK:Slovakia:1700;SVN:Slovenia:1700;ROU:Romania:1680;GEO:Georgia:1620;IRL:Republic of Ireland:1690;ALB:Albania:1650;FIN:Finland:1620;NIR:Northern Ireland:1650;ISL:Iceland:1640;ISR:Israel:1610;BIH:Bosnia and Herzegovina:1680;KOS:Kosovo:1600;MNE:Montenegro:1600;MKD:North Macedonia:1620;ARM:Armenia:1500;BUL:Bulgaria:1560;KAZ:Kazakhstan:1470;BLR:Belarus:1560;LUX:Luxembourg:1520;AZE:Azerbaijan:1450;CYP:Cyprus:1450;MDA:Moldova:1300;LVA:Latvia:1350;LTU:Lithuania:1350;EST:Estonia:1480;FRO:Faroe Islands:1450;MLT:Malta:1250;AND:Andorra:1150;LIE:Liechtenstein:900;GIB:Gibraltar:950;SMR:San Marino:750
CONMEBOL:ARG:Argentina:2140;BRA:Brazil:2000;COL:Colombia:1930;URU:Uruguay:1850;ECU:Ecuador:1810;PAR:Paraguay:1780;VEN:Venezuela:1700;PER:Peru:1700;CHI:Chile:1700;BOL:Bolivia:1600
CONCACAF:MEX:Mexico:1920;USA:United States:1880;CAN:Canada:1800;PAN:Panama:1700;CRC:Costa Rica:1690;JAM:Jamaica:1650;HON:Honduras:1640;CUW:Curaçao:1600;HAI:Haiti:1580;GUA:Guatemala:1560;SUR:Suriname:1440;SLV:El Salvador:1530;TRI:Trinidad and Tobago:1520;NCA:Nicaragua:1430;CUB:Cuba:1250;DOM:Dominican Republic:1400;GUY:Guyana:1380;SKN:Saint Kitts and Nevis:1300;BER:Bermuda:1150;PUR:Puerto Rico:1300;BLZ:Belize:1120;GRN:Grenada:1200;ATG:Antigua and Barbuda:1200;LCA:Saint Lucia:1250;VIN:Saint Vincent and the Grenadines:1200;DMA:Dominica:1100;BRB:Barbados:1150;ARU:Aruba:1100;MSR:Montserrat:1150;BAH:Bahamas:900;CAY:Cayman Islands:950;TCA:Turks and Caicos Islands:900;VGB:British Virgin Islands:850;VIR:US Virgin Islands:900;AIA:Anguilla:850
AFC:JPN:Japan:1870;IRN:Iran:1810;KOR:South Korea:1780;AUS:Australia:1790;UZB:Uzbekistan:1660;KSA:Saudi Arabia:1700;IRQ:Iraq:1660;JOR:Jordan:1620;QAT:Qatar:1660;UAE:United Arab Emirates:1650;PLE:Palestine:1560;OMA:Oman:1590;SYR:Syria:1570;TJK:Tajikistan:1530;CHN:China:1560;BHR:Bahrain:1560;KGZ:Kyrgyzstan:1530;PRK:North Korea:1460;LBN:Lebanon:1500;THA:Thailand:1560;IDN:Indonesia:1480;VIE:Vietnam:1540;TKM:Turkmenistan:1370;MAS:Malaysia:1420;KUW:Kuwait:1420;YEM:Yemen:1350;IND:India:1380;HKG:Hong Kong:1320;PHI:Philippines:1400;SGP:Singapore:1350;MYA:Myanmar:1250;NEP:Nepal:1150;BAN:Bangladesh:1100;AFG:Afghanistan:1200;TPE:Chinese Taipei:1150;CAM:Cambodia:1150;MDV:Maldives:1150;LAO:Laos:1100;SRI:Sri Lanka:1100;MNG:Mongolia:1050;PAK:Pakistan:1000;GUM:Guam:950;BRU:Brunei:1000;BHU:Bhutan:1050;TLS:Timor-Leste:950;MAC:Macau:1050
CAF:MAR:Morocco:1990;SEN:Senegal:1870;EGY:Egypt:1790;CIV:Ivory Coast:1780;ALG:Algeria:1760;NGA:Nigeria:1780;MLI:Mali:1720;COD:DR Congo:1740;TUN:Tunisia:1650;CMR:Cameroon:1720;RSA:South Africa:1700;BFA:Burkina Faso:1680;CPV:Cape Verde:1640;GHA:Ghana:1640;GAB:Gabon:1580;ANG:Angola:1580;UGA:Uganda:1560;GUI:Guinea:1600;ZAM:Zambia:1560;BEN:Benin:1580;EQG:Equatorial Guinea:1500;LBY:Libya:1510;MTN:Mauritania:1480;MOZ:Mozambique:1560;KEN:Kenya:1480;TAN:Tanzania:1500;MAD:Madagascar:1500;GAM:Gambia:1500;CGO:Congo:1400;ZIM:Zimbabwe:1450;NAM:Namibia:1440;SLE:Sierra Leone:1430;SDN:Sudan:1450;TOG:Togo:1490;COM:Comoros:1520;GNB:Guinea-Bissau:1460;NIG:Niger:1490;MWI:Malawi:1440;ETH:Ethiopia:1360;RWA:Rwanda:1450;BDI:Burundi:1400;BOT:Botswana:1400;LBR:Liberia:1370;CTA:Central African Republic:1350;LES:Lesotho:1350;SWZ:Eswatini:1200;SSD:South Sudan:1180;CHA:Chad:1130;MRI:Mauritius:1150;ERI:Eritrea:1100;STP:São Tomé and Príncipe:1050;SOM:Somalia:950;DJI:Djibouti:1050;SEY:Seychelles:900
CONCACAF*:MTQ:Martinique:1300;GLP:Guadeloupe:1300;GYF:French Guiana:1200;SMA:Sint Maarten:1000;SMN:Saint Martin:1000;BOE:Bonaire:950
OFC:NZL:New Zealand:1580;NCL:New Caledonia:1300;FIJ:Fiji:1300;SOL:Solomon Islands:1350;TAH:Tahiti:1300;PNG:Papua New Guinea:1200;VAN:Vanuatu:1250;SAM:Samoa:1080;TGA:Tonga:980;COK:Cook Islands:1100;ASA:American Samoa:1050
`;

export const NATIONS = [];
for (const line of RAW.trim().split('\n')) {
  const [c0, rest] = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)];
  // A * marks members of a confederation that are not FIFA members (they play only in that confederation).
  const nonFifa = c0.endsWith('*'), conf = c0.replace('*', '');
  for (const item of rest.split(';')) {
    const [code, name, elo] = item.split(':');
    NATIONS.push({ code, name, conf, elo: +elo, nonFifa });
  }
}

// The FIFA ranking points of 25 November 2026, from first to last: where the game's world ranking starts. It
// then moves the way FIFA's does (national.js).
const FIFA_POINTS = `
ESP:2004.48;ARG:1966.13;FRA:1950.82;ENG:1938.90;POR:1801.28;BRA:1800.91;MAR:1791.35;BEL:1790.37;NED:1774.06;
COL:1735.90;GER:1730.22;SUI:1726.15;MEX:1723.64;ITA:1717.20;CRO:1714.22;USA:1713.56;JPN:1684.61;SEN:1680.44;
NOR:1650.89;URU:1644.48;DEN:1622.41;AUT:1602.21;IRN:1597.59;ECU:1593.34;CAN:1586.12;EGY:1580.49;AUS:1576.90;
CIV:1565.93;NGA:1564.18;KOR:1560.02;PAR:1559.89;ALG:1557.94;TUR:1556.22;SWE:1549.05;RUS:1546.00;UKR:1530.59;
HUN:1514.70;POL:1506.49;COD:1503.08;GRE:1502.14;WAL:1500.99;CMR:1495.84;MLI:1485.35;SCO:1484.84;PAN:1481.68;
SRB:1470.66;SVK:1469.00;RSA:1468.62;SVN:1462.01;VEN:1461.58;CHI:1458.87;PER:1454.73;CZE:1451.42;KSA:1443.94;
CRC:1440.00;IRL:1439.39;BIH:1431.15;ROU:1429.90;BFA:1422.07;UZB:1418.10;QAT:1409.34;IRQ:1400.66;NIR:1395.22;
TUN:1392.58;ALB:1388.42;UAE:1385.91;JAM:1376.81;HON:1373.07;GHA:1367.02;ISL:1361.15;CPV:1360.08;JOR:1357.97;
MKD:1339.35;GEO:1335.73;FIN:1335.00;ISR:1329.25;MNE:1324.74;KOS:1322.10;BOL:1315.80;GUI:1305.25;CUW:1300.27;
OMA:1298.49;ANG:1292.86;NZL:1283.46;BEN:1281.50;HAI:1272.82;GAB:1269.58;SYR:1269.30;UGA:1269.12;THA:1257.91;
ZAM:1252.32;PLE:1250.89;BUL:1247.37;BLR:1245.67;CHN:1245.57;BHR:1243.72;GUA:1234.29;MOZ:1230.92;VIE:1228.34;
TJK:1219.95;SLV:1212.40;KGZ:1207.59;LUX:1204.81;TRI:1201.63;COM:1200.61;LBY:1191.69;GAM:1186.03;EQG:1184.52;
MAD:1182.26;ARM:1181.01;LBN:1173.14;TAN:1170.61;TOG:1169.87;NIG:1168.91;KEN:1168.82;IDN:1166.50;EST:1164.58;
MTN:1161.77;KAZ:1160.72;GNB:1159.01;PRK:1151.05;SDN:1150.24;FRO:1150.18;AZE:1145.18;RWA:1145.08;ZIM:1143.92;
CYP:1137.97;SUR:1137.70;NAM:1135.95;MWI:1127.22;SLE:1126.50;NCA:1108.33;MAS:1103.07;KUW:1102.66;PHI:1095.85;
DOM:1095.49;CGO:1094.13;BDI:1085.04;BOT:1082.99;GUY:1082.67;IND:1079.99;TKM:1078.65;LBR:1078.08;ETH:1071.78;
LVA:1066.80;LTU:1063.93;LES:1063.63;YEM:1059.45;SGP:1057.09;CTA:1049.66;SOL:1035.95;HKG:1035.23;FIJ:1033.44;
SKN:1032.87;PUR:1031.43;NCL:1026.01;MDA:1019.36;TAH:1018.70;MYA:1008.08;VAN:1005.90;MLT:1004.00;CUB:997.75;
LCA:989.80;ATG:989.77;VIN:981.33;SWZ:979.28;PNG:969.14;GRN:968.96;AFG:968.07;SSD:948.83;BER:944.13;MDV:935.93;
AND:930.53;BRB:927.72;MSR:921.59;CAM:920.83;TPE:918.87;NEP:914.54;MRI:906.24;CHA:896.85;BLZ:893.94;BAN:892.86;
ARU:889.53;DMA:885.98;SRI:885.67;ERI:882.38;LAO:880.17;COK:877.87;SAM:876.41;MNG:874.47;ASA:871.61;BHU:870.81;
MAC:858.03;STP:855.10;DJI:853.58;BRU:846.28;PAK:844.59;TGA:835.64;SOM:826.39;GIB:825.92;CAY:825.00;TLS:823.16;
GUM:819.54;TCA:806.26;SEY:795.63;VIR:794.75;LIE:783.16;BAH:771.83;VGB:752.75;AIA:736.67;SMR:712.94
`;
for (const item of FIFA_POINTS.trim().split(/;\s*/)) {
  const [code, pts] = item.split(':');
  const n = NATIONS.find(x => x.code === code);
  if (n) n.fifa = +pts;
}
export const NATION = Object.fromEntries(NATIONS.map(n => [n.code, n]));
// Suspended from international football.
export const BANNED_NATIONS = new Set(['RUS']);
