// Projektmodell: Daten, automatische Planung, Prüfung, Import und Export. Kein DOM außer DOMParser beim XML-Import.
let P = null;                       // aktuelles Projekt
const mz = (n, e, m) => `${n} ${n === 1 ? e : m}`;   // Einzahl oder Mehrzahl
const nid = p => p + (P.n++);
const by = (arr, id) => arr.find(x => x.id === id);
const raum = id => by(P.rooms, id), punkt = id => by(P.points, id), geraet = id => by(P.devices, id), adr = id => by(P.gas, id);
const prod = d => PROD[d.prod];
const amt = v => Math.round(v * 100) / 100;

// Österreich: Nachzählerteil oben, drei Zählerplätze, Vorzählerteil unten. Deutschland: Zählerfeld mit Anschlussräumen und Verteilerfeld.
const leererSchrank = land => land === 'AT' ? { bau: 'AT', nzr: 4, rows: 9, fields: [{ t: 'Z', zp: 1 }, { t: 'Z' }, { t: 'Z' }], items: [], wires: [], echt: false } : { bau: 'DE', rows: 7, fields: [{ t: 'Z', zp: 1 }, { t: 'V' }], items: [], wires: [], echt: false };
function neuesProjekt(name = 'Neues Projekt', land = 'AT') {
  return { v: 1, sys: 'knx', alt: {}, lp: { b: [], c: [], ex: [], s: null }, pv: null, n: 1, name, land, pref: 'preis', floors: [{ id: 'f0', name: 'Erdgeschoss' }], rooms: [], points: [], devices: [], gas: [],
    hg: { ...HG }, mg: { ...MG }, cab: leererSchrank(land), serie: {}, inst: {}, preise: {}, extra: [], eigen: [], ord: 1 };
}

// ---------- Kommunikationsobjekte ----------
// Liefert [{k, n, dpt, f}] mit f: W = empfängt, T = sendet
function objekte(d) {
  const p = prod(d), o = [], add = (k, n, dpt, f) => o.push({ k, n, dpt, f });
  if (p.t === 'sw') for (let i = 1; i <= p.ch; i++) { add(`c${i}.sw`, `Kanal ${i}: Schalten`, '1.001', 'W'); add(`c${i}.st`, `Kanal ${i}: Status`, '1.001', 'T'); }
  if (p.t === 'dim') for (let i = 1; i <= p.ch; i++) {
    add(`c${i}.sw`, `Kanal ${i}: Schalten`, '1.001', 'W'); add(`c${i}.rel`, `Kanal ${i}: Dimmen`, '3.007', 'W'); add(`c${i}.val`, `Kanal ${i}: Wert setzen`, '5.001', 'W');
    add(`c${i}.st`, `Kanal ${i}: Status`, '1.001', 'T'); add(`c${i}.stv`, `Kanal ${i}: Status Wert`, '5.001', 'T');
  }
  if (p.t === 'jal') {
    add('wind', 'Windalarm', '1.005', 'W');
    for (let i = 1; i <= p.ch; i++) { add(`c${i}.ud`, `Kanal ${i}: Auf/Ab`, '1.008', 'W'); add(`c${i}.stp`, `Kanal ${i}: Stopp/Schritt`, '1.007', 'W'); add(`c${i}.pos`, `Kanal ${i}: Position`, '5.001', 'W'); add(`c${i}.spos`, `Kanal ${i}: Status Position`, '5.001', 'T'); }
  }
  if (p.t === 'heiz') for (let i = 1; i <= p.ch; i++) add(`c${i}.y`, `Kanal ${i}: Stellgröße`, '5.001', 'W');
  if (p.t === 'bin') for (let i = 1; i <= p.ch; i++) add(`c${i}.z`, `Kanal ${i}: Zustand`, '1.019', 'T');
  if (p.t === 'taster') for (let i = 1; i <= p.ch; i++) {
    const f = (d.keys[i] || {}).f || '-', jal = ['auf', 'ab', 'zauf', 'zab'].includes(f);
    if (f === '-') continue;
    add(`t${i}.a`, `Taste ${i}: ${jal ? 'Auf/Ab' : 'Schalten'}`, jal ? '1.008' : '1.001', 'T');
    if (f === 'dim') add(`t${i}.b`, `Taste ${i}: Dimmen`, '3.007', 'T');
    if (f === 'auf' || f === 'ab') add(`t${i}.b`, `Taste ${i}: Stopp/Schritt`, '1.007', 'T');
    if (f === 'um' || f === 'dim') add(`t${i}.st`, `Taste ${i}: Status`, '1.001', 'W');
  }
  if (p.t === 'rtr') { add('ist', 'Ist-Temperatur', '9.001', 'T'); add('soll', 'Soll-Temperatur', '9.001', 'W'); add('y', 'Stellgröße Heizen', '5.001', 'T'); add('fen', 'Fensterkontakt', '1.019', 'W'); }
  if (p.t === 'pir') { add('a', 'Licht schalten', '1.001', 'T'); add('st', 'Status Licht', '1.001', 'W'); }
  if (p.t === 'wetter') { add('wind', 'Windalarm', '1.005', 'T'); add('ta', 'Außentemperatur', '9.001', 'T'); add('lux', 'Helligkeit', '9.004', 'T'); add('daem', 'Dämmerung: Jalousien', '1.008', 'T'); }
  return o;
}

// ---------- Gruppenadressen ----------
const gaOk = a => { const m = /^(\d{1,2})\/(\d)\/(\d{1,3})$/.exec(a || ''); return !!m && +m[1] < 32 && +m[2] < 8 && +m[3] < 256 && a !== '0/0/0'; };
const gaNum = a => { const [h, m, u] = a.split('/').map(Number); return h * 2048 + m * 256 + u; };
const paOk = a => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{1,3})$/.exec(a || ''); return !!m && +m[1] < 16 && +m[2] < 16 && +m[3] < 256; };
function freieGa(h, m) { const s = new Set(P.gas.map(g => g.a)); for (let i = 1; i < 256; i++) if (!s.has(`${h}/${m}/${i}`)) return `${h}/${m}/${i}`; return `${h}/${m}/255`; }
function neueGa(h, m, name, dpt, ref) { const g = { id: nid('g'), a: freieGa(h, m), name, dpt, ref: ref || '' }; P.gas.push(g); return g; }
// Adresse für Funktion fn eines Punkts, eines Raums ("raum:<id>") oder des Hauses ("haus")
function gaFuer(ref, fn) {
  const key = ref + ':' + fn, da = P.gas.find(g => g.ref === key);
  if (da) return da.id;
  let schema, name;
  if (ref === 'haus') { schema = SCHEMA.haus; name = ''; }
  else if (raum(ref)) { schema = SCHEMA.raum; name = raum(ref).name; }
  else { const p = punkt(ref); schema = SCHEMA[p.t]; name = raum(p.room).name + ' ' + p.name; }
  const [h, m, n, dpt] = schema[fn];
  return neueGa(h, m, (name + ' ' + n).trim(), dpt, key).id;
}
function verbinde(d, k, ga) { const l = d.links[k] || (d.links[k] = []); if (!l.includes(ga)) l.push(ga); }

