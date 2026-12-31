// Katalog: Produkte, Verbraucher, Adressschema, Raumvorlagen, Schrankbauteile.
// Preise: MDT-Preisliste, gültig ab 1.10.2026, Listenpreise in EUR ohne USt.
const PREIS_QUELLE = {
  name: 'MDT-Preisliste, gültig ab 1.10.2026',
  url: 'https://www.mdt.de/fileadmin/user_upload/user_upload/download/MDT_Pricelist.pdf',
  abruf: '30.12.2026'
};
// t: Gerätetyp, ch: Kanäle, te: Breite in Teilungseinheiten (0 = nicht für die Hutschiene)
const PROD = {
  'STC-0640.02S': { n: 'KNX-Spannungsversorgung 640 mA', t: 'psu', ch: 0, te: 4, eur: 359, ma: 640 },
  'STC-0960.01': { n: 'KNX-Spannungsversorgung 960 mA', t: 'psu', ch: 0, te: 6, eur: 413, ma: 960 },
  'STC-1280.01': { n: 'KNX-Spannungsversorgung 1280 mA', t: 'psu', ch: 0, te: 6, eur: 466, ma: 1280 },
  'SCN-IP000.03': { n: 'IP-Schnittstelle', t: 'ip', ch: 0, te: 2, eur: 228 },
  'SCN-IP100.03': { n: 'IP-Router', t: 'ip', ch: 0, te: 2, eur: 367 },
  'AKK-0216.03': { n: 'Schaltaktor 2-fach kompakt', t: 'sw', ch: 2, te: 2, eur: 175 },
  'AKK-0416.03': { n: 'Schaltaktor 4-fach kompakt', t: 'sw', ch: 4, te: 2, eur: 212 },
  'AKK-0816.03': { n: 'Schaltaktor 8-fach kompakt', t: 'sw', ch: 8, te: 4, eur: 303 },
  'AKK-1616.03': { n: 'Schaltaktor 16-fach kompakt', t: 'sw', ch: 16, te: 8, eur: 454 },
  'AKK-2416.03': { n: 'Schaltaktor 24-fach kompakt', t: 'sw', ch: 24, te: 12, eur: 629 },
  'AKS-0216.03': { n: 'Schaltaktor 2-fach C-Last', t: 'sw', ch: 2, te: 2, eur: 206, c: 1 },
  'AKS-0416.03': { n: 'Schaltaktor 4-fach C-Last', t: 'sw', ch: 4, te: 4, eur: 255, c: 1 },
  'AKS-0816.03': { n: 'Schaltaktor 8-fach C-Last', t: 'sw', ch: 8, te: 6, eur: 354, c: 1 },
  'AKS-1216.03': { n: 'Schaltaktor 12-fach C-Last', t: 'sw', ch: 12, te: 8, eur: 439, c: 1 },
  'AKD-0201.02': { n: 'Dimmaktor 2-fach 250 W', t: 'dim', ch: 2, te: 3, eur: 371 },
  'AKD-0401.02': { n: 'Dimmaktor 4-fach 250 W', t: 'dim', ch: 4, te: 6, eur: 486 },
  'JAL-0210.02': { n: 'Jalousieaktor 2-fach', t: 'jal', ch: 2, te: 2, eur: 185 },
  'JAL-0410.02': { n: 'Jalousieaktor 4-fach', t: 'jal', ch: 4, te: 4, eur: 283 },
  'JAL-0810.02': { n: 'Jalousieaktor 8-fach', t: 'jal', ch: 8, te: 8, eur: 428 },
  'AKH-0400.03': { n: 'Heizungsaktor 4-fach', t: 'heiz', ch: 4, te: 2, eur: 206 },
  'AKH-0600.03': { n: 'Heizungsaktor 6-fach', t: 'heiz', ch: 6, te: 3, eur: 232 },
  'AKH-0800.03': { n: 'Heizungsaktor 8-fach', t: 'heiz', ch: 8, te: 4, eur: 260 },
  'BE-04024.02': { n: 'Binäreingang 4-fach', t: 'bin', ch: 4, te: 2, eur: 198 },
  'BE-08024.02': { n: 'Binäreingang 8-fach', t: 'bin', ch: 8, te: 4, eur: 268 },
  'BE-16024.02': { n: 'Binäreingang 16-fach', t: 'bin', ch: 16, te: 8, eur: 409 },
  'BE-TA55T2.02': { n: 'Taster Plus 55, 2-fach', t: 'taster', ch: 2, te: 0, eur: 133 },
  'BE-TA55T4.02': { n: 'Taster Plus 55, 4-fach', t: 'taster', ch: 4, te: 0, eur: 143 },
  'SCN-RT1UP.01': { n: 'Raumtemperaturregler 55', t: 'rtr', ch: 0, te: 0, eur: 130 },
  'SCN-P360D3.03': { n: 'Präsenzmelder 360°', t: 'pir', ch: 0, te: 0, eur: 151 },
  'SCN-WS3HW.01': { n: 'Wetterstation Home', t: 'wetter', ch: 0, te: 0, eur: 423 }
};
const TYPNAME = { psu: 'Spannungsversorgung', ip: 'Schnittstelle', sw: 'Schaltaktor', dim: 'Dimmaktor', jal: 'Jalousieaktor', heiz: 'Heizungsaktor', bin: 'Binäreingang', taster: 'Taster', rtr: 'Raumregler', pir: 'Präsenzmelder', wetter: 'Wetterstation' };

