// FI und LS-Schalter: Marke und Werte einstellen, Preis dazu, eigene Einträge. Die Preisliste steht in normdaten.js.
const WERTE = { c: ['Charakteristik', '', /\b([BCDKZ]) \d+ A/], a: ['Strom', 'A', /(\d+(?:,\d+)?) A\b/], ma: ['Fehlerstrom', 'mA', /(\d+) mA/], p: ['Pole', '', /(\d-polig(?:\+N)?)/], ft: ['FI-Typ', '', /Typ ([AFB])\b/] };
const LS = 'Leitungsschutzschalter', FI = 'FI-Schutzschalter', FILS = 'FI/LS-Schalter';
// Art: [Werte, Suchwörter, kurzer Name, Startwerte]
const NART = { [FI]: [['a', 'ma', 'p', 'ft'], 'fi rcd fehlerstrom', 'FI-Schalter', { a: '40', ma: '30', p: '4-polig', ft: 'A' }], [LS]: [['c', 'a', 'p'], 'sicherung automat ls mcb', 'LS-Schalter', { c: 'B', a: '13', p: '1-polig' }], [FILS]: [['c', 'a', 'ma'], 'fi ls rcbo kombi sicherung', 'FI/LS kombiniert', { c: 'B', a: '16', ma: '30' }] };
const STDW = { c: ['B', 'C', 'K'], a: ['10', '13', '16', '20', '25', '32', '40'], ma: ['30'], p: ['1-polig', '1-polig+N', '2-polig', '3-polig', '3-polig+N'], ft: ['A', 'F', 'B'] };
const wertText = (k, v) => !v ? '' : k === 'ft' ? 'Typ ' + v : v + (WERTE[k][1] ? ' ' + WERTE[k][1] : '');
function werteText(w) { const o = { ...w }, t = []; if (o.c && o.a) { t.push(`${o.c} ${o.a} A`); delete o.c; delete o.a; } for (const k of Object.keys(WERTE)) if (o[k]) t.push(wertText(k, o[k])); return t.join(', '); }
// Welches Schrankbauteil dem Produkt entspricht. Nur was der Schrank zeichnen und schalten kann.
function schrankArt(typ, w) {
  if (typ === LS && w.c && w.a) { const k = Object.keys(LSPOLE).find(k => POLE[k] === w.p); return k ? [k, w.c + w.a] : null; }
  return typ === FI && w.p === '4-polig' && w.a && w.ma ? ['fi', `${w.a} A / ${w.ma} mA${w.ft ? ' Typ ' + w.ft : ''}`] : null;
}
function normFertig(t) {
  const [k, amp] = schrankArt(t.typ, t.w) || [], w = t.w;
  Object.assign(t, { sys: 'beide', kat: 'schutz', de: '', seite: '', plan: false }, k ? { k, amp } : {});
  t.s = `${t.n} ${t.h} ${t.nr} ${t.typ} ${NART[t.typ]?.[1] || ''} ${werteText(w)} ${w.c || ''}${w.a || ''} ${w.a || ''}a ${w.ma || ''}ma`.toLowerCase(); return t;
}
const netto = (b, ust) => Math.round(b / (1 + ust / 100) * 100) / 100;
let normCache = null;
function normListe() {
  const D = NORM_DATEN;
  return normCache = normCache || D.liste.map(([a, h, n, nr, b, q]) => { const typ = D.art[a], w = {}; for (const k of NART[typ][0]) { const m = WERTE[k][2].exec(n); if (m) w[k] = m[1]; } return normFertig({ id: `n ${D.her[h]} ${nr || n}`, n, h: D.her[h], nr, typ, w, eur: netto(b, D.q[q][1]), url: D.q[q][0], norm: 1 }); });
}
const eigeneTeile = () => (P.eigen || []).map(e => normFertig({ id: e.id, n: e.n, h: e.h || 'Eigenes Bauteil', nr: e.nr, typ: e.typ, w: { ...e.w }, eur: e.eur, eig: 1, norm: 1 }));
const schutzTeile = typ => [...normListe(), ...eigeneTeile()].filter(t => t.typ === typ);
let normIdx = null;
function normTeil(id) { if (!id) return null; normIdx = normIdx || new Map(normListe().map(t => [t.id, t])); return normIdx.get(id) || eigeneTeile().find(t => t.id === id) || null; }
// Gewähltes Produkt eines Schrankbauteils. Passt der Nennwert nicht mehr dazu, gilt wieder das allgemeine Bauteil.
function markenTeil(i) { const t = normTeil(i.pn); return t && t.k === i.k && t.amp === i.amp ? t : null; }
const normQuelle = id => { const t = normTeil(id); return !t || t.eig ? 'eigener Preis' : /hager\.com/.test(t.url) ? 'Listenpreis hager.com, ' + NORM_STAND : 'Händlerpreis ' + (/geizhals/.test(t.url) ? 'geizhals.at' : /rs-online/.test(t.url) ? 'rs-online.com' : /wandelt/.test(t.url) ? 'elektro-wandelt.de' : /buerklin/.test(t.url) ? 'buerklin.com' : /elektromax/.test(t.url) ? 'elektromax24.de' : 'elektrikshop.de') + ', ' + NORM_STAND; };
const teilPreisId = id => P.preise[id] ?? normTeil(id)?.eur ?? null;
const nachPreis = (a, b) => (teilPreisId(a.id) ?? 1e9) - (teilPreisId(b.id) ?? 1e9);
const marken = typ => [...new Set((typ ? schutzTeile(typ) : [...normListe(), ...eigeneTeile()]).map(t => t.h))].sort((a, b) => a.localeCompare(b, 'de'));
const passend = (typ, w, h) => schutzTeile(typ).filter(t => (!h || t.h === h) && NART[typ][0].every(k => (t.w[k] || '') === (w[k] || ''))).sort(nachPreis);
function wertWahl(typ, w, h, inp, fest = []) {
  const alle = schutzTeile(typ), z = v => parseFloat(v) || 0;
  return NART[typ][0].filter(k => !fest.includes(k)).map(k => {
    const l = [...new Set([...STDW[k], ...alle.map(t => t.w[k]).filter(Boolean), w[k]].filter(Boolean))].sort((a, b) => k === 'ft' ? STDW.ft.indexOf(a) - STDW.ft.indexOf(b) : z(a) - z(b) || a.localeCompare(b));
    return `<label>${WERTE[k][0]}<select id="${inp}-${k}" data-in="${inp}" data-k="${k}">${l.map(v => opt(v, wertText(k, v) + (h && !passend(typ, { ...w, [k]: v }, h).length ? ' (kein Preis)' : ''), w[k])).join('')}</select></label>`;
  }).join('');
}

