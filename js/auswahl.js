// Material auswählen: Baureihen und Farben je Gerätegruppe mit Foto und Preis, dazu Installationsmaterial. Auch die Produktfotos.
function foto(nr, px = 64, idx = 0, name = '') {
  const lx = nr && BILD_LOX[nr], m = lx || nr && BILD_MDT[nr], n = m ? 8 : 10, i = (m || idx) - 1;
  if (i < 0) return `<span class="foto leer" style="width:${px}px;height:${px}px">Kein Foto</span>`;
  const j = i % (n * n);
  return `<span class="foto" role="img" aria-label="${esc('Foto ' + (name || nr || ''))}" ${m && (BILD_AEHNLICH.has(nr) || BILD_LOX_AEHNLICH.has(nr)) ? 'title="Foto zeigt eine ähnliche Ausführung"' : ''} style="width:${px}px;height:${px}px;background-image:url(bilder/${lx ? 'l' : m ? 'm' : 'k'}${Math.floor(i / (n * n))}.jpg);background-size:${n * px}px;background-position:-${j % n * px}px -${Math.floor(j / n) * px}px"></span>`;
}

// ---------- KNX-Geräte ----------
const RAUMART = ['taster', 'rtr', 'pir'], EINZELN = ['psu', 'ip'], WAHLGRUPPE = ['taster', 'rtr', 'pir', 'sw', 'dim', 'jal', 'heiz', 'bin', 'psu', 'ip'];
const STD = { ...RAUMGERAET, psu: 'STC-0640.02S', ip: 'SCN-IP000.03' };
function stdGeraet(t) {
  const std = istLox() ? LOXSTD : STD, w = P.serie[t]; if (!w) return std[t]; if (EINZELN.includes(t)) return PROD[w]?.t === t ? w : std[t];
  const [s, f] = w.split('|'), l = prodListe().filter(([, p]) => p.t === t && p.serie === s && (!f || p.farbe === f)); return (l.find(([, p]) => p.ch === 4) || l[0] || [std[t]])[0];
}
// Ersatz für ein Raumgerät in einer anderen Baureihe: gleiche Tastenzahl, sonst die nächstgrößere, die für die belegten Tasten reicht
function ersatz(d, serie, farbe) {
  const p = prod(d), min = Math.max(0, ...Object.keys(d.keys).filter(i => d.keys[i].f !== '-').map(Number)), l = prodListe().filter(([, q]) => q.t === p.t && q.serie === serie && q.farbe === farbe && q.ch >= min).sort((a, b) => a[1].ch - b[1].ch);
  return (l.find(([, q]) => q.ch === p.ch) || l.find(([, q]) => q.ch > p.ch) || l.at(-1) || [null])[0];
}
const wahlGeraete = t => P.devices.filter(d => prod(d).t === t && !prod(d).ms && (!RAUMART.includes(t) || !U.wo || d.room === U.wo));
function angebote(t) {
  const alle = prodListe().filter(([, p]) => p.t === t), da = wahlGeraete(t), jetzt = da.reduce((s, d) => s + preis(d.prod), 0);
  if (EINZELN.includes(t)) return alle.map(([pn, p]) => ({ s: pn, name: p.n, text: p.serie || '', pn, eur: preis(pn), an: da.length > 0 && da.every(d => d.prod === pn), jetzt }));
  const reihen = [...new Set(alle.map(([, p]) => p.serie))];
  if (RAUMART.includes(t)) return reihen.map(s => {
    const farben = [...new Set(alle.filter(([, p]) => p.serie === s).map(([, p]) => p.farbe))], akt = da.length && da.every(d => prod(d).serie === s) ? prod(da[0]).farbe : '', f = farben.includes(U.wf?.[t + s]) ? U.wf[t + s] : akt || farben[0];
    const neu = da.map(d => ersatz(d, s, f)), bei = alle.filter(([, p]) => p.serie === s && p.farbe === f), pn = neu.find(Boolean) || (bei.find(([, p]) => p.ch === 4) || bei[0])[0];
    return { s, name: s, farben, f, pn, passt: neu.every(Boolean), eur: neu.reduce((a, n) => a + (n ? preis(n) : 0), 0), ab: Math.min(...bei.map(([n]) => preis(n))), an: da.length > 0 && da.every((d, i) => d.prod === neu[i]), jetzt };
  });
  const n = bedarf(t);
  return reihen.map(s => { const b = guenstigste(t, n, s), z = {}; b.l.forEach(p => z[p] = (z[p] || 0) + 1); return { s, name: s, pn: b.l[0] || alle.find(([, p]) => p.serie === s)[0], text: Object.entries(z).map(([p, k]) => `${k} × ${PROD[p].ch}-fach`).join(', '), eur: b.eur, ab: Math.min(...alle.filter(([, p]) => p.serie === s).map(([q]) => preis(q))), an: da.length > 0 && da.map(d => d.prod).sort().join() === [...b.l].sort().join(), jetzt }; });
}
function waehle(t, s, f) {
  const da = wahlGeraete(t), geladen = P.devices.every(d => ladeStatus(d).ok);
  if (!U.wo || !RAUMART.includes(t)) P.serie[t] = f ? s + '|' + f : s;
  const tausch = (d, pn) => { if (!pn || d.prod === pn) return; const alt = prod(d), ort = einbauort(d), n = PROD[pn]; d.name = d.name.replace(alt.n, n.n); d.prod = pn; if (n.t === 'taster') { for (const i of Object.keys(d.keys)) if (+i > n.ch) delete d.keys[i]; for (let i = 1; i <= n.ch; i++) d.keys[i] = d.keys[i] || { f: '-', p: '' }; } if (d.room && einbauort(d) !== ort) platz(d); };
  if (RAUMART.includes(t)) da.forEach(d => tausch(d, ersatz(d, s, f)));
  else if (EINZELN.includes(t)) da.forEach(d => { tausch(d, s); const i = P.cab.items.find(i => i.dev === d.id); if (i && !passt(i, i.f, i.r, i.x)) P.cab.items = P.cab.items.filter(x => x !== i); });
  else if (P.points.some(p => PUNKT[p.t].akt === t)) umbauen(t);
  if (!RAUMART.includes(t) && P.cab.items.length) { autoSchrank(); if (P.cab.echt) autoVerdrahte(); }
  if (geladen) ladeAlles();
}
function wahlHtml() {
  const t = prodListe().some(([, p]) => p.t === U.wg) ? U.wg : 'taster', raumart = RAUMART.includes(t), da = wahlGeraete(t), l = angebote(t).sort((a, b) => b.an - a.an || (a.eur || a.ab) - (b.eur || b.ab)), n = raumart || EINZELN.includes(t) ? da.length : bedarf(t);
  return `<div class="feld"><h2>Material auswählen</h2><div class="leiste">${WAHLGRUPPE.filter(k => prodListe().some(([, p]) => p.t === k)).map(k => `<button data-act="wahlGruppe" data-t="${k}" aria-pressed="${k === t}">${TYPNAME[k]}</button>`).join('')}</div>
    ${raumart ? `<label style="max-width:320px;margin-bottom:10px">Gilt für<select id="wo" data-in="wahlRaum"><option value="">Das ganze Haus</option>${P.rooms.map(r => opt(r.id, r.name, U.wo)).join('')}</select></label>` : ''}
    <p class="leise">${raumart ? `${mz(n, 'Gerät', 'Geräte')} ${U.wo ? 'in diesem Raum' : 'im Haus'}. Die Auswahl tauscht sie und gilt auch für neue.` : EINZELN.includes(t) ? 'Die Auswahl tauscht das eingeplante Gerät.' : `Dein Haus braucht ${mz(n, 'Kanal', 'Kanäle')}${istLox() && msKanaele(t) ? ' zusätzlich zu denen am Miniserver' : ''}. Die App stellt je Ausführung die günstigste Kombination zusammen und baut sie in den Schrank ein.`}</p>
    <div class="karten">${l.map(x => { const dif = amt(x.eur * (EINZELN.includes(t) ? Math.max(1, da.length) : 1) - x.jetzt); return `<div class="karte ${x.an ? 'an' : ''}">${foto(x.pn, 120, 0, x.name)}<b>${esc(x.name)}</b>${x.text ? `<span class="leise">${esc(x.text)}</span>` : ''}
      ${x.farben?.length > 1 ? `<div class="farben">${x.farben.map(f => `<button data-act="wahlFarbe" data-k="${esc(t + x.s)}" data-f="${esc(f)}" aria-pressed="${f === x.f}" title="${esc(f)}" aria-label="${esc(x.name + ', ' + f)}"><i class="${/schwarz|Anthrazit/i.test(f) ? 'sw' : /Gold/.test(f) ? 'go' : /glänz/.test(f) ? 'gl' : ''}"></i></button>`).join('')}<span class="leise">${esc(x.f)}</span></div>` : x.f ? `<span class="leise">${esc(x.f)}</span>` : ''}
      <span class="preis">${n && x.eur ? euro(x.eur) : 'ab ' + euro(x.ab ?? x.eur)}</span><span class="leise">${x.an ? 'Eingeplant' : !n ? 'Noch nicht gebraucht' : x.passt === false ? 'Zu wenige Tasten für manche Räume' : dif > 0 ? euro(dif) + ' mehr als jetzt' : dif < 0 ? euro(-dif) + ' weniger als jetzt' : 'Gleicher Preis wie jetzt'}</span>
      <button class="${x.an ? '' : 'haupt'}" data-act="waehle" data-t="${t}" data-s="${esc(x.s)}" data-f="${esc(x.f || '')}" ${x.an ? 'disabled' : ''}>${x.an ? 'Gewählt' : 'Auswählen'}</button></div>`; }).join('')}</div></div>`;
}

