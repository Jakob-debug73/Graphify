// Loxone: einplanbare Geräte, Systemwechsel, Programm aus Funktionsbausteinen und der virtuelle Miniserver.
// Technische Daten aus den Loxone-Datenblättern (pim.loxone.com), Preise aus dem Loxone-Shop, beides Stand 30.12.2026.
{
  const g = (nr, n, t, ch, te, serie, farbe, o) => PROD[nr] = { n, t, ch, te, eur: LOX.find(x => x.nr === nr).eur, sys: 'lox', serie, ...(farbe ? { farbe } : {}), ...o };
  g('100335', 'Miniserver', 'sw', 8, 9, 'Miniserver', '', { ms: 1, ein: 8, w: 3 }); g('100512', 'Miniserver Compact', 'sw', 2, 6, 'Miniserver', '', { ms: 1, ein: 4, w: 4.3 });
  g('100038', 'Relay Extension 14-fach', 'sw', 14, 9, 'Relay Extension', '', { w: 3.8 }); g('100029', 'Dimmer Extension 4-fach', 'dim', 4, 9, 'Dimmer Extension', '', { w: .36 });
  g('100395', 'Nano 2 Relay Tree', 'jal', 1, 0, 'Nano 2 Relay Tree', '', { w: .34 }); g('100473', 'Nano Motor Controller Tree', 'jal', 1, 0, 'Nano Motor Controller Tree', '');
  g('100602', 'Stellantrieb Tree', 'heiz', 1, 0, 'Stellantrieb Tree', '', { w: 3.6 }); g('100283', 'DI Extension 20-fach', 'bin', 20, 2, 'DI Extension', '');
  g('100617', 'Netzteil 24 V, 4,2 A', 'psu', 0, 2, '4,2 A', '', { watt: 100 }); g('100218', 'Tree Extension', 'ext', 0, 2, '', '', { w: .3 }); g('100567', 'Energiezähler 3-phasig Tree', 'mess', 0, 4, '', '');
  g('100246', 'Wetterstation Tree', 'wetter', 0, 0, '', '');
  const reihe = (n, t, ch, l) => l.forEach(([nr, f]) => g(nr, n, t, ch, 0, n, f));
  reihe('Touch Tree', 'taster', 5, [['100221', 'Weiß'], ['100222', 'Anthrazit']]); reihe('Touch Pure Tree', 'taster', 5, [['100872', 'Signalweiß'], ['100792', 'Samtweiß'], ['100793', 'Anthrazit'], ['100794', 'Gold']]);
  reihe('Touch Pure CO2 Tree', 'taster', 5, [['100873', 'Signalweiß'], ['100795', 'Samtweiß'], ['100796', 'Anthrazit'], ['100797', 'Gold']]); reihe('Touch Pure Flex Tree', 'taster', 5, [['100673', 'Signalweiß'], ['100867', 'Samtweiß'], ['100674', 'Anthrazit'], ['100886', 'Gold']]);
  reihe('Raumklima-Sensor Tree', 'rtr', 0, [['100276', 'Weiß'], ['100277', 'Anthrazit']]); reihe('Präsenzmelder Tree', 'pir', 0, [['100422', 'Weiß'], ['100423', 'Anthrazit']]); reihe('Präsenzmelder Deckeneinbau Tree', 'pir', 0, [['100466', 'Weiß'], ['100467', 'Anthrazit'], ['100498', 'Gold']]);
}
Object.assign(TYPNAME, { ext: 'Tree-Erweiterung', mess: 'Energiezähler' });
const LOXSTD = { taster: '100221', rtr: '100276', pir: '100422', psu: '100617' };
const istLox = () => P.sys === 'lox', sysVon = p => p.sys || 'knx', prodListe = ms => Object.entries(PROD).filter(([, p]) => sysVon(p) === (P.sys || 'knx') && (ms || !p.ms));
const SN = { knx: { g: 'KNX-Geräte', e: 'KNX-Gerät', psu: 'KNX-Spannungsversorgung', bus: 'KNX-Bus', tot: 'Der KNX-Bus ist ohne Spannung' }, lox: { g: 'Loxone-Geräte', e: 'Loxone-Gerät', psu: '24-V-Versorgung', bus: 'Loxone 24 V', tot: 'Der Miniserver ist ohne Strom' } };
const sn = k => SN[P.sys || 'knx'][k];
const BUSF = ['br_', 'bs_', 'or', 'ow'];
// Kanäle eines Geräts für einen Aktortyp; die Eingänge des Miniservers zählen ab 101
const kanaele = (p, akt = p.t) => p.t === akt ? Array.from({ length: p.ch }, (_, i) => i + 1) : akt === 'bin' && p.ein ? Array.from({ length: p.ein }, (_, i) => 101 + i) : [];
const kanalName = c => +c > 100 ? `Eingang ${c - 100}` : `Kanal ${c}`;
const msKanaele = t => P.devices.filter(d => prod(d).ms).reduce((s, d) => s + kanaele(prod(d), t).length, 0);
const bedarf = t => Math.max(0, P.points.filter(p => PUNKT[p.t].akt === t).length - msKanaele(t));
// Was ein Raum braucht: Bei Loxone misst der Touch die Temperatur mit, ein eigener Regler entfällt
function raumBedarf(typ) { const o = { ...(RAUMTYP[typ] || {}) }; if (istLox() && o.rtr) { delete o.rtr; o.taster = o.taster || 1; } return o; }

