// Ablauf: Zustand der Oberfläche, Rückgängig, Speichern, Ereignisse.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = id => document.getElementById(id);
const TABS = [['haus', 'Haus', seiteHaus], ['geraete', 'Geräte', seiteGeraete], ['gruppenadressen', 'Gruppenadressen', seiteGa, 'knx'], ['programm', 'Programmieren', seiteProg, 'lox'], ['schrank', 'Zählerschrank', seiteSchrank], ['simulation', 'Simulation', seiteSim], ['pv', 'PV', seitePv], ['bauteilsuche', 'Material', seiteSuche], ['material', 'Geplantes Material', seiteMaterial], ['ets', 'Prüfen und ETS', seiteEts]];
const TABKURZ = { gruppenadressen: 'Gruppen-<br>adressen' };
const TABBILD = Object.fromEntries(Object.entries({
  haus: 'M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6', geraete: 'M4 4h16v16H4zM12 4v16M4 12h16', gruppenadressen: 'M4 6h7M4 12h7M4 18h7M15 6h5M15 12h5M15 18h5', programm: 'M3 5h7v5H3zM14 14h7v5h-7zM10 7.5h3.500v9H14',
  schrank: 'M5 2.500h14v19H5zM8 6h8M8 9.500h8M9 13.500h6v5H9z', simulation: 'M7 4l12 8-12 8z', pv: 'M6 5h12l3 13H3zM4.500 11.500h15M12 5v13M12 18v3', bauteilsuche: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 1 0 0-13M15.500 15.500L21 21',
  material: 'M3 4h3l2 11h10l2-8H7M9 19.500h.01M17 19.500h.01', ets: 'M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6zM8.500 12l2.500 2.500 4.500-5' }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));
const tabs = () => TABS.filter(t => !t[3] || t[3] === P.sys);
const U = { tab: 'haus', floor: 'f0', sel: '' };
let zurueck = [], vor = [], klickSperre = false, dateiArt = 'projekt';

