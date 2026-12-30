// Simulation: virtueller KNX-Bus, Geräteverhalten und Haus (Licht, Jalousie, Wärme, Strom).
// Die Geräte arbeiten nur mit ihrem geladenen Abbild (d.prog), wie echte Geräte nach dem Programmieren.
let S = null;
const DT = 5;                               // größter Rechenschritt in Simulationssekunden
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));

function simNeu() {
  S = { t: 0, zeit: 17.5 * 3600, tempo: 10, monat: 10, taus: 4, wolken: 0.3, wind: 3, person: '', aus: new Set(), dev: {}, pt: {}, rm: {}, log: [], q: [], nr: 0, last: 0, stopp: false, kwh: 0, weg: 0, wegGrund: '', lox: loxNeu(), pv: pvNeu() };
  simAbgleich(); if (istLox()) loxSchritt(0, 0); return S;
}
// Laufzeitwerte für neue Elemente anlegen, Empfängerliste aufbauen
function simAbgleich() {
  for (const p of P.points) S.pt[p.id] = S.pt[p.id] || { on: false, wert: 0, pos: 0, ziel: null, ventil: 0, offen: false };
  for (const r of P.rooms) S.rm[r.id] = S.rm[r.id] || { temp: 19.5 };
  for (const d of P.devices) S.dev[d.id] = S.dev[d.id] || { val: {}, sent: {}, tick: 0, soll: d.prog?.par.soll ?? 21, i: 0, nach: 0, sperre: false, daem: null };
  S.netz = null; S.rx = {}; loxAbgleich();
  for (const d of P.devices) if (d.prog) for (const [k, l] of Object.entries(d.prog.links)) if (/^(soll|fen|wind|st)$|\.(sw|rel|val|ud|stp|pos|y|st)$/.test(k) && istEmpfang(d, k)) for (const a of l) (S.rx[a] = S.rx[a] || []).push([d, k]);
}
function istEmpfang(d, k) {
  const t = prod(d).t, e = k.split('.').pop();
  return t === 'sw' ? e === 'sw' : t === 'dim' ? ['sw', 'rel', 'val'].includes(e) : t === 'jal' ? ['wind', 'ud', 'stp', 'pos'].includes(e) : t === 'heiz' ? e === 'y' : t === 'taster' || t === 'pir' ? e === 'st' : t === 'rtr' ? ['soll', 'fen'].includes(e) : false;
}

// ---------- Strom ----------
const teil = id => P.cab.items.find(i => i.id === id);
const hauptEin = () => !P.cab.items.some(i => ['vor', 'hs'].includes(i.k) && S.aus.has(i.id));
function kreisEin(ls) { const i = teil(ls); if (!i) return hauptEin(); return hauptEin() && !S.aus.has(i.id) && !(i.fi && S.aus.has(i.fi)); }
// Nach Verdrahtung rechnen, wenn das Projekt eine eigene Verkabelung hat
const echt = () => !!P.cab.echt;
const jetztNetz = () => S.netz || (S.netz = netz(S.aus));
const punktEin = p => echt() ? punktStrom(p, jetztNetz()) : istLox() && p.t === 'heiz' ? busEin() : kreisEin(p.ls);
const busAn = d => { if (!busEin()) return false; if (!echt() || !P.cab.items.some(i => i.dev === d.id)) return true; return jetztNetz().bus.has(d.id); };
function busEin() { if (echt()) return jetztNetz().psu; return P.devices.some(d => prod(d).t === 'psu' && kreisEin(d.ls) && !P.cab.items.some(i => i.dev === d.id && S.aus.has(i.id))); }
function leistung() { return P.points.reduce((s, p) => { const r = S.pt[p.id]; if (!r || !punktEin(p)) return s; return s + (p.t === 'dim' ? p.w * r.wert / 100 : p.t === 'heiz' ? (r.ventil > 0 ? p.w : 0) : r.on ? p.w : 0); }, 0); }