// ---------- Anlegen und Löschen ----------
function freiePa() { const s = new Set(P.devices.map(d => d.pa)); for (let l = 1; l < 16; l++) for (let i = 1; i < 256; i++) { const a = `1.${l}.${i}`; if (!s.has(a)) return a; } return '1.1.255'; }
function neuesGeraet(pn, room = null) {
  const p = PROD[pn], d = { id: nid('d'), prod: pn, name: p.n + (room ? ' ' + raum(room).name : ''), room, pa: freiePa(), par: {}, ch: {}, keys: {}, links: {}, prog: null, ls: '', x: 0.5, y: 0.5 };
  for (const [k, v] of Object.entries(PARAM[p.t] || {})) d.par[k] = v[1];
  if (p.t === 'taster') for (let i = 1; i <= p.ch; i++) d.keys[i] = { f: '-', p: '' };
  if (room) platz(d);
  P.devices.push(d); return d;
}
function neuerPunkt(room, t) {
  const n = P.points.filter(p => p.room === room && p.t === t).length + 1;
  const p = { id: nid('p'), room, t, name: PUNKT[t].n.replace('Fenster mit ', '') + ' ' + n, w: PUNKT[t].w, ls: '', x: 0.5, y: 0.5 };
  platz(p); P.points.push(p); return p;
}
// Einbauort: mitte (Lampen), decke (Präsenzmelder), aussen (Fenster), wand (Steckdosen, Taster, Regler, Heizkreise)
const einbauort = o => o.prod ? (prod(o).t === 'pir' && !prod(o).wand ? 'decke' : 'wand') : o.t === 'licht' || o.t === 'dim' ? 'mitte' : PUNKT[o.t].wand ? 'aussen' : 'wand';
const EIN_WAND = .3;
function aussenwand(r, x, y) { const ax = r.x + (x <= 0 ? -.2 : x >= r.w ? r.w + .2 : x), ay = r.y + (y <= 0 ? -.2 : y >= r.h ? r.h + .2 : y); return !P.rooms.some(q => q !== r && q.floor === r.floor && ax >= q.x && ax <= q.x + q.w && ay >= q.y && ay <= q.y + q.h); }
function platz(o, gesetzt) {
  const r = raum(o.room), art = einbauort(o), bel = gesetzt || [...P.points, ...P.devices].filter(q => q !== o && q.room === o.room), kand = [];
  if (art === 'mitte' || art === 'decke') { const mx = r.w / 2, my = r.h / 2, a = r.w >= r.h; for (const d of [0, 1.2, -1.2, 2.2, -2.2, .7, -.7]) kand.push(a ? [mx + d, my] : [mx, my + d]); if (art === 'decke') kand.splice(0, 0, a ? [mx, my - .8] : [mx - .8, my], a ? [mx, my + .8] : [mx + .8, my]); for (const c of [...kand]) if (c[0] < .4 || c[1] < .4 || c[0] > r.w - .4 || c[1] > r.h - .4) kand.splice(kand.indexOf(c), 1); }
  else {
    const i = art === 'aussen' ? 0 : EIN_WAND, alle = [];
    // Wände abgehen: Mitte zuerst für Fenster, sonst von der Ecke aus
    const lauf = L => { const l = []; for (let v = .7; v <= L - .6; v += .7) l.push(Math.round(v * 10) / 10); if (!l.length) l.push(L / 2); return art === 'aussen' ? l.sort((p, q) => Math.abs(p - L / 2) - Math.abs(q - L / 2)) : l; };
    lauf(r.w).forEach(v => alle.push([v, i, v, 0], [v, r.h - i, v, r.h])); lauf(r.h).forEach(v => alle.push([i, v, 0, v], [r.w - i, v, r.w, v]));
    const aus = k => aussenwand(r, k[2], k[3]), bedien = o.prod;
    alle.sort((p, q) => art === 'aussen' ? aus(q) - aus(p) : bedien ? aus(p) - aus(q) : o.t === 'heiz' ? aus(q) - aus(p) : 0); kand.push(...alle);
  }
  let best = [r.w / 2, r.h / 2], bd = -1; const soll = art === 'aussen' ? 1.3 : art === 'mitte' ? .9 : .62;
  // Raumname oben links und Maßzeile unten links freihalten
  const text = (x, y) => art !== 'aussen' && x < Math.min(1.9, r.w * .6) && (y < .65 || y > r.h - .55) ? .5 : 0;
  for (const [x, y] of kand) { const d = Math.min(soll, ...bel.map(b => Math.hypot(b.x - x, b.y - y))) - text(x, y); if (d > bd + 1e-6) { bd = d; best = [x, y]; } }
  o.x = best[0]; o.y = best[1];
}
function anWand(o) {
  const r = raum(o.room), i = einbauort(o) === 'aussen' ? 0 : EIN_WAND, d = [[o.y, 0], [r.h - o.y, 1], [o.x, 2], [r.w - o.x, 3]].sort((a, b) => a[0] - b[0])[0][1];
  if (d === 0) o.y = i; if (d === 1) o.y = r.h - i; if (d === 2) o.x = i; if (d === 3) o.x = r.w - i;
}
const amRand = o => ['wand', 'aussen'].includes(einbauort(o));
// alle Symbole eines Raums neu setzen: Fenster außen, Lampen gleichmäßig in die Mitte, Bedienung und Dosen an die Wände
function ordneRaum(r) {
  const p = P.points.filter(q => q.room === r.id), d = P.devices.filter(q => q.room === r.id), fertig = [], l = p.filter(q => einbauort(q) === 'mitte'), quer = r.w >= r.h;
  l.forEach((o, i) => { const a = (i + 1) / (l.length + 1); o.x = quer ? r.w * a : r.w / 2; o.y = quer ? r.h / 2 : r.h * a; fertig.push(o); });
  for (const o of [...p.filter(q => q.t === 'jal'), ...p.filter(q => q.t === 'fen'), ...d.filter(q => einbauort(q) === 'decke'), ...d.filter(q => einbauort(q) !== 'decke'), ...p.filter(q => q.t === 'heiz'), ...p.filter(q => q.t === 'dose')]) { platz(o, fertig); fertig.push(o); }
}
function loeschePunkt(id) {
  P.points = P.points.filter(p => p.id !== id);
  for (const d of P.devices) {
    for (const [c, p] of Object.entries(d.ch)) if (p === id) { delete d.ch[c]; for (const k of Object.keys(d.links)) if (k.startsWith(`c${c}.`)) delete d.links[k]; }
    for (const [i, t] of Object.entries(d.keys)) if (t.p === id) setzeTaste(d, i, '-', '');
  }
  loescheGa(g => g.ref.startsWith(id + ':'));
}
function loescheGa(f) {
  const weg = new Set(P.gas.filter(f).map(g => g.id)); P.gas = P.gas.filter(g => !weg.has(g.id));
  for (const d of P.devices) for (const k of Object.keys(d.links)) { d.links[k] = d.links[k].filter(i => !weg.has(i)); if (!d.links[k].length) delete d.links[k]; }
}
function loescheGeraet(id) { P.devices = P.devices.filter(d => d.id !== id); P.cab.items = P.cab.items.filter(i => i.dev !== id); }
function loescheRaum(id) {
  P.points.filter(p => p.room === id).forEach(p => loeschePunkt(p.id));
  P.devices.filter(d => d.room === id).forEach(d => loescheGeraet(d.id));
  loescheGa(g => g.ref.startsWith(id + ':')); P.rooms = P.rooms.filter(r => r.id !== id);
}