// ---------- System wechseln ----------
const leeresProgramm = () => ({ b: [], c: [], ex: [], s: null });
function sysWechsel(z) {
  if (z === P.sys || !SN[z]) return; const pvDrin = P.cab.items.some(i => i.pv);
  P.alt[P.sys] = { devices: P.devices, gas: P.gas, cab: P.cab, serie: P.serie, lp: P.lp, ls: Object.fromEntries(P.points.map(p => [p.id, p.ls])) };
  const alt = P.alt[z], vorher = P.devices; delete P.alt[z]; P.sys = z;
  if (alt) {
    P.devices = alt.devices; P.gas = alt.gas; P.cab = alt.cab; P.serie = alt.serie; P.lp = alt.lp || leeresProgramm(); P.points.forEach(p => p.ls = alt.ls[p.id] || '');
    const da = new Set([...P.points, ...P.rooms].map(x => x.id));     // inzwischen Gelöschtes austragen
    P.devices = P.devices.filter(d => !d.room || da.has(d.room)); for (const d of P.devices) { for (const [c, p] of Object.entries(d.ch)) if (!da.has(p)) delete d.ch[c]; for (const k of Object.values(d.keys)) if (k.p && !da.has(k.p)) Object.assign(k, { f: '-', p: '' }); }
    const ga = P.gas.filter(g => /^[pr]\d+:/.test(g.ref) && !da.has(g.ref.split(':')[0])).map(g => g.id); loescheGa(g => ga.includes(g.id));
    P.cab.items = P.cab.items.filter(i => !i.dev || geraet(i.dev)); progPutzen(P.lp); if (P.cab.items.some(i => i.pv) && !pvDrin) pvSchrankWeg();
  } else {
    P.devices = []; P.gas = []; P.serie = {}; P.lp = leeresProgramm(); P.points.forEach(p => p.ls = ''); P.cab = leererSchrank(P.land);
    const neu = (t, a) => { const d = neuesGeraet(stdGeraet(t), a.room); d.x = a.x; d.y = a.y; return d; };
    for (const r of P.rooms) { const l = vorher.filter(d => d.room === r.id && ['taster', 'rtr', 'pir'].includes(prod(d).t)), touch = l.some(d => prod(d).t === 'taster'); for (const d of l) { const t = prod(d).t; if (z === 'lox' && t === 'rtr') { if (!touch) neu('taster', d); } else neu(t, d); } if (z === 'knx' && !l.some(d => prod(d).t === 'rtr') && P.points.some(p => p.room === r.id && p.t === 'heiz')) neuesGeraet(stdGeraet('rtr'), r.id); }
    if (vorher.some(d => prod(d).t === 'wetter')) neuesGeraet(z === 'lox' ? '100246' : 'SCN-WS3HW.01');
  }
  if (P.points.length) { autoPlan(); if (!alt) { autoSchrank(); P.cab.echt = true; } if (pvDrin && !P.cab.items.some(i => i.pv)) pvSchrank(); if (P.cab.echt) autoVerdrahte(); if (!alt) ladeAlles(); }
}
function ladeAlles() { P.devices.forEach(lade); if (istLox()) ladeProgramm(); }
const ladeProgramm = () => { P.lp.s = JSON.parse(JSON.stringify({ b: P.lp.b.map(({ x, y, ...b }) => b), c: P.lp.c })); };
const progOk = () => !istLox() || (!!P.lp.s && JSON.stringify({ b: P.lp.b.map(({ x, y, ...b }) => b), c: P.lp.c }) === JSON.stringify(P.lp.s));

// ---------- Automatisch planen ----------
function autoPlanLox() {
  const n0 = P.devices.length, c0 = P.lp.c.length;
  if (!P.devices.some(d => prod(d).t === 'psu')) neuesGeraet(stdGeraet('psu'));
  if (!P.devices.some(d => prod(d).ms)) neuesGeraet('100335');
  for (const akt of ['sw', 'dim', 'jal', 'heiz', 'bin']) {
    const offen = P.points.filter(p => PUNKT[p.t].akt === akt && !kanalVon(p.id)), frei = [], sammle = d => kanaele(prod(d), akt).forEach(c => { if (!d.ch[c]) frei.push([d, c]); });
    P.devices.filter(d => kanaele(prod(d), akt).length).forEach(sammle);
    const fehlt = offen.length - frei.length;
    if (fehlt > 0) guenstigste(akt, fehlt).l.forEach(pn => sammle(neuesGeraet(pn)));
    offen.forEach((p, i) => { const [d, c] = frei[i]; setzeKanal(d, c, p.id); if (!prod(d).te) d.name = `${prod(d).n} ${raum(p.room).name}, ${p.name}`; });
  }
  const tree = P.devices.filter(d => !prod(d).te).length, ext = P.devices.filter(d => prod(d).t === 'ext').length, soll = Math.max(0, Math.ceil((tree - 50) / 100)); for (let i = ext; i < soll; i++) neuesGeraet('100218');
  autoProgramm(); return { geraete: P.devices.length - n0, gas: P.lp.c.length - c0 };
}

