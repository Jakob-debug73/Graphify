// Normale Bauteile ohne Smart Home: Werte, eigene Einträge, Filter. Die Preisliste steht in normdaten.js.
const WERTE = {
  c: ['Charakteristik', '', /\b([BCDKZ]) \d+ A/], a: ['Strom', 'A', /(\d+(?:,\d+)?) A\b/], ma: ['Fehlerstrom', 'mA', /(\d+) mA/], p: ['Pole', '', /(\d-polig(?:\+N)?)/], ft: ['FI-Typ', '', /Typ ([AFB])\b/], s: ['Schließer', '', /(\d) Schließer/], v: ['Spannung', 'V', /(\d+) V\b/],
  ad: ['Adern', '', /(\d+)x[\d,]+ mm²/], q: ['Querschnitt', 'mm²', /(?:\dx|bis )([\d,]+) mm²/], l: ['Länge', '', /(je Meter|Ring \d+ m)/], r: ['Reihen', '', /(\d)-reihig/], te: ['Plätze', 'TE', /(\d+) TE/], d: ['Rohrgröße', 'M', /\bM(\d+)/], f: ['Rahmen', 'fach', /(\d)-fach/], w: ['Leistung', 'W', /(\d+(?:,\d+)?) W\b/], ip: ['Schutzart', 'IP', /IP(\d\d)/], ti: ['Tiefe', '', /(flach|tief)/], le: ['Leiter', '', /(\d+) Leiter/]
};
// Art: [Werte, Suchwörter, Bild]
const NART = {
  'Leitungsschutzschalter': [['c', 'a', 'p'], 'sicherung automat ls mcb', 'hebel'], 'FI-Schutzschalter': [['a', 'ma', 'p', 'ft'], 'fi rcd fehlerstrom', 'hebel'], 'FI/LS-Schalter': [['c', 'a', 'ma'], 'fi ls rcbo kombi sicherung', 'hebel'], 'Brandschutzschalter': [['c', 'a', 'ma'], 'afdd', 'hebel'], 'Überspannungsschutz': [['v'], 'spd blitz ableiter', 'hebel'], 'Haupt- und Ausschalter': [['a', 'p'], 'trenner', 'hebel'], 'Schmelzsicherungen': [['a', 'p'], 'neozed schraubsicherung', 'hebel'],
  'Schütze': [['a', 's'], 'schütz relais', 'reg'], 'Stromstoßschalter': [['v', 'a', 's'], 'fernschalter relais', 'reg'], 'Zeitschaltuhren und Treppenlicht': [['v', 'a'], 'zeitschaltuhr timer', 'reg'], 'Klingeltrafos': [['v', 'a'], 'transformator', 'reg'], 'Phasenschienen und Zubehör': [['p', 'te'], 'kammschiene sammelschiene', 'klemme'], 'Klemmen': [['le', 'q'], 'wago dosenklemme', 'klemme'], 'Verteilerkästen': [['r', 'te'], 'sicherungskasten verteiler', 'kasten'],
  'Mantelleitung NYM': [['ad', 'q', 'l'], 'kabel installationskabel ym', 'kabel'], 'Erdkabel NYY': [['ad', 'q', 'l'], 'kabel', 'kabel'], 'Aderleitungen': [['q', 'l'], 'kabel draht litze', 'kabel'], 'Netzwerkkabel': [['l'], 'lan kabel datenkabel', 'kabel'], 'Installationsrohre': [['d', 'l'], 'leerrohr schlauch wellrohr', 'rohr'],
  'Schalter- und Gerätedosen': [['ti'], 'schalterdose unterputzdose', 'dose'], 'Abzweigdosen': [['ip'], 'verteilerdose', 'kasten'], 'Schalter und Taster': [[], 'lichtschalter', 'schalter'], 'Wippen und Abdeckungen': [[], 'schalter abdeckung', 'schalter'], 'Rahmen': [['f'], 'schalterrahmen', 'rahmen'], 'Steckdosen': [['a'], 'schuko dose', 'steckdose'], 'Dimmer und Regler': [['w'], 'thermostat', 'knopf'], 'Normale Lampen': [['w', 'ip'], 'leuchte licht led', 'lampe'], 'Stecker und Kupplungen': [['ip'], 'schuko', 'steckdose'], 'Anderes Bauteil': [['a', 'v', 'w', 'q'], '', 'kasten']
};
const wertText = (k, v) => !v ? '' : k === 'd' ? 'M' + v : k === 'ip' ? 'IP' + v : k === 'f' ? v + '-fach' : k === 'ft' ? 'Typ ' + v : ['le', 's', 'ad', 'r'].includes(k) ? `${v} ${WERTE[k][0]}` : v + (WERTE[k][1] ? ' ' + WERTE[k][1] : '');
function werteText(w) {
  const o = { ...w }, t = []; if (o.c && o.a) { t.push(`${o.c} ${o.a} A`); delete o.c; delete o.a; } if (o.ad && o.q) { t.push(`${o.ad}x${o.q} mm²`); delete o.ad; delete o.q; }
  for (const k of Object.keys(WERTE)) if (o[k]) t.push(wertText(k, o[k])); return t.join(', ');
}
// Welches Schrankbauteil dem Produkt entspricht. Nur was der Schrank zeichnen und schalten kann.
function schrankArt(typ, w) {
  if (typ === 'Leitungsschutzschalter' && w.c && w.a) return w.p === '1-polig' ? ['ls', w.c + w.a] : w.p === '3-polig' ? ['ls3', w.c + w.a] : null;
  if (typ === 'FI-Schutzschalter' && w.p === '4-polig' && w.a && w.ma) return ['fi', `${w.a} A / ${w.ma} mA${w.ft ? ' Typ ' + w.ft : ''}`];
  return typ === 'Überspannungsschutz' ? ['spd', ''] : null;
}
function normFertig(t) {
  const [k, amp] = schrankArt(t.typ, t.w) || [], w = t.w;
  Object.assign(t, { sys: 'beide', kat: 'normal', de: '', seite: '', plan: false }, k ? { k, amp } : {});
  t.s = `${t.n} ${t.h} ${t.nr} ${t.typ} ${NART[t.typ]?.[1] || ''} ${werteText(w)} ${w.c || ''}${w.a || ''} ${w.a || ''}a ${w.ma || ''}ma ${w.ad || ''}x${(w.q || '').replace(',', '.')}`.toLowerCase(); return t;
}
const netto = (b, ust) => Math.round(b / (1 + ust / 100) * 100) / 100;
let normCache = null;
function normListe() {
  const D = NORM_DATEN;
  return normCache = normCache || D.liste.map(([a, h, n, nr, b, q]) => { const typ = D.art[a], w = {}; for (const k of NART[typ][0]) { const m = WERTE[k][2].exec(n); if (m) w[k] = m[1]; } return normFertig({ id: `n ${D.her[h]} ${nr || n}`, n, h: D.her[h] === 'ohne Angabe' ? 'Hersteller nicht angegeben' : D.her[h], nr, typ, w, eur: netto(b, D.q[q][1]), url: D.q[q][0], norm: 1 }); });
}
const eigeneTeile = () => (P.eigen || []).map(e => normFertig({ id: e.id, n: e.n, h: e.h || 'Eigenes Bauteil', nr: e.nr, typ: e.typ, w: { ...e.w }, eur: e.eur, eig: 1, norm: 1 }));
let normIdx = null;
function normTeil(id) { if (!id) return null; normIdx = normIdx || new Map(normListe().map(t => [t.id, t])); return normIdx.get(id) || eigeneTeile().find(t => t.id === id) || null; }
// Gewähltes Produkt eines Schrankbauteils. Passt der Nennwert nicht mehr dazu, gilt wieder das allgemeine Bauteil.
function markenTeil(i) { const t = normTeil(i.pn); return t && t.k === i.k && t.amp === i.amp ? t : null; }
const normQuelle = id => { const t = normTeil(id); return !t || t.eig ? 'eigener Preis' : 'Händlerpreis ' + (/geizhals/.test(t.url) ? 'geizhals.at' : 'elektrikshop.de') + ', ' + NORM_STAND; };
const teilPreisId = id => P.preise[id] ?? normTeil(id)?.eur ?? null;
function markenWahl(i) {
  if (!['ls', 'ls3', 'fi', 'spd'].includes(i.k)) return ''; const da = markenTeil(i), soll = i.amp || (i.k === 'fi' ? '40 A / 30 mA' : '');
  const l = [...normListe(), ...eigeneTeile()].filter(t => t.k === i.k && (t.amp === soll || i.k === 'fi' && t.amp.startsWith(soll + ' Typ'))).sort((a, b) => (teilPreisId(a.id) ?? 1e9) - (teilPreisId(b.id) ?? 1e9));
  const gleich = da ? P.cab.items.filter(x => x !== i && x.k === i.k && x.pn !== i.pn && (x.amp || (x.k === 'fi' ? '40 A / 30 mA' : '')).split(' Typ')[0] === soll.split(' Typ')[0]) : [];
  return `<label>Hersteller und Produkt<select id="tm" data-in="teilMarke"><option value="">${l.length ? 'Ohne Hersteller' : 'Kein Produkt mit diesem Nennwert'}</option>${l.map(t => opt(t.id, `${t.h} ${t.nr}${t.k === 'fi' && t.w.ft ? ', Typ ' + t.w.ft : ''}${teilPreisId(t.id) != null ? ', ' + euro(teilPreisId(t.id)) : ''}`, da?.id)).join('')}</select></label>${gleich.length ? `<button data-act="markeAlle">Auch für ${mz(gleich.length, 'gleiches Bauteil', 'gleiche Bauteile')} nehmen</button>` : ''}`;
}
// Einfache Zeichnung statt Foto
function normBild(t, px = 72) {
  if (t.k) return `<span class="foto" style="width:${px}px;height:${px}px;display:grid;place-items:center;overflow:hidden">${bauteilMini(t.k)}</span>`;
  const st = 'fill="#fff" stroke="#5b6670" stroke-width="2"', B = {
    hebel: `<rect x="22" y="8" width="28" height="56" rx="3" ${st}/><rect x="29" y="28" width="14" height="16" rx="2" fill="#2f3a42"/><path d="M22 20h28M22 52h28" stroke="#5b6670"/>`, reg: `<rect x="18" y="8" width="36" height="56" rx="3" ${st}/><circle cx="36" cy="36" r="9" fill="#d9dedb" stroke="#5b6670" stroke-width="2"/><path d="M36 36v-7M18 20h36M18 52h36" stroke="#5b6670" stroke-width="2"/>`,
    kabel: `<path d="M8 36h30" stroke="#8b9490" stroke-width="18"/><path d="M38 30h24" stroke="#7a4a24" stroke-width="4"/><path d="M38 36h26" stroke="#2f7fd6" stroke-width="4"/><path d="M38 42h24" stroke="#4f9a3a" stroke-width="4"/>`, rohr: `<path d="M8 48c10-30 20 20 30-6s14-14 26-22" fill="none" stroke="#5b6670" stroke-width="13"/><path d="M8 48c10-30 20 20 30-6s14-14 26-22" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="3 2"/>`,
    dose: `<circle cx="36" cy="36" r="25" fill="#e0813a" stroke="#9b531d" stroke-width="2"/><circle cx="36" cy="36" r="18" fill="#c96d2a"/><circle cx="22" cy="36" r="2" fill="#fff"/><circle cx="50" cy="36" r="2" fill="#fff"/>`, kasten: `<rect x="12" y="12" width="48" height="48" rx="4" ${st}/><path d="M18 28h36M18 44h36" stroke="#5b6670" stroke-width="2"/>`,
    klemme: `<rect x="12" y="24" width="48" height="26" rx="3" ${st}/><path d="M24 24v26M36 24v26M48 24v26" stroke="#5b6670" stroke-width="2"/><path d="M14 24h44v-7H14z" fill="#e0813a"/>`, schalter: `<rect x="10" y="10" width="52" height="52" rx="5" ${st}/><rect x="18" y="18" width="36" height="36" rx="2" ${st}/><path d="M18 36h36" stroke="#b8c0bb"/>`, rahmen: `<rect x="10" y="10" width="52" height="52" rx="5" ${st}/><rect x="19" y="19" width="34" height="34" rx="2" fill="#eef0ee" stroke="#5b6670"/>`,
    steckdose: `<rect x="10" y="10" width="52" height="52" rx="5" ${st}/><circle cx="36" cy="36" r="18" ${st}/><circle cx="29" cy="36" r="2.5" fill="#2f3a42"/><circle cx="43" cy="36" r="2.5" fill="#2f3a42"/><path d="M36 19v5M36 48v5" stroke="#2f3a42" stroke-width="3"/>`, knopf: `<rect x="10" y="10" width="52" height="52" rx="5" ${st}/><circle cx="36" cy="36" r="13" ${st}/><path d="M36 36v-11" stroke="#2f3a42" stroke-width="3"/>`, lampe: `<path d="M36 8v12" stroke="#5b6670" stroke-width="2"/><path d="M18 42a18 18 0 0136 0z" ${st}/><circle cx="36" cy="45" r="7" fill="#f2c230"/>`
  }; return `<svg class="foto" width="${px}" height="${px}" viewBox="0 0 72 72" role="img" aria-label="${esc('Zeichnung ' + t.typ)}">${B[NART[t.typ]?.[2]] || B.kasten}</svg>`;
}
// Filter nach Werten für die gewählte Art
function wertFilter(da) {
  const f = U.st && NART[U.st]?.[0] || []; if (!U.st) return '<p class="leise">Wähle zuerst eine Art, dann kannst du nach Werten wie Strom, Polen oder Querschnitt suchen.</p>'; if (!f.length) return '';
  const nr = v => parseFloat(String(v).replace(',', '.')), wf = U.wf || {};
  return `<div class="reg" id="wertf" style="margin:0 0 8px">${f.map(k => { const w = [...new Set(da.map(t => t.w?.[k]).filter(Boolean))].sort((a, b) => nr(a) - nr(b) || String(a).localeCompare(b, 'de', { numeric: true })); return w.length ? `<label>${WERTE[k][0]}<select id="wf-${k}" data-in="wertf" data-k="${k}"><option value="">Alle</option>${w.map(v => opt(v, wertText(k, v), wf[k])).join('')}</select></label>` : ''; }).join('')}</div>`;
}
// Formular für eigene Bauteile
function eigenHtml() {
  const e = U.ef; if (!e) return '<div class="leiste"><button class="haupt" data-act="eigenNeu">Eigenes Bauteil eintragen</button></div>';
  const feld = (k, n, x = '') => `<label>${n}<input id="ef-${k}" data-in="ef" data-k="${k}" value="${esc(e[k] ?? '')}" ${x}></label>`, wahl = { c: ['B', 'C', 'D', 'K'], p: ['1-polig', '1-polig+N', '2-polig', '3-polig', '3-polig+N', '4-polig'], ft: ['A', 'F', 'B'], ti: ['flach', 'tief'] };
  return `<div class="feld" id="eigenform" style="margin-bottom:14px"><h3 style="margin-top:0">${e.id ? 'Bauteil ändern' : 'Eigenes Bauteil eintragen'}</h3><div class="reg"><label>Art<select id="ef-typ" data-in="ef" data-k="typ">${Object.keys(NART).sort((a, b) => a.localeCompare(b, 'de')).map(t => opt(t, t, e.typ)).join('')}</select></label>${feld('n', 'Bezeichnung', 'maxlength="120" placeholder="kann leer bleiben"')}${feld('h', 'Hersteller', 'list="herliste" maxlength="60" placeholder="zum Beispiel Schrack"')}${feld('nr', 'Artikelnummer', 'maxlength="60"')}
    ${(NART[e.typ]?.[0] || []).map(k => wahl[k] ? `<label>${WERTE[k][0]}<select id="ef-w-${k}" data-in="ef" data-k="${k}" data-w="1"><option value="">Keine Angabe</option>${wahl[k].map(v => opt(v, wertText(k, v), e.w[k])).join('')}</select></label>` : `<label>${WERTE[k][0]}${WERTE[k][1] ? ` (${WERTE[k][1]})` : ''}<input id="ef-w-${k}" data-in="ef" data-k="${k}" data-w="1" maxlength="20" ${k === 'l' ? '' : 'inputmode="decimal"'} value="${esc(e.w[k] || '')}"></label>`).join('')}
    ${feld('eur', 'Preis netto in €', 'type="number" min="0" step="0.01"')}</div><datalist id="herliste">${[...new Set(alleTeile().filter(t => t.kat === 'normal' && t.h[0] !== 'O').map(t => t.h))].sort().map(h => `<option value="${esc(h)}">`).join('')}</datalist>
    <div class="leiste" style="margin:12px 0 0"><button class="haupt" data-act="eigenSpeichern">Speichern</button><button data-act="eigenZu">Abbrechen</button>${e.id ? '<button class="weg" data-act="eigenWeg">Löschen</button>' : ''}</div></div>`;
}
const wertSauber = (typ, w) => Object.fromEntries((NART[typ]?.[0] || []).map(k => [k, String(w?.[k] ?? '').trim().replace(/^(\d+)\.(\d+)$/, '$1,$2').replace(k === 'd' ? /^M/i : k === 'ip' ? /^IP ?/i : /(?<=\d)\s*(mA|A|V|W|TE|mm²)$/, '').slice(0, 20)]).filter(x => x[1]));
const preisZahl = v => v === '' || v == null || !Number.isFinite(+v) || +v < 0 ? null : Math.round(+v * 100) / 100;
function eigenSauber(e) { const typ = Object.hasOwn(NART, e.typ) ? e.typ : 'Anderes Bauteil', w = wertSauber(typ, e.w), n = String(e.n || '').trim().slice(0, 120) || [typ, werteText(w)].filter(Boolean).join(' '); return { id: e.id, typ, n, h: String(e.h || '').trim().slice(0, 60), nr: String(e.nr || '').trim().slice(0, 60), w, eur: preisZahl(e.eur) }; }