// ---------- Verknüpfungen ableiten ----------
function setzeKanal(d, c, pid) {
  const alt = d.ch[c]; delete d.ch[c];
  for (const k of Object.keys(d.links)) if (k.startsWith(`c${c}.`)) delete d.links[k];
  if (!pid) return;
  for (const e of P.devices) for (const [i, p] of Object.entries(e.ch)) if (p === pid) setzeKanal(e, i, '');
  d.ch[c] = pid; if (istLox()) return; const p = punkt(pid), L = (o, fn) => verbinde(d, `c${c}.${o}`, gaFuer(pid, fn));
  if (p.t === 'licht' || p.t === 'dose') { L('sw', 'sw'); L('st', 'st'); }
  if (p.t === 'dim') ['sw', 'rel', 'val', 'st', 'stv'].forEach(f => L(f, f));
  if (p.t === 'licht' || p.t === 'dim') verbinde(d, `c${c}.sw`, gaFuer('haus', 'zl'));
  if (p.t === 'jal') { ['ud', 'stp', 'pos', 'spos'].forEach(f => L(f, f)); verbinde(d, `c${c}.ud`, gaFuer('haus', 'zj')); }
  if (p.t === 'fen') L('z', 'z');
  if (p.t === 'heiz') verbinde(d, `c${c}.y`, gaFuer(p.room, 'y'));
}
function setzeTaste(d, i, f, pid) {
  d.keys[i] = { f, p: pid || '' };
  for (const k of Object.keys(d.links)) if (k.startsWith(`t${i}.`)) delete d.links[k];
  const V = (o, ref, fn) => verbinde(d, `t${i}.${o}`, gaFuer(ref, fn));
  if (f === 'zaus') V('a', 'haus', 'zl');
  if (f === 'zauf' || f === 'zab') V('a', 'haus', 'zj');
  const p = punkt(pid); if (!p) return;
  if (['um', 'ein', 'aus', 'dim'].includes(f) && SCHEMA[p.t]?.sw) { V('a', pid, 'sw'); if (f === 'um' || f === 'dim') V('st', pid, 'st'); if (f === 'dim' && p.t === 'dim') V('b', pid, 'rel'); }
  if ((f === 'auf' || f === 'ab') && p.t === 'jal') { V('a', pid, 'ud'); V('b', pid, 'stp'); }
}
const tasteZiele = f => ['um', 'ein', 'aus'].includes(f) ? ['licht', 'dim', 'dose'] : f === 'dim' ? ['dim'] : f === 'auf' || f === 'ab' ? ['jal'] : [];

// ---------- Automatisch planen ----------
// günstigste Zusammenstellung für n Kanäle (dynamische Programmierung über die Listenpreise)
function guenstigste(t, n, serie) {
  const se = serie ?? P.serie?.[t] ?? '', l = prodListe().filter(([, p]) => p.t === t && (se ? p.serie === se : !/Secure|10 A|Industrie/.test(p.serie || ''))), best = [{ eur: 0, l: [] }];
  for (let i = 1; i <= n; i++) {
    best[i] = null;
    for (const [pn, p] of l) { const v = best[Math.max(0, i - p.ch)], e = v.eur + preis(pn); if (!best[i] || e < best[i].eur) best[i] = { eur: e, l: [...v.l, pn] }; }
  }
  return best[n];
}
const preis = pn => P.preise[pn] ?? PROD[pn].eur;
const kanalVon = pid => { for (const d of P.devices) for (const [c, p] of Object.entries(d.ch)) if (p === pid) return { d, c }; return null; };
const bedient = pid => P.devices.some(d => Object.values(d.keys).some(k => k.p === pid)) ;

function autoPlan() {
  if (istLox()) return autoPlanLox();
  const vorher = { d: P.devices.length, g: P.gas.length };
  if (!P.devices.some(d => prod(d).t === 'psu')) neuesGeraet(stdGeraet('psu'));
  if (!P.devices.some(d => prod(d).t === 'ip')) neuesGeraet(stdGeraet('ip'));
  // Kanäle
  for (const akt of ['sw', 'dim', 'jal', 'heiz', 'bin']) {
    const offen = P.points.filter(p => PUNKT[p.t].akt === akt && !kanalVon(p.id)), frei = [];
    const sammle = d => { for (let c = 1; c <= prod(d).ch; c++) if (!d.ch[c]) frei.push([d, c]); };
    P.devices.filter(d => prod(d).t === akt).forEach(sammle);
    const fehlt = offen.length - frei.length;
    if (fehlt > 0) guenstigste(akt, fehlt).l.sort((a, b) => PROD[b].ch - PROD[a].ch).forEach(pn => sammle(neuesGeraet(pn)));
    offen.forEach((p, i) => setzeKanal(frei[i][0], frei[i][1], p.id));
  }
  // Taster: freie Tasten auf unbediente Verbraucher im selben Raum
  for (const r of P.rooms) {
    const frei = P.devices.filter(d => d.room === r.id && prod(d).t === 'taster').flatMap(d => Object.keys(d.keys).filter(i => d.keys[i].f === '-').map(i => [d, i]));
    const pir = P.devices.some(d => d.room === r.id && prod(d).t === 'pir');
    for (const p of P.points.filter(p => p.room === r.id && !bedient(p.id)).sort((a, b) => 'dim licht jal dose'.indexOf(a.t) - 'dim licht jal dose'.indexOf(b.t))) {
      if (p.t === 'jal') { if (frei.length > 1) { setzeTaste(...frei.shift(), 'auf', p.id); setzeTaste(...frei.shift(), 'ab', p.id); } }
      else if (['licht', 'dim', 'dose'].includes(p.t) && frei.length) setzeTaste(...frei.shift(), p.t === 'dim' ? 'dim' : 'um', p.id);
    }
    // Regler, Fensterkontakte, Präsenz
    for (const d of P.devices.filter(d => d.room === r.id)) {
      const t = prod(d).t;
      if (t === 'rtr') { ['ist', 'soll', 'y'].forEach(f => verbinde(d, f, gaFuer(r.id, f))); P.points.filter(p => p.room === r.id && p.t === 'fen').forEach(p => verbinde(d, 'fen', gaFuer(p.id, 'z'))); }
      if (t === 'pir' && !d.links.a) { const l = P.points.find(p => p.room === r.id && (p.t === 'licht' || p.t === 'dim')); if (l) { verbinde(d, 'a', gaFuer(l.id, 'sw')); verbinde(d, 'st', gaFuer(l.id, 'st')); } }
    }
  }
  // Wetterstation
  for (const d of P.devices.filter(d => prod(d).t === 'wetter')) {
    ['wind', 'ta', 'lux'].forEach(f => verbinde(d, f, gaFuer('haus', f)));
    P.devices.filter(a => prod(a).t === 'jal').forEach(a => verbinde(a, 'wind', gaFuer('haus', 'wind')));
  }
  return { geraete: P.devices.length - vorher.d, gas: P.gas.length - vorher.g };
}

// Bedarf und günstigste Bestückung je Aktortyp
function vorschlaege() {
  return ['sw', 'dim', 'jal', 'heiz', 'bin'].map(t => {
    const n = P.points.filter(p => PUNKT[p.t].akt === t).length, ist = P.devices.filter(d => prod(d).t === t), best = guenstigste(t, n);
    return { t, n, ist, kan: ist.reduce((s, d) => s + prod(d).ch, 0), istEur: ist.reduce((s, d) => s + preis(d.prod), 0), best };
  }).filter(v => v.n || v.ist.length);
}
function umbauen(t) {
  P.devices.filter(d => prod(d).t === t && !prod(d).ms).forEach(d => loescheGeraet(d.id)); autoPlan();
}

// ---------- Laden (Programmieren) der virtuellen Geräte ----------
function bild(d) {
  const links = {}; for (const o of objekte(d)) if (d.links[o.k]?.length) links[o.k] = d.links[o.k].map(i => adr(i)?.a).filter(Boolean);
  return { pa: d.pa, par: { ...d.par }, keys: JSON.parse(JSON.stringify(d.keys)), links };
}
function ladeStatus(d) {
  if (!d.prog) return { adr: false, par: false, grp: false, ok: false };
  const b = bild(d), q = d.prog, same = (a, c) => JSON.stringify(a) === JSON.stringify(c), tf = o => Object.values(o || {}).map(k => k.f);
  const s = { adr: b.pa === q.pa, par: same(b.par, q.par) && same(tf(b.keys), tf(q.keys)), grp: same(sortiert(b.links), sortiert(q.links)) };
  s.ok = s.adr && s.par && s.grp; return s;
}
const sortiert = o => Object.keys(o).sort().map(k => [k, o[k]]);
const lade = d => { d.prog = bild(d); };