// ---------- Bausteine ----------
// e: Eingänge, a: Ausgänge, par: Schlüssel -> [Name, Vorgabe, Einheit]
const BS = {
  licht: { n: 'Lichtsteuerung', g: 'Haus', h: 'Kurz tippen schaltet alle Lichtkreise, lang drücken dimmt. Präsenz schaltet bei Dunkelheit ein.', e: [['T', 'Taste'], ['Ein', 'Ein'], ['Aus', 'Aus'], ['P', 'Präsenz'], ['Lx', 'Helligkeit'], ['L1', 'Taste Kreis 1'], ['L2', 'Taste Kreis 2'], ['L3', 'Taste Kreis 3']], a: [1, 2, 3, 4, 5, 6].map(i => ['Q' + i, 'Lichtkreis ' + i]), par: { max: ['Helligkeit beim Einschalten', 100, '%'], nach: ['Nachlauf Präsenz', 5, 'min'], lux: ['Präsenz nur unter', 200, 'Lux'] } },
  jal: { n: 'Automatikbeschattung', g: 'Haus', h: 'Auf und Ab fahren ganz, ein zweiter Druck stoppt. Bei Wind fährt der Behang hoch und bleibt gesperrt.', e: [['Auf', 'Auf'], ['Ab', 'Ab'], ['Tg', 'Ein-Tasten-Bedienung'], ['Wi', 'Wind in m/s'], ['Fe', 'Türkontakt (sperrt offen)'], ['Lx', 'Helligkeit außen']], a: [['Pos', 'Position']], par: { wmax: ['Windalarm ab', 12, 'm/s'], sonne: ['Sonnenschutz ab (0 = aus)', 0, 'Lux'], spos: ['Position Sonnenschutz', 70, '%'] } },
  raum: { n: 'Intelligente Raumregelung', g: 'Haus', h: 'Regelt den Heizkreis nach der gemessenen Temperatur. Offene Fenster und Abwesenheit senken ab.', e: [['Ist', 'Ist-Temperatur'], ['Fe', 'Fenster offen'], ['Abw', 'Abwesend']], a: [['Y', 'Heizen in %']], par: { soll: ['Soll-Temperatur', 21, '°C'], ab: ['Absenkung bei Abwesenheit', 3, '°C'], frost: ['Soll bei offenem Fenster', 7, '°C'] } },
  zentral: { n: 'Zentralbefehl', g: 'Haus', h: 'Wirkt auf alle Licht- und Beschattungsbausteine im Haus.', e: [['La', 'Alles Licht aus'], ['Ja', 'Alle Jalousien auf'], ['Jb', 'Alle Jalousien ab']], a: [], par: {} },
  energie: { n: 'Energiemanager', g: 'Energie', h: 'Schaltet Verbraucher ein, sobald genug PV-Überschuss da ist. Verbraucher 1 hat Vorrang.', e: [['Ueb', 'Überschuss in kW'], ['Off', 'Sperre']], a: [1, 2, 3, 4].map(i => ['V' + i, 'Verbraucher ' + i]), par: { k1: ['Leistung Verbraucher 1', 1.4, 'kW'], k2: ['Leistung Verbraucher 2', 1, 'kW'], k3: ['Leistung Verbraucher 3', 1, 'kW'], k4: ['Leistung Verbraucher 4', 1, 'kW'], min: ['Mindestlaufzeit', 10, 'min'] } },
  um: { n: 'Stromstoßschalter', g: 'Logik', h: 'Jeder Druck schaltet um.', e: [['Tr', 'Taste'], ['R', 'Aus']], a: [['Q', 'Ausgang']], par: {} },
  treppe: { n: 'Treppenlicht', g: 'Logik', h: 'Schaltet nach der eingestellten Zeit wieder aus.', e: [['Tr', 'Taste'], ['R', 'Aus']], a: [['Q', 'Ausgang']], par: { zeit: ['Dauer', 180, 's'] } },
  und: { n: 'Und', g: 'Logik', h: 'Ein, wenn alle verbundenen Eingänge ein sind.', e: [['I1', 'Eingang 1'], ['I2', 'Eingang 2'], ['I3', 'Eingang 3']], a: [['Q', 'Ausgang']], par: {} },
  oder: { n: 'Oder', g: 'Logik', h: 'Ein, wenn mindestens ein Eingang ein ist.', e: [['I1', 'Eingang 1'], ['I2', 'Eingang 2'], ['I3', 'Eingang 3']], a: [['Q', 'Ausgang']], par: {} },
  nicht: { n: 'Nicht', g: 'Logik', h: 'Kehrt den Eingang um.', e: [['I1', 'Eingang']], a: [['Q', 'Ausgang']], par: {} },
  vergl: { n: 'Schwellwertschalter', g: 'Logik', h: 'Ein ab dem oberen Wert, wieder aus unter dem unteren Wert.', e: [['Ai', 'Messwert']], a: [['Q', 'Ausgang']], par: { ein: ['Ein ab', 25, ''], aus: ['Aus unter', 23, ''] } },
  uhr: { n: 'Schaltuhr', g: 'Logik', h: 'Ein zwischen den beiden Uhrzeiten, auch über Mitternacht.', e: [], a: [['Q', 'Ausgang']], par: { von: ['Ein um', 18, 'Uhr'], bis: ['Aus um', 22, 'Uhr'] } },
  einv: { n: 'Einschaltverzögerung', g: 'Logik', h: 'Schaltet erst ein, wenn der Eingang so lange ein war.', e: [['Tr', 'Eingang']], a: [['Q', 'Ausgang']], par: { zeit: ['Dauer', 60, 's'] } },
  ausv: { n: 'Ausschaltverzögerung', g: 'Logik', h: 'Bleibt nach dem Ausschalten des Eingangs noch so lange ein.', e: [['Tr', 'Eingang']], a: [['Q', 'Ausgang']], par: { zeit: ['Dauer', 60, 's'] } }
};
const baustein = id => P.lp.b.find(b => b.id === id);
function neuerBaustein(t, room, name) { const b = { id: nid('b'), t, room: room || '', name: name || BS[t].n + (room ? ' ' + raum(room).name : ''), par: Object.fromEntries(Object.entries(BS[t].par).map(([k, v]) => [k, v[1]])) }; P.lp.b.push(b); return b; }
// Signale der Geräte und des Hauses
function geraetQuellen(d) {
  const p = prod(d), t = p.t; return t === 'taster' ? [...['Oben links', 'Oben rechts', 'Mitte', 'Unten links', 'Unten rechts'].map((n, i) => ['T' + (i + 1), 'Taste ' + n.toLowerCase()]), ['temp', 'Temperatur']] : t === 'rtr' ? [['temp', 'Temperatur']] : t === 'pir' ? [['P', 'Präsenz'], ['lux', 'Helligkeit']] : t === 'wetter' ? [['wind', 'Wind'], ['lux', 'Helligkeit außen'], ['ta', 'Außentemperatur']] : [];
}
const HAUSQ = [['ueb', 'PV-Überschuss in kW'], ['pv', 'PV-Leistung in kW'], ['soc', 'Speicherstand in %'], ['leer', 'Niemand im Haus']], HAUSS = [['wb', 'Wallbox laden'], ['ww', 'Heizstab Warmwasser']];
// Beschreibung eines Anschlusses: {aus: ist Quelle, n: Name, wo: Gerät oder Baustein, room}
function port(ref, lp = P.lp) {
  const [id, k] = ref.split(':'), a = id[0];
  if (a === 'b') { const b = lp.b.find(x => x.id === id), d = b && BS[b.t], q = d?.a.find(x => x[0] === k), e = d?.e.find(x => x[0] === k); return q ? { aus: true, n: q[1], wo: b.name, room: b.room } : e ? { aus: false, n: e[1], wo: b.name, room: b.room } : null; }
  if (a === 'd') { const d = geraet(id), q = d && geraetQuellen(d).find(x => x[0] === k); return q ? { aus: true, n: q[1], wo: d.name, room: d.room || '' } : null; }
  if (a === 'p') { const p = punkt(id); if (!p) return null; if (k === 'Z' && p.t === 'fen') return { aus: true, n: 'Offen', wo: p.name, room: p.room }; return k === 'E' && p.t !== 'fen' ? { aus: false, n: { jal: 'Position', dim: 'Helligkeit', heiz: 'Ventil' }[p.t] || 'Schalten', wo: p.name, room: p.room } : null; }
  if (id === 'h0') { const q = HAUSQ.find(x => x[0] === k), e = HAUSS.find(x => x[0] === k); return q ? { aus: true, n: q[1], wo: 'Haus', room: '' } : e ? { aus: false, n: e[1], wo: 'Haus', room: '' } : null; }
  return null;
}
function verbindeLox(a, b) { const x = port(a), y = port(b); if (!x || !y || x.aus === y.aus) return false; if (!x.aus) [a, b] = [b, a]; if (P.lp.c.some(c => c.a === a && c.b === b)) return false; P.lp.c.push({ id: nid('c'), a, b }); return true; }
function progPutzen(lp) { lp.b = lp.b.filter(b => !b.room || raum(b.room)); lp.c = lp.c.filter(c => port(c.a, lp)?.aus && port(c.b, lp)?.aus === false); lp.ex = (lp.ex || []).filter(e => port(e.ref, lp)); }
function autoProgramm() {
  const L = P.lp; progPutzen(L); const hat = ref => L.c.some(c => c.b === ref), quelle = ref => L.c.some(c => c.a === ref), V = verbindeLox, wet = P.devices.find(d => prod(d).t === 'wetter');
  for (const r of P.rooms) {
    const hier = P.points.filter(p => p.room === r.id), ds = P.devices.filter(d => d.room === r.id), touch = ds.filter(d => prod(d).t === 'taster'), pir = ds.find(d => prod(d).t === 'pir'), fuehler = ds.find(d => ['taster', 'rtr'].includes(prod(d).t)), b_ = t => L.b.filter(b => b.t === t && b.room === r.id), frei = (d, k) => !quelle(`${d.id}:${k}`);
    const tasten = (b, map) => touch.forEach(d => map.forEach(([k, e]) => { if (frei(d, k)) V(`${d.id}:${k}`, `${b.id}:${e}`); }));
    const li = hier.filter(p => (p.t === 'licht' || p.t === 'dim') && !hat(p.id + ':E'));
    if (li.length) {
      let b = null; for (const p of li) { const q = b && BS.licht.a.find(a => !quelle(`${b.id}:${a[0]}`)); if (!q) b = b_('licht').find(x => BS.licht.a.some(a => !quelle(`${x.id}:${a[0]}`))) || neuerBaustein('licht', r.id); V(`${b.id}:${BS.licht.a.find(a => !quelle(`${b.id}:${a[0]}`))[0]}`, p.id + ':E'); }
    }
    b_('licht').forEach(b => { tasten(b, [['T3', 'T']]); if (pir) { if (!hat(b.id + ':P')) V(pir.id + ':P', b.id + ':P'); if (!hat(b.id + ':Lx')) V(pir.id + ':lux', b.id + ':Lx'); } });
    const ja = hier.filter(p => p.t === 'jal' && !hat(p.id + ':E')); if (ja.length) { const b = b_('jal')[0] || neuerBaustein('jal', r.id); ja.forEach(p => V(b.id + ':Pos', p.id + ':E')); }
    b_('jal').forEach(b => { tasten(b, [['T1', 'Auf'], ['T4', 'Ab']]); if (wet && !hat(b.id + ':Wi')) V(wet.id + ':wind', b.id + ':Wi'); });
    const hz = hier.filter(p => p.t === 'heiz' && !hat(p.id + ':E')); if (hz.length) { const b = b_('raum')[0] || neuerBaustein('raum', r.id); hz.forEach(p => V(b.id + ':Y', p.id + ':E')); }
    b_('raum').forEach(b => { if (fuehler && !hat(b.id + ':Ist')) V(fuehler.id + ':temp', b.id + ':Ist'); hier.filter(p => p.t === 'fen' && !quelle(p.id + ':Z')).forEach(p => V(p.id + ':Z', b.id + ':Fe')); });
    const dz = hier.filter(p => p.t === 'dose' && !hat(p.id + ':E')); if (dz.length) { const b = b_('um')[0] || neuerBaustein('um', r.id, 'Steckdosen ' + r.name); dz.forEach(p => V(b.id + ':Q', p.id + ':E')); tasten(b, [['T5', 'Tr']]); }
  }
  const fl = P.rooms.find(r => r.typ === 'Flur' && P.devices.some(d => d.room === r.id && prod(d).t === 'taster')), t = fl && P.devices.find(d => d.room === fl.id && prod(d).t === 'taster');
  if (t && !L.b.some(b => b.t === 'zentral')) { const z = neuerBaustein('zentral', fl.id, 'Zentralbefehl'); [['T2', 'La'], ['T1', 'Ja'], ['T4', 'Jb']].forEach(([k, e]) => { if (!quelle(`${t.id}:${k}`)) V(`${t.id}:${k}`, `${z.id}:${e}`); }); }
  if (P.pv?.kwWb > 0 && !hat('h0:wb')) { const e = L.b.find(b => b.t === 'energie') || neuerBaustein('energie', '', 'Energiemanager'); e.par.k1 = Math.min(1.4, P.pv.kwWb); if (!hat(e.id + ':Ueb')) V('h0:ueb', e.id + ':Ueb'); V(`${e.id}:${BS.energie.a.find(a => !quelle(`${e.id}:${a[0]}`))?.[0]}`, 'h0:wb'); }
}

