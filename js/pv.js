// Photovoltaik: Dachflächen, Module, Wechselrichter, Speicher, Ertragsschätzung, Einbau in den Schrank und Leistung in der Simulation.
const MONAT = ['Jän', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], MTAGE = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const HIMMEL = [['0', 'Nord'], ['45', 'Nordost'], ['90', 'Ost'], ['135', 'Südost'], ['180', 'Süd'], ['225', 'Südwest'], ['270', 'West'], ['315', 'Nordwest']], himmel = a => HIMMEL.find(h => +h[0] === a)?.[1] || a + '°';
const PVF = {   // Felder: Schlüssel -> [Name, Einheit, Vorgabe, kleinster, größter Wert, Schritt]
  modul: { wp: ['Leistung', 'Wp', 440, 50, 1000, 5], b: ['Breite', 'mm', 1134, 300, 2500, 1], h: ['Höhe', 'mm', 1762, 300, 2600, 1], uoc: ['Leerlaufspannung', 'V', 39, 5, 200, .1], ump: ['Spannung bei Nennleistung', 'V', 33, 5, 200, .1], isc: ['Kurzschlussstrom', 'A', 14, 1, 40, .1], tk: ['Temperaturwert Uoc', '%/°C', -.25, -1, 0, .01] },
  wr: { kw: ['Nennleistung', 'kW', 10, .3, 500, .1], umax: ['Höchste Eingangsspannung', 'V', 1000, 30, 1500, 1], umin: ['Kleinste Arbeitsspannung', 'V', 160, 10, 1000, 1], mppt: ['MPP-Tracker', '', 2, 1, 12, 1], imax: ['Höchster Kurzschlussstrom je Tracker', 'A', 25, 1, 200, .1] },
  sp: { kwh: ['Nutzbare Größe', 'kWh', 10, 0, 500, .5], kw: ['Lade- und Entladeleistung', 'kW', 5, 0, 200, .5] }
};
const vorgabe = g => Object.fromEntries(Object.entries(PVF[g]).map(([k, v]) => [k, v[2]]));
const neuePv = () => ({ fl: [], modul: vorgabe('modul'), wr: { ...vorgabe('wr'), ph: 3 }, sp: { ...vorgabe('sp'), kwh: 0 }, kwh: 4500, ertrag: 1000, rand: .3, kwWb: 0, kwWw: 0, strom: null, einsp: null });
const neueFlaeche = (n, az = 180) => ({ id: nid('v'), n, az, ng: 30, b: 10, h: 6, quer: false, weg: [] });

// ---------- Belegung ----------
function raster(f) { const m = P.pv.modul, mb = (f.quer ? m.h : m.b) / 1000, mh = (f.quer ? m.b : m.h) / 1000, sp = .02, r = P.pv.rand, sN = Math.max(0, Math.floor((f.b - 2 * r + sp) / (mb + sp) + 1e-9)), zN = Math.max(0, Math.floor((f.h - 2 * r + sp) / (mh + sp) + 1e-9)); return { mb, mh, sp, s: Math.min(60, sN), z: Math.min(40, zN) }; }
const zelle = (r, c) => r + '_' + c;
const module_ = f => { const g = raster(f), w = new Set(f.weg); let n = 0; for (let r = 0; r < g.z; r++) for (let c = 0; c < g.s; c++) if (!w.has(zelle(r, c))) n++; return n; };
const pvModule = () => P.pv ? P.pv.fl.reduce((s, f) => s + module_(f), 0) : 0, pvKwp = () => pvModule() * (P.pv?.modul.wp || 0) / 1000;
// Strings: je Fläche gleich lange Reihenschaltungen innerhalb der Spannungsgrenzen (kälteste Zelle -10 °C, wärmste 70 °C)
function strings(f) {
  const { modul: m, wr: w } = P.pv, n = module_(f), kalt = m.uoc * (1 + m.tk / 100 * (-10 - 25)), warm = m.ump * (1 + m.tk / 100 * (70 - 25)), max = Math.floor(w.umax / kalt), min = Math.max(1, Math.ceil(w.umin / warm));
  if (!n) return { n, kalt, warm, max, min, l: [] }; const k = Math.max(1, Math.ceil(n / Math.max(1, max))), l = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
  return { n, kalt, warm, max, min, l, ok: max >= 1 && l.every(x => x >= min && x <= max) };
}
// Jede Fläche bekommt einen Tracker, freie Tracker gehen an Flächen mit mehreren Strings
function pvTracker() { const l = P.pv.fl.filter(f => module_(f)), t = new Map(l.map(f => [f.id, 1])); for (let frei = P.pv.wr.mppt - l.length; frei > 0; frei--) { const f = l.filter(f => strings(f).l.length > t.get(f.id)).sort((a, b) => strings(b).l.length / t.get(b.id) - strings(a).l.length / t.get(a.id))[0]; if (!f) break; t.set(f.id, t.get(f.id) + 1); } return t; }