// ---------- Zählerschrank ----------
const zone = (f, r) => { const F = P.cab.fields[f]; if (!F || r < 0 || r >= P.cab.rows) return null; if (F.t === 'Z' && P.cab.bau === 'AT') return r < P.cab.nzr ? 'aar' : r >= P.cab.rows - 2 ? 'nar' : 'zf'; if (F.t === 'Z') return r < 2 ? 'aar' : r >= P.cab.rows - 2 ? 'nar' : 'zf'; if (F.t === 'K') return 'k'; return F.apz && r >= P.cab.rows - 2 ? 'apz' : 'v'; };
const breite = i => i.dev ? prod(geraet(i.dev))?.te || 1 : i.k === 'lsn' && i.her ? schutzTe(schutzVon(i) || { typ: LS, w: { p: POLE.lsn } }) : TEIL[i.k].te;
const teilName = i => i.dev ? geraet(i.dev).name : (i.label || TEIL[i.k].n);
// In Österreich trägt der Nachzählerteil auch FI, Leitungsschutzschalter und KNX-Geräte
const erlaubt = (k, z) => TEIL[k].z.includes(z) || (P.cab.bau === 'AT' && z === 'aar' && TEIL[k].z.includes('v'));
// Reihe direkt über dem Zähler: der Hauptsicherung, dem Überspannungsschutz und der PE-Leiste vorbehalten
const hsReihe = (f, r) => P.cab.bau === 'AT' && P.cab.fields[f]?.t === 'Z' && r === P.cab.nzr - 1;
const imNz = z => z === 'v' || (P.cab.bau === 'AT' && z === 'aar');
function passt(i, f, r, x) {
  const w = breite(i);
  if (x < 0 || x + w > 12 || !erlaubt(i.k, zone(f, r))) return false;
  if (i.k === 'spd' && P.land === 'AT' && zone(f, r) === 'nar') return false;
  return !P.cab.items.some(o => o.id !== i.id && o.f === f && o.r === r && x < o.x + breite(o) && o.x < x + w);
}
function freierPlatz(i) {
  // FI möglichst an den Anfang einer leeren Reihe, Stromkreise direkt hinter ihren FI
  if (i.k === 'fi') for (let f = 0; f < P.cab.fields.length; f++) for (let r = 0; r < P.cab.rows; r++) if (!hsReihe(f, r) && !P.cab.items.some(o => o.f === f && o.r === r) && passt(i, f, r, 0)) return { f, r, x: 0 };
  const fi = P.cab.items.find(o => o.id === i.fi); if (fi) for (let x = fi.x; x <= 12 - breite(i); x += .5) if (passt(i, fi.f, fi.r, x)) return { f: fi.f, r: fi.r, x };
  const oben = ['hs', 'spd', 'pe'].includes(i.k), at = P.cab.bau === 'AT';
  for (const nur of at ? [true, false] : [false]) for (const z of at && !TEIL[i.k].z.includes('nar') ? ['aar', 'v'] : at && i.k === 'spd' ? ['aar'] : TEIL[i.k].z) for (let f = 0; f < P.cab.fields.length; f++) for (let r = 0; r < P.cab.rows; r++) if (zone(f, r) === z && (!nur || z !== 'aar' || hsReihe(f, r) === oben)) for (let x = 0; x <= 12 - breite(i); x += .5) if (passt(i, f, r, x)) return { f, r, x };
  return null;
}
function neuesTeil(k, extra = {}) { const i = { id: nid('s'), k, f: 0, r: 0, x: 0, label: '', amp: '', fi: '', ...extra }; const p = passt(i, i.f, i.r, i.x) && extra.x != null ? i : freierPlatz(i); if (!p) return null; Object.assign(i, p); P.cab.items.push(i); return i; }
const offeneSchiene = () => P.devices.filter(d => prod(d).te > 0 && !P.cab.items.some(i => i.dev === d.id));
function autoSchrank() {
  // Hauptsicherung gehört in das Feld mit dem Zähler

  const hat = k => P.cab.items.some(i => i.k === k), rein = (k, e) => { let i = neuesTeil(k, e); if (!i && (TEIL[k].z.includes('v')) && P.cab.fields.length < 6) { P.cab.fields.push({ t: 'V' }); i = neuesTeil(k, e); } return i; };
  if (!P.cab.fields.some(f => f.t === 'Z')) P.cab.fields.unshift({ t: 'Z' }), P.cab.items.forEach(i => i.f++);
  if (P.cab.bau !== 'AT' && !P.cab.fields.some(f => f.t === 'V')) P.cab.fields.push({ t: 'V' });
  if (!hat('hlk')) rein('hlk');
  if (!hat('vor')) rein('vor', { amp: P.land === 'AT' ? '25 A' : '35 A' });
  if (!hat('hs')) rein('hs');
  if (!hat('spd')) rein('spd');
  if (!hat('pe')) rein('pe');
  // Stromkreise für alles, was noch keinen hat
  const neu = [], kreis = (label, amp, pts) => { if (pts.length) neu.push({ label, amp, pts }); }, ohne = P.points.filter(p => !P.cab.items.some(i => i.id === p.ls));
  const steck = P.land === 'AT' ? 'B13' : 'B16';
  const kurz = n => ({ Erdgeschoss: 'EG', Obergeschoss: 'OG', Dachgeschoss: 'DG', Kellergeschoss: 'KG' }[n] || n);
  for (const f of P.floors) {
    const rs = new Set(P.rooms.filter(r => r.floor === f.id).map(r => r.id)), hier = ohne.filter(p => rs.has(p.room));
    kreis('Licht ' + kurz(f.name), 'B10', hier.filter(p => p.t === 'licht' || p.t === 'dim'));
    kreis('Jalousien ' + kurz(f.name), 'B10', hier.filter(p => p.t === 'jal'));
    for (const r of P.rooms.filter(r => r.floor === f.id)) kreis('Dosen ' + r.name, steck, hier.filter(p => p.t === 'dose' && p.room === r.id));
  }
  if (!istLox()) kreis('Heizkreise', 'B10', ohne.filter(p => p.t === 'heiz'));
  const psuOhne = P.devices.filter(d => prod(d).t === 'psu' && !P.cab.items.some(i => i.id === d.ls));
  if (psuOhne.length) neu.push({ label: sn('bus'), amp: 'B10', pts: psuOhne });
  const ohneFi = P.cab.items.filter(i => istLs(i) && !i.pv && !P.cab.items.some(x => x.id === i.fi));
  let fis = P.cab.items.filter(i => i.k === 'fi' && !i.pv); const last = fi => P.cab.items.filter(i => i.fi === fi.id).length;
  const soll = Math.max(2, Math.ceil((neu.length + ohneFi.length + P.cab.items.filter(i => i.fi && !i.pv).length) / 8));
  const plan = []; while (fis.length + plan.length < soll) plan.push([]);
  const gruppen = [...fis.map(f => ({ f, n: last(f), l: [] })), ...plan.map(() => ({ f: null, n: 0, l: [] }))];
  const leer = () => gruppen.sort((a, b) => a.n - b.n)[0];
  ohneFi.forEach(i => { const g = leer(); g.n++; g.alt = [...(g.alt || []), i]; });
  neu.forEach(k => { const g = leer(); g.n++; g.l.push(k); });
  for (const g of gruppen) {
    if (!g.f) { g.f = rein('fi', { label: 'FI ' + (P.cab.items.filter(i => i.k === 'fi' && !i.pv).length + 1) }); if (!g.f) continue; }
    (g.alt || []).forEach(i => i.fi = g.f.id);
    if (!P.cab.items.some(i => i.k === 'nkl' && i.fi === g.f.id)) rein('nkl', { label: 'N ' + teilName(g.f), fi: g.f.id });
    g.l.forEach(k => { const i = rein(P.cab.ln === 'zwei' ? 'ls2' : P.cab.ln ? 'lsn' : 'ls', { label: k.label, amp: k.amp, fi: g.f.id }); if (i) k.pts.forEach(p => p.ls = i.id); });
  }
  // KNX-Geräte: eigene Reihen
  const offen = offeneSchiene().sort((a, b) => (prod(b).t === 'psu') - (prod(a).t === 'psu') || prod(b).te - prod(a).te);
  for (const d of offen) {
    const i = { id: nid('s'), k: 'knx', dev: d.id, f: 0, r: 0, x: 0, label: '', amp: '', fi: '' };
    const suche = () => { for (let f = 0; f < P.cab.fields.length; f++) for (let r = 0; r < P.cab.rows; r++) { const o = P.cab.items.filter(q => q.f === f && q.r === r); if (hsReihe(f, r) || o.some(q => q.k !== 'knx')) continue; for (let x = 0; x <= 12 - breite(i); x++) if (passt(i, f, r, x)) return { f, r, x }; } return null; };
    let p = suche(); if (!p && P.cab.fields.length < 6) { P.cab.fields.push({ t: 'V' }); p = suche(); }
    if (p) P.cab.items.push(Object.assign(i, p));
  }
}
function schrankNeu() { P.points.forEach(p => p.ls = ''); P.devices.forEach(d => d.ls = ''); const pv = P.cab.items.some(i => i.pv), ln = P.cab.ln; P.cab = leererSchrank(P.land); if (ln) P.cab.ln = ln; autoSchrank(); if (pv) pvSchrank(); P.cab.echt = true; autoVerdrahte(); }
function schrankPlatz() {
  let ges = 0; P.cab.fields.forEach((_, f) => { for (let r = 0; r < P.cab.rows; r++) if (imNz(zone(f, r))) ges += 12; });
  const bel = P.cab.items.filter(i => imNz(zone(i.f, i.r))).reduce((s, i) => s + breite(i), 0);
  return { ges, bel, frei: ges - bel, res: ges ? Math.round((ges - bel) / ges * 100) : 0 };
}