// ---------- Schrankbauteil einstellen ----------
const SCHRANKTYP = { ls: LS, lsn: LS, ls2: LS, ls3: LS, ls3n: LS, fi: FI }, POLE = { ls: '1-polig', lsn: '1-polig+N', ls2: '2-polig', ls3: '3-polig', ls3n: '3-polig+N', fi: '4-polig' };
function ampWerte(i) {
  if (i.k === 'fi') { const s = i.amp || '40 A / 30 mA'; return { a: /(\d+) A/.exec(s)?.[1] || '40', ma: /(\d+) mA/.exec(s)?.[1] || '30', p: POLE.fi, ft: /Typ ([AFB])/.exec(s)?.[1] || 'A' }; }
  const m = /^([A-Z]) ?(\d+)/.exec(i.amp || '') || [0, 'B', '16']; return { c: m[1], a: m[2], p: POLE[i.k] };
}
// Marke und Werte setzen und das günstigste passende Produkt suchen. Ohne Treffer bleibt die Marke, der Preis ist offen.
function stelleTeil(i, { her = i.her, w = {}, pn } = {}) {
  const neu = { ...ampWerte(i), ...w, p: POLE[i.k] }; i.amp = schrankArt(SCHRANKTYP[i.k], neu)[1]; if (her) i.her = her; else delete i.her;
  const l = her ? passend(SCHRANKTYP[i.k], neu, her) : [], t = l.find(t => t.id === (pn ?? i.pn)) || l[0]; if (t) i.pn = t.id; else delete i.pn;
}
const KEINPLATZ = 'Dafür ist im Schrank kein Platz frei. Es bleibt alles, wie es war.';
// Änderung ausführen. Werden LS-Schalter breiter und passen nicht mehr, rücken alle LS der Reihe nach neu ein. Geht das nicht, bleibt alles beim Alten.
function mitPlatz(f) {
  const vor = JSON.stringify(P.cab); f(); if (P.cab.items.filter(istLs).every(i => passt(i, i.f, i.r, i.x))) return true;
  const l = stromkreise(), folge = P.cab.items; P.cab.items = P.cab.items.filter(i => !istLs(i));
  for (const i of l) { let p = freierPlatz(i); if (!p && P.cab.fields.length < 6) { P.cab.fields.push({ t: 'V' }); p = freierPlatz(i); } if (!p) { P.cab = JSON.parse(vor); return false; } Object.assign(i, p); P.cab.items.push(i); }
  P.cab.items = folge; return true;   // Reihenfolge behalten, danach richtet sich die Verteilung auf L1 bis L3
}
function stelleGewaehltes(w) { const id = U.sel; let ok; tu(() => { ok = mitPlatz(() => stelleTeil(P.cab.items.find(i => i.id === id), w)); }); if (!ok) sage(KEINPLATZ); }
// Neutralleiter mitschalten oder nicht: Bauteil tauschen, Beschriftung, Verbraucher und Leitungen behalten
// art: 'ohne', 'mit' (+N) oder 'zwei' (2-polig, nur bei Stromkreisen mit einem Außenleiter)
const nArt = i => i.k === 'ls2' ? 'zwei' : mitN(i) ? 'mit' : 'ohne', nKind = (i, art) => LSPOLE[i.k] === 3 ? art === 'ohne' ? 'ls3' : art === 'mit' ? 'ls3n' : i.k : { ohne: 'ls', mit: 'lsn', zwei: 'ls2' }[art];
function stelleN(l, art) {
  const ids = l.filter(i => nKind(i, art) !== i.k).map(i => i.id), her = () => P.cab.items.filter(i => ids.includes(i.id));
  const ok = mitPlatz(() => her().forEach(i => { i.k = nKind(i, art); stelleTeil(i); })); if (ok) nDraehte(her()); return ok;
}
function schrankEinstellen(i) {
  const typ = SCHRANKTYP[i.k], w = ampWerte(i), h = i.her || '', t = markenTeil(i), l = h ? passend(typ, w, h) : [], e = t ? teilPreisId(t.id) : null, key = t ? t.id : genKey(i), eur = t ? e : P.preise[key] ?? null, rest = P.cab.items.filter(x => SCHRANKTYP[x.k] && x.her !== h).length;
  return `${t && Object.hasOwn(NORM_BILD, t.nr) ? normBild(t, 130) : ''}<div class="zwei"><label style="grid-column:1/-1">Marke<select id="tm" data-in="teilMarke"><option value="">Keine Marke</option>${marken(typ).map(m => opt(m, m, h)).join('')}</select></label>${wertWahl(typ, w, h, 'teilWert', ['p'])}${istLs(i) ? `<label style="grid-column:1/-1">Neutralleiter<select id="tn" data-in="teilN">${opt('ohne', 'Wird nicht geschaltet', nArt(i))}${opt('mit', 'Schaltet mit (+N)', nArt(i))}${LSPOLE[i.k] === 1 ? opt('zwei', 'Schaltet mit, 2-polig', nArt(i)) : ''}</select></label>` : ''}</div>
    ${l.length > 1 ? `<label>Ausführung<select id="tp" data-in="teilProdukt">${l.map(x => opt(x.id, `${x.nr}, ${teilPreisId(x.id) == null ? 'ohne Preis' : euro(teilPreisId(x.id))}`, t?.id)).join('')}</select></label>` : ''}
    <div id="teilpreis"><b style="font-size:22px;font-weight:600">${eur == null ? 'Preis offen' : euro(eur)}</b> <span class="leise">netto${t ? ', ' + esc([t.h, t.nr].filter(Boolean).join(' ')) : ''}</span>${h && !t ? `<p class="leise" style="margin:4px 0 0">Für diese Werte gibt es von ${esc(h)} keinen Preis in der Liste.</p>` : ''}</div>
    <label>Eigener Preis netto in €<input id="te" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(key)}" value="${P.preise[key] ?? ''}" placeholder="${eur == null ? 'eintragen' : zahl(eur)}"></label>
    ${h && rest ? `<button data-act="markeAlle">${esc(h)} für alle FI und LS nehmen</button>` : ''}`;
}
const genKey = i => { const s = i.k + (i.amp ? ' ' + i.amp : ''); return i.her && SCHRANKTYP[i.k] ? `${s} ${i.her}` : s; };