// ---------- Sonne und Ertrag ----------
// Einfaches Strahlungsmodell für 48° Nord. sonnig: 0 bis 1. Nur das Verhältnis der Werte zählt, die Höhe wird am Richtwert für Süd 30° geeicht.
const SONNIG = [.28, .36, .44, .49, .52, .53, .57, .56, .5, .4, .28, .24];
function strahlung(mon, h, az, ng, sonnig) {
  const R = Math.PI / 180, tag = 15 + mon * 30.4, dek = 23.45 * Math.sin(2 * Math.PI * (284 + tag) / 365) * R, br = 48 * R, w = (h - 12) * 15 * R, sh = Math.sin(br) * Math.sin(dek) + Math.cos(br) * Math.cos(dek) * Math.cos(w); if (sh <= .01) return 0;
  const hoe = Math.asin(sh), sa = Math.atan2(Math.sin(w), Math.cos(w) * Math.sin(br) - Math.tan(dek) * Math.cos(br)), a = (az - 180) * R, n = ng * R, dir = 1000 * Math.pow(.72, Math.pow(1 / sh, .678)) * 1.25, cosi = Math.max(0, sh * Math.cos(n) + Math.cos(hoe) * Math.sin(n) * Math.cos(sa - a));
  const diff = (70 + 230 * (1 - sonnig)) * Math.pow(sh, .8), hor = dir * sonnig * sh + diff; return dir * sonnig * cosi + diff * (1 + Math.cos(n)) / 2 + hor * .2 * (1 - Math.cos(n)) / 2;
}
const jahrSumme = (az, ng) => MTAGE.reduce((s, t, m) => { let d = 0; for (let h = 3.5; h < 21; h++) d += strahlung(m, h, az, ng, SONNIG[m]); return s + d * t / 1000; }, 0);
let pvEich = 0; const eich = () => pvEich || (pvEich = jahrSumme(180, 30));
const faktor = f => jahrSumme(f.az, f.ng) / eich();
// kW aller Flächen bei gegebenem Wetter, begrenzt auf den Wechselrichter
function pvKw(mon, h, sonnig) { if (!P.pv) return 0; const k = P.pv.ertrag / eich() / 1000; return Math.min(P.pv.wr.kw, P.pv.fl.reduce((s, f) => s + module_(f) * P.pv.modul.wp / 1000 * strahlung(mon, h, f.az, f.ng, sonnig) * k, 0)); }
// angenommener Tagesverlauf eines Haushalts, Morgen- und Abendspitze
const PROFIL = (l => l.map(v => v / l.reduce((a, b) => a + b)))([2.4, 2, 1.8, 1.8, 1.9, 2.4, 3.8, 4.8, 4.6, 4.2, 4.2, 4.8, 5.2, 4.6, 4, 4, 4.4, 5.4, 6.8, 7.2, 6.6, 5.6, 4.4, 3.2]), SAISON = [1.15, 1.1, 1.04, .97, .92, .89, .88, .89, .94, 1.01, 1.08, 1.13];
let pvMerk = { k: '', v: null };
function pvJahr() {
  const key = JSON.stringify(P.pv); if (pvMerk.k === key) return pvMerk.v;
  const { sp, kwh } = P.pv, mon = MONAT.map((_, m) => {
    // Je Monat drei Tagesarten: klar, wechselnd, trüb. Mittel entspricht dem Monatswert.
    const s = SONNIG[m], arten = [[Math.max(0, 1.5 * s - .25), .95], [0, .45], [0, .06]]; arten[1][0] = 2 * (s - arten[0][0] * .95 - .06 * (1 - arten[0][0])) > 0 ? Math.min(1 - arten[0][0], (s - arten[0][0] * .95 - .06 * (1 - arten[0][0])) / .39) : 0; arten[2][0] = 1 - arten[0][0] - arten[1][0];
    const o = { erz: 0, last: 0, selbst: 0, einsp: 0, bezug: 0 }; let soc = sp.kwh / 2;
    for (const [anteil, son] of arten) { if (anteil <= 0) continue; for (let lauf = 0; lauf < 2; lauf++) for (let h = 0; h < 24; h++) {
      const pv = pvKw(m, h + .5, son), last = kwh / 365 * SAISON[m] * PROFIL[h]; let d = pv - last, sel = Math.min(pv, last);
      if (d > 0) { const l = Math.min(d, sp.kw, (sp.kwh - soc) / .95); soc += l * .95; d -= l; } else { const e = Math.min(-d, sp.kw, soc * .95); soc -= e / .95; d += e; sel += e; }
      if (lauf) { const t = MTAGE[m] * anteil; o.erz += pv * t; o.last += last * t; o.selbst += sel * t; o.einsp += Math.max(0, d) * t; o.bezug += Math.max(0, -d) * t; }
    } }
    return o;
  });
  const j = k => mon.reduce((s, o) => s + o[k], 0), v = { mon, erz: j('erz'), last: j('last'), selbst: j('selbst'), einsp: j('einsp'), bezug: j('bezug') }; pvMerk = { k: key, v }; return v;
}