// ---------- Prüfung ----------
// s: 'f' Fehler, 'w' Warnung, 'i' Hinweis; tab: wo es behoben wird; ziel: Auswahl dort
function pruefe() {
  const o = [], add = (s, tab, text, ziel) => o.push({ s, tab, text, ziel }), rang = { f: 0, w: 1, i: 2 }, ordnen = () => o.sort((a, b) => rang[a.s] - rang[b.s]);
  if (istLox()) { pruefeLox(add); pruefeSchrank(add); pruefePv(add); return ordnen(); }
  const doppelt = (l, f) => { const m = {}; l.forEach(x => (m[f(x)] = m[f(x)] || []).push(x)); return Object.entries(m).filter(([, v]) => v.length > 1); };
  doppelt(P.devices, d => d.pa).forEach(([a, l]) => add('f', 'geraete', `Physikalische Adresse ${a} ist ${l.length}-mal vergeben.`, l[1].id));
  P.devices.filter(d => !paOk(d.pa)).forEach(d => add('f', 'geraete', `${d.name}: Adresse „${d.pa}“ ist ungültig.`, d.id));
  doppelt(P.gas, g => g.a).forEach(([a, l]) => add('f', 'gruppenadressen', `Gruppenadresse ${a} ist ${l.length}-mal vergeben.`, l[1].id));
  P.gas.filter(g => !gaOk(g.a)).forEach(g => add('f', 'gruppenadressen', `Gruppenadresse „${g.a}“ ist ungültig.`, g.id));
  const nutz = {};
  for (const d of P.devices) for (const ob of objekte(d)) for (const i of d.links[ob.k] || []) { const g = adr(i); if (!g) continue; (nutz[i] = nutz[i] || []).push(ob); if (g.dpt !== ob.dpt) add('f', 'gruppenadressen', `${g.a} ${g.name}: Datenpunkttyp ${g.dpt} passt nicht zu „${d.name}, ${ob.n}“ (${ob.dpt}).`, g.id); }
  P.gas.forEach(g => { const n = nutz[g.id] || []; if (!n.length) add('w', 'gruppenadressen', `${g.a} ${g.name} ist mit keinem Gerät verknüpft.`, g.id); });
  const einzel = P.gas.filter(g => nutz[g.id]?.length === 1); if (einzel.length) add('i', 'gruppenadressen', `${mz(einzel.length, 'Gruppenadresse hat', 'Gruppenadressen haben')} nur einen Teilnehmer, zum Beispiel ${einzel[0].a} ${einzel[0].name}. Das ist in Ordnung, wenn eine Visualisierung sie später nutzt.`, einzel[0].id);
  P.points.filter(p => !kanalVon(p.id)).forEach(p => add('f', 'haus', `${raum(p.room).name}, ${p.name}: noch kein Kanal zugeordnet.`, p.id));
  const steuer = new Set(P.devices.filter(d => ['taster', 'pir', 'rtr'].includes(prod(d).t)).flatMap(d => objekte(d).filter(o => o.f === 'T').flatMap(o => d.links[o.k] || [])));
  P.points.filter(p => ['licht', 'dim', 'jal', 'dose', 'heiz'].includes(p.t) && kanalVon(p.id)).forEach(p => { const fn = p.t === 'heiz' ? p.room + ':y' : p.id + (p.t === 'jal' ? ':ud' : ':sw'), g = P.gas.find(g => g.ref === fn); if (!g || !steuer.has(g.id)) add('w', 'haus', `${raum(p.room).name}, ${p.name}: kein Taster, Melder oder Regler bedient das.`, p.id); });
  const psu = P.devices.filter(d => prod(d).t === 'psu'), tn = P.devices.length - psu.length;
  if (P.devices.length && !psu.length) add('f', 'geraete', 'Es fehlt eine KNX-Spannungsversorgung.');
  if (psu.length && tn * 10 > Math.max(...psu.map(d => prod(d).ma))) add('w', 'geraete', `${tn} Busteilnehmer brauchen bei angenommenen 10 mA je Gerät rund ${tn * 10} mA. Das ist mehr, als eine Spannungsversorgung liefert.`);
  const alt = P.devices.filter(d => !ladeStatus(d).ok); if (alt.length) add('i', 'geraete', `${mz(alt.length, 'Gerät ist', 'Geräte sind')} geändert und noch nicht in die Simulation geladen.`, alt[0].id);
  pruefeSchrank(add); pruefePv(add); return ordnen();
}
function pruefeSchrank(add) {
  const it = P.cab.items, hat = k => it.some(i => i.k === k);
  offeneSchiene().forEach(d => add('w', 'schrank', `${d.name} ist noch nicht im Schrank eingebaut.`));
  if (P.points.length || it.length) {
    if (!P.cab.fields.some(f => f.t === 'Z')) add('f', 'schrank', 'Es fehlt ein Zählerplatz.');
    if (!hat('vor')) add('w', 'schrank', 'Es fehlt die Vorzählersicherung.');
    if (!hat('spd')) add('w', 'schrank', 'Es fehlt ein Überspannungsschutz.');
    if (!hat('fi')) add('f', 'schrank', 'Es fehlt ein FI-Schutzschalter.');
    const sp = schrankPlatz(); if (sp.ges && sp.res < 20) add('w', 'schrank', `Nur ${sp.res} % Platzreserve im Verteilerfeld. Üblich sind mindestens 20 %.`);
    if (P.land === 'DE' && !P.cab.fields.some(f => f.apz)) add('i', 'schrank', 'Für Deutschland ist noch kein Abschlusspunkt Zählerplatz (APZ) vorgesehen.');
  }
  if (P.cab.bau === 'AT' && it.some(i => !['hs', 'spd', 'pe'].includes(i.k) && hsReihe(i.f, i.r))) add('w', 'schrank', 'In der Reihe direkt über dem Zähler sollen nur Nachzähler-Hauptsicherung, Überspannungsschutz und PE-Leiste sitzen.');
  pruefeDraht(add);
  it.filter(i => istLs(i) && !it.some(f => f.id === i.fi)).forEach(i => add('f', 'schrank', `${teilName(i)}: hängt an keinem FI-Schutzschalter.`, i.id));
  it.filter(i => i.k === 'fi' && it.filter(l => l.fi === i.id).length > 8).forEach(i => add('w', 'schrank', `${teilName(i)}: mehr als 8 Stromkreise an einem FI.`, i.id));
  it.filter(i => !passt(i, i.f, i.r, i.x)).forEach(i => add('f', 'schrank', `${teilName(i)}: sitzt an einem nicht erlaubten Platz.`, i.id));
  const ohneLs = P.points.filter(p => PUNKT[p.t].akt !== 'bin' && !(istLox() && p.t === 'heiz') && !it.some(i => i.id === p.ls)); if (ohneLs.length) add('w', 'schrank', `${mz(ohneLs.length, 'Verbraucher hat', 'Verbraucher haben')} noch keinen Stromkreis, zum Beispiel ${raum(ohneLs[0].room).name}, ${ohneLs[0].name}.`);
}