// ---------- Virtueller Miniserver ----------
const loxNeu = () => ({ v: {}, st: {}, ein: {}, letzt: {}, ein_: {}, aus_: {}, wb: 0, ww: 0 });
const loxProg = () => P.lp?.s;
const msDa = () => P.devices.find(d => prod(d).ms && d.prog && busAn(d));
function loxAbgleich() {
  const L = S.lox; L.ein_ = {}; L.aus_ = {}; const pr = loxProg(); if (!istLox() || !pr) return;
  for (const c of pr.c) if (port(c.a, pr) && port(c.b, pr)) (L.ein_[c.b] = L.ein_[c.b] || []).push(c.a);
  for (const b of pr.b) L.st[b.id] = L.st[b.id] || { v: {}, q: {}, soll: b.par.soll };
  for (const id of Object.keys(L.st)) if (!pr.b.some(b => b.id === id)) delete L.st[id];
}
function loxLog(wer, name, v) { S.log.unshift({ nr: ++S.nr, zeit: S.zeit, wer, name, v, rx: 1, lox: 1 }); if (S.log.length > 300) S.log.pop(); }
const loxZeig = v => typeof v !== 'number' ? '' : Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 2 : 1).replace('.', ',');
const LOXB = {
  licht(E, f, s, p, dt, dte, B) {
    const k = B.aus, q = s.q, an = () => k.some(x => q[x] > 0), alle = v => { k.forEach(x => q[x] = v); s.auto = 0; };
    if (f('T')) { if (E.T === 2) { s.dir = an() ? -(s.dir || 1) : 1; s.auto = 0; } else { const w = an(); alle(w ? 0 : p.max); s.sperre = w && E.P > 0; } }
    if (E.T === 2) k.forEach(x => q[x] = klemme((q[x] || 0) + s.dir * 20 * dte, 1, 100));
    if (f('Ein')) alle(p.max); if (f('Aus')) { alle(0); s.sperre = E.P > 0; }
    ['L1', 'L2', 'L3'].forEach((e, i) => { if (f(e)) { q['Q' + (i + 1)] = q['Q' + (i + 1)] > 0 ? 0 : p.max; s.auto = 0; } });
    if (E.P > 0) { s.nach = p.nach * 60; if (!an() && !s.sperre && !(E.Lx >= p.lux)) { k.forEach(x => q[x] = p.max); s.auto = 1; } } else { s.sperre = false; if (s.auto && (s.nach -= dt) <= 0) alle(0); }
    return q;
  },
  jal(E, f, s, p, dt, dte, B) {
    const fahr = v => { s.q.Pos = v; s.n = (s.n || 0) + 1; }, faehrt = B.punkte.some(x => S.pt[x]?.ziel != null), wind = E.Wi >= p.wmax || (s.wa && E.Wi >= p.wmax - 2), zu = E.Fe > 0;
    if (wind && !s.wa) fahr(0); s.wa = wind; if (zu && !s.fe) fahr(0); s.fe = zu; const frei = !wind && !zu, cmd = v => { if (frei) fahr(faehrt ? -1 : v); };
    if (f('Auf')) cmd(0); if (f('Ab')) cmd(100); if (f('Tg')) { s.rt = !s.rt; cmd(s.rt ? 100 : 0); }
    if (p.sonne > 0 && E.Lx != null) { if (!s.so && E.Lx >= p.sonne && frei) { s.so = 1; fahr(p.spos); } else if (s.so && E.Lx < p.sonne / 2) { s.so = 0; if (frei) fahr(0); } }
    if (s.zc != null) { if (frei) fahr(s.zc); s.zc = null; }
    return s.q;
  },
  raum(E, f, s, p, dt) {
    s.tick = (s.tick ?? 1e9) + dt; if (E.Ist == null) return { Y: 0 }; if (s.tick < 120) return s.q; s.tick = 0;
    const soll = E.Fe > 0 ? p.frost : s.soll - (E.Abw > 0 ? p.ab : 0), e = soll - E.Ist; s.i = klemme((s.i || 0) + e * .8, 0, 60); if (e < -.5) s.i = 0; s.q.Y = Math.round(klemme(e * 35 + s.i, 0, 100) / 5) * 5; return s.q;
  },
  zentral(E, f) { const alle = (t, g) => loxProg().b.filter(b => b.t === t).forEach(b => g(S.lox.st[b.id])); if (f('La')) alle('licht', s => { Object.keys(s.q).forEach(k => s.q[k] = 0); s.auto = 0; s.sperre = true; }); if (f('Ja')) alle('jal', s => s.zc = 0); if (f('Jb')) alle('jal', s => s.zc = 100); return {}; },
  energie(E, f, s, p, dt, dte, B) {
    let frei = (E.Ueb || 0) + [1, 2, 3, 4].reduce((a, i) => a + (s.q['V' + i] ? p['k' + i] : 0), 0); s.t = s.t || {};
    for (const i of [1, 2, 3, 4]) { const k = 'V' + i, war = s.q[k] || 0; if (!B.aus.includes(k)) { s.q[k] = 0; continue; } s.t[k] = (s.t[k] ?? 0) + dt; let an = frei >= p['k' + i] ? 1 : 0; if (war && !an && s.t[k] < p.min * 60) an = 1; if (E.Off > 0) an = 0; if (an !== war) s.t[k] = 0; if (an) frei -= p['k' + i]; s.q[k] = an; }
    return s.q;
  },
  um(E, f, s) { if (f('Tr')) s.q.Q = s.q.Q ? 0 : 1; if (E.R > 0) s.q.Q = 0; return s.q; },
  treppe(E, f, s, p, dt) { if (f('Tr')) s.t = p.zeit; else s.t = Math.max(0, (s.t || 0) - dt); if (E.R > 0) s.t = 0; return { Q: s.t > 0 ? 1 : 0 }; },
  und: E => { const l = Object.values(E); return { Q: l.length && l.every(v => v > 0) ? 1 : 0 }; }, oder: E => ({ Q: Object.values(E).some(v => v > 0) ? 1 : 0 }), nicht: E => ({ Q: E.I1 > 0 ? 0 : 1 }),
  vergl(E, f, s, p) { if (E.Ai >= p.ein) s.q.Q = 1; else if (E.Ai == null || E.Ai < p.aus) s.q.Q = 0; return { Q: s.q.Q || 0 }; },
  uhr(E, f, s, p) { const h = S.zeit / 3600 % 24; return { Q: (p.von <= p.bis ? h >= p.von && h < p.bis : h >= p.von || h < p.bis) ? 1 : 0 }; },
  einv(E, f, s, p, dt) { s.t = E.Tr > 0 ? (s.t || 0) + dt : 0; return { Q: E.Tr > 0 && s.t >= p.zeit ? 1 : 0 }; },
  ausv(E, f, s, p, dt) { if (E.Tr > 0) s.t = p.zeit; else s.t = Math.max(0, (s.t || 0) - dt); return { Q: E.Tr > 0 || s.t > 0 ? 1 : 0 }; }
};
function loxSchritt(dt, dte) {
  const L = S.lox, pr = loxProg(); if (!pr) return;
  if (!msDa()) { for (const p of P.points) { const r = S.pt[p.id]; if (['licht', 'dose', 'dim'].includes(p.t)) { r.on = false; r.wert = 0; } if (p.t === 'jal') r.ziel = null; } L.wb = L.ww = 0; for (const s of Object.values(L.st)) { s.v = {}; for (const k of Object.keys(s.q)) if (k !== 'Pos') s.q[k] = 0; } L.v = {}; L.letzt = {}; return; }
  const v = L.v; for (const d of P.devices) {
    if (!d.prog || !busAn(d)) { geraetQuellen(d).forEach(([k]) => delete v[`${d.id}:${k}`]); continue; } const t = prod(d).t, i = d.id + ':';
    if (t === 'taster') for (let j = 1; j <= 5; j++) v[i + 'T' + j] = L.ein[i + 'T' + j] || 0;
    if ((t === 'taster' || t === 'rtr') && d.room) v[i + 'temp'] = Math.round(S.rm[d.room].temp * 10) / 10;
    if (t === 'pir' && d.room) { v[i + 'P'] = S.person === d.room ? 1 : 0; v[i + 'lux'] = Math.round(raumLux(raum(d.room))); S.dev[d.id].an = !!v[i + 'P']; }
    if (t === 'wetter') { v[i + 'wind'] = S.wind; v[i + 'lux'] = tageslicht(); v[i + 'ta'] = S.taus; }
  }
  for (const p of P.points) if (p.t === 'fen') { const k = kanalVon(p.id); if (k && k.d.prog && busAn(k.d)) v[p.id + ':Z'] = S.pt[p.id].offen ? 1 : 0; else delete v[p.id + ':Z']; }
  const e = pvJetzt(); v['h0:ueb'] = Math.round(e.ueb * 100) / 100; v['h0:pv'] = Math.round(e.pv * 100) / 100; v['h0:soc'] = Math.round(e.soc); v['h0:leer'] = S.person ? 0 : 1;
  let lauf = 0, neu = true;
  while (neu) {
    neu = false; if (++lauf > 40) { S.schleife = true; break; }
    for (const b of pr.b) {
      const s = L.st[b.id], E = {}; if (!s) continue; for (const [k] of BS[b.t].e) { const q = L.ein_[`${b.id}:${k}`]; if (q) { const l = q.map(r => v[r]).filter(x => x != null); if (l.length) E[k] = Math.max(...l); } }
      const alt = s.v, f = k => (E[k] || 0) > 0 && !(alt[k] > 0), B = { aus: pr.c.filter(c => c.a.startsWith(b.id + ':')).map(c => c.a.split(':')[1]).filter((x, i, l) => l.indexOf(x) === i), punkte: pr.c.filter(c => c.a.startsWith(b.id + ':') && c.b[0] === 'p').map(c => c.b.split(':')[0]) };
      const a = LOXB[b.t](E, f, s, b.par, lauf === 1 ? dt : 0, lauf === 1 ? dte : 0, B); s.v = E;
      for (const [k] of BS[b.t].a) { const r = `${b.id}:${k}`, w = a[k] ?? 0; if (v[r] !== w) { v[r] = w; neu = true; } }
    }
  }
  loxAusgeben(pr);
}
function loxAusgeben(pr) {
  const L = S.lox;
  for (const [ziel, qs] of Object.entries(L.ein_)) {
    const [id, k] = ziel.split(':'); if (id[0] === 'b') continue; const w = Math.max(...qs.map(q => L.v[q] ?? 0));
    if (id === 'h0') { if (L[k] !== w) { L[k] = w; loxLog('Miniserver', port(ziel, pr)?.n, w > 0 ? 'Ein' : 'Aus'); } continue; }
    const p = punkt(id), r = S.pt[id], ka = p && kanalVon(id); if (!r || !ka || !ka.d.prog || !busAn(ka.d)) continue;
    const q = qs[0], bs = pr.b.find(b => b.id === q.split(':')[0]), marke = p.t === 'jal' && bs?.t === 'jal' ? `${bs.id}/${L.st[bs.id].n || 0}` : w, wer = bs?.name || 'Miniserver';
    if (p.t === 'jal') { const vor = L.letzt[ziel]; if (vor === undefined ? bs?.t === 'jal' || !(w > 0) : typeof marke === 'string' && String(vor).split('/')[0] !== bs.id) { L.letzt[ziel] = marke; continue; } if (L.letzt[ziel] !== marke) { L.letzt[ziel] = marke; const z = bs?.t === 'jal' ? w : w > 0 ? 100 : 0; r.ziel = z < 0 ? null : z; loxLog(wer, `${raum(p.room).name} ${p.name}`, z < 0 ? 'Stopp' : z + ' %'); } continue; }
    if (p.t === 'dim') { r.wert = w; r.on = w > 0; } else if (p.t === 'heiz') r.ventil = klemme(w, 0, 100); else r.on = w > 0;
    const g = p.t === 'heiz' || p.t === 'dim' ? Math.round(w) + ' %' : w > 0 ? 'Ein' : 'Aus'; if (L.letzt[ziel] !== g) { const erst = L.letzt[ziel] === undefined && !(w > 0); if (!erst && !(p.t === 'dim' && Object.values(L.ein).includes(2))) loxLog(wer, `${raum(p.room).name} ${p.name}`, g); L.letzt[ziel] = g; }
  }
}
// Taste am Touch: kurz = Impuls, lang = gehalten
function loxTaste(d, i, lang, ende) {
  const r = `${d.id}:T${i}`; if (!msDa() || !d.prog) { sage(!msDa() ? sn('tot') + '.' : 'Dieser Touch ist noch nicht eingelernt. Speichere zuerst in den Miniserver.'); return; }
  if (!loxProg()?.c.some(c => c.a === r)) sage('Diese Taste ist noch mit keinem Baustein verbunden.');
  if (!ende) loxLog(d.name, geraetQuellen(d)[i - 1][1], lang ? 'gehalten' : 'gedrückt');
  if (lang && !ende) { S.lox.ein[r] = 2; loxSchritt(0, 0); } else if (ende) { S.lox.ein[r] = 0; loxSchritt(0, 0); } else { S.lox.ein[r] = 1; loxSchritt(0, 0); S.lox.ein[r] = 0; loxSchritt(0, 0); }
}
// Bedienung aus der App, am Baustein vorbei nur dort, wo kein Baustein zuständig ist
function loxHand(p, fn, v) {
  if (!msDa()) return sn('tot') + '.'; const k = kanalVon(p.id), r = S.pt[p.id]; if (!k.d.prog) return 'Dieses Gerät ist noch nicht eingelernt. Speichere zuerst in den Miniserver.';
  loxLog('App', `${raum(p.room).name} ${p.name}`, fn === 'stp' ? 'Stopp' : fn === 'ud' ? (v ? 'Ab' : 'Auf') : fn === 'sw' ? (v ? 'Ein' : 'Aus') : v + ' %');
  if (p.t === 'jal') { r.ziel = fn === 'stp' ? null : fn === 'ud' ? (v ? 100 : 0) : v; return ''; }
  const pr = loxProg(), c = pr?.c.find(c => c.b === p.id + ':E'), b = c && pr.b.find(b => b.id === c.a.split(':')[0]), s = b && S.lox.st[b.id], w = fn === 'val' ? v : v ? (p.t === 'dim' ? b?.par.max || 100 : 100) : 0;
  if (b?.t === 'licht') { s.q[c.a.split(':')[1]] = w; s.auto = 0; if (!w) s.sperre = true; } else if (b?.t === 'um') s.q.Q = w ? 1 : 0; else if (b) return `Diesen Ausgang steuert der Baustein „${b.name}“.`; else { r.on = w > 0; r.wert = w; }
  loxSchritt(0, 0); return '';
}
// Raumregler: bei KNX ein Gerät, bei Loxone der Baustein Raumregelung
const reglerIm = room => istLox() ? loxProg()?.b.find(b => b.t === 'raum' && loxProg().c.some(c => c.a === b.id + ':Y' && punkt(c.b.split(':')[0])?.room === room))?.id : P.devices.find(d => d.room === room && prod(d).t === 'rtr')?.id;
const sollVon = id => (id[0] === 'b' ? S.lox.st[id]?.soll : S.dev[id]?.soll) ?? 21;
function setzeSoll(id, v) { if (id[0] === 'b') { const s = S.lox.st[id]; if (s) { s.soll = v; s.tick = 1e9; } } else sollwert(geraet(id), v); }
function loxTastenText(d, i) { const l = (loxProg() || P.lp).c.filter(c => c.a === `${d.id}:T${i}`).map(c => { const b = (loxProg() || P.lp).b.find(b => b.id === c.b.split(':')[0]), k = c.b.split(':')[1]; if (!b) return ''; return { licht: k === 'T' ? 'Licht' : k === 'Aus' ? 'Licht aus' : 'Licht ' + k, jal: { Auf: 'Jalousie auf', Ab: 'Jalousie ab' }[k] || 'Jalousie', zentral: { La: 'Alles Licht aus', Ja: 'Alle Jalousien auf', Jb: 'Alle Jalousien ab' }[k] }[b.t] || b.name.split(' ')[0]; }); return l.filter(Boolean).join(', ') || 'Frei'; }
const loxLed = (d, i) => (loxProg()?.c || []).some(c => c.a === `${d.id}:T${i}` && ['licht', 'um', 'treppe'].includes(loxProg().b.find(b => b.id === c.b.split(':')[0])?.t) && Object.values(S.lox.st[c.b.split(':')[0]]?.q || {}).some(v => v > 0));
const wippeHtml = d => { const l = Object.keys(d.keys), lox = l.length === 5; return `<div class="wippe ${lox ? 'touch' : ''}" style="grid-template-columns:repeat(${prod(d).ch > 1 ? 2 : 1},minmax(0,1fr))">${l.map(i => `<button data-taste="${d.id}:${i}">${esc(tastenText(d, i))}</button>`).join('')}</div>`; };