// Verbraucher und Kontakte im Haus. akt: nötiger Aktortyp, w: angenommene Leistung in Watt
const PUNKT = {
  licht: { n: 'Licht', akt: 'sw', w: 12 },
  dim: { n: 'Licht dimmbar', akt: 'dim', w: 30 },
  dose: { n: 'Schaltbare Steckdose', akt: 'sw', w: 60 },
  jal: { n: 'Fenster mit Jalousie', akt: 'jal', w: 0, wand: 1 },
  heiz: { n: 'Heizkreis', akt: 'heiz', w: 2 },
  fen: { n: 'Fensterkontakt', akt: 'bin', w: 0, wand: 1 }
};

// Adressschema: Funktion -> [Hauptgruppe, Mittelgruppe, Bezeichnung, Datenpunkttyp]
const SCHEMA = {
  licht: { sw: [1, 0, 'schalten', '1.001'], st: [1, 3, 'Status', '1.001'] },
  dim: { sw: [1, 0, 'schalten', '1.001'], rel: [1, 1, 'dimmen', '3.007'], val: [1, 2, 'Wert', '5.001'], st: [1, 3, 'Status', '1.001'], stv: [1, 4, 'Status Wert', '5.001'] },
  dose: { sw: [4, 0, 'schalten', '1.001'], st: [4, 1, 'Status', '1.001'] },
  jal: { ud: [2, 0, 'auf/ab', '1.008'], stp: [2, 1, 'Stopp/Schritt', '1.007'], pos: [2, 2, 'Position', '5.001'], spos: [2, 3, 'Status Position', '5.001'] },
  raum: { ist: [3, 0, 'Ist-Temperatur', '9.001'], soll: [3, 1, 'Soll-Temperatur', '9.001'], y: [3, 2, 'Stellgröße', '5.001'] },
  fen: { z: [5, 0, 'offen', '1.019'] },
  haus: { zl: [0, 0, 'Licht zentral', '1.001'], zj: [0, 0, 'Jalousien zentral auf/ab', '1.008'], wind: [6, 0, 'Windalarm', '1.005'], ta: [6, 1, 'Außentemperatur', '9.001'], lux: [6, 2, 'Helligkeit außen', '9.004'] }
};
const HG = { 0: 'Zentral', 1: 'Licht', 2: 'Jalousie', 3: 'Heizung', 4: 'Steckdosen', 5: 'Kontakte', 6: 'Wetter' };
const MG = { '0/0': 'Zentralfunktionen', '1/0': 'Schalten', '1/1': 'Dimmen', '1/2': 'Wert', '1/3': 'Status', '1/4': 'Status Wert', '2/0': 'Auf/Ab', '2/1': 'Stopp/Schritt', '2/2': 'Position', '2/3': 'Status Position', '3/0': 'Ist-Temperatur', '3/1': 'Soll-Temperatur', '3/2': 'Stellgröße', '4/0': 'Schalten', '4/1': 'Status', '5/0': 'Fenster', '6/0': 'Alarme', '6/1': 'Temperatur', '6/2': 'Helligkeit' };
const DPT = { '1.001': 'Ein/Aus', '1.005': 'Alarm', '1.007': 'Schritt', '1.008': 'Auf/Ab', '1.019': 'Fenster/Tür', '3.007': 'Dimmen', '5.001': 'Prozent', '9.001': 'Temperatur °C', '9.004': 'Helligkeit Lux' };

const TASTE = { '-': 'Ohne Funktion', um: 'Umschalten', ein: 'Ein', aus: 'Aus', dim: 'Kurz schalten, lang dimmen', auf: 'Jalousie auf (kurz: Stopp)', ab: 'Jalousie ab (kurz: Stopp)', zaus: 'Zentral: alles Licht aus', zauf: 'Zentral: Jalousien auf', zab: 'Zentral: Jalousien ab' };
const PARAM = {
  rtr: { soll: ['Soll-Temperatur beim Start', 21, '°C'], frost: ['Soll bei offenem Fenster', 7, '°C'] },
  pir: { nach: ['Nachlaufzeit', 5, 'min'], lux: ['Einschalten unter', 200, 'Lux'] },
  wetter: { wind: ['Windalarm ab', 12, 'm/s'], daem: ['Dämmerung unter', 50, 'Lux'] },
  jal: { zeit: ['Fahrzeit', 40, 's'] },
  dim: { zeit: ['Dimmzeit 0 bis 100 %', 5, 's'] }
};