// ---------- Material ----------
function material() {
  const m = {}; P.devices.forEach(d => m[d.prod] = (m[d.prod] || 0) + 1);
  const knx = Object.entries(m).map(([pn, n]) => ({ pn, n, name: PROD[pn].n, eur: preis(pn), eigen: P.preise[pn] != null })).sort((a, b) => b.eur * b.n - a.eur * a.n);
  const s = {}; P.cab.items.filter(i => !i.dev).forEach(i => { const t = markenTeil(i), k = t ? t.id : genKey(i); (s[k] = s[k] || { pn: k, n: 0, name: t ? t.n : TEIL[i.k].n + (i.amp ? ' ' + i.amp : TEIL[i.k].s ? ' ' + TEIL[i.k].s : ''), ...(t ? { marke: [t.h, t.nr].filter(Boolean).join(', ') } : i.her ? { marke: i.her } : {}), eur: t ? teilPreisId(k) : P.preise[k] ?? null, eigen: !!t && P.preise[k] != null }).n++; });
  for (const k of kastenMaterial()) s[k.pn] = k;
  const inst = instListe().filter(x => x.menge > 0);
  const extra = P.extra.map(x => ({ pn: x.id, n: x.n, name: x.name, her: x.her, eur: P.preise[x.id] ?? x.eur, eigen: P.preise[x.id] != null, extra: true }));
  const pv = pvMaterial();
  return { pv, sumP: amt(pv.reduce((a, x) => a + x.n * (x.eur || 0), 0)), offenP: pv.filter(x => x.eur == null).length, knx, extra, inst, sumI: amt(inst.reduce((a, x) => a + x.menge * (x.eur || 0), 0)), offenI: inst.filter(x => x.eur == null).length, sumE: amt(extra.reduce((a, x) => a + x.n * (x.eur || 0), 0)), offenE: extra.filter(x => x.eur == null).length, schrank: Object.values(s), sum: amt(knx.reduce((a, x) => a + x.n * x.eur, 0)), sumS: amt(Object.values(s).reduce((a, x) => a + x.n * (x.eur || 0), 0)), offen: Object.values(s).filter(x => x.eur == null).length };
}