// ---------- Zeichnen ----------
function zeichne() {
  ladeFronten();
  const fok = document.activeElement?.id, seite = document.querySelector('.seite'), oben = seite?.scrollTop || 0, sw0 = document.querySelector('.schrankwrap'), sx = sw0?.scrollLeft || 0, sy = sw0?.scrollTop || 0;
  simAbgleich(); const fehler = pruefe().filter(x => x.s === 'f').length;
  document.querySelectorAll('#sys button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === P.sys)); el('reiter').innerHTML = tabs().map(([k, n]) => `<a href="#${k}" ${k === U.tab ? 'aria-current="page"' : ''}>${TABBILD[k]}<span>${TABKURZ[k] || (k === 'ets' && istLox() ? 'Prüfen' : n)}</span>${k === 'ets' && fehler ? `<b>${fehler}</b>` : ''}</a>`).join('');
  if (document.activeElement !== el('pname')) el('pname').value = P.name; el('land').value = P.land; el('undo').disabled = !zurueck.length; el('redo').disabled = !vor.length;
  if (!tabs().some(t => t[0] === U.tab)) U.tab = istLox() ? 'programm' : 'gruppenadressen'; if (U.tab !== 'programm') U.live = false;
  const pw = document.querySelector('.progwrap')?.scrollLeft; el('main').innerHTML = TABS.find(t => t[0] === U.tab)[2](); if (pw) { const q = document.querySelector('.progwrap'); if (q) q.scrollLeft = pw; } if (U.live) progLiveBild(); if (U.tab === 'simulation') { simNr = -1; simAnzeige(); if (U.pop) popZiel() ? popAuf_() : popZu(); } else popZu();
  if (fok && el(fok) && fok !== 'main') el(fok).focus({ preventScroll: true });
  const s2 = document.querySelector('.seite'); if (s2) s2.scrollTop = oben; const sw = document.querySelector('.schrankwrap'); if (U.tab !== 'schrank' || U.draht === 'k') vollAus(); zoomDran(); if (sw) { sw.scrollLeft = sx; sw.scrollTop = sy; }
}
function gehe(tab, id) { if (id != null) U.sel = id; if (tab === 'haus') { const o = raum(U.sel) || raum(punkt(U.sel)?.room) || raum(geraet(U.sel)?.room); if (o) U.floor = o.floor; } if (location.hash !== '#' + tab) location.hash = tab; else { U.tab = tab; zeichne(); } }
function sage(t) { const x = el('toast'); x.textContent = t; x.classList.add('da'); clearTimeout(sage.t); sage.t = setTimeout(() => x.classList.remove('da'), 4500); }

// ---------- Änderungen und Speichern ----------
function merke(vorher) { zurueck.push(vorher); if (zurueck.length > 60) zurueck.shift(); vor = []; sichere(); }
function tu(f) { const v = JSON.stringify(P), r = f(); putzeDraehte(); if (JSON.stringify(P) !== v) merke(v); zeichne(); return r; }
function schritt_(von, nach) { if (!von.length) return; nach.push(JSON.stringify(P)); P = JSON.parse(von.pop()); P.extra = P.extra || []; if (S) for (const i of [...S.aus]) if (!teil(i)) S.aus.delete(i); sichere(); zeichne(); }
const KEY = 'knx-planer-projekt'; let wolke = null, wolkeBereit = false, laeuft = false, nochmal = false, geaendert = 0, wtimer;
function sichere() {
  geaendert = Date.now(); let lokal = true; try { localStorage.setItem(KEY, JSON.stringify({ zeit: geaendert, p: P })); } catch { lokal = false; }
  el('stand').textContent = wolkeBereit ? 'Wird gespeichert …' : lokal ? 'Im Browser gespeichert' : 'Nicht gespeichert, bitte als Datei sichern'; clearTimeout(wtimer); wtimer = setTimeout(hoch, 1500);
}
async function hoch() {
  if (!wolkeBereit) return; if (laeuft) { nochmal = true; return; } laeuft = true;
  try { await wolke.set({ zeit: geaendert, daten: JSON.stringify(P) }); el('stand').textContent = 'Gespeichert'; } catch { el('stand').textContent = 'Nur im Browser gespeichert'; }
  laeuft = false; if (nochmal) { nochmal = false; hoch(); }
}
// Konto-Speicher: erst lesen, dann schreiben; der neuere Stand gewinnt
async function wolkeStart() {
  if (!window.claude?.use) return;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    wolke = db.doc(`data/users/${id}/projekt`); const s = await wolke.get(); if (s.metadata?.fromCache) return; const d = s.exists ? s.data() : null;
    wolkeBereit = true;
    if (d && d.zeit > geaendert) { P = pruefeDatei(JSON.parse(d.daten)); geaendert = d.zeit; zurueck = []; vor = []; simNeu(); U.sel = ''; try { localStorage.setItem(KEY, JSON.stringify({ zeit: geaendert, p: P })); } catch { } zeichne(); el('stand').textContent = 'Gespeichert'; }
    else if (geaendert) hoch();
  } catch { wolkeBereit = false; }
}
async function speichere(name, daten, typ) {
  if (window.claude?.use) {
    const d = await claude.use('downloads'); if (!d) { sage('Speichern als Datei ist hier nicht verfügbar.'); return; }
    try { await d.save({ filename: name, data: new Blob([daten], { type: typ }) }); sage(name + ' gespeichert.'); } catch { sage('Die Datei wurde nicht gespeichert.'); } return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([daten], { type: typ })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const dname = () => (P.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Projekt');
function ersetze(p, text) { const v = JSON.stringify(P); P = p; U.sel = ''; U.floor = P.floors[0].id; simNeu(); merke(v); zeichne(); sage(text); }

// Neuen Raum auf den nächsten freien Platz im Geschoss setzen
function neuerRaum(v, w, h) {
  const rs = P.rooms.filter(r => r.floor === U.floor), typ = RAUMTYP[v] ? v : '', x = Math.max(0, ...rs.map(r => r.x + r.w)); let ort = [0, 0];
  such: for (let y = 0; y < 40; y++) for (let q = 0; q + w <= Math.max(12, x, w); q += .5) if (!rs.some(r => q < r.x + r.w && r.x < q + w && y < r.y + r.h && r.y < y + h)) { ort = [q, y]; break such; }
  const n = P.rooms.filter(r => r.typ === typ && typ).length, r = { id: nid('r'), floor: U.floor, name: (typ || 'Raum') + (n ? ' ' + (n + 1) : ''), typ, x: ort[0], y: ort[1], w, h }; P.rooms.push(r); return r;
}

// ---------- Aktionen ----------
const AKT = {
  ...KASTENAKT, ...ZOOMAKT, ...SCANAKT,
  drei: () => h3Auf(),
  undo: () => schritt_(zurueck, vor), redo: () => schritt_(vor, zurueck),
  speichern: () => speichere(dname() + '.knxplan.json', JSON.stringify(P, null, 1), 'application/json'),
  oeffnen: () => { dateiArt = 'projekt'; el('fdatei').click(); }, impXml: () => { dateiArt = 'xml'; el('fdatei').click(); },
  neu: () => ersetze(neuesProjekt('Neues Projekt', P.land), 'Leeres Projekt angelegt. „Rückgängig“ holt das vorige zurück.'),
  beispiel: () => { const alt = P, b = beispiel(); P = alt; ersetze(b, 'Beispielhaus geladen. „Rückgängig“ holt das vorige Projekt zurück.'); },
  expXml: () => speichere(dname() + '-Gruppenadressen.xml', exportXml(), 'application/xml'), expGeraete: () => speichere(dname() + '-Geraeteliste.csv', exportGeraete(), 'text/csv'), expMaterial: () => speichere(dname() + '-Stueckliste.csv', exportMaterial(), 'text/csv'),
  sel: d => { U.sel = d.id; zeichne(); }, geh: d => gehe(d.tab, d.id || ''),
  floor: d => { U.floor = d.id; U.sel = ''; zeichne(); }, floorNeu: () => tu(() => { const f = { id: nid('f'), name: P.floors.length === 1 ? 'Obergeschoss' : (P.floors.length + 1) + '. Geschoss' }; P.floors.push(f); U.floor = f.id; U.sel = ''; }),
  floorWeg: () => tu(() => { P.rooms.filter(r => r.floor === U.floor).forEach(r => loescheRaum(r.id)); P.floors = P.floors.filter(f => f.id !== U.floor); U.floor = P.floors[0].id; }),
  autoplan: () => { const r = tu(autoPlan); sage(r.geraete || r.gas ? `${mz(r.geraete, 'Gerät', 'Geräte')} und ${istLox() ? mz(r.gas, 'Verbindung', 'Verbindungen') : mz(r.gas, 'Gruppenadresse', 'Gruppenadressen')} ergänzt.` : 'Es war schon alles zugeordnet.'); },
  punktNeu: d => tu(() => { U.sel = neuerPunkt(hierRaum(), d.t).id; }), geraetNeu: d => tu(() => { U.sel = neuesGeraet(d.pn, hierRaum()).id; }),
  raumVorschlag: d => tu(() => { raumFehlt(raum(d.id)).forEach(([t, n]) => { for (let i = 0; i < n; i++) PUNKT[t] ? neuerPunkt(d.id, t) : neuesGeraet(stdGeraet(t), d.id); }); ordneRaum(raum(d.id)); }),
  ordnen: d => tu(() => ordneRaum(raum(d.id))),
  loePunkt: d => tu(() => { U.sel = punkt(d.id).room; loeschePunkt(d.id); }), loeRaum: d => tu(() => { loescheRaum(d.id); U.sel = ''; }), loeGeraet: d => tu(() => { U.sel = U.tab === 'haus' ? geraet(d.id).room || '' : ''; loescheGeraet(d.id); }),
  laden: d => { tu(() => lade(geraet(d.id))); sage('In das virtuelle Gerät geladen.'); }, alleLaden: () => { tu(ladeAlles); if (istLox()) loxSchritt(0, 0); sage(istLox() ? 'Im virtuellen Miniserver gespeichert.' : 'Alle virtuellen Geräte sind geladen.'); },
  system: d => { if (d.s === P.sys) return; const neu = !P.alt[d.s]; U.sel = ''; U.lk = ''; U.ss = ''; U.wg = ''; const anders = { gruppenadressen: 'programm', programm: 'gruppenadressen' }[U.tab]; tu(() => { sysWechsel(d.s); simNeu(); S.person = P.rooms[0]?.id || ''; }); if (anders) gehe(anders, ''); sage(d.s === 'lox' ? (neu && P.points.length ? 'Dein Haus ist jetzt mit Loxone geplant. Der KNX-Stand bleibt erhalten.' : 'Loxone ist gewählt.') : (neu && P.points.length ? 'Dein Haus ist jetzt mit KNX geplant. Der Loxone-Stand bleibt erhalten.' : 'KNX ist gewählt.')); },
  matKat: d => { U.mk = d.k; U.ef = null; if (['schutz', 'steck'].includes(d.k)) U.sq = ''; U.st = ''; U.sh = ''; U.sn = 50; zeichne(); }, teilRein: d => { let i; tu(() => { i = neuesTeil(d.k, { amp: d.amp }); }); sage(i ? TEIL[d.k].n + ' ist im Zählerschrank.' : 'Kein freier Platz im Zählerschrank. Füge dort ein Feld hinzu.'); },
  szTyp: d => { const s = szStand(); s.typ = d.k; s.id = ''; U.ef = null; if (s.h && !marken(s.typ).includes(s.h)) s.h = ''; zeichne(); },
  szNimm: d => { const t = normTeil(d.id), s = szStand(); if (!t) return; s.typ = t.typ; s.h = t.h; s.w[t.typ] = { ...t.w }; s.id = t.id; U.mk = 'schutz'; U.ef = null; zeichne(); if (d.act) el('szpreis')?.scrollIntoView({ block: 'nearest' }); },
  szRein: () => { const t = szTeil(), n = szStand().n; if (!t) return; let da = 0; tu(() => { if (t.k) while (da < n && neuesTeil(t.k, { amp: t.amp, pn: t.id, her: t.h })) da++; else { da = n; const m = P.extra.find(x => x.id === t.id); if (m) m.n += n; else P.extra.push({ id: t.id, name: t.n, her: t.h, eur: t.eur ?? null, n }); } });
    sage(!t.k ? `${n} × ${t.h} ${t.nr} auf der Stückliste.` : da ? `${da} × ${t.h} ${t.nr} im Zählerschrank.${da < n ? ' Für den Rest ist kein Platz. Füge dort ein Feld hinzu.' : ''}` : 'Kein freier Platz im Zählerschrank. Füge dort ein Feld hinzu.'); },
  eigenNeu: () => { const s = szStand(); U.ef = { typ: s.typ, h: szTeil() ? '' : s.h, w: { ...s.w[s.typ] } }; zeichne(); el('eigenform').scrollIntoView({ block: 'nearest' }); el(U.ef.h ? 'ef-eur' : 'ef-h').focus(); }, eigenZu: () => { U.ef = null; zeichne(); },
  eigenVon: d => { const e = (P.eigen || []).find(x => x.id === d.id); if (!e) return; U.ef = { ...e, w: { ...e.w } }; zeichne(); el('eigenform').scrollIntoView({ block: 'nearest' }); el('ef-eur').focus({ preventScroll: true }); },
  eigenSpeichern: () => { const f = U.ef; if (!f) return; if (!String(f.h || '').trim()) { sage('Trage bitte eine Marke ein.'); return el('ef-h').focus(); } if (NART[f.typ][0].some(k => !wertSauber(f.typ, f.w)[k])) return sage('Trage bitte alle Werte ein.');
    let e; tu(() => { P.eigen = P.eigen || []; e = eigenSauber({ ...f, id: f.id || nid('e') }); const alt = P.eigen.findIndex(x => x.id === e.id); if (alt < 0) P.eigen.push(e); else P.eigen[alt] = e; delete P.preise[e.id]; const x = P.extra.find(x => x.id === e.id); if (x) Object.assign(x, { name: e.n, her: e.h, eur: e.eur }); const s = szStand(); s.typ = e.typ; s.h = e.h; s.w[e.typ] = { ...e.w }; s.id = e.id; U.ef = null; }); sage('Dein Bauteil ist gespeichert.'); },
  eigenWeg: () => { const id = U.ef.id; tu(() => { P.eigen = P.eigen.filter(e => e.id !== id); U.ef = null; }); sage('Bauteil gelöscht. Mit Rückgängig holst du es zurück.'); },
  markeAlle: () => { const h = P.cab.items.find(x => x.id === U.sel).her; EIN.alleMarke(h); },
  sucheSys: d => { U.ss = d.s; U.sh = ''; U.st = ''; U.sn = 50; zeichne(); },
  progSpeichern: () => AKT.alleLaden(), progLive: () => { U.live = !U.live; S.tempo = 10; S.stopp = false; zeichne(); }, progAuto: () => { const n = P.lp.c.length; tu(autoProgramm); sage(P.lp.c.length > n ? mz(P.lp.c.length - n, 'Verbindung', 'Verbindungen') + ' ergänzt.' : 'Es war schon alles verbunden.'); }, expProg: () => speichere(dname() + '-Programmliste.csv', exportProgramm(), 'text/csv'), progGeh: d => { U.ps = d.id; gehe('programm', ''); },
  progDa: d => { S.person = S.person === d.id ? '' : d.id; loxSchritt(0, 0); zeichne(); }, bauNeu: d => tu(() => { const b = neuerBaustein(d.t, progSeite(), BS[d.t].n); U.sel = b.id; U.lk = ''; }), bauWeg: d => tu(() => { P.lp.b = P.lp.b.filter(b => b.id !== d.id); P.lp.c = P.lp.c.filter(c => !c.a.startsWith(d.id + ':') && !c.b.startsWith(d.id + ':')); U.sel = ''; }), leitWeg: d => tu(() => { P.lp.c = P.lp.c.filter(c => c.id !== d.id); U.sel = ''; }),
  pvNeu: d => tu(() => { P.pv = P.pv || neuePv(); const l = d.a === 'ow' ? [['Ostdach', 90], ['Westdach', 270]] : [[P.pv.fl.length ? 'Dachfläche ' + (P.pv.fl.length + 1) : 'Süddach', 180]]; l.forEach(([n, a]) => { const f = neueFlaeche(n, a); P.pv.fl.push(f); U.pvf = f.id; }); }), pvWahl: d => { U.pvf = d.id; zeichne(); }, pvFl: () => P.pv.fl.find(f => f.id === U.pvf), pvModul: d => tu(() => { const f = AKT.pvFl(); f.weg = f.weg.includes(d.z) ? f.weg.filter(z => z !== d.z) : [...f.weg, d.z]; }), pvVoll: () => tu(() => { AKT.pvFl().weg = []; }), pvQuer: d => tu(() => { const f = AKT.pvFl(); f.quer = !!d.q; f.weg = []; }), pvFlWeg: () => tu(() => { P.pv.fl = P.pv.fl.filter(f => f.id !== U.pvf); if (!P.pv.fl.length) pvSchrankWeg(); }),
  pvSchrank: () => { let ok; tu(() => { ok = pvSchrank(); }); sage(ok ? 'Eigener FI und Leitungsschutzschalter für die PV sind im Schrank.' : pvAmp() ? 'Im Schrank ist kein Platz mehr frei.' : 'Über 63 A braucht die Anlage eine eigene Planung.'); }, pvLox: () => { tu(() => { if (!P.devices.some(d => prod(d).t === 'mess')) neuesGeraet('100567'); if (P.cab.items.length) { autoSchrank(); if (P.cab.echt) autoVerdrahte(); } let e = P.lp.b.find(b => b.t === 'energie'); if (!e) { e = neuerBaustein('energie', '', 'Energiemanager'); verbindeLox('h0:ueb', e.id + ':Ueb'); } for (const [k, z] of [['kwWb', 'h0:wb'], ['kwWw', 'h0:ww']]) if (P.pv[k] > 0 && !P.lp.c.some(c => c.b === z)) { const i = [1, 2, 3, 4].find(i => !P.lp.c.some(c => c.a === `${e.id}:V${i}`)); if (i) { verbindeLox(`${e.id}:V${i}`, z); e.par['k' + i] = P.pv[k]; } } ladeAlles(); }); U.ps = ''; sage('Energiemanager und Energiezähler sind eingeplant.'); }, pvLast: d => { S.lox[d.k] = S.lox[d.k] ? 0 : 1; simAnzeige(); },
  linkWeg: d => tu(() => { const g = geraet(U.sel); g.links[d.k] = g.links[d.k].filter(i => i !== d.g); if (!g.links[d.k].length) delete g.links[d.k]; }),
  gaNeu: () => tu(() => { U.sel = neueGa(7, 0, 'Neue Gruppenadresse', '1.001').id; U.suche = ''; }), loeGa: d => tu(() => { loescheGa(g => g.id === d.id); U.sel = ''; }),
  gaWeg: () => { const n = P.gas.length; tu(() => { const s = new Set(P.devices.flatMap(d => objekte(d).flatMap(o => d.links[o.k] || []))); loescheGa(g => !s.has(g.id)); }); sage(`${n - P.gas.length} unbenutzte Adressen gelöscht.`); },
  autoSchrank: () => { tu(() => { autoSchrank(); if (P.cab.echt) autoVerdrahte(); }); const o = offeneSchiene().length; sage(o ? `${mz(o, 'Gerät passt', 'Geräte passen')} nicht mehr in den Schrank.` : 'Schrank bestückt und Stromkreise verteilt.'); },
  schrankLeer: () => tu(() => { P.cab.items = []; P.cab.wires = []; P.points.forEach(p => p.ls = ''); P.devices.forEach(d => d.ls = ''); U.sel = ''; }),
  schalte: d => schalteTeil(d.id), alleEin: () => { P.cab.items.forEach(i => S.aus.delete(i.id)); S.netz = null; zeichne(); sage('Alles eingeschaltet.'); },
  cabModus: d => { U.draht = d.m; U.kl = ''; U.sel = ''; zeichne(); },
  schrankNeu: () => { tu(() => schrankNeu()); sage('Der Schrank ist neu aufgebaut und bestückt.'); },
  drahtAuto: () => { const n = tu(() => { P.cab.echt = true; return autoVerdrahte(); }); sage(n ? mz(n, 'Leitung', 'Leitungen') + ' ergänzt.' : 'Es ist schon alles verdrahtet.'); },
  drahtSchritt: d => { tu(() => { P.cab.echt = true; autoVerdrahte(+d.s); }); sage(SCHRITT[+d.s] + ': verdrahtet.'); },
  drahtLeer: () => { tu(() => { P.cab.wires = []; P.cab.echt = true; }); U.sel = ''; U.kl = ''; zeichne(); sage('Alle Leitungen entfernt. „Rückgängig“ holt sie zurück.'); },
  drahtWeg: d => tu(() => { P.cab.wires = P.cab.wires.filter(w => w.id !== d.id); U.sel = ''; }),
  apz: d => { const F = P.cab.fields[+d.f]; if (!F.apz && P.cab.items.some(i => i.f === +d.f && i.r >= P.cab.rows - 2)) return sage('Räume zuerst die unteren zwei Reihen dieses Feldes frei.'); tu(() => { if (F.apz) delete F.apz; else F.apz = true; }); },
  feldWeg: d => { const f = +d.f; if (P.cab.fields[f].zp) return sage('Der Zählerplatz muss bleiben.'); if (P.cab.items.some(i => i.f === f)) return sage('Dieses Feld ist noch bestückt. Räume es zuerst aus.'); if (P.cab.fields.length === 1) return sage('Ein Feld muss bleiben.'); tu(() => { P.cab.fields.splice(f, 1); P.cab.items.forEach(i => { if (i.f > f) i.f--; }); }); },
  teilWeg: d => tu(() => { P.cab.items = P.cab.items.filter(i => i.id !== d.id); [...P.points, ...P.devices].forEach(p => { if (p.ls === d.id) p.ls = ''; }); P.cab.items.forEach(i => { if (i.fi === d.id) i.fi = ''; }); S.aus.delete(d.id); U.sel = ''; }),
  lastWeg: d => tu(() => { (punkt(d.id) || geraet(d.id)).ls = ''; }),
  wahlGruppe: d => { U.wg = d.t; zeichne(); }, wahlFarbe: d => { (U.wf = U.wf || {})[d.k] = d.f; zeichne(); },
  waehle: d => { tu(() => waehle(d.t, d.s, d.f)); const o = offeneSchiene().length; sage(o ? `${mz(o, 'Gerät passt', 'Geräte passen')} nicht mehr in den Schrank.` : `${TYPNAME[d.t]}: ${PROD[d.s]?.n || d.s}${d.f ? ', ' + d.f : ''} gewählt.`); },
  umbauen: d => { tu(() => umbauen(d.t)); sage('Aktoren getauscht. Baue sie im Schrank neu ein und lade die Geräte.'); }, katRein: d => { tu(() => neuesGeraet(d.pn)); sage(PROD[d.pn].n + ' eingeplant.'); },
  merkTeil: d => { const t = alleTeile().find(t => pid(t) === d.id); if (!t) return; tu(() => { const m = P.extra.find(x => x.id === d.id); if (m) m.n++; else P.extra.push({ id: d.id, name: t.n, her: t.h, eur: t.eur ?? null, n: 1 }); }); sage(t.n + ' steht auf der Stückliste.'); },
  extraN: d => tu(() => { const m = P.extra.find(x => x.id === d.id); m.n += +d.d; if (m.n < 1) P.extra = P.extra.filter(x => x !== m); }), mehrTeile: () => { U.sn = (U.sn || 50) + 50; el('treffer').innerHTML = treffer(); el('matkat').innerHTML = matKatHtml(); },
  tempo: d => { S.tempo = +d.v; zeichne(); }, simStopp: () => { S.stopp = !S.stopp; zeichne(); }, simNeu: () => { const r = S.person; simNeu(); S.person = r; zeichne(); }, gehRaus: () => { S.person = ''; el('simraum').innerHTML = simRaum(); simAnzeige(); },
  fenster: d => { fenster(d.id); U.tab === 'simulation' ? simAnzeige() : zeichne(); },
  monSende: () => { const g = adr(el('mga').value), v = Number(el('mwert').value); if (!g || !Number.isFinite(v)) return; U.mga = g.id; if (!sendeHand(g.a, v)) sage('Der Bus ist ohne Spannung.'); simAnzeige(); }
};
const hierRaum = () => raum(U.sel)?.id || (punkt(U.sel) || geraet(U.sel)).room;

// ---------- Eingaben ----------
const num = (v, a, b, alt) => v !== '' && Number.isFinite(+v) ? klemme(+v, a, b) : alt;
const EIN = {
  land: v => tu(() => { P.land = v; if (!P.cab.items.length) P.cab = leererSchrank(v); }), floorName: v => tu(() => { by(P.floors, U.floor).name = v.trim() || 'Geschoss'; }),
  raumNeu: v => v && tu(() => { U.sel = neuerRaum(v, 4, 4).id; }),
  feld: (v, d) => tu(() => { const o = by(P[d.art], d.art === 'rooms' ? hierRaum() : U.sel); if (d.f === 'w' || d.f === 'h') { o[d.f] = d.art === 'rooms' ? num(v, 1, 30, o[d.f]) : num(v, 0, 20000, o[d.f]); if (d.art === 'rooms') raumEinpassen(o); } else if (d.f === 'name') { if (!v.trim()) return; const alt = o.name; o.name = v.trim(); P.gas.forEach(g => { if (g.ref.startsWith(o.id + ':') || (d.art === 'rooms' && P.points.some(p => p.room === o.id && g.ref.startsWith(p.id + ':')))) g.name = g.name.replace(alt, o.name); }); } else o[d.f] = v; }),
  geraetKat: v => v && tu(() => { const p = PROD[v], d = neuesGeraet(v, !p.te && p.t !== 'wetter' ? P.rooms[0]?.id || null : null); U.sel = d.id; }),
  dev: (v, d) => { const g = geraet(U.sel); if (d.f === 'pa' && !paOk(v.trim())) { sage('Eine physikalische Adresse sieht so aus: 1.1.5'); return zeichne(); } if (v.trim()) tu(() => { g[d.f] = v.trim(); }); },
  devProd: v => tu(() => { const g = geraet(U.sel), n = PROD[v].ch; g.prod = v; if (PROD[v].t === 'taster') for (let i = 1; i <= Math.max(n, 8); i++) { if (i > n) delete g.keys[i]; else g.keys[i] = g.keys[i] || { f: '-', p: '' }; } const s = P.cab.items.find(i => i.dev === g.id); if (s && !passt(s, s.f, s.r, s.x)) { P.cab.items = P.cab.items.filter(i => i !== s); sage('Das neue Gerät hat an der alten Stelle im Schrank keinen Platz. Bitte neu einbauen.'); } }),
  par: (v, d) => tu(() => { const g = geraet(U.sel); g.par[d.k] = num(v, 0, 100000, g.par[d.k]); }),
  keyF: (v, d) => tu(() => { const g = geraet(U.sel), k = g.keys[d.i], z = tasteZiele(v); setzeTaste(g, d.i, v, z.includes(punkt(k.p)?.t) ? k.p : ''); }), keyP: (v, d) => tu(() => { const g = geraet(U.sel); setzeTaste(g, d.i, g.keys[d.i].f, v); }),
  kanal: (v, d) => tu(() => setzeKanal(geraet(U.sel), d.c, v)), linkNeu: (v, d) => v && tu(() => verbinde(geraet(U.sel), d.k, v)),
  ga: (v, d) => { const g = adr(U.sel); if (d.f === 'a') { v = v.trim(); if (!gaOk(v)) { sage('Eine Gruppenadresse sieht so aus: 1/0/5'); return zeichne(); } if (P.gas.some(x => x.a === v && x !== g)) { sage(v + ' ist schon vergeben.'); return zeichne(); } } if (v.trim()) tu(() => { g[d.f] = v.trim(); }); },
  gruppe: (v, d) => tu(() => { P[d.art][d.k] = v.trim(); }),
  feldNeu: v => { if (!v) return; if (P.cab.fields.length >= 6) return sage('Mehr als sechs Felder sind nicht vorgesehen.'); tu(() => P.cab.fields.push({ t: v })); },
  netzart: v => { U.netzart = v; zeichne(); }, ader: v => { U.ader = v; }, quer: v => { U.quer = +v || 0; }, wf: v => tu(() => { P.cab.wires.find(w => w.id === U.sel).f = v; }), wq: v => tu(() => { P.cab.wires.find(w => w.id === U.sel).q = +v; }), echt: (v, d, e) => tu(() => { P.cab.echt = e.checked; }),
  kf: (v, d, e) => { U.kf[d.k] = d.k === 'alle' ? e.checked : v; zeichne(); }, kastenRes: v => tu(() => { P.cab.reserve = klemme(+v || 0, 0, 50); }),
  cabRows: v => {
    if (P.cab.bau === 'AT') { const n = +v, dif = n - P.cab.nzr, ab = P.cab.nzr - 1; if (dif < 0 && P.cab.items.some(i => P.cab.fields[i.f].t === 'Z' && i.r < ab && i.r >= ab + dif)) { sage('Räume zuerst die unteren Nachzählerreihen frei.'); return zeichne(); } return tu(() => { P.cab.items.forEach(i => { if (P.cab.fields[i.f].t === 'Z' && i.r >= ab) i.r += dif; }); P.cab.nzr = n; P.cab.rows = n + 5; }); } const n = +v, alt = P.cab.rows, dif = n - alt; if (dif < 0 && P.cab.items.some(i => zone(i.f, i.r) !== 'nar' && i.r >= n)) { sage('Räume zuerst die unteren Reihen frei.'); return zeichne(); } tu(() => { P.cab.items.forEach(i => { if (zone(i.f, i.r) === 'nar') i.nar = 1; }); P.cab.rows = n; P.cab.items.forEach(i => { if (i.nar) { i.r += dif; delete i.nar; } }); }); },
  teil: (v, d) => tu(() => { P.cab.items.find(i => i.id === U.sel)[d.f] = v.trim(); }), teilLast: v => v && tu(() => { (punkt(v) || geraet(v)).ls = U.sel; }),
  ef: (v, d) => { if (!U.ef) return; if (d.w) U.ef.w[d.k] = v; else U.ef[d.k] = v; if (d.k === 'typ') { U.ef.w = { ...NART[v][3], ...wertSauber(v, U.ef.w) }; zeichne(); } },
  szMarke: v => { Object.assign(szStand(), { h: v, id: '' }); zeichne(); }, szWert: (v, d) => { const s = szStand(); s.w[s.typ][d.k] = v; s.id = ''; zeichne(); }, szStk: v => { szStand().n = klemme(Math.round(+v) || 1, 1, 50); zeichne(); },
  teilMarke: v => stelleGewaehltes({ her: v }), teilWert: (v, d) => stelleGewaehltes({ w: { [d.k]: v } }), teilProdukt: v => stelleGewaehltes({ pn: v }),
  teilN: v => { const id = U.sel; let ok; tu(() => { ok = stelleN([P.cab.items.find(i => i.id === id)], v); }); if (!ok) sage(KEINPLATZ); },
  alleN: v => { if (!v) return; let ok; tu(() => { ok = stelleN(P.cab.items.filter(istLs), v); if (ok) P.cab.ln = v === 'ohne' ? false : v; }); sage(!ok ? KEINPLATZ : v === 'zwei' ? 'Alle LS-Schalter mit einem Außenleiter sind jetzt 2-polig.' : v === 'mit' ? 'Alle LS-Schalter schalten jetzt den Neutralleiter mit.' : 'Alle LS-Schalter schalten nur noch die Außenleiter.'); },
  alleMarke: v => { let ok; tu(() => { ok = mitPlatz(() => P.cab.items.filter(i => SCHRANKTYP[i.k]).forEach(i => stelleTeil(i, { her: v }))); }); if (!ok) return sage(KEINPLATZ); const o = P.cab.items.filter(i => SCHRANKTYP[i.k] && i.her && !markenTeil(i)).length; if (v) sage(o ? `${v} ist gewählt. ${mz(o, 'Bauteil hat', 'Bauteile haben')} dort keinen Preis in der Liste.` : `${v} ist für alle FI und LS gewählt.`); }, extraMenge: (v, d) => tu(() => { const m = P.extra.find(x => x.id === d.id); if (+v >= 1) m.n = Math.round(+v); }),
  sfilter: (v, d) => { U[d.k] = v; U.sn = 50; el('treffer').innerHTML = treffer(); el('matkat').innerHTML = matKatHtml(); },
  wahlRaum: v => { U.wo = v; zeichne(); }, steckMarke: v => tu(() => { const s = instListe().find(x => x.k === 'steck').wahl, r = instListe().find(x => x.k === 'sr1').wahl; for (const k of s === r ? ['steck', 'sr1', 'sr2', 'sr3', 'sr4', 'sr5'] : ['steck']) P.inst[k] = { n: P.inst[k]?.n ?? null, w: v }; }), rahmenMarke: v => tu(() => { for (let i = 1; i < 6; i++) P.inst['sr' + i] = { n: P.inst['sr' + i]?.n ?? null, w: v }; }), instWahl: (v, d) => tu(() => { P.inst[d.k] = { n: P.inst[d.k]?.n ?? null, w: v }; }), instMenge: (v, d) => tu(() => { P.inst[d.k] = { w: P.inst[d.k]?.w || '', n: v === '' ? null : Math.max(0, +v) }; }),
  fiTyp: v => v && tu(() => P.cab.items.filter(i => i.k === 'fi').forEach(i => { stelleTeil(i, { w: { ft: v.slice(-1) } }); })), lsArt: v => { if (!v) return; let ok; tu(() => { ok = mitPlatz(() => P.cab.items.filter(i => LSPOLE[i.k] === 1).forEach(i => stelleTeil(i, { w: { c: v } }))); }); if (!ok) sage(KEINPLATZ); },
  progSeite: v => { U.ps = v; U.sel = ''; U.lk = ''; zeichne(); }, progExtra: v => v && tu(() => { P.lp.ex.push({ s: progSeite(), ref: v }); }), bauName: v => tu(() => { baustein(U.sel).name = v.trim().slice(0, 80) || BS[baustein(U.sel).t].n; }), bauPar: (v, d) => tu(() => { if (v !== '' && Number.isFinite(+v)) baustein(U.sel).par[d.k] = +v; }), bauRaum: v => tu(() => { const b = baustein(U.sel); b.room = v; delete b.x; delete b.y; U.ps = v; }),
  pvFeld: (v, d) => tu(() => { const q = PVF[d.g][d.k]; if (v !== '' && Number.isFinite(+v)) P.pv[d.g][d.k] = klemme(+v, q[3], q[4]); }), pvPh: v => tu(() => { P.pv.wr.ph = +v; }), pvHaus: (v, d) => tu(() => { if (v === '') { if (['strom', 'einsp'].includes(d.k)) P.pv[d.k] = null; } else if (+v >= 0) P.pv[d.k] = +v; }), pvFl: (v, d) => tu(() => { const f = AKT.pvFl(); if (d.k === 'n') f.n = v.trim().slice(0, 60) || f.n; else if (Number.isFinite(+v) && v !== '') { const [a, b] = { az: [0, 359], ng: [0, 90], b: [1, 60], h: [1, 30] }[d.k]; f[d.k] = klemme(+v, a, b); } }),
  preis: (v, d) => tu(() => { if (v === '' || (PROD[d.pn] && +v === PROD[d.pn].eur)) delete P.preise[d.pn]; else if (+v >= 0) P.preise[d.pn] = +v; })
};

// ---------- Ereignisse ----------
function ziehe(e, bewege, fertig) {
  const id = e.pointerId, m = ev => { if (ev.pointerId === id) { ev.preventDefault(); bewege(ev); } }, ende = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', m); removeEventListener('pointerup', ende); removeEventListener('pointercancel', ende); fertig(ev.type === 'pointercancel', ev); };
  addEventListener('pointermove', m, { passive: false }); addEventListener('pointerup', ende); addEventListener('pointercancel', ende);
}
document.addEventListener('click', e => {
  if (klickSperre) { klickSperre = false; return; }
  const m = el('datei'); if (m.open && !e.target.closest('#datei')) m.open = false;
  const n = e.target.closest('[data-neu]'); if (n) { tu(() => { const t = neuesTeil(n.dataset.neu, n.dataset.dev ? { dev: n.dataset.dev } : {}); if (t) U.sel = t.id; else sage('Kein freier Platz. Füge ein Verteilerfeld hinzu.'); }); return; }
  const t = e.target.closest('[data-taste]'); if (t && e.detail === 0) { const [d, i] = t.dataset.taste.split(':'); taste(geraet(d), i); anzeigen(); return; }
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; m.open = m.open && !b.closest('.menu'); AKT[b.dataset.act](b.dataset);
});
document.addEventListener('pointerdown', e => {
  if (U.tab === 'programm') { if (e.button > 0) return; progZiehen(e); }
  if (U.tab === 'haus' && !SCAN.auf) zeichenZiehen(e) || planZiehen(e); if (U.tab === 'schrank') schrankZiehen(e); if (!(U.tab === 'simulation' || U.tab === 'programm' && U.live || H3.auf) || e.button > 0) return;
  const t = e.target.closest('[data-taste]');
  if (t) { const [d, i] = t.dataset.taste.split(':'), g = geraet(d); let lang = false; const u = setTimeout(() => { lang = true; taste(g, i, true); anzeigen(); }, 400); ziehe(e, () => { }, ab => { clearTimeout(u); if (lang) taste(g, i, true, true); else if (!ab) taste(g, i); anzeigen(); }); return; }
  if (U.tab !== 'simulation' || H3.auf) return;
  if (e.target.closest('#simpop')) return;
  const s = e.target.closest('[data-teil]'); if (s) { const i = teil(s.dataset.teil); if (i?.dev) popAuf(i.dev); else { popZu(); schalteTeil(s.dataset.teil); } return; }
  if (e.pointerType === 'touch') return;             // Finger: erst beim Loslassen, damit Scrollen geht
  simTipp(e.target);
});
document.addEventListener('pointerup', e => { if (!H3.auf && U.tab === 'simulation' && e.pointerType === 'touch' && !(e.target.isConnected && e.target.closest('#simpop'))) simTipp(document.elementFromPoint(e.clientX, e.clientY) || document.body); });
const anzeigen = () => { if (U.tab === 'simulation') simAnzeige(); else if (U.tab === 'programm' && U.live) progLiveBild(); };
function simTipp(z) {
  if (z.closest('#simpop')) return; const b = z.closest('#stock [data-obj]'); if (b) return popAuf(b.dataset.obj);
  const r = z.closest('#stock [data-raum]')?.dataset.raum; if (r && r !== S.person) { S.person = r; el('simraum').innerHTML = simRaum(); simAnzeige(); }
}
function schalteTeil(id) { const i = teil(id); if (!i || FEST.includes(i.k)) return; S.aus.has(id) ? S.aus.delete(id) : S.aus.add(id); S.netz = null;
  const n = i.k === 'fi' ? P.cab.items.filter(x => x.fi === id && istLs(x)).length : 0; if (!i.dev) sage(`${teilName(i)} ${S.aus.has(id) ? 'ausgeschaltet' : 'eingeschaltet'}${n && S.aus.has(id) ? `. ${mz(n, 'Stromkreis ist', 'Stromkreise sind')} ohne Strom` : ''}.`);
  if (U.tab !== 'simulation') return zeichne(); el('simschrank').innerHTML = schrankSvg(true, P.cab.wires.length > 0); simAnzeige(); }
document.addEventListener('change', e => { const d = e.target.dataset; if (e.target.id === 'pname') { const v = e.target.value.trim(); if (v) tu(() => { P.name = v; }); return; } if (d.in) EIN[d.in](e.target.value, d, e.target); });
document.addEventListener('input', e => {
  const d = e.target.dataset; if (d.liveIn) { U[d.liveIn] = e.target.value; clearTimeout(U.lt); U.lt = setTimeout(zeichne, 200); }
  if (d.suche != null) { U.sq = e.target.value; U.sn = 50; clearTimeout(U.lt); U.lt = setTimeout(() => { if (el('treffer')) el('treffer').innerHTML = treffer(); el('matkat').innerHTML = matKatHtml(); }, 120); }
  if (d.regler) { S[d.regler] = +e.target.value; simAnzeige(); } if (d.soll) { setzeSoll(d.soll, +e.target.value); simAnzeige(); }
});
document.addEventListener('keydown', e => {
  if (H3.auf) return h3Taste(e);
  const feld = e.target.closest('input,select,textarea');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !feld) { e.preventDefault(); AKT[e.shiftKey ? 'redo' : 'undo'](); return; }
  const kl = e.target.closest?.('[data-kl]')?.dataset.kl; if (kl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (U.kl && U.kl !== kl) verbindeKlemmen(U.kl, kl); else { U.kl = kl; zeichne(); } return; }
  const s = e.target.closest?.('[data-teil]'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (U.tab === 'simulation') { const i = teil(s.dataset.teil); i?.dev ? popAuf(i.dev) : schalteTeil(s.dataset.teil); } else { U.sel = s.dataset.teil; zeichne(); } }
  if ((e.key === 'Delete' || e.key === 'Backspace') && !feld && U.sel) { const i = U.sel; if (U.tab === 'programm') { if (baustein(i)) AKT.bauWeg({ id: i }); else if (P.lp.c.some(c => c.id === i)) AKT.leitWeg({ id: i }); } else if (U.tab === 'schrank' && U.draht && P.cab.wires.some(w => w.id === i)) AKT.drahtWeg({ id: i }); else if (U.tab === 'schrank' && teil(i)) AKT.teilWeg({ id: i }); else if (U.tab === 'haus' && punkt(i)) AKT.loePunkt({ id: i }); else if (U.tab === 'haus' && geraet(i)) AKT.loeGeraet({ id: i }); }
});
el('fdatei').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 20e6) return sage('Die Datei ist zu groß.');
  try {
    const t = await f.text();
    if (dateiArt === 'xml' || /\.xml$/i.test(f.name)) { const r = tu(() => importXml(t)); gehe('gruppenadressen', ''); sage(`${r.neu} Adressen neu, ${r.alt} aktualisiert${r.weg ? `, ${r.weg} nicht lesbar` : ''}.`); }
    else ersetze(pruefeDatei(JSON.parse(t)), f.name + ' geöffnet.');
  } catch (x) { sage(x instanceof SyntaxError ? 'Diese Datei lässt sich nicht lesen.' : x.message); }
});
function ausHash() { const h = location.hash.slice(1), t = tabs().some(x => x[0] === h) ? h : 'haus'; if (t !== U.tab) window.scrollTo(0, 0); U.tab = t; zeichne(); const a = document.querySelector('#reiter [aria-current]'), n = el('reiter'); if (a) n.scrollLeft = a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2; }
addEventListener('hashchange', ausHash);