// ---------- Eigener Abschnitt unter Material ----------
const szStand = () => U.sz = U.sz || { typ: FI, h: 'Eaton', w: Object.fromEntries(Object.entries(NART).map(([k, v]) => [k, { ...v[3] }])), id: '', n: 1 };
function szTeil() { const s = szStand(), l = passend(s.typ, s.w[s.typ], s.h); return l.find(t => t.id === s.id) || l[0] || null; }
function seiteSchutz() {
  const s = szStand(), w = s.w[s.typ], t = szTeil(), e = t && teilPreisId(t.id), alle = passend(s.typ, w), u = UST[P.land], m = t && P.extra.find(x => x.id === t.id);
  return `<div class="leiste" role="group" aria-label="Bauteil">${Object.entries(NART).map(([k, v]) => `<button data-act="szTyp" data-k="${k}" aria-pressed="${k === s.typ}">${v[2]}</button>`).join('')}</div>
    <div class="reg"><label>Marke<select id="sz-h" data-in="szMarke"><option value="">Alle Marken</option>${marken(s.typ).map(h => opt(h, h, s.h)).join('')}</select></label>${wertWahl(s.typ, w, s.h, 'szWert')}</div>
    <div class="feld" id="szpreis" style="margin:12px 0;display:flex;gap:16px;align-items:center;flex-wrap:wrap">${t ? `${normBild(t, 150)}${hatMarke(t) ? `<span class="front" title="So sieht es im Schrank aus">${schutzSvg(t, 130)}</span>` : ''}<div style="flex:1 1 200px"><b style="font-weight:600">${esc(t.n)}</b> ${infoKnopf('t|' + t.id)}<br><span class="leise">${esc([t.h, t.nr].filter(Boolean).join(', '))}</span><div class="gross">${e == null ? 'Preis offen' : euro(e)}</div><span class="leise">${e == null ? '' : `netto, ${euro(e * (1 + u / 100))} mit ${u} % USt.${P.preise[t.id] != null || t.eig ? ' Dein Preis.' : ` ${normQuelle(t.id)}.`}`}</span>${t.url ? ` <a href="${esc(t.url)}">Preisquelle ansehen</a>` : ''}</div>
      <div class="stapel"><label>Eigener Preis netto in €<input id="sz-e" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(t.id)}" value="${P.preise[t.id] ?? ''}" placeholder="${e == null ? 'eintragen' : zahl(e)}"></label><label>Stück<input id="sz-n" type="number" min="1" max="50" step="1" data-in="szStk" value="${s.n}"></label><button class="haupt" data-act="szRein">${t.k ? 'In den Schrank' : 'Auf Stückliste'}</button>${t.k ? '' : `<span class="leise">${m ? `Auf Liste: ${m.n}. ` : ''}Der Schrank zeichnet nur 4-polige FI und LS mit 1, 2 oder 3 Polen, auch mit +N.</span>`}${t.eig ? `<button data-act="eigenVon" data-id="${t.id}">Bearbeiten</button>` : ''}</div>`
      : `<div><b style="font-weight:600">${s.h ? `Von ${esc(s.h)} steht diese Ausführung nicht in der Preisliste.` : 'Diese Ausführung steht nicht in der Preisliste.'}</b><p style="margin:4px 0 10px">${alle.length ? 'Unten siehst du andere Marken mit denselben Werten. ' : ''}Du kannst sie mit deinem Preis eintragen.</p><button class="haupt" data-act="eigenNeu">Mit eigenem Preis eintragen</button></div>`}</div>
    ${U.ef ? eigenHtml() : ''}
    ${alle.length ? `<h3>Dieselben Werte bei allen Marken</h3><div class="scroll"><table id="szliste"><thead><tr><th>Marke</th><th class="z">Preis netto</th><th></th></tr></thead><tbody>${alle.map(x => `<tr class="${x === t || x.id === t?.id ? 'an' : ''}"><td><div style="display:flex;gap:10px;align-items:center">${normBild(x, 56)}<div data-info="${esc('t|' + x.id)}">${esc(x.h)}<br><span class="leise">${esc(x.nr)}</span></div></div></td><td class="z">${teilPreisId(x.id) == null ? 'offen' : euro(teilPreisId(x.id))}</td><td class="z"><button data-act="szNimm" data-id="${esc(x.id)}" aria-pressed="${x.id === t?.id}">${x.id === t?.id ? 'Gewählt' : 'Wählen'}</button></td></tr>`).join('')}</tbody></table></div>` : ''}
    ${U.ef || !t ? '' : '<button data-act="eigenNeu" style="margin-top:12px">Andere Marke oder Werte eintragen</button>'}
    ${NORM_DATEN.liste.length ? `<p class="leise" style="margin-top:14px">Händlerpreise von <a href="https://www.elektrikshop.de/">elektrikshop.de</a> und <a href="https://geizhals.at/?cat=eislslt">geizhals.at</a>, einzelne von rs-online.com, elektro-wandelt.de, elektromax24.de, buerklin.com und Listenpreise von hager.com, Stand ${NORM_STAND}, ohne USt. gerechnet. Fotos von elektrikshop.de zeigen die Baureihe, der Aufdruck kann abweichen. Welche Ausführung zulässig ist, legt die Elektrofachkraft fest.</p>` : ''}`;
}
// Zeichnung statt Foto, der Schrank zeichnet dasselbe Bauteil
function normBild(t, px = 72) {
  if (Object.hasOwn(NORM_BILD, t.nr) && hatMarke(t)) { const i = NORM_BILD[t.nr]; return `<span class="foto" role="img" aria-label="${esc(`Foto ${t.h} ${t.nr}`)}" style="width:${px}px;height:${px}px;background-image:url(bilder/s.jpg);background-size:${11 * px}px ${10 * px}px;background-position:${-(i % 11) * px}px ${-Math.floor(i / 11) * px}px"></span>`; }
  if (hatMarke(t)) return `<span class="foto" style="width:${px}px;height:${px}px;display:grid;place-items:center;overflow:hidden">${schutzSvg(t, Math.min(px * .86, px * .86 * TH / Math.max(TH, schutzTe(t) * TE)))}</span>`;
  if (t.k) return `<span class="foto" style="width:${px}px;height:${px}px;display:grid;place-items:center;overflow:hidden">${bauteilMini(t.k)}</span>`;
  return `<svg class="foto" width="${px}" height="${px}" viewBox="0 0 72 72" role="img" aria-label="${esc('Zeichnung ' + t.typ)}"><rect x="22" y="8" width="28" height="56" rx="3" fill="#fff" stroke="#5b6670" stroke-width="2"/><rect x="29" y="28" width="14" height="16" rx="2" fill="#2f3a42"/><path d="M22 20h28M22 52h28" stroke="#5b6670"/></svg>`;
}
// Formular für eigene Bauteile
function eigenHtml() {
  const e = U.ef, feld = (k, n, x = '') => `<label>${n}<input id="ef-${k}" data-in="ef" data-k="${k}" value="${esc(e[k] ?? '')}" ${x}></label>`, wahl = { c: ['B', 'C', 'D', 'K'], p: ['1-polig', '1-polig+N', '2-polig', '3-polig', '3-polig+N', '4-polig'], ft: ['A', 'F', 'B'] };
  return `<div class="feld" id="eigenform" style="margin-bottom:14px"><h3 style="margin-top:0">${e.id ? 'Bauteil ändern' : 'Eigenes Bauteil eintragen'}</h3><div class="reg"><label>Bauteil<select id="ef-typ" data-in="ef" data-k="typ">${Object.entries(NART).map(([k, v]) => opt(k, v[2], e.typ)).join('')}</select></label>${feld('h', 'Marke', 'list="herliste" maxlength="60" placeholder="zum Beispiel Schrack"')}${feld('nr', 'Artikelnummer', 'maxlength="60" placeholder="kann leer bleiben"')}
    ${NART[e.typ][0].map(k => wahl[k] ? `<label>${WERTE[k][0]}<select id="ef-w-${k}" data-in="ef" data-k="${k}" data-w="1">${wahl[k].map(v => opt(v, wertText(k, v), e.w[k])).join('')}</select></label>` : `<label>${WERTE[k][0]} (${WERTE[k][1]})<input id="ef-w-${k}" data-in="ef" data-k="${k}" data-w="1" maxlength="8" inputmode="decimal" value="${esc(e.w[k] || '')}"></label>`).join('')}
    ${feld('eur', 'Preis netto in €', 'type="number" min="0" step="0.01"')}</div><datalist id="herliste">${marken().map(h => `<option value="${esc(h)}">`).join('')}</datalist>
    <div class="leiste" style="margin:12px 0 0"><button class="haupt" data-act="eigenSpeichern">Speichern</button><button data-act="eigenZu">Abbrechen</button>${e.id ? '<button class="weg" data-act="eigenWeg">Löschen</button>' : ''}</div></div>`;
}
const wertSauber = (typ, w) => Object.fromEntries(NART[typ][0].map(k => [k, String(w?.[k] ?? '').trim().replace(/^(\d+)\.(\d+)/, '$1,$2').replace(/(?<=\d)\s*(mA|A)$/, '').slice(0, 20)]).filter(x => x[1]));
const preisZahl = v => v === '' || v == null || !Number.isFinite(+v) || +v < 0 ? null : Math.round(+v * 100) / 100;
function eigenSauber(e) { const w = wertSauber(e.typ, e.w); return { id: e.id, typ: e.typ, n: `${NART[e.typ][2].replace(' kombiniert', '')} ${werteText(w)}`, h: String(e.h || '').trim().slice(0, 60), nr: String(e.nr || '').trim().slice(0, 60), w, eur: preisZahl(e.eur) }; }