// ---------- Austausch mit der ETS ----------
const xe = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dpst = d => 'DPST-' + d.split('.').map(Number).join('-');
function gruppiert() {
  const t = {}; [...P.gas].filter(g => gaOk(g.a)).sort((a, b) => gaNum(a.a) - gaNum(b.a)).forEach(g => { const [h, m] = g.a.split('/'); ((t[h] = t[h] || {})[m] = t[h][m] || []).push(g); }); return t;
}
const hgName = h => P.hg[h] || 'Hauptgruppe ' + h, mgName = (h, m) => P.mg[h + '/' + m] || 'Mittelgruppe ' + m;
function exportXml() {
  const t = gruppiert(); let s = '<?xml version="1.0" encoding="utf-8" standalone="yes"?>\n<GroupAddress-Export xmlns="http://knx.org/xml/ga-export/01">\n';
  for (const h of Object.keys(t)) {
    s += `  <GroupRange Name="${xe(hgName(h))}" RangeStart="${Math.max(1, h * 2048)}" RangeEnd="${h * 2048 + 2047}">\n`;
    for (const m of Object.keys(t[h])) {
      const b = h * 2048 + m * 256; s += `    <GroupRange Name="${xe(mgName(h, m))}" RangeStart="${Math.max(1, b)}" RangeEnd="${b + 255}">\n`;
      t[h][m].forEach(g => s += `      <GroupAddress Name="${xe(g.name)}" Address="${g.a}" DPTs="${dpst(g.dpt)}" />\n`); s += '    </GroupRange>\n';
    }
    s += '  </GroupRange>\n';
  }
  return s + '</GroupAddress-Export>\n';
}
// Anführungszeichen verdoppeln; Formelzeichen am Anfang entschärfen, falls die Datei in einer Tabellenkalkulation landet
const cz = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?\d/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const csv = z => '\ufeff' + z.map(r => r.map(cz).join(';')).join('\r\n') + '\r\n';
function exportGeraete() {
  const z = [['Physikalische Adresse', 'Gerät', 'Bestellnummer', 'Ort', 'Objekt', 'Datenpunkttyp', 'Gruppenadressen', 'Name der ersten Adresse']];
  [...P.devices].sort((a, b) => a.pa.localeCompare(b.pa, 'de', { numeric: true })).forEach(d => {
    const kopf = [d.pa, d.name, d.prod, d.room ? raum(d.room).name : 'Zählerschrank'], os = objekte(d).filter(o => d.links[o.k]?.length);
    if (!os.length) z.push([...kopf, '', '', '', '']);
    os.forEach(o => { const l = d.links[o.k].map(adr).filter(Boolean); z.push([...kopf, o.n, o.dpt, l.map(g => g.a).join(', '), l[0]?.name || '']); });
  });
  return csv(z);
}
const quelleName = () => istLox() ? 'Loxone-Shop, Stand ' + LOX_STAND : PREIS_QUELLE.name;
function exportMaterial() {
  const m = material(), zahl = v => v == null ? '' : v.toFixed(2).replace('.', ',');
  return csv([['Menge', 'Artikel', 'Bestellnummer', 'Einzelpreis netto EUR', 'Summe netto EUR', 'Preisquelle'], ...m.knx.map(x => [x.n, x.name, x.pn, zahl(x.eur), zahl(x.n * x.eur), x.eigen ? 'eigener Preis' : quelleName()]), ...m.pv.map(x => [x.n, x.name + (x.e === 'm' ? ' (m)' : ''), '', zahl(x.eur), x.eur == null ? '' : zahl(x.n * x.eur), x.eur == null ? 'offen' : 'eigener Preis']), ...m.extra.map(x => [x.n, x.name + (x.her ? ', ' + x.her : ''), normTeil(x.pn)?.nr ?? x.pn, zahl(x.eur), x.eur == null ? '' : zahl(x.n * x.eur), x.eur == null ? 'offen' : x.eigen ? 'eigener Preis' : normTeil(x.pn) ? normQuelle(x.pn) : /^\d{6}$/.test(x.pn) ? 'Loxone-Shop' : PREIS_QUELLE.name]), ...m.inst.map(x => [x.menge, `${x.name} (${x.e})`, x.pn.startsWith('inst ') ? '' : x.pn.replace(/^s /, ''), zahl(x.eur), x.eur == null ? '' : zahl(x.menge * x.eur), x.eur == null ? 'offen' : x.eigen ? 'eigener Preis' : x.steck ? 'Händlerpreis elektrikshop.de, ' + NORM_STAND : PREIS_QUELLE.name]), ...m.schrank.map(x => [x.n, x.name, x.marke || '', zahl(x.eur), x.eur == null ? '' : zahl(x.n * x.eur), x.eur == null ? 'offen' : x.marke && !x.eigen ? normQuelle(x.pn) : 'eigener Preis'])]);
}
function importXml(text) {
  const x = new DOMParser().parseFromString(text, 'application/xml');
  if (x.querySelector('parsererror') || x.documentElement.localName !== 'GroupAddress-Export') throw Error('Das ist kein Gruppenadress-Export der ETS im XML-Format.');
  let neu = 0, alt = 0, weg = 0;
  const lauf = (el, tiefe) => { for (const c of el.children) {
    if (c.localName === 'GroupRange') { const s = +c.getAttribute('RangeStart') || 0, n = (c.getAttribute('Name') || '').slice(0, 120), h = s >> 11, m = (s >> 8) & 7; if (n) { if (!tiefe) P.hg[h] = n; else P.mg[h + '/' + m] = n; } lauf(c, tiefe + 1); }
    if (c.localName === 'GroupAddress') {
      const a = c.getAttribute('Address') || '', name = (c.getAttribute('Name') || a).slice(0, 200), m = /DPS?T-(\d+)(?:-(\d+))?/.exec(c.getAttribute('DPTs') || ''), dpt = m ? m[1] + '.' + (m[2] || '1').padStart(3, '0') : null;
      if (!gaOk(a)) { weg++; continue; }
      const da = P.gas.find(g => g.a === a);
      if (da) { da.name = name; if (dpt) da.dpt = dpt; alt++; } else { P.gas.push({ id: nid('g'), a, name, dpt: dpt || '1.001', ref: '' }); neu++; }
    }
  } };
  lauf(x.documentElement, 0); return { neu, alt, weg };
}
// Projektdatei prüfen und auf das erwartete Format bringen
const ob0 = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
function pruefeDatei(o) {
  if (!o || o.v !== 1 || !['floors', 'rooms', 'points', 'devices', 'gas'].every(k => Array.isArray(o[k])) || !o.cab || !Array.isArray(o.cab.fields) || !Array.isArray(o.cab.items) || !o.floors.length) throw Error('Das ist keine Projektdatei dieser App.');
  const T = (v, d = '') => v == null ? d : String(v).slice(0, 300), Z = (v, d = 0) => Number.isFinite(+v) ? +v : d, idOk = v => /^[a-z]\d{1,9}$/.test(v), ob = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const p = neuesProjekt(T(o.name, 'Projekt'), o.land === 'DE' ? 'DE' : 'AT'); p.sys = o.sys === 'lox' ? 'lox' : 'knx'; p.pref = o.pref === 'robust' ? 'robust' : 'preis';
  if (p.pref === 'robust') p.serie.sw = 'C-Last 16 A'; p.pref = 'preis';
  for (const [k, v] of Object.entries(ob0(o.serie))) if (Object.hasOwn(TYPNAME, k)) p.serie[k] = String(v).slice(0, 80);
  for (const [k, v] of Object.entries(ob0(o.inst))) if (INST.some(x => x.k === k)) p.inst[k] = { w: String(v?.w ?? '').slice(0, 80), n: v?.n == null || !Number.isFinite(+v.n) ? null : Math.max(0, +v.n) };
  if (!o.ord) delete p.ord;
  p.floors = o.floors.filter(f => idOk(f.id)).map(f => ({ id: f.id, name: T(f.name) })); if (!p.floors.length) throw Error('Die Projektdatei enthält kein Geschoss.');
  const F = new Set(p.floors.map(f => f.id));
  p.rooms = o.rooms.filter(r => idOk(r.id) && F.has(r.floor)).map(r => ({ id: r.id, floor: r.floor, name: T(r.name), typ: T(r.typ), x: Z(r.x), y: Z(r.y), w: Math.max(1, Z(r.w, 3)), h: Math.max(1, Z(r.h, 3)) }));
  const R = new Set(p.rooms.map(r => r.id));
  p.points = o.points.filter(q => idOk(q.id) && PUNKT[q.t] && R.has(q.room)).map(q => ({ id: q.id, room: q.room, t: q.t, name: T(q.name), w: Z(q.w), ls: T(q.ls), x: Z(q.x), y: Z(q.y) }));
  const Q = new Set(p.points.map(q => q.id));
  p.gas = o.gas.filter(g => idOk(g.id)).map(g => ({ id: g.id, a: T(g.a), name: T(g.name), dpt: T(g.dpt), ref: T(g.ref) }));
  const G = new Set(p.gas.map(g => g.id));
  const links = l => Object.fromEntries(Object.entries(ob(l)).filter(([k, v]) => /^[a-z0-9.]+$/.test(k) && Array.isArray(v)));
  const keys = (d, k) => { const e = {}; if (PROD[d.prod].t === 'taster') for (let i = 1; i <= PROD[d.prod].ch; i++) { const t = ob(ob(k)[i]); e[i] = { f: Object.hasOwn(TASTE, t.f) ? t.f : '-', p: Q.has(t.p) ? t.p : '' }; } return e; };
  const par = (d, q) => Object.fromEntries(Object.entries(PARAM[PROD[d.prod].t] || {}).map(([k, v]) => [k, Z(ob(q)[k], v[1])]));
  p.devices = o.devices.filter(d => idOk(d.id) && Object.hasOwn(PROD, d.prod) && sysVon(PROD[d.prod]) === p.sys).map(d => ({ id: d.id, prod: d.prod, name: T(d.name), room: R.has(d.room) ? d.room : null, pa: T(d.pa), par: par(d, d.par),
    ch: Object.fromEntries(Object.entries(ob(d.ch)).filter(([c, q]) => (+c >= 1 && +c <= PROD[d.prod].ch || +c > 100 && +c <= 100 + (PROD[d.prod].ein || 0)) && Q.has(q))), keys: keys(d, d.keys),
    links: Object.fromEntries(Object.entries(links(d.links)).map(([k, v]) => [k, v.filter(i => G.has(i))])),
    prog: d.prog && typeof d.prog === 'object' ? { pa: T(d.prog.pa), par: par(d, d.prog.par), keys: keys(d, d.prog.keys), links: Object.fromEntries(Object.entries(links(d.prog.links)).map(([k, v]) => [k, v.map(a => T(a))])) } : null, ls: T(d.ls), x: Z(d.x), y: Z(d.y) }));
  const D = new Set(p.devices.map(d => d.id));
  p.cab = { ...leererSchrank('DE'), bau: o.cab.bau === 'AT' ? 'AT' : 'DE', echt: !!o.cab.echt }; if (o.cab.ln) p.cab.ln = o.cab.ln === 'zwei' ? 'zwei' : 'mit'; if (p.cab.bau === 'AT') { p.cab.nzr = Math.min(6, Math.max(1, Math.round(Z(o.cab.nzr, 4)))); p.cab.rows = p.cab.nzr + 5; } else p.cab.rows = Math.min(9, Math.max(7, Math.round(Z(o.cab.rows, 7)))); if (typeof o.cab.kasten === 'string' && o.cab.kasten.length < 60) p.cab.kasten = o.cab.kasten; if (Number.isFinite(o.cab.reserve)) p.cab.reserve = Math.min(50, Math.max(0, o.cab.reserve)); p.cab.fields = o.cab.fields.filter(f => ['Z', 'V', 'K'].includes(f?.t)).slice(0, 6).map(f => ({ t: f.t, ...(f.zp ? { zp: 1 } : {}), ...(f.apz ? { apz: true } : {}) })); if (!p.cab.fields.some(f => f.zp)) { const f = p.cab.fields.find(f => f.t === 'Z'); if (f) f.zp = 1; }
  p.cab.items = o.cab.items.filter(i => idOk(i.id) && Object.hasOwn(TEIL, i.k) && (i.k === 'knx' ? D.has(i.dev) : true) && p.cab.fields[i.f]).map(i => ({ id: i.id, k: i.k, ...(i.k === 'knx' ? { dev: i.dev } : {}), f: Z(i.f), r: Math.round(Z(i.r)), x: Z(i.x), label: T(i.label), amp: T(i.amp), fi: T(i.fi), ...(i.pv ? { pv: 1 } : {}), ...(i.pn && i.k !== 'knx' ? { pn: T(i.pn) } : {}), ...(i.her && i.k !== 'knx' ? { her: T(i.her).slice(0, 60) } : {}) }));
  p.cab.wires = (Array.isArray(o.cab.wires) ? o.cab.wires : []).filter(w => idOk(w?.id) && /^[sz]\d+:[\w+-]+$/.test(w.a) && /^[sz]\d+:[\w+-]+$/.test(w.b) && ADER[w.f]).map(w => ({ id: w.id, a: w.a, b: w.b, f: w.f, q: Z(w.q, 1.5) }));
  for (const [k, v] of Object.entries(ob(o.hg))) if (/^\d+$/.test(k)) p.hg[k] = T(v); for (const [k, v] of Object.entries(ob(o.mg))) if (/^\d+\/\d$/.test(k)) p.mg[k] = T(v);
  for (const [k, v] of Object.entries(ob(o.preise))) if (v != null && Number.isFinite(+v)) p.preise[T(k)] = +v;
  p.extra = (Array.isArray(o.extra) ? o.extra : []).filter(x => x && x.id).map(x => ({ id: T(x.id), name: T(x.name), her: T(x.her), eur: x.eur == null || !Number.isFinite(+x.eur) ? null : +x.eur, n: Math.max(1, Math.round(Z(x.n, 1))) }));
  p.eigen = (Array.isArray(o.eigen) ? o.eigen : []).filter(e => e && /^e\d+$/.test(e.id) && Object.hasOwn(NART, e.typ)).map(eigenSauber);
  p.n = 1 + Math.max(0, ...p.eigen.map(e => +e.id.slice(1)), ...['floors', 'rooms', 'points', 'devices', 'gas'].flatMap(k => p[k].map(x => +x.id.slice(1))), ...p.cab.items.map(i => +i.id.slice(1)), ...p.cab.wires.map(i => +i.id.slice(1)));
  pruefeZusatz(o, p); const b3d = mPruefe(o.bau3d); if (b3d) p.bau3d = b3d; return p;
}

