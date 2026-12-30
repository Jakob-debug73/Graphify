// Ablauf: Zustand der Oberfläche, Rückgängig, Speichern, Ereignisse.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = v => v.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' }), zahl = v => String(Math.round(v * 100) / 100).replace('.', ',');
const el = id => document.getElementById(id);
const TABS = [['haus', 'Haus', seiteHaus], ['geraete', 'Geräte', seiteGeraete], ['gruppenadressen', 'Gruppenadressen', seiteGa], ['schrank', 'Zählerschrank', seiteSchrank], ['simulation', 'Simulation', seiteSim], ['bauteilsuche', 'Bauteilsuche', seiteSuche], ['material', 'Material und Preise', seiteMaterial], ['ets', 'Prüfen und ETS', seiteEts]];
const U = { tab: 'haus', floor: 'f0', sel: '' };
let zurueck = [], vor = [], klickSperre = false, dateiArt = 'projekt';

// ---------- Zeichnen ----------
function zeichne() {
  ladeFronten();
  const fok = document.activeElement?.id, seite = document.querySelector('.seite'), oben = seite?.scrollTop || 0, sx = document.querySelector('.schrankwrap')?.scrollLeft || 0;
  simAbgleich(); const fehler = pruefe().filter(x => x.s === 'f').length;
  el('reiter').innerHTML = TABS.map(([k, n]) => `<a href="#${k}" ${k === U.tab ? 'aria-current="page"' : ''}>${n}${k === 'ets' && fehler ? `<b>${fehler}</b>` : ''}</a>`).join('');
  if (document.activeElement !== el('pname')) el('pname').value = P.name; el('land').value = P.land; el('undo').disabled = !zurueck.length; el('redo').disabled = !vor.length;
  el('main').innerHTML = TABS.find(t => t[0] === U.tab)[2](); if (U.tab === 'simulation') { simNr = -1; simAnzeige(); if (U.pop) popZiel() ? popAuf_() : popZu(); } else popZu();
  if (fok && el(fok) && fok !== 'main') el(fok).focus({ preventScroll: true });
  const s2 = document.querySelector('.seite'); if (s2) s2.scrollTop = oben; const sw = document.querySelector('.schrankwrap'); if (sw) sw.scrollLeft = sx;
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

// ---------- Aktionen ----------
const AKT = {
  undo: () => schritt_(zurueck, vor), redo: () => schritt_(vor, zurueck),
  speichern: () => speichere(dname() + '.knxplan.json', JSON.stringify(P, null, 1), 'application/json'),
  oeffnen: () => { dateiArt = 'projekt'; el('fdatei').click(); }, impXml: () => { dateiArt = 'xml'; el('fdatei').click(); },
  neu: () => ersetze(neuesProjekt('Neues Projekt', P.land), 'Leeres Projekt angelegt. „Rückgängig“ holt das vorige zurück.'),
  beispiel: () => { const alt = P, b = beispiel(); P = alt; ersetze(b, 'Beispielhaus geladen. „Rückgängig“ holt das vorige Projekt zurück.'); },
  expXml: () => speichere(dname() + '-Gruppenadressen.xml', exportXml(), 'application/xml'), expGeraete: () => speichere(dname() + '-Geraeteliste.csv', exportGeraete(), 'text/csv'), expMaterial: () => speichere(dname() + '-Stueckliste.csv', exportMaterial(), 'text/csv'),
  sel: d => { U.sel = d.id; zeichne(); }, geh: d => gehe(d.tab, d.id || ''),
  floor: d => { U.floor = d.id; U.sel = ''; zeichne(); }, floorNeu: () => tu(() => { const f = { id: nid('f'), name: P.floors.length === 1 ? 'Obergeschoss' : (P.floors.length + 1) + '. Geschoss' }; P.floors.push(f); U.floor = f.id; U.sel = ''; }),
  floorWeg: () => tu(() => { P.rooms.filter(r => r.floor === U.floor).forEach(r => loescheRaum(r.id)); P.floors = P.floors.filter(f => f.id !== U.floor); U.floor = P.floors[0].id; }),
  autoplan: () => { const r = tu(autoPlan); sage(r.geraete || r.gas ? `${mz(r.geraete, 'Gerät', 'Geräte')} und ${mz(r.gas, 'Gruppenadresse', 'Gruppenadressen')} ergänzt.` : 'Es war schon alles zugeordnet.'); },
  punktNeu: d => tu(() => { U.sel = neuerPunkt(hierRaum(), d.t).id; }), geraetNeu: d => tu(() => { U.sel = neuesGeraet(d.pn, hierRaum()).id; }),
  raumVorschlag: d => tu(() => { raumFehlt(raum(d.id)).forEach(([t, n]) => { for (let i = 0; i < n; i++) PUNKT[t] ? neuerPunkt(d.id, t) : neuesGeraet(stdGeraet(t), d.id); }); ordneRaum(raum(d.id)); }),
  ordnen: d => tu(() => ordneRaum(raum(d.id))),
  loePunkt: d => tu(() => { U.sel = punkt(d.id).room; loeschePunkt(d.id); }), loeRaum: d => tu(() => { loescheRaum(d.id); U.sel = ''; }), loeGeraet: d => tu(() => { U.sel = U.tab === 'haus' ? geraet(d.id).room || '' : ''; loescheGeraet(d.id); }),
  laden: d => { tu(() => lade(geraet(d.id))); sage('In das virtuelle Gerät geladen.'); }, alleLaden: () => { tu(() => P.devices.forEach(lade)); sage('Alle virtuellen Geräte sind geladen.'); },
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
  extraN: d => tu(() => { const m = P.extra.find(x => x.id === d.id); m.n += +d.d; if (m.n < 1) P.extra = P.extra.filter(x => x !== m); }), mehrTeile: () => { U.sn = (U.sn || 50) + 50; el('treffer').innerHTML = treffer(); },
  tempo: d => { S.tempo = +d.v; zeichne(); }, simStopp: () => { S.stopp = !S.stopp; zeichne(); }, simNeu: () => { const r = S.person; simNeu(); S.person = r; zeichne(); }, gehRaus: () => { S.person = ''; el('simraum').innerHTML = simRaum(); simAnzeige(); },
  fenster: d => { fenster(d.id); simAnzeige(); },
  monSende: () => { const g = adr(el('mga').value), v = Number(el('mwert').value); if (!g || !Number.isFinite(v)) return; U.mga = g.id; if (!sendeHand(g.a, v)) sage('Der Bus ist ohne Spannung.'); simAnzeige(); }
};
const hierRaum = () => raum(U.sel)?.id || (punkt(U.sel) || geraet(U.sel)).room;

// ---------- Eingaben ----------
const num = (v, a, b, alt) => v !== '' && Number.isFinite(+v) ? klemme(+v, a, b) : alt;
const EIN = {
  land: v => tu(() => { P.land = v; if (!P.cab.items.length) P.cab = leererSchrank(v); }), floorName: v => tu(() => { by(P.floors, U.floor).name = v.trim() || 'Geschoss'; }),
  raumNeu: v => v && tu(() => { const rs = P.rooms.filter(r => r.floor === U.floor), typ = RAUMTYP[v] ? v : ''; const x = Math.max(0, ...rs.map(r => r.x + r.w)), w = 4, h = 4; let ort = [0, 0];
    such: for (let y = 0; y < 40; y++) for (let q = 0; q + w <= Math.max(12, x); q += .5) if (!rs.some(r => q < r.x + r.w && r.x < q + w && y < r.y + r.h && r.y < y + h)) { ort = [q, y]; break such; }
    const n = P.rooms.filter(r => r.typ === typ && typ).length, r = { id: nid('r'), floor: U.floor, name: (typ || 'Raum') + (n ? ' ' + (n + 1) : ''), typ, x: ort[0], y: ort[1], w, h }; P.rooms.push(r); U.sel = r.id; }),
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
  cabRows: v => {
    if (P.cab.bau === 'AT') { const n = +v, dif = n - P.cab.nzr, ab = P.cab.nzr - 1; if (dif < 0 && P.cab.items.some(i => P.cab.fields[i.f].t === 'Z' && i.r < ab && i.r >= ab + dif)) { sage('Räume zuerst die unteren Nachzählerreihen frei.'); return zeichne(); } return tu(() => { P.cab.items.forEach(i => { if (P.cab.fields[i.f].t === 'Z' && i.r >= ab) i.r += dif; }); P.cab.nzr = n; P.cab.rows = n + 5; }); } const n = +v, alt = P.cab.rows, dif = n - alt; if (dif < 0 && P.cab.items.some(i => zone(i.f, i.r) !== 'nar' && i.r >= n)) { sage('Räume zuerst die unteren Reihen frei.'); return zeichne(); } tu(() => { P.cab.items.forEach(i => { if (zone(i.f, i.r) === 'nar') i.nar = 1; }); P.cab.rows = n; P.cab.items.forEach(i => { if (i.nar) { i.r += dif; delete i.nar; } }); }); },
  teil: (v, d) => tu(() => { P.cab.items.find(i => i.id === U.sel)[d.f] = v.trim(); }), teilLast: v => v && tu(() => { (punkt(v) || geraet(v)).ls = U.sel; }),
  sfilter: (v, d) => { U[d.k] = v; U.sn = 50; el('treffer').innerHTML = treffer(); },
  wahlRaum: v => { U.wo = v; zeichne(); }, instWahl: (v, d) => tu(() => { P.inst[d.k] = { n: P.inst[d.k]?.n ?? null, w: v }; }), instMenge: (v, d) => tu(() => { P.inst[d.k] = { w: P.inst[d.k]?.w || '', n: v === '' ? null : Math.max(0, +v) }; }),
  fiTyp: v => v && tu(() => P.cab.items.filter(i => i.k === 'fi').forEach(i => { i.amp = '40 A / 30 mA ' + v; })), lsArt: v => v && tu(() => P.cab.items.filter(i => i.k === 'ls').forEach(i => { i.amp = i.amp.replace(/^[BC](?=\d)/, v); })),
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
  const t = e.target.closest('[data-taste]'); if (t && e.detail === 0) { const [d, i] = t.dataset.taste.split(':'); taste(geraet(d), i); simAnzeige(); return; }
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; m.open = m.open && !b.closest('.menu'); AKT[b.dataset.act](b.dataset);
});
document.addEventListener('pointerdown', e => {
  if (U.tab === 'haus') planZiehen(e); if (U.tab === 'schrank') schrankZiehen(e); if (U.tab !== 'simulation' || e.button > 0) return;
  const t = e.target.closest('[data-taste]');
  if (t) { const [d, i] = t.dataset.taste.split(':'), g = geraet(d); let lang = false; const u = setTimeout(() => { lang = true; taste(g, i, true); simAnzeige(); }, 400); ziehe(e, () => { }, ab => { clearTimeout(u); if (lang) taste(g, i, true, true); else if (!ab) taste(g, i); if (U.tab === 'simulation') simAnzeige(); }); return; }
  if (e.target.closest('#simpop')) return;
  const s = e.target.closest('[data-teil]'); if (s) { const i = teil(s.dataset.teil); if (i?.dev) popAuf(i.dev); else { popZu(); schalteTeil(s.dataset.teil); } return; }
  if (e.pointerType === 'touch') return;             // Finger: erst beim Loslassen, damit Scrollen geht
  simTipp(e.target);
});
document.addEventListener('pointerup', e => { if (U.tab === 'simulation' && e.pointerType === 'touch' && !(e.target.isConnected && e.target.closest('#simpop'))) simTipp(document.elementFromPoint(e.clientX, e.clientY) || document.body); });
function simTipp(z) {
  if (z.closest('#simpop')) return; const b = z.closest('#stock [data-obj]'); if (b) return popAuf(b.dataset.obj);
  const r = z.closest('#stock [data-raum]')?.dataset.raum; if (r && r !== S.person) { S.person = r; el('simraum').innerHTML = simRaum(); simAnzeige(); }
}
function schalteTeil(id) { const i = teil(id); if (!i || FEST.includes(i.k)) return; S.aus.has(id) ? S.aus.delete(id) : S.aus.add(id); S.netz = null;
  const n = i.k === 'fi' ? P.cab.items.filter(x => x.fi === id && (x.k === 'ls' || x.k === 'ls3')).length : 0; if (!i.dev) sage(`${teilName(i)} ${S.aus.has(id) ? 'ausgeschaltet' : 'eingeschaltet'}${n && S.aus.has(id) ? `. ${mz(n, 'Stromkreis ist', 'Stromkreise sind')} ohne Strom` : ''}.`);
  if (U.tab !== 'simulation') return zeichne(); el('simschrank').innerHTML = schrankSvg(true, P.cab.wires.length > 0); simAnzeige(); }