// ---------- Prüfung, Material, Schrank ----------
function pruefePv(add) {
  const p = P.pv; if (!p || !pvModule()) return; const A = (s, t) => add(s, 'pv', t), kwp = pvKwp();
  if (p.wr.ph === 1 && p.wr.kw > 3.68) A('f', `Ein einphasiger Wechselrichter darf höchstens 3,68 kVA haben. Deiner hat ${zahl(p.wr.kw)} kW. Nimm einen dreiphasigen.`);
  if (P.land === 'AT' && p.wr.kw > 30) A('w', 'Über 30 kVA verlangt die TOR Erzeuger Typ A einen externen Netzentkupplungsschutz.');
  if (kwp / p.wr.kw > 1.5) A('w', `Die Module haben ${zahl(kwp)} kWp, der Wechselrichter nur ${zahl(p.wr.kw)} kW. Prüfe die erlaubte Überbelegung im Datenblatt.`);
  let zahlS = 0; const tr = pvTracker(); for (const f of p.fl) { const s = strings(f), jeT = Math.ceil(s.l.length / (tr.get(f.id) || 1)); if (!s.n) { A('w', `${f.n}: Auf diese Fläche passt kein Modul.`); continue; } zahlS++; if (s.max < 1 || s.l.some(x => x > s.max)) A('f', `${f.n}: Die Leerlaufspannung überschreitet ${p.wr.umax} V.`); else if (!s.ok) A('f', `${f.n}: ${Math.min(...s.l)} Module in Reihe sind zu wenig. Der Wechselrichter braucht mindestens ${s.min}.`); if (new Set(s.l).size > 1 && jeT > 1) A('w', `${f.n}: Die Strings sind ungleich lang (${s.l.join(' und ')} Module). Nimm Module weg oder verteile sie auf eigene Tracker.`); if (jeT * p.modul.isc > p.wr.imax) A('w', `${f.n}: ${jeT > 1 ? jeT + ' Strings gemeinsam liefern' : 'Ein String liefert'} ${zahl(jeT * p.modul.isc)} A Kurzschlussstrom, ein Tracker verträgt ${zahl(p.wr.imax)} A.`); }
  if (zahlS > p.wr.mppt) A('w', `${zahlS} Dachflächen brauchen je einen MPP-Tracker, der Wechselrichter hat ${p.wr.mppt}.`);
  if (!pvTeil()) A('i', 'Die PV-Anlage ist noch nicht im Zählerschrank eingebaut.');
  A('i', p.wr.kw < .8 ? 'Unter 0,8 kW gilt die Anlage als Kleinsterzeugungsanlage. Melde sie mindestens zwei Wochen vor dem Einschalten beim Netzbetreiber.' : 'Beantrage den Netzzugang vor dem Kauf beim Netzbetreiber. Den Anschluss macht eine Elektrofachkraft.');
}
const pvTeil = () => P.cab.items.find(i => i.pv && istLs(i));
const pvAmp = () => { const w = P.pv.wr, a = w.kw * 1000 / (w.ph === 3 ? 400 * Math.sqrt(3) : 230) * 1.1; return [10, 13, 16, 20, 25, 32, 40, 50, 63].find(x => x >= a) || 0; };
function pvSchrankWeg() { const w = new Set(P.cab.items.filter(i => i.pv).map(i => i.id)); P.cab.items = P.cab.items.filter(i => !w.has(i.id)); putzeDraehte(); }
function pvSchrank() {
  if (!P.pv || !pvAmp()) return false; pvSchrankWeg(); const rein = (k, e) => { let i = neuesTeil(k, e); if (!i && P.cab.fields.length < 6) { P.cab.fields.push({ t: 'V' }); i = neuesTeil(k, e); } return i; };
  const fi = rein('fi', { label: 'FI PV', pv: 1 }); if (!fi) return false; if (pvAmp() > 40) fi.amp = '63 A / 30 mA';
  rein('nkl', { label: 'N FI PV', fi: fi.id, pv: 1 }); const l = rein(P.cab.ln ? nKind({ k: P.pv.wr.ph === 3 ? 'ls3' : 'ls' }, P.cab.ln === 'zwei' ? 'zwei' : 'mit') : P.pv.wr.ph === 3 ? 'ls3' : 'ls', { label: 'PV-Wechselrichter', amp: 'C' + pvAmp(), fi: fi.id, pv: 1 }); if (P.cab.echt) autoVerdrahte(); return !!l;
}
function pvMaterial() {
  if (!P.pv || !pvModule()) return []; const p = P.pv, n = pvModule(), s = p.fl.reduce((a, f) => a + strings(f).l.length, 0), z = (k, name, menge, e = 'Stück') => ({ pn: 'pv ' + k, name, n: menge, e, eur: P.preise['pv ' + k] ?? null });
  return [z('modul', `PV-Modul ${zahl(p.modul.wp)} Wp`, n), z('wr', `Wechselrichter ${zahl(p.wr.kw)} kW, ${p.wr.ph === 3 ? 'dreiphasig' : 'einphasig'}`, 1), ...(p.sp.kwh > 0 ? [z('speicher', `Batteriespeicher ${zahl(p.sp.kwh)} kWh`, 1)] : []), z('montage', 'Unterkonstruktion je Modul', n), z('dc', 'Solarleitung rot und schwarz (Annahme: 40 m je String)', s * 40, 'm'), z('spd', 'DC-Überspannungsschutz je String', s), ...(p.kwWb > 0 && !istLox() ? [z('wallbox', `Wallbox ${zahl(p.kwWb)} kW`, 1)] : [])];
}