// ---------- Bus ----------
function anzeige(dpt, v) {
  switch (dpt) { case '1.001': return v ? 'Ein' : 'Aus'; case '1.005': return v ? 'Alarm' : 'Kein Alarm'; case '1.007': return v ? 'Schritt ab' : 'Schritt auf'; case '1.008': return v ? 'Ab' : 'Auf'; case '1.019': return v ? 'Offen' : 'Geschlossen';
    case '3.007': return v === 0 ? 'Dimmen Stopp' : v > 0 ? 'Heller' : 'Dunkler'; case '5.001': return Math.round(v) + ' %'; case '9.001': return v.toFixed(1).replace('.', ',') + ' °C'; case '9.004': return Math.round(v) + ' Lux'; default: return String(v); }
}
function sende(d, k, v) {                     // Gerät sendet über Objekt k auf dessen erste Adresse
  if (!d.prog) return; S.dev[d.id].sent[k] = v;
  const a = d.prog.links[k]?.[0]; if (!a) return;
  if (!busAn(d)) { S.weg++; S.wegGrund = 'Der Bus ist ohne Spannung.'; return; }
  S.q.push({ src: d.prog.pa, wer: d.name, a, v, von: d.id, k });
}
function sendeHand(a, v) { if (busEin()) { S.q.push({ src: '1.1.250', wer: 'Busmonitor', a, v }); bus(); return true; } return false; }
function bus() {
  let n = 0;
  while (S.q.length) {
    if (++n > 400) { S.q = []; S.schleife = true; break; }
    const t = S.q.shift(), g = P.gas.find(g => g.a === t.a), rx = (S.rx[t.a] || []).filter(([d, k]) => !(d.id === t.von && k === t.k) && busAn(d));
    S.log.unshift({ nr: ++S.nr, zeit: S.zeit, src: t.src, wer: t.wer, a: t.a, name: g?.name || 'Unbekannte Adresse', dpt: g?.dpt || '', v: t.v, rx: rx.length }); if (S.log.length > 300) S.log.pop();
    for (const [d, k] of rx) empfange(d, k, t.v);
  }
}
function melde(d, k, v) { if (S.dev[d.id].sent[k] !== v) sende(d, k, v); }

function empfange(d, k, v) {
  const D = S.dev[d.id], t = prod(d).t; D.val[k] = v;
  if (t === 'rtr') { if (k === 'soll') D.soll = v; D.tick = 1e9; return; }
  if (t === 'jal' && k === 'wind') { D.sperre = !!v; if (v) for (const p of Object.values(d.ch)) if (S.pt[p]) S.pt[p].ziel = 0; return; }
  const m = /^c(\d+)\.(\w+)$/.exec(k); if (!m) return;
  const p = punkt(d.ch[m[1]]), c = `c${m[1]}.`, r = p && S.pt[p.id]; if (!r) return;
  if (t === 'sw') { r.on = !!v; sende(d, c + 'st', r.on ? 1 : 0); }
  if (t === 'dim') {
    if (m[2] === 'sw') { r.ramp = 0; r.wert = v ? (r.on ? r.wert : r.merk || 100) : 0; }
    if (m[2] === 'val') { r.ramp = 0; r.wert = klemme(v, 0, 100); }
    if (m[2] === 'rel') { r.ramp = Math.sign(v); if (v !== 0) return; }
    dimFertig(d, c, r);
  }
  if (t === 'jal' && !D.sperre) {
    if (m[2] === 'ud') r.ziel = v ? 100 : 0;
    if (m[2] === 'pos') r.ziel = klemme(v, 0, 100);
    if (m[2] === 'stp') { if (r.ziel !== null) { r.ziel = null; sende(d, c + 'spos', r.pos); } else r.ziel = klemme(r.pos + (v ? 5 : -5), 0, 100); }
  }
  if (t === 'heiz') r.ventil = klemme(v, 0, 100);
}
function dimFertig(d, c, r) { r.wert = Math.round(r.wert); r.on = r.wert > 0; if (r.on) r.merk = r.wert; sende(d, c + 'st', r.on ? 1 : 0); sende(d, c + 'stv', r.wert); }

// ---------- Bedienung ----------
function taste(d, i, lang, ende) {
  if (istLox()) return loxTaste(d, i, lang, ende);
  const f = d.prog?.keys[i]?.f; if (!f || f === '-') { S.weg++; S.wegGrund = 'Diese Taste hat keine geladene Funktion.'; return; }
  const a = `t${i}.a`, st = S.dev[d.id].val[`t${i}.st`], um = () => sende(d, a, (st ?? S.dev[d.id].sent[a] ?? 0) ? 0 : 1);
  if (ende) { if (f === 'dim') sende(d, `t${i}.b`, 0); }
  else if (f === 'dim' && lang) { const D = S.dev[d.id], ri = D['r' + i] = st ? -(D['r' + i] || 1) : 1; sende(d, `t${i}.b`, ri); }
  else if (f === 'um' || f === 'dim') um();
  else if (f === 'ein') sende(d, a, 1); else if (f === 'aus' || f === 'zaus') sende(d, a, 0);
  else if (f === 'zauf') sende(d, a, 0); else if (f === 'zab') sende(d, a, 1);
  else if (lang) sende(d, a, f === 'ab' ? 1 : 0); else sende(d, `t${i}.b`, f === 'ab' ? 1 : 0);
  bus();
}
function fenster(pid) {
  const r = S.pt[pid]; r.offen = !r.offen; if (istLox()) return loxSchritt(0, 0); const k = kanalVon(pid); if (k) sende(k.d, `c${k.c}.z`, r.offen ? 1 : 0); bus();
}
function sollwert(d, v) { S.dev[d.id].soll = v; S.dev[d.id].tick = 1e9; }