// ---------- Prüfung ----------
function pruefeLox(add) {
  if (P.devices.length && !P.devices.some(d => prod(d).ms)) add('f', 'geraete', 'Es fehlt ein Miniserver.');
  if (P.devices.filter(d => prod(d).ms).length > 1) add('w', 'geraete', 'Es sind mehrere Miniserver eingeplant. Die Simulation nutzt einen davon.');
  if (P.devices.length && !P.devices.some(d => prod(d).t === 'psu')) add('f', 'geraete', 'Es fehlt ein 24-V-Netzteil.');
  P.points.filter(p => !kanalVon(p.id)).forEach(p => add('f', 'haus', `${raum(p.room).name}, ${p.name}: noch kein Kanal zugeordnet.`, p.id));
  P.points.filter(p => p.t !== 'fen' && kanalVon(p.id) && !P.lp.c.some(c => c.b === p.id + ':E')).forEach(p => add('w', 'programm', `${raum(p.room).name}, ${p.name}: kein Baustein steuert diesen Ausgang.`));
  P.lp.b.filter(b => BS[b.t].e.length && !P.lp.c.some(c => c.b.startsWith(b.id + ':'))).forEach(b => add('w', 'programm', `Baustein „${b.name}“ hat keinen verbundenen Eingang.`, b.id));
  P.lp.b.filter(b => b.t === 'raum' && !P.lp.c.some(c => c.b === b.id + ':Ist')).forEach(b => add('f', 'programm', `Baustein „${b.name}“ bekommt keine Temperatur.`, b.id));
  if (P.devices.some(d => !ladeStatus(d).ok) || !progOk()) add('i', 'programm', 'Das Programm ist geändert und noch nicht im virtuellen Miniserver gespeichert.');
  const psu = P.devices.filter(d => prod(d).t === 'psu').reduce((s, d) => s + (prod(d).watt || 0), 0), w = P.devices.reduce((s, d) => s + (prod(d).w || 0), 0); if (psu && w > psu) add('w', 'geraete', `Die Geräte mit bekannter Leistung brauchen zusammen bis zu ${zahl(w)} W. Das Netzteil liefert ${psu} W.`);
  else if (psu) add('i', 'geraete', `24-V-Bedarf: mindestens ${zahl(w)} von ${psu} W, wenn alles gleichzeitig arbeitet. Touch, Melder und Wetterstation sind mangels Datenblattwert nicht mitgezählt.`);
  for (const d of P.devices.filter(d => d.prod === '100038')) if (Object.keys(d.ch).length > 1) { const a = Object.values(d.ch).reduce((s, p) => s + (punkt(p)?.w || 0) / 230, 0); if (a > 48) add('f', 'geraete', `${d.name}: über 48 A Summenstrom.`, d.id); }
}
function exportProgramm() { return csv([['Von', 'Ausgang', 'Nach', 'Eingang'], ...P.lp.c.map(c => { const a = port(c.a), b = port(c.b); return [(a.room ? raum(a.room).name + ': ' : '') + a.wo, a.n, (b.room ? raum(b.room).name + ': ' : '') + b.wo, b.n]; }), [], ['Baustein', 'Art', 'Parameter', 'Wert'], ...P.lp.b.flatMap(b => Object.entries(BS[b.t].par).map(([k, q]) => [b.name, BS[b.t].n, q[0], `${zahl(b.par[k])} ${q[2]}`]))]); }