// ---------- Simulation ----------
const pvNeu = () => ({ soc: 0, sp: 0, erz: 0, einsp: 0, stand: null });
function pvEin() { if (!P.pv || !pvModule() || !hauptEin()) return false; const i = pvTeil(); if (!i) return true; if (S.aus.has(i.id) || (i.fi && S.aus.has(i.fi))) return false; return !P.cab.echt || jetztNetz().hatL(i.id + ':2'); }
function pvJetzt() {
  const grund = P.pv && hauptEin() ? P.pv.kwh / 365 * SAISON[S.monat - 1] * PROFIL[Math.floor(S.zeit / 3600) % 24] : 0, zu = S.lox || {}, wb = P.pv && hauptEin() ? (zu.wb > 0 ? P.pv.kwWb : 0) : 0, ww = P.pv && hauptEin() ? (zu.ww > 0 ? P.pv.kwWw : 0) : 0;
  const pv = pvEin() ? pvKw(S.monat - 1, S.zeit / 3600 % 24, klemme(1 - S.wolken, .02, .97)) : 0, last = leistung() / 1000 + grund + wb + ww, sp = S.pv?.sp || 0; return { pv, last, wb, ww, ueb: pv - last, sp, netz: last - pv + sp, soc: P.pv?.sp.kwh ? klemme(S.pv.soc / P.pv.sp.kwh * 100, 0, 100) : 0 };
}
function pvSchritt(dt) {
  if (!P.pv) { S.kwh += leistung() * dt / 3.6e6; return; } const e = pvJetzt(), s = P.pv.sp, h = dt / 3600; let l = 0; S.pv.soc = Math.min(S.pv.soc, s.kwh);
  if (s.kwh > 0 && pvEin() && h > 0) { if (e.ueb > 0) { l = Math.min(e.ueb, s.kw, (s.kwh - S.pv.soc) / .95 / h); S.pv.soc += l * .95 * h; } else { l = -Math.min(-e.ueb, s.kw, S.pv.soc * .95 / h); S.pv.soc += l / .95 * h; } }
  S.pv.sp = l; const netz = e.last - e.pv + l; S.pv.erz += e.pv * h; if (netz > 0) S.kwh += netz * h; else S.pv.einsp -= netz * h;
}
const kw = v => (Math.abs(v) < .005 ? 0 : v).toFixed(2).replace('.', ',') + ' kW';
function pvLive() {
  const e = pvJetzt(); return [['Sonne', kw(e.pv)], ['Verbrauch', kw(e.last)], ...(P.pv.sp.kwh ? [['Speicher', `${Math.round(e.soc)} %, ${e.sp > .005 ? 'lädt ' + kw(e.sp) : e.sp < -.005 ? 'liefert ' + kw(-e.sp) : 'ruht'}`]] : []), [e.netz < 0 ? 'Einspeisung ins Netz' : 'Bezug aus dem Netz', kw(Math.abs(e.netz))], ...(P.pv.kwWb ? [['Wallbox', e.wb ? 'lädt' : 'aus']] : []), ...(P.pv.kwWw ? [['Heizstab', e.ww ? 'heizt' : 'aus']] : []), ['Heute erzeugt', zahl(S.pv.erz) + ' kWh'], ['Eingespeist', zahl(S.pv.einsp) + ' kWh'], ['Bezogen', zahl(S.kwh) + ' kWh']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('') + (pvEin() ? '' : '<dt>Wechselrichter</dt><dd>ausgeschaltet</dd>');
}
const pvSimHtml = () => P.pv && pvModule() ? `<div class="feld" style="margin-top:14px"><h2>Photovoltaik</h2><dl class="werte" id="simpv"></dl>${!istLox() && (P.pv.kwWb || P.pv.kwWw) ? `<div class="leiste">${P.pv.kwWb ? '<button data-act="pvLast" data-k="wb">Wallbox ein/aus</button>' : ''}${P.pv.kwWw ? '<button data-act="pvLast" data-k="ww">Heizstab ein/aus</button>' : ''}</div>` : ''}</div>` : '';

// ---------- Seite ----------
function dachSvg(f) {
  const g = raster(f), m = 60, W = f.b * m, H = f.h * m, w = new Set(f.weg), bx = (f.b - g.s * g.mb - (g.s - 1) * g.sp) / 2, by_ = (f.h - g.z * g.mh - (g.z - 1) * g.sp) / 2; let s = '';
  for (let r = 0; r < g.z; r++) for (let c = 0; c < g.s; c++) { const x = (bx + c * (g.mb + g.sp)) * m, y = (by_ + r * (g.mh + g.sp)) * m, a = w.has(zelle(r, c)), b = g.mb * m, h = g.mh * m; s += `<g data-act="pvModul" data-z="${zelle(r, c)}" tabindex="0" role="button" aria-pressed="${!a}" aria-label="Modul Reihe ${r + 1}, Platz ${c + 1}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${b}" height="${h}" rx="2" ${a ? 'fill="#0000" stroke="#fff" stroke-opacity=".55" stroke-dasharray="6 6"' : 'fill="#152238" stroke="#8fa3bd" stroke-width="2"'}/>${a ? '' : `<path d="M${x + b / 3} ${y}v${h}M${x + b * 2 / 3} ${y}v${h}${[1, 2, 3, 4, 5].map(i => `M${x} ${y + h * i / 6}h${b}`).join('')}" stroke="#3b5478" stroke-width="1" pointer-events="none"/>`}</g>`; }
  return `<svg class="dach" viewBox="-6 -6 ${W + 12} ${H + 34}" role="group" aria-label="${esc(f.n)}"><defs><pattern id="ziegel" width="24" height="20" patternUnits="userSpaceOnUse"><rect width="24" height="20" fill="#9a5140"/><path d="M0 19h24M12 0v19" stroke="#7d3e30" stroke-width="2"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#ziegel)"/><path d="M0 0h${W}" stroke="#5d2c21" stroke-width="8"/>${s}<text x="${W / 2}" y="${H + 22}" text-anchor="middle" font-size="18" fill="var(--ink)">Traufe, ${zahl(f.b)} m</text></svg>`;
}
const hausOben = () => `<svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-label="Lage der Dachflächen"><circle cx="75" cy="75" r="60" fill="none" stroke="var(--linie)" stroke-width="2"/>${[['N', 75, 12], ['O', 143, 80], ['S', 75, 148], ['W', 7, 80]].map(([t, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink)">${t}</text>`).join('')}${P.pv.fl.map(f => `<g transform="rotate(${f.az} 75 75)" data-act="pvWahl" data-id="${f.id}" style="cursor:pointer"><path d="M75 70L51 26h48z" fill="${f.id === U.pvf ? 'var(--gelb)' : 'var(--schiene)'}" stroke="var(--ink)" stroke-width="1.5"/></g>`).join('')}</svg>`;
function balken(j) {
  const W = 760, H = 250, l = 46, u = 24, max = Math.max(1, ...j.mon.map(o => o.selbst + o.einsp)), st = [50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 50000].find(s => max / s <= 5) || 1e5, top = Math.ceil(max / st) * st, y = v => 10 + (H - u - 10) * (1 - v / top), b = (W - l) / 12;
  return `<div class="scroll"><svg class="dia" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ertrag je Monat, Werte in der Tabelle darunter">${Array.from({ length: top / st + 1 }, (_, i) => `<path d="M${l} ${y(i * st)}H${W}" stroke="var(--linie)"/><text x="${l - 7}" y="${y(i * st) + 4}" text-anchor="end">${(i * st).toLocaleString('de-AT')}</text>`).join('')}${j.mon.map((o, i) => { const x = l + i * b + b / 2 - 11, a = y(o.selbst), c = y(o.selbst + o.einsp), t = `${MONAT[i]}: ${Math.round(o.selbst)} kWh selbst genutzt, ${Math.round(o.einsp)} kWh eingespeist`; return `<g class="tipp" tabindex="0" data-tipp="${t}"><rect x="${l + i * b}" y="0" width="${b}" height="${H - u}" fill="transparent"/><rect x="${x}" y="${a}" width="22" height="${Math.max(0, y(0) - a)}" fill="var(--reihe1)"/>${o.einsp > 1 ? `<path d="M${x} ${a - 2}V${Math.min(a - 2, c + 4)}q0-4 4-4h14q4 0 4 4V${a - 2}z" fill="var(--reihe2)"/>` : ''}</g><text x="${l + i * b + b / 2}" y="${H - 6}" text-anchor="middle">${MONAT[i]}</text>`; }).join('')}</svg></div><div class="leg"><span><i style="background:var(--reihe1)"></i>Selbst genutzt</span><span><i style="background:var(--reihe2)"></i>Eingespeist</span><span class="leise">kWh je Monat</span></div>`;
}
function pvEingabe(g, k, id) { const q = PVF[g][k]; return `<label>${q[0]}${q[1] ? ` (${q[1]})` : ''}<input id="pv-${g}-${k}" type="number" data-in="pvFeld" data-g="${g}" data-k="${k}" min="${q[3]}" max="${q[4]}" step="any" value="${P.pv[g][k]}"></label>`; }
function seitePv() {
  if (!P.pv || !P.pv.fl.length) return `<div class="feld" style="max-width:640px"><h2>Photovoltaik planen</h2><p>Lege eine Dachfläche an. Die App belegt sie mit Modulen, prüft die Strings zum Wechselrichter und schätzt Ertrag, Eigenverbrauch und Speicher.</p><div class="leiste"><button class="haupt" data-act="pvNeu" data-a="180">Süddach anlegen</button><button data-act="pvNeu" data-a="ow">Ost-West-Dach anlegen</button></div></div>`;
  const p = P.pv, f = p.fl.find(x => x.id === U.pvf) || p.fl[0]; U.pvf = f.id; const j = pvJahr(), n = pvModule(), g = raster(f), s = strings(f), m = [], sp = v => v == null ? '' : v, ct = p.strom != null && p.einsp != null ? j.selbst * p.strom / 100 + j.einsp * p.einsp / 100 : null; pruefePv((a, t, x) => m.push([a, x]));
  const zahlK = (w, t) => `<div class="feld"><div class="gross">${w}</div><span class="leise">${t}</span></div>`, H = (k, name, e, st = 1) => `<label>${name}${e ? ` (${e})` : ''}<input id="pvh-${k}" type="number" min="0" step="any" data-in="pvHaus" data-k="${k}" value="${sp(p[k])}" placeholder="eintragen"></label>`;
  return `<div class="kacheln">${zahlK(zahl(pvKwp()) + ' kWp', `${n} Module auf ${mz(p.fl.length, 'Dachfläche', 'Dachflächen')}`)}${zahlK(Math.round(j.erz).toLocaleString('de-AT') + ' kWh', 'geschätzter Ertrag im Jahr')}${zahlK(j.erz ? Math.round(j.selbst / j.erz * 100) + ' %' : '0 %', 'Eigenverbrauch: Anteil vom Ertrag, den du selbst nutzt')}${zahlK(Math.round(j.selbst / j.last * 100) + ' %', 'Autarkie: Anteil vom Verbrauch, den die Sonne deckt')}</div>
  <div class="spalten"><section class="stapel" style="gap:16px"><div class="feld"><div class="leiste">${p.fl.map(x => `<button data-act="pvWahl" data-id="${x.id}" aria-pressed="${x === f}">${esc(x.n)}</button>`).join('')}<button data-act="pvNeu" data-a="180">+ Dachfläche</button></div>
      ${dachSvg(f)}<p class="leise" style="margin-top:8px">Tippe ein Modul an, um es wegzunehmen oder wieder hinzulegen, zum Beispiel bei Rauchfang oder Dachfenster. ${f.weg.length ? '<button data-act="pvVoll">Fläche wieder voll belegen</button>' : ''}</p></div>
    <div class="feld"><h2>Ertrag im Jahr</h2>${balken(j)}<details class="tab"><summary>Als Tabelle</summary><div class="scroll"><table><thead><tr><th>Monat</th><th class="z">Ertrag</th><th class="z">Selbst genutzt</th><th class="z">Eingespeist</th><th class="z">Aus dem Netz</th></tr></thead><tbody>${j.mon.map((o, i) => `<tr><td>${MONAT[i]}</td>${['erz', 'selbst', 'einsp', 'bezug'].map(k => `<td class="z">${Math.round(o[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
      <p class="leise">Schätzung mit einem einfachen Sonnenmodell. Grundlage ist der Richtwert von rund 1.000 kWh je kWp im Jahr für Süd mit 30° (<a href="https://klimaaktiv.at/fileadmin/Bibliothek/Publikationen/2024_PV_Ertragsabschaetzung_Gemeinden.pdf">klimaaktiv</a>). Schatten sind nicht berücksichtigt. Der Verbrauch folgt einem angenommenen Tagesverlauf.</p></div>
    <div class="feld"><h2>Strings</h2><div class="scroll"><table><thead><tr><th>Fläche</th><th class="z">Module</th><th>Strings</th><th class="z">Spannung bei −10 °C</th><th></th></tr></thead><tbody>${p.fl.map(x => { const q = strings(x); return `<tr><td>${esc(x.n)}</td><td class="z">${q.n}</td><td>${q.l.map(a => a + ' in Reihe').join(', ') || 'keine'}</td><td class="z">${q.l.length ? Math.round(q.kalt * Math.max(...q.l)) + ' V' : ''}</td><td>${q.ok ? 'Passt' : 'Passt nicht'}</td></tr>`; }).join('')}</tbody></table></div><p class="leise">Erlaubt sind mit diesen Daten ${s.min} bis ${s.max} Module in Reihe.</p>${m.map(([a, t]) => `<div class="meld"><i class="${a}">${{ f: 'Fehler', w: 'Warnung', i: 'Hinweis' }[a]}</i><span>${esc(t)}</span></div>`).join('')}</div>
  </section><aside class="feld seite"><div style="display:flex;justify-content:center">${hausOben()}</div><h2>${esc(f.n)}</h2><div class="stapel"><label>Name<input id="pvn" data-in="pvFl" data-k="n" value="${esc(f.n)}"></label><div class="zwei"><label>Ausrichtung<select id="pva" data-in="pvFl" data-k="az">${HIMMEL.map(([v, t]) => opt(v, t, String(f.az))).join('')}</select></label><label>Neigung (°)<input id="pvng" type="number" min="0" max="90" data-in="pvFl" data-k="ng" value="${f.ng}"></label><label>Breite (m)<input id="pvb" type="number" min="1" max="60" step="any" data-in="pvFl" data-k="b" value="${f.b}"></label><label>Dachlänge (m)<input id="pvhh" type="number" min="1" max="30" step="any" data-in="pvFl" data-k="h" value="${f.h}"></label></div>
      <div class="leiste" style="margin:0"><button data-act="pvQuer" data-q="" aria-pressed="${!f.quer}">Hochkant</button><button data-act="pvQuer" data-q="1" aria-pressed="${f.quer}">Quer</button></div><p class="leise" style="margin:0">${g.z} Reihen mit je ${g.s} Plätzen. Diese Lage bringt ${Math.round(faktor(f) * 100)} % von Süd mit 30°.</p><button class="weg" data-act="pvFlWeg">Dachfläche löschen</button></div>
    <h3>Module ${infoKnopf('pv|modul')}</h3><p class="leise">Beispielwerte. Übernimm die Werte aus dem Datenblatt deines Moduls.</p><div class="zwei">${Object.keys(PVF.modul).map(k => pvEingabe('modul', k)).join('')}</div>
    <h3>Wechselrichter ${infoKnopf('pv|wr')}</h3><p class="leise">Beispielwerte, bitte ans Datenblatt anpassen.</p><div class="zwei"><label>Anschluss<select id="pvph" data-in="pvPh">${opt('3', 'Dreiphasig', String(p.wr.ph))}${opt('1', 'Einphasig', String(p.wr.ph))}</select></label>${Object.keys(PVF.wr).map(k => pvEingabe('wr', k)).join('')}</div>
    <h3>Batteriespeicher ${infoKnopf('pv|sp')}</h3><div class="zwei">${pvEingabe('sp', 'kwh')}${pvEingabe('sp', 'kw')}</div><p class="leise">0 kWh bedeutet: kein Speicher.</p>
    <h3>Haus</h3><div class="zwei">${H('kwh', 'Verbrauch im Jahr', 'kWh')}${H('ertrag', 'Richtwert Ertrag Süd 30°', 'kWh/kWp')}${H('kwWb', 'Wallbox', 'kW')}${H('kwWw', 'Heizstab', 'kW')}${H('strom', 'Strompreis', 'ct/kWh')}${H('einsp', 'Einspeisetarif', 'ct/kWh')}</div><p>${ct == null ? '<span class="leise">Trage deinen Strompreis und Einspeisetarif ein, dann rechnet die App den Vorteil im Jahr aus.</span>' : `Vorteil im Jahr: <b>${euro(ct)}</b>`}</p>
    <h3>Zählerschrank</h3><p>${pvTeil() ? `Eingebaut: eigener FI und Leitungsschutzschalter ${esc(pvTeil().amp)}.` : `Der Wechselrichter braucht einen eigenen Stromkreis${pvAmp() ? `, vorgeschlagen ist C${pvAmp()} ${p.wr.ph === 3 ? 'dreipolig' : 'einpolig'}` : ''}.`}</p><div class="stapel"><button class="${pvTeil() ? '' : 'haupt'}" data-act="pvSchrank">${pvTeil() ? 'Schutzgeräte neu setzen' : 'In den Zählerschrank einbauen'}</button>${istLox() ? '<button data-act="pvLox">Energiemanager und Energiezähler einplanen</button>' : ''}<button data-act="geh" data-tab="simulation" data-id="">In der Simulation ausprobieren</button></div><p class="leise" style="margin-top:8px">FI-Typ und Nennstrom gibt der Hersteller des Wechselrichters vor.</p></aside></div>`;
}
// Hinweis beim Zeigen auf einen Balken
{ const zeig = e => { const g = e.target.closest?.('[data-tipp]'); let t = document.getElementById('tipp'); if (!g) { t?.remove(); return; } if (!t) { t = document.createElement('div'); t.id = 'tipp'; document.body.append(t); } t.textContent = g.dataset.tipp; const b = g.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, b.left + b.width / 2 - t.offsetWidth / 2)) + 'px'; t.style.top = Math.max(8, b.top - t.offsetHeight - 4) + 'px'; }; ['pointerover', 'focusin', 'pointerdown'].forEach(n => document.addEventListener(n, zeig)); addEventListener('scroll', () => document.getElementById('tipp')?.remove(), true); }
