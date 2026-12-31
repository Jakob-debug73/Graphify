// Passenden Zählerkasten suchen und übernehmen. Die Daten stehen in js/kastendaten.js.
const kastenListe = () => KASTEN.map(([her, nr, land, bau, zp, nzr, best, brutto, mass, link, te, ab]) => ({ id: 'kasten ' + nr, her, nr, land: land.split(','), bau: bau.split(','), zp, nzr, best: !!best, eur: amt(brutto / 1.2), mass, link, te: te || nzr * zp * 12, teFest: !!te, ab: !!ab }));
const kastenVon = id => kastenListe().find(k => k.id === id);
const kastenName = k => `${k.her} ${k.nr}`;
const kastenBedarf = () => { const te = schrankPlatz().bel, r = klemme(P.cab.reserve ?? 20, 0, 50); return { te, r, soll: Math.ceil(te / (1 - r / 100)) }; };
// Bauteile im neuen Kasten unterbringen; liefert die neue Belegung oder null
function kastenEinpassen(k) {
  const alt = P.cab, neu = { ...alt, bau: 'AT', nzr: k.nzr, rows: k.nzr + 5, fields: Array.from({ length: k.zp }, (_, f) => f ? { t: 'Z' } : { t: 'Z', zp: 1 }), items: [] };
  const teile = alt.items.map(i => ({ i: { ...i }, z: zone(i.f, i.r), hs: hsReihe(i.f, i.r) })); let ok = true;
  try {
    P.cab = neu; const rest = [], setz = (i, f, r, x) => passt(i, f, r, x) && (Object.assign(i, { f, r, x }), neu.items.push(i), true);
    for (const t of teile) { const r = t.z === 'nar' ? neu.rows - (alt.rows - t.i.r) : t.hs ? k.nzr - 1 : t.i.r; if (t.i.f >= k.zp || !(t.z === 'nar' || t.hs || r < k.nzr - 1) || !setz(t.i, t.i.f, r, t.i.x)) rest.push(t.i); }
    for (const i of rest.sort((a, b) => breite(b) - breite(a))) { const p = freierPlatz(i); if (!p) { ok = false; break; } Object.assign(i, p); neu.items.push(i); }
  } finally { P.cab = alt; }
  return ok ? neu : null;
}
function kastenPasst(k) { const b = kastenBedarf(); return !kastenEinpassen(k) ? 0 : k.te >= b.soll ? 2 : 1; }
function seiteKasten() {
  const f = U.kf = U.kf || { land: '', bau: '', her: '', best: '', alle: false }, b = kastenBedarf(), alle = kastenListe().map(k => ({ ...k, p: kastenPasst(k) }));
  const l = alle.filter(k => (!f.land || k.land.includes(f.land)) && (!f.bau || k.bau.includes(f.bau)) && (!f.her || k.her === f.her) && (!f.best || k.best === (f.best === 'j')) && (f.alle || k.p)).sort((x, y) => y.p - x.p || x.eur - y.eur);
  const sel = (k, n, o) => `<label>${n}<select id="kf-${k}" data-in="kf" data-k="${k}"><option value="">Alle</option>${o.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`, w = a => a.map(x => [x, x]);
  const bild = k => `<svg class="kbild" viewBox="0 0 76 100" aria-hidden="true"><rect x="${38 - k.zp * 12}" y="4" width="${k.zp * 24}" height="92" rx="3" fill="var(--blech)" stroke="var(--schiene)" stroke-width="2"/>${Array.from({ length: k.nzr }, (_, r) => `<rect x="${42 - k.zp * 12}" y="${10 + r * 11}" width="${k.zp * 24 - 8}" height="6" rx="1" fill="${k.best && r === k.nzr - 1 ? 'var(--gruen)' : 'var(--schiene)'}"/>`).join('')}${Array.from({ length: k.zp }, (_, z) => `<rect x="${42 - k.zp * 12 + z * 24 - (z ? 2 : 0)}" y="${14 + k.nzr * 11}" width="18" height="${74 - k.nzr * 11 - 12}" rx="2" fill="var(--blatt)" stroke="var(--schiene)"/>`).join('')}</svg>`;
  return `<div class="hinweis">Welcher Kasten erlaubt ist, bestimmt dein Netzbetreiber. Frag vor dem Kauf dort oder bei deiner Elektrofachkraft nach.</div><div class="spalten"><section>${umschalter()}
    <div class="feld" style="margin-bottom:12px"><div class="filter">${sel('land', 'Bundesland', w([...new Set(alle.flatMap(k => k.land))].sort()))}${sel('bau', 'Einbau', [['AP', 'Aufputz'], ['UP', 'Unterputz']])}${sel('her', 'Hersteller', w([...new Set(alle.map(k => k.her))].sort()))}${sel('best', 'Ausführung', [['n', 'Leer'], ['j', 'Schon bestückt']])}</div><label class="hak"><input type="checkbox" id="kf-alle" data-in="kf" data-k="alle" ${f.alle ? 'checked' : ''}> Auch zu kleine Kästen zeigen</label></div>
    ${KASTEN.length ? `<div class="karten">${l.map(k => `<div class="karte ${P.cab.kasten === k.id ? 'an' : ''}" data-info="${esc(k.id)}"><div class="kkopf">${bild(k)}<div><b>${esc(kastenName(k))}</b><br><span class="leise">${esc(k.land.join(', '))}<br>${k.bau.map(x => x === 'AP' ? 'Aufputz' : 'Unterputz').join(' oder ')}, ${k.best ? 'bestückt' : 'leer'}</span></div></div>
      <span>${mz(k.zp, 'Zählerplatz', 'Zählerplätze')}, ${mz(k.nzr, 'Nachzählerreihe', 'Nachzählerreihen')}, ${k.teFest ? '' : 'etwa '}${k.te} TE</span><span class="leise">${k.mass ? k.mass.map(zahl).join(' × ') + ' mm (B × H × T)' : 'Maße beim Händler ansehen'}${k.ab ? '. Reihen aus der Typbezeichnung abgeleitet' : ''}</span>
      <span class="marke p${k.p}">${k.p === 2 ? `Passt, ${Math.round((k.te - b.te) / k.te * 100)} % Reserve` : k.p ? `Knapp, nur ${Math.max(0, Math.round((k.te - b.te) / k.te * 100))} % Reserve` : 'Zu klein für deine Bauteile'}</span><span class="preis">${euro(k.eur)}</span><span class="leise">netto, ${euro(k.eur * 1.2)} mit USt. <a href="${esc(k.link)}" target="_blank" rel="noopener">Beim Händler ansehen</a></span>
      ${P.cab.kasten === k.id ? '<button data-act="kastenWeg">Nicht mehr verwenden</button>' : `<button class="haupt" data-act="kastenNimm" data-id="${esc(k.id)}" ${k.p ? '' : 'disabled'}>Übernehmen</button>`}</div>`).join('') || '<p>Kein Kasten passt zu dieser Auswahl. Lass einen Filter weg oder zeig auch zu kleine Kästen.</p>'}</div>` : '<p>Die Kastenliste ist hier nicht dabei.</p>'}
  </section><aside class="feld seite"><h2>Dein Bedarf</h2><dl class="werte"><dt>Belegt</dt><dd>${zahl(b.te)} TE</dd><dt>Mit Reserve</dt><dd>${b.soll} TE</dd></dl><label>Reserve in Prozent<input id="kres" type="number" min="0" max="50" step="5" data-in="kastenRes" value="${b.r}"></label><p class="leise" style="margin-top:10px">1 TE ist 18 mm breit. „Übernehmen“ stellt deinen Zählerschrank auf diese Größe um und sortiert die Bauteile passend ein. Der Kasten steht dann unter Geplantes Material.</p><p class="leise">Preise von elektrikshop.at und tela.at, Stand ${KASTEN_STAND}. „Etwa“ heißt: mit 12 TE je Zählerplatz und Reihe gerechnet. Die Kästen in der Liste gelten für Österreich.</p>${P.cab.fields.some(x => x.t !== 'Z') ? '<p class="leise">Dein Schrank hat zusätzliche Felder. Diese Kästen haben keine, die Bauteile müssen in die Nachzählerreihen passen.</p>' : ''}</aside></div>`;
}
const KASTENAKT = {
  kastenNimm: d => { const k = kastenVon(d.id), neu = kastenEinpassen(k); if (!neu) return sage('Deine Bauteile passen dort nicht hinein.'); tu(() => { P.cab = { ...neu, kasten: k.id }; }); sage(`${kastenName(k)} übernommen.`); },
  kastenWeg: () => tu(() => { delete P.cab.kasten; })
};
const kastenMaterial = () => { const k = P.cab.kasten && kastenVon(P.cab.kasten); return k ? [{ pn: k.id, n: 1, name: 'Zählerkasten ' + k.nr, marke: k.her, eur: P.preise[k.id] ?? k.eur, eigen: P.preise[k.id] != null }] : []; };