const RAUMTYP = {
  'Wohnzimmer': { dim: 2, dose: 1, jal: 2, heiz: 1, fen: 2, taster: 2, rtr: 1 },
  'Küche': { licht: 1, dim: 1, dose: 1, jal: 1, heiz: 1, fen: 1, taster: 2, rtr: 1 },
  'Schlafzimmer': { dim: 1, dose: 1, jal: 1, heiz: 1, fen: 1, taster: 1, rtr: 1 },
  'Kinderzimmer': { dim: 1, dose: 1, jal: 1, heiz: 1, fen: 1, taster: 1, rtr: 1 },
  'Büro': { dim: 1, dose: 1, jal: 1, heiz: 1, fen: 1, taster: 1, rtr: 1 },
  'Bad': { licht: 2, jal: 1, heiz: 1, fen: 1, taster: 1, rtr: 1 },
  'Flur': { licht: 1, pir: 1, taster: 1 },
  'WC': { licht: 1, pir: 1, heiz: 1, rtr: 1 },
  'Technikraum': { licht: 1, taster: 1 }
};
const RAUMGERAET = { taster: 'BE-TA55T4.02', rtr: 'SCN-RT1UP.01', pir: 'SCN-P360D3.03' };

// Leitungsschutzschalter: Außenleiter je Stromkreis. lsn, ls2 und ls3n schalten den Neutralleiter mit, ls2 (2-polig) sichert ihn auch ab
const LSPOLE = { ls: 1, lsn: 1, ls2: 1, ls3: 3, ls3n: 3 }, istLs = i => !!i && Object.hasOwn(LSPOLE, i.k), mitN = i => ['lsn', 'ls2', 'ls3n'].includes(i?.k);
// Schrankbauteile. z: erlaubte Bereiche (nar = vor dem Zähler, aar = nach dem Zähler, v = Verteilerfeld)
const TEIL = {
  hlk: { n: 'Hauptleitungsklemme', s: 'PEN-Aufteilung', te: 5, z: ['nar'], f: '#8a6d1d' },
  vor: { n: 'Vorzählersicherung', s: '3P', te: 4.5, z: ['nar'], f: '#5b6670' },
  spd: { n: 'Überspannungsschutz Typ 1+2', s: 'SPD', te: 4, z: ['nar', 'aar', 'v'], f: '#b3261e' },
  hs: { n: 'Nachzähler-Hauptsicherung', s: '3P', te: 3, z: ['aar', 'v'], f: '#5b6670' },
  fi: { n: 'FI-Schutzschalter 4-polig', s: '40 A / 30 mA', te: 4, z: ['v'], f: '#1f5fa8' },
  ls: { n: 'Leitungsschutzschalter 1-polig', s: '', te: 1, z: ['v'], f: '#2f3a42' },
  ls3: { n: 'Leitungsschutzschalter 3-polig', s: '', te: 3, z: ['v'], f: '#2f3a42' },
  lsn: { n: 'Leitungsschutzschalter 1-polig+N', s: '', te: 2, z: ['v'], f: '#2f3a42' },
  ls2: { n: 'Leitungsschutzschalter 2-polig', s: '', te: 2, z: ['v'], f: '#2f3a42' },
  ls3n: { n: 'Leitungsschutzschalter 3-polig+N', s: '', te: 4, z: ['v'], f: '#2f3a42' },
  nkl: { n: 'N-Klemmleiste', s: 'N', te: 3, z: ['v'], f: '#2f7fd6' },
  pe: { n: 'PE-Klemmleiste', s: 'PE', te: 4, z: ['aar', 'v'], f: '#3c8f3a' },
  kl: { n: 'Klemmenblock', s: 'Klemmen', te: 6, z: ['v'], f: '#8a6d1d' },
  knx: { n: 'KNX-Gerät', te: 4, z: ['v'], f: '#0b7a3e' }
};
const ZONE = {
  DE: { aar: 'Anlagenseitiger Anschlussraum', nar: 'Netzseitiger Anschlussraum', apz: 'Abschlusspunkt Zählerplatz (APZ)' },
  AT: { aar: 'Nachzählerteil', nar: 'Vorzählerteil (plombiert)', apz: 'Platz für Kommunikation' }
};
const UST = { AT: 20, DE: 19 };
const euro = v => v.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' }), zahl = v => String(Math.round(v * 100) / 100).replace('.', ',');