// ---------- Haus ----------
// halbe Tageslänge und Helligkeit zu Mittag je Monat
const TAGL = [4.3, 5, 5.9, 6.8, 7.6, 8, 7.8, 7.1, 6.1, 5, 4.5, 4.1], MITTAG = [24, 34, 50, 64, 74, 78, 76, 68, 55, 40, 27, 21];
function tageslicht() { const h = S.zeit / 3600 % 24, H = TAGL[S.monat - 1], s = Math.sin((h - 12 + H) / (2 * H) * Math.PI); return h > 12 - H && h < 12 + H ? Math.round(s * MITTAG[S.monat - 1] * 1000 * (1 - S.wolken * .85)) + 5 : 2; }
const raumLux = r => { const j = P.points.filter(p => p.room === r.id && p.t === 'jal'), auf = j.length ? j.reduce((s, p) => s + 1 - S.pt[p.id].pos / 100, 0) / j.length : .15; return tageslicht() * .03 * auf; };

function schritt(dt, echt) {
  S.t += dt; S.zeit = (S.zeit + dt) % 86400; pvSchritt(dt);
  const strom = busEin();
  for (const d of P.devices) {
    if (!d.prog) continue; const t = prod(d).t, D = S.dev[d.id], par = d.prog.par;
    if (t === 'dim') for (const [c, pid] of Object.entries(d.ch)) { const r = S.pt[pid]; if (!r?.ramp) continue; r.wert = klemme(r.wert + r.ramp * echt * 100 / Math.max(1, par.zeit), 1, 100); r.on = true; if (r.wert === 100 || r.wert === 1) { r.ramp = 0; dimFertig(d, `c${c}.`, r); } }
    if (t === 'jal') for (const [c, pid] of Object.entries(d.ch)) { const r = S.pt[pid]; if (!r || r.ziel === null || !punktEin(punkt(pid))) continue; const s = dt * 100 / Math.max(5, par.zeit); r.pos = Math.abs(r.ziel - r.pos) <= s ? r.ziel : r.pos + Math.sign(r.ziel - r.pos) * s; if (r.pos === r.ziel) { r.ziel = null; r.pos = Math.round(r.pos); sende(d, `c${c}.spos`, r.pos); } }
    if (!strom || istLox()) continue;
    if (t === 'rtr' && d.room && (D.tick += dt) >= 120) {
      D.tick = 0; const ist = S.rm[d.room].temp, soll = D.val.fen ? par.frost : D.soll, e = soll - ist;
      D.i = klemme(D.i + e * .8, 0, 60); if (e < -.5) D.i = 0;
      const y = Math.round(klemme(e * 35 + D.i, 0, 100) / 5) * 5;
      if (Math.abs((D.sent.ist ?? -99) - ist) >= .2) sende(d, 'ist', Math.round(ist * 10) / 10); melde(d, 'y', y);
    }
    if (t === 'pir') {
      const da = d.room && S.person === d.room, dunkel = d.room && raumLux(raum(d.room)) < par.lux;
      if (da) { D.nach = par.nach * 60; if (!D.an && dunkel) { D.an = true; sende(d, 'a', 1); } } else if (D.an && (D.nach -= dt) <= 0) { D.an = false; sende(d, 'a', 0); }
    }
    if (t === 'wetter' && (D.tick += dt) >= 30) {
      D.tick = 0; const lux = tageslicht(), alt = D.sent.lux; if (alt == null || Math.abs(alt - lux) > Math.max(20, alt * .3)) sende(d, 'lux', lux);
      if (Math.abs((D.sent.ta ?? -99) - S.taus) >= .5) sende(d, 'ta', S.taus);
      const w = S.wind >= par.wind ? 1 : 0; if (D.sent.wind == null ? w : D.sent.wind !== w) sende(d, 'wind', w);
      const nacht = lux < par.daem; if (D.daem !== null && nacht !== D.daem) sende(d, 'daem', nacht ? 1 : 0); D.daem = nacht;
    }
  }
  if (istLox()) loxSchritt(dt, echt);
  if (!strom) for (const d of P.devices) if (prod(d).t === 'dim') for (const p of Object.values(d.ch)) if (S.pt[p]) S.pt[p].ramp = 0;
  // einfache Wärmebilanz: Heizleistung gegen Verlust, offenes Fenster kühlt schnell aus
  for (const r of P.rooms) {
    const R = S.rm[r.id], h = P.points.filter(p => p.room === r.id && p.t === 'heiz'), y = h.length ? h.reduce((s, p) => s + (punktEin(p) ? S.pt[p.id].ventil : 0), 0) / h.length / 100 : 0;
    const offen = P.points.some(p => p.room === r.id && p.t === 'fen' && S.pt[p.id].offen);
    R.temp += dt / 3600 * (y * 4.5 - (R.temp - S.taus) * (offen ? 1.2 : .09) + (h.length ? 0 : .08 * (18 - S.taus)));
  }
  bus();
}
// sek: vergangene echte Sekunden seit dem letzten Aufruf
function simLauf(sek) {
  if (S.stopp) return; const ges = Math.min(sek, .5) * S.tempo, n = Math.ceil(ges / DT);
  for (let i = 0; i < n; i++) schritt(ges / n, Math.min(sek, .5) / n);
}