// ---------- Beispielhaus ----------
// Loxone-Programm, PV und den ruhenden Stand des anderen Systems übernehmen
function pruefeZusatz(o, p) {
  const T = (v, n = 120) => v == null ? '' : String(v).slice(0, n), idOk = v => /^[a-z]\d{1,9}$/.test(v), l = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [], zahlOk = (v, q) => v !== null && v !== '' && Number.isFinite(+v) ? +v : q, ids = [];
  const bau = v => l(v).filter(b => idOk(b.id) && Object.hasOwn(BS, b.t)).map(b => ({ id: b.id, t: b.t, room: p.rooms.some(r => r.id === b.room) ? b.room : '', name: T(b.name), par: Object.fromEntries(Object.entries(BS[b.t].par).map(([k, q]) => [k, zahlOk(ob0(b.par)[k], q[1])])), ...(Number.isFinite(b.x) ? { x: b.x } : {}), ...(Number.isFinite(b.y) ? { y: b.y } : {}) })), leit = v => l(v).filter(c => idOk(c.id) && /^[a-z]\d+:\w+$/.test(c.a) && /^[a-z]\d+:\w+$/.test(c.b)).map(c => ({ id: c.id, a: c.a, b: c.b }));
  const lp = ob0(o.lp), alt = P; p.lp = { b: bau(lp.b), c: leit(lp.c), ex: l(lp.ex).filter(e => /^[a-z]\d+:\w+$/.test(e.ref)).map(e => ({ s: T(e.s), ref: e.ref })), s: lp.s ? { b: bau(lp.s.b), c: leit(lp.s.c) } : null };
  P = p; try { progPutzen(p.lp); } finally { P = alt; } ids.push(...p.lp.b, ...p.lp.c);
  if (o.pv && typeof o.pv === 'object') {
    const q = o.pv, v = neuePv(), nimm = (g) => Object.entries(PVF[g]).forEach(([k, d]) => v[g][k] = klemme(zahlOk(ob0(q[g])[k], v[g][k]), d[3], d[4])); ['modul', 'wr', 'sp'].forEach(nimm); v.wr.ph = +ob0(q.wr).ph === 1 ? 1 : 3; for (const k of ['kwh', 'ertrag', 'kwWb', 'kwWw']) v[k] = Math.max(0, zahlOk(q[k], v[k])); for (const k of ['strom', 'einsp']) v[k] = zahlOk(q[k], null);
    v.fl = l(q.fl).filter(f => idOk(f.id)).slice(0, 12).map(f => ({ id: f.id, n: T(f.n), az: klemme(zahlOk(f.az, 180), 0, 359), ng: klemme(zahlOk(f.ng, 30), 0, 90), b: klemme(zahlOk(f.b, 10), 1, 60), h: klemme(zahlOk(f.h, 6), 1, 30), quer: !!f.quer, weg: (Array.isArray(f.weg) ? f.weg : []).filter(w => /^\d+_\d+$/.test(w)) })); p.pv = v; ids.push(...v.fl);
  }
  p.n = Math.max(p.n, 1 + Math.max(0, ...ids.map(x => +x.id.slice(1))));
  for (const [z, a] of Object.entries(ob0(o.alt))) if (['knx', 'lox'].includes(z) && z !== p.sys && a && Array.isArray(a.devices)) try { const q = pruefeDatei({ ...o, sys: z, devices: a.devices, gas: l(a.gas), cab: a.cab, serie: a.serie, lp: a.lp, alt: {}, pv: null }); p.alt[z] = { devices: q.devices, gas: q.gas, cab: q.cab, serie: q.serie, lp: q.lp, ls: Object.fromEntries(Object.entries(ob0(a.ls)).filter(([k]) => idOk(k)).map(([k, v]) => [k, T(v)])) }; p.n = Math.max(p.n, q.n); } catch { }
}
function statteAus(rid, typ) {
  const s = [];
  for (const [t, n] of Object.entries(RAUMTYP[typ] || {})) for (let i = 0; i < n; i++) s.push(PUNKT[t] ? neuerPunkt(rid, t) : neuesGeraet(RAUMGERAET[t], rid));
  return s;
}
function beispiel() {
  P = neuesProjekt('Beispielhaus', 'AT'); P.floors = [{ id: 'f0', name: 'Erdgeschoss' }, { id: 'f1', name: 'Obergeschoss' }]; P.n = 2;
  const R = (floor, name, typ, x, y, w, h) => { const r = { id: nid('r'), floor, name, typ, x, y, w, h }; P.rooms.push(r); return r; };
  R('f0', 'Wohnzimmer', 'Wohnzimmer', 0, 0, 6, 5); R('f0', 'Küche', 'Küche', 6, 0, 4.5, 5); const fl = R('f0', 'Flur', 'Flur', 0, 5, 5, 3.5); R('f0', 'WC', 'WC', 5, 5, 2.5, 3.5); R('f0', 'Technik', 'Technikraum', 7.5, 5, 3, 3.5);
  R('f1', 'Schlafzimmer', 'Schlafzimmer', 0, 0, 5.5, 5); R('f1', 'Kinderzimmer', 'Kinderzimmer', 5.5, 0, 5, 5); R('f1', 'Bad', 'Bad', 0, 5, 5.5, 3.5); R('f1', 'Flur oben', 'Flur', 5.5, 5, 5, 3.5);
  P.rooms.forEach(r => statteAus(r.id, r.typ));
  const w = neuesGeraet('SCN-WS3HW.01'); autoPlan();
  const t = P.devices.find(d => d.room === fl.id && prod(d).t === 'taster'); setzeTaste(t, 2, 'zaus', ''); setzeTaste(t, 3, 'zauf', ''); setzeTaste(t, 4, 'zab', '');
  verbinde(w, 'daem', gaFuer('haus', 'zj'));
  P.rooms.forEach(ordneRaum); autoSchrank(); autoVerdrahte(); P.cab.echt = true; P.devices.forEach(lade); return P;
}