// ---------- Installationsmaterial ----------
const zaehle = f => P.points.filter(f).length, anWaenden = () => P.devices.filter(d => d.room && einbauort(d) === 'wand');
// Steckdosen und Rahmen: Programm wählt Artikel und Preis. art 0 = Steckdose, 1 bis 5 = Rahmen
const steckName = d => `${d[0]} ${d[1]}`;
function steckWahl(art) { const p = {}; for (const d of STECK_DATEN) { const [nr, b] = art ? d[5][art - 1] : [d[3], d[4]]; p[steckName(d)] = [`s ${d[0]} ${nr}`, netto(b, 19), d[2]]; } return { o: ['Ohne Marke', ...Object.keys(p)], p, steck: 1 }; }
function steckHtml() {
  const l = instListe().filter(x => x.steck), s = l[0], r = l.slice(1), u = UST[P.land], sum = l.reduce((a, x) => a + x.menge * (x.eur || 0), 0), offen = l.filter(x => x.menge && x.eur == null).length;
  const zeile = x => `<tr><td><b style="font-weight:600">${x === s ? 'Einzelsteckdose' : x.n.split(' für')[0]}</b> ${infoKnopf('st|' + (x === s ? 'steck' : 'rahmen'))}<br><span class="leise">${x.pn.startsWith('s ') ? esc(x.pn.slice(2)) : 'Ohne Marke'}</span></td><td class="z"><input id="in-${x.k}" type="number" min="0" data-in="instMenge" data-k="${x.k}" value="${x.menge}" aria-label="Menge ${esc(x.n)}" style="width:76px;text-align:right"></td><td class="z"><input id="ip-${x.k}" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(x.pn)}" value="${x.eur ?? ''}" placeholder="offen" aria-label="Preis ${esc(x.n)}" style="width:92px;text-align:right"></td><td class="z">${x.eur == null ? 'offen' : euro(x.menge * x.eur)}</td></tr>`;
  const wahl = (id, k, x, n) => `<label style="max-width:420px">${n}<select id="${id}" data-in="${k}">${x.o.map(o => opt(o, o, x.wahl)).join('')}</select></label>`, q = x => x.p[x.wahl] ? ` <a href="${esc(x.p[x.wahl][2])}">Preisquelle ansehen</a>` : '', kopf = '<thead><tr><th></th><th class="z">Stück</th><th class="z">Preis in €</th><th class="z">Summe</th></tr></thead>';
  return `<h3>Steckdosen</h3>${wahl('sd-m', 'steckMarke', s, 'Marke und Programm')}<div class="scroll"><table>${kopf}<tbody>${zeile(s)}</tbody></table></div>
    <h3>Rahmen</h3>${wahl('sd-r', 'rahmenMarke', r[0], 'Marke und Programm')}<div class="scroll"><table>${kopf}<tbody>${r.map(zeile).join('')}</tbody></table></div>${s.wahl !== r[0].wahl && s.p[s.wahl] && r[0].p[r[0].wahl] ? '<p class="hinweis">Steckdose und Rahmen sind aus verschiedenen Programmen und passen vielleicht nicht zusammen.</p>' : ''}
    <div class="gross" id="sdsumme">${euro(sum)}</div><p class="leise">netto, ${euro(sum * (1 + u / 100))} mit ${u} % USt.${offen ? ` ${mz(offen, 'Preis fehlt', 'Preise fehlen')} noch.` : ''} Die Stückzahl kommt aus dem Hausplan, du kannst sie ändern. Alles steht auch unter Geplantes Material.</p>${STECK_DATEN.length ? `<p class="leise">Händlerpreise von elektrikshop.de, Stand ${NORM_STAND}, ohne USt. gerechnet.${q(s)}</p>` : ''}`;
}
const INST = [
  { k: 'l15', n: 'Leitung für Licht, Jalousien und Heizkreise', e: 'm', o: ['YM-J 3×1,5 mm²', 'NYM-J 3×1,5 mm²', 'Halogenfrei 3×1,5 mm²', 'Einzeladern H07V-U 1,5 mm² im Rohr'], w: 'Annahme: 12 m je Verbraucher', z: () => 12 * zaehle(p => ['licht', 'dim', 'jal', 'heiz'].includes(p.t)) },
  { k: 'l25', n: 'Leitung für Steckdosen', e: 'm', o: ['YM-J 3×2,5 mm²', 'NYM-J 3×2,5 mm²', 'Halogenfrei 3×2,5 mm²', 'YM-J 3×1,5 mm²', 'Einzeladern H07V-U 2,5 mm² im Rohr'], w: 'Annahme: 12 m je Steckdose', z: () => 12 * zaehle(p => p.t === 'dose') },
  { k: 'bus', n: 'KNX-Busleitung', e: 'm', o: ['J-Y(St)Y 2×2×0,8 mm grün', 'J-H(St)H 2×2×0,8 mm grün, halogenfrei', 'YCYM 2×2×0,8 mm'], w: 'Annahme: 10 m je Gerät im Raum', z: () => 10 * P.devices.filter(d => d.room).length },
  { k: 'dose', n: 'Einbaudosen', e: 'Stück', o: ['Unterputzdose, tief', 'Unterputzdose, flach', 'Hohlwanddose, tief', 'Hohlwanddose, winddicht'], w: 'Je Taster, Regler, Wandmelder und Steckdose eine', z: () => anWaenden().length + zaehle(p => p.t === 'dose') },
  { k: 'steck', n: 'Einzelsteckdosen', e: 'Stück', ...steckWahl(0), w: 'Aus dem Hausplan', z: () => zaehle(p => p.t === 'dose') },
  ...[1, 2, 3, 4, 5].map(i => ({ k: 'sr' + i, n: `Rahmen ${i}-fach für Steckdosen`, e: 'Stück', ...steckWahl(i), w: i === 1 ? 'Je Einzelsteckdose einer' : 'Selbst eingetragen', z: () => i === 1 ? zaehle(p => p.t === 'dose') : 0 })),
  { k: 'rahmen', n: 'Rahmen für Geräte im 55-mm-Maß', e: 'Stück', o: ['Kunststoffrahmen 1-fach', 'MDT Glasrahmen 1-fach, weiß', 'MDT Glasrahmen 1-fach, schwarz'], p: { 'MDT Glasrahmen 1-fach, weiß': ['BE-GTR1W.01', 38], 'MDT Glasrahmen 1-fach, schwarz': ['BE-GTR1S.01S', 38] }, w: 'Glastaster und Glasregler brauchen keinen', z: () => anWaenden().filter(d => !/^Glas/.test(prod(d).serie || '')).length },
  { k: 'kasten', n: 'Zählerverteiler', e: 'Stück', o: ['Unterputz', 'Aufputz', 'Hohlwand', 'Teilversenkt'], w: 'Größe laut Zählerschrank', z: () => P.cab.items.length ? 1 : 0 },
];
function instListe() {
  return INST.filter(x => !(istLox() && x.k === 'rahmen')).map(x => istLox() && x.k === 'bus' ? { ...x, n: 'Tree- und 24-V-Leitung', o: ['Loxone Tree Kabel', 'Eigenes Kabel'], p: { 'Loxone Tree Kabel': ['inst tree', 1.85] }, w: 'Annahme: 10 m je Gerät im Raum. Preis aus der 200-m-Rolle für 369 € gerechnet' } : x).map(x => { const g = P.inst[x.k] || {}, w = x.o.includes(g.w) ? g.w : x.o[0], vor = x.z(), pn = x.p?.[w]?.[0] || `inst ${x.k} ${w}`, fest = x.p?.[w]?.[1] ?? null; return { ...x, wahl: w, vor, menge: g.n ?? vor, eigenN: g.n != null, pn, name: `${x.n}: ${w}`, eur: P.preise[pn] ?? fest, eigen: P.preise[pn] != null, fest }; });
}
function instHtml() {
  return `<div class="feld"><h2>Installationsmaterial</h2><p class="leise">Die Mengen sind geschätzt. Du kannst Ausführung, Menge und deinen Preis ändern.</p><div class="scroll"><table><thead><tr><th>Material</th><th class="z">Menge</th><th class="z">Preis in €</th><th class="z">Summe</th></tr></thead><tbody>${instListe().filter(x => !/^sr[2-5]$/.test(x.k) || x.menge).map(x => `<tr><td><b style="font-weight:600">${esc(x.n)}</b><div style="display:flex;gap:8px;align-items:center">${x.p?.[x.wahl] && !x.steck ? foto(x.p[x.wahl][0], 48) : ''}<select id="iw-${x.k}" data-in="instWahl" data-k="${x.k}" aria-label="Ausführung ${esc(x.n)}">${x.o.map(o => opt(o, o, x.wahl)).join('')}</select></div><span class="leise">${esc(x.w)}</span></td>
    <td class="z"><input id="in-${x.k}" type="number" min="0" data-in="instMenge" data-k="${x.k}" value="${x.menge}" aria-label="Menge ${esc(x.n)}" style="width:84px;text-align:right"><br><span class="leise">${x.e}${x.eigenN ? `, geschätzt ${x.vor}` : ''}</span></td>
    <td class="z"><input id="ip-${x.k}" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(x.pn)}" value="${x.eur ?? ''}" placeholder="offen" aria-label="Preis ${esc(x.n)}" style="width:92px;text-align:right"></td><td class="z">${x.eur == null ? 'offen' : euro(x.menge * x.eur)}</td></tr>`).join('')}</tbody></table></div></div>`;
}
// Ausführung der Schutzgeräte im Schrank
const FITYP = ['Typ A', 'Typ F', 'Typ B'], fiTyp = () => FITYP.find(t => P.cab.items.some(i => i.k === 'fi' && i.amp.includes(t))) || '', lsArt = () => ['B', 'C'].find(c => { const l = P.cab.items.filter(i => LSPOLE[i.k] === 1); return l.length && l.every(i => i.amp.startsWith(c)); }) || '';
const alleN = () => { const l = P.cab.items.filter(istLs); return ['ohne', 'mit', 'zwei'].find(a => l.every(i => nKind(i, a) === i.k) && (a !== 'zwei' || l.some(i => i.k === 'ls2'))) || ''; };
const gleicheMarke = () => { const l = [...new Set(P.cab.items.filter(i => SCHRANKTYP[i.k]).map(i => i.her || ''))]; return l.length > 1 ? null : l[0] || ''; };
const schutzHtml = () => P.cab.items.some(i => i.k === 'fi' || istLs(i)) ? `<div class="reg" style="margin-bottom:10px"><label>Marke<select id="allemarke" data-in="alleMarke"><option value="">${gleicheMarke() === null ? 'Gemischt' : 'Keine Marke'}</option>${marken().map(m => opt(m, m, gleicheMarke())).join('')}</select></label><label>FI-Schutzschalter<select id="fityp" data-in="fiTyp"><option value="">Typ wählen …</option>${FITYP.map(t => opt(t, t, fiTyp())).join('')}</select></label><label>Leitungsschutzschalter<select id="lsart" data-in="lsArt"><option value="">Gemischt</option>${opt('B', 'Charakteristik B', lsArt())}${opt('C', 'Charakteristik C', lsArt())}</select></label>${P.cab.items.some(istLs) ? `<label>Neutralleiter bei LS<select id="lsn" data-in="alleN">${alleN() ? '' : '<option value="">Gemischt</option>'}${opt('ohne', 'Wird nicht geschaltet', alleN())}${opt('mit', 'Schaltet mit (+N)', alleN())}${opt('zwei', 'Schaltet mit, 2-polig', alleN())}</select></label>` : ''}</div><p class="leise">Welche Ausführung zulässig ist, legt die Elektrofachkraft fest.</p>` : '';