document.addEventListener('change', e => { const d = e.target.dataset; if (e.target.id === 'pname') { const v = e.target.value.trim(); if (v) tu(() => { P.name = v; }); return; } if (d.in) EIN[d.in](e.target.value, d, e.target); });
document.addEventListener('input', e => {
  const d = e.target.dataset; if (d.liveIn) { U[d.liveIn] = e.target.value; clearTimeout(U.lt); U.lt = setTimeout(zeichne, 200); }
  if (d.suche != null) { U.sq = e.target.value; U.sn = 50; clearTimeout(U.lt); U.lt = setTimeout(() => { if (el('treffer')) el('treffer').innerHTML = treffer(); }, 120); }
  if (d.regler) { S[d.regler] = +e.target.value; simAnzeige(); } if (d.soll) { sollwert(geraet(d.soll), +e.target.value); simAnzeige(); }
});
document.addEventListener('keydown', e => {
  const feld = e.target.closest('input,select,textarea');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !feld) { e.preventDefault(); AKT[e.shiftKey ? 'redo' : 'undo'](); return; }
  const kl = e.target.closest?.('[data-kl]')?.dataset.kl; if (kl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (U.kl && U.kl !== kl) verbindeKlemmen(U.kl, kl); else { U.kl = kl; zeichne(); } return; }
  const s = e.target.closest?.('[data-teil]'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (U.tab === 'simulation') { const i = teil(s.dataset.teil); i?.dev ? popAuf(i.dev) : schalteTeil(s.dataset.teil); } else { U.sel = s.dataset.teil; zeichne(); } }
  if ((e.key === 'Delete' || e.key === 'Backspace') && !feld && U.sel) { const i = U.sel; if (U.tab === 'schrank' && U.draht && P.cab.wires.some(w => w.id === i)) AKT.drahtWeg({ id: i }); else if (U.tab === 'schrank' && teil(i)) AKT.teilWeg({ id: i }); else if (U.tab === 'haus' && punkt(i)) AKT.loePunkt({ id: i }); else if (U.tab === 'haus' && geraet(i)) AKT.loeGeraet({ id: i }); }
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
function ausHash() { const h = location.hash.slice(1), t = TABS.some(x => x[0] === h) ? h : 'haus'; if (t !== U.tab) window.scrollTo(0, 0); U.tab = t; zeichne(); const a = document.querySelector('#reiter [aria-current]'), n = el('reiter'); if (a) n.scrollLeft = a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2; }
addEventListener('hashchange', ausHash);

// ---------- Start ----------
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { P = pruefeDatei(s.p); geaendert = s.zeit || 0; } } catch { P = null; }
if (!P) beispiel();
// Älteres Beispielhaus einmalig auf die neuen Einbauorte und den österreichischen Schrank bringen
if (!P.ord) { const alt = JSON.stringify(P); if (P.name === 'Beispielhaus') { P.rooms.forEach(ordneRaum); if (P.land === 'AT') schrankNeu(); P.ord = 1; zurueck.push(alt); setTimeout(() => sage('Das Beispielhaus hat neue Einbauorte und einen österreichischen Zählerkasten. „Rückgängig“ zeigt den alten Stand.'), 800); } else P.ord = 1; }
simNeu(); U.floor = P.floors[0].id; if (!geaendert) U.sel = P.rooms[0]?.id || ''; S.person = P.rooms[0]?.id || '';
ausHash(); wolkeStart();
let letzte = performance.now(), bildT = 0;
function lauf(t) { const s = (t - letzte) / 1000; letzte = t; if (U.tab === 'simulation') { simLauf(s); if (t - bildT > 160) { bildT = t; simAnzeige(); } } requestAnimationFrame(lauf); }
requestAnimationFrame(lauf);