// ---------- Start ----------
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { P = pruefeDatei(s.p); geaendert = s.zeit || 0; } } catch { P = null; }
if (!P) beispiel();
// Älteres Beispielhaus einmalig auf die neuen Einbauorte und den österreichischen Schrank bringen
if (!P.ord) { const alt = JSON.stringify(P); if (P.name === 'Beispielhaus') { P.rooms.forEach(ordneRaum); if (P.land === 'AT') schrankNeu(); P.ord = 1; zurueck.push(alt); setTimeout(() => sage('Das Beispielhaus hat neue Einbauorte und einen österreichischen Zählerkasten. „Rückgängig“ zeigt den alten Stand.'), 800); } else P.ord = 1; }
simNeu(); U.floor = P.floors[0].id; if (!geaendert) U.sel = P.rooms[0]?.id || ''; S.person = P.rooms[0]?.id || '';
ausHash(); wolkeStart();
let letzte = performance.now(), bildT = 0;
function lauf(t) { const s = (t - letzte) / 1000; letzte = t; if (U.tab === 'simulation' || U.live && U.tab === 'programm' || H3.auf) { simLauf(s); if (t - bildT > 160) { bildT = t; anzeigen(); } } requestAnimationFrame(lauf); }
requestAnimationFrame(lauf);
