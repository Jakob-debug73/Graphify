// Zählerschrank: Zeichnen, Bestücken per Ziehen oder Antippen, Bereichsprüfung.
const TE = 24, FB = 12 * TE, TH = 120; let RH = 172, FG = 18;      // im Verdrahtungsmodus mehr Abstand
function massstab(draht) { RH = draht ? 216 : 172; FG = draht ? 56 : 18; }
const teilY = i => 30 + i.r * RH + (RH - TH) / 2 + (FG > 40 ? 0 : 10);
const RAND = () => FG > 40 ? 24 : 10, feldX = f => RAND() + FG / 2 + f * (FB + FG);

function schrankSvg(sim, draht) {
  massstab(draht);
  const n = P.cab.fields.length, rows = P.cab.rows, W = 2 * RAND() + n * (FB + FG), H = rows * RH + 46;
  let s = '';
  P.cab.fields.forEach((F, f) => {
    const x = feldX(f), kopf = F.t === 'Z' ? (P.cab.bau === 'AT' ? (F.zp ? 'Zählerplatz' : 'Reserveplatz') : 'Zählerfeld') : F.t === 'V' ? 'Verteilerfeld' : 'Kommunikationsfeld';
    s += `<text x="${x}" y="20" font-size="16" font-weight="600" fill="var(--ink)">${f + 1}. ${kopf}</text><rect x="${x}" y="30" width="${FB}" height="${rows * RH}" fill="var(--blatt)" stroke="var(--linie)"/>`;
    for (let r = 0; r < rows; r++) {
      const z = zone(f, r), y = 30 + r * RH; if (z === 'zf' || z === 'k') continue;
      if (z !== 'v' && !(P.cab.bau === 'AT' && z === 'aar')) s += `<rect x="${x}" y="${y}" width="${FB}" height="${RH}" fill="${z === 'nar' ? 'var(--rotbg)' : 'var(--gelbbg)'}"/>`;
      if (z !== 'apz') s += `<g transform="translate(${x} ${y + RH / 2 - 23 + (FG > 40 ? 0 : 10)})"><rect width="${FB}" height="46" fill="url(#gSchiene)"/><rect width="${FB}" height="46" fill="url(#pLoch)"/></g>`;
      s += `<path d="M${x} ${y + RH}h${FB}" stroke="var(--linie)"/>`;
    }
    const wort = (r, t) => `<text x="${x + 6}" y="${30 + r * RH + 13}" font-size="13" fill="var(--leise)">${esc(t)}</text>`, zn = ZONE[P.land];
    if (F.t === 'Z') {
      const zr = Array.from({ length: rows }, (_, r) => r).filter(r => zone(f, r) === 'zf'), y = 30 + zr[0] * RH, h = zr.length * RH; s += wort(0, zn.aar) + wort(rows - 2, zn.nar);
      if (!F.zp) s += `<rect x="${x + 30}" y="${y + 24}" width="${FB - 60}" height="${h - 48}" rx="4" fill="none" stroke="var(--schiene)" stroke-width="2" stroke-dasharray="8 7"/><text x="${x + FB / 2}" y="${y + h / 2}" text-anchor="middle" font-size="16" fill="var(--leise)">Reserve-Zählerplatz</text>`;
      else { s += `<rect x="${x + 18}" y="${y + 10}" width="${FB - 36}" height="${h - 20}" rx="4" fill="light-dark(#eef0ee,#323b35)" stroke="var(--schiene)"/><rect x="${x + 28}" y="${y + h - 62}" width="${FB - 56}" height="36" rx="3" fill="#d9dedb" stroke="#5b6670" stroke-width="1.5"/><text x="${x + FB / 2}" y="${y + h - 40}" text-anchor="middle" font-size="13" fill="#17201b">Zähleranschlussklemme</text>`;
s += zaehlerBild(x + 34, y + Math.max(24, (h - 62 - 296) / 2), sim); }
    }
    if (F.apz) s += wort(rows - 2, zn.apz);
    if (F.t === 'K') s += `<text x="${x + FB / 2}" y="${30 + rows * RH / 2}" text-anchor="middle" font-size="15" fill="var(--leise)">Platz für Router und Netzwerk</text>`;
  });
  for (const i of P.cab.items) s += teilSvg(i, sim, draht);
  const str = P.cab.items.map(streifen).join('');
  if (!draht) s += str; else s += drahtSvg(sim) + str + (sim ? '' : klemmenSvg() + '<path id="ziehdraht" fill="none" stroke="#ffc21a" stroke-width="4" pointer-events="none"/>');
  return `<svg class="schrank ${draht ? 'hell' : ''}" id="schrank" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Zählerschrank">${VERLAUF}${s}</svg>`;
}
const SCHALTER = ['ls', 'ls3', 'fi', 'hs', 'vor'];   // mit Hebel oder Schraubkappe
const FEST = ['spd', 'kl', 'hlk', 'nkl', 'pe'];   // ohne Schalter
function teilSvg(i, sim, draht) {
  const w = breite(i) * TE - 1.5, x = feldX(i.f) + i.x * TE + .75, y = teilY(i), t = TEIL[i.k], aus = !!S?.aus.has(i.id), schalt = !FEST.includes(i.k), nm = teilName(i), d = i.dev && geraet(i.dev);
  return `<g class="t ${U.sel === i.id ? 'an' : ''} ${aus ? 'aus' : ''}" data-teil="${i.id}" tabindex="0" role="button" aria-label="${esc(nm + (i.amp ? ' ' + i.amp : '') + (sim && schalt ? (aus ? ', aus' : ', ein') : ''))}" transform="translate(${x} ${y})">
    <rect class="rahmen" x="-2" y="-2" width="${w + 4}" height="${TH + 4}" rx="4" fill="none"/>${bauteilBild(i, aus)}${SCHALTER.includes(i.k) ? `<rect data-hebel="${i.id}" y="34" width="${w}" height="44" fill="transparent" style="cursor:pointer"/>` : ''}
    ${d ? `<g><circle cx="${w - 9}" cy="${TH - 10}" r="4.5" stroke="#fff" stroke-width="1.5" fill="${sim ? (busAn(d) && !aus ? '#17a35b' : '#b3261e') : '#9aa59e'}"/></g>` : ''}</g>`;
}
// Stromkreise fortlaufend nummerieren, die Legende steht unter dem Schrank
const stromkreise = () => P.cab.items.filter(i => i.k === 'ls' || i.k === 'ls3').sort((a, b) => a.f - b.f || a.r - b.r || a.x - b.x);
const lsNr = i => i.k === 'ls' || i.k === 'ls3' ? stromkreise().indexOf(i) + 1 : 0;
const legende = () => { const l = stromkreise(); return l.length ? `<div class="feld" style="margin-top:12px"><h2>Stromkreise</h2><ol class="legende">${l.map(i => `<li><b>${esc(teilName(i))}</b> <span class="leise">${esc(i.amp)}</span></li>`).join('')}</ol></div>` : ''; };
// Beschriftungsstreifen über der Reihe
function streifen(i) {
  const w = breite(i) * TE - 2, x = feldX(i.f) + i.x * TE + 1, d = i.dev && geraet(i.dev), nr = lsNr(i), nm = nr ? (i.k === 'ls' ? '' + nr : `${nr}  ${teilName(i)}`) : breite(i) < 2 ? '' : d ? (istLox() ? d.name : `${d.pa}  ${d.name}`) : teilName(i), y = teilY(i) - 15, h = 13;
  return `<g pointer-events="none"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="#fff" stroke="#b8beba" stroke-width=".7"/><text x="${x + (i.k === 'ls' ? 7 : 4)}" y="${y + 10}" font-size="10.5" font-weight="600" fill="#17201b">${esc(kurzT(nm, Math.floor((w - 8) / 5)))}</text></g>`;
}

function seiteSchrank() {
  if (U.draht === 'k') return seiteKasten(); if (U.draht) return seiteDraht();
  const pl = schrankPlatz(), offen = offeneSchiene(), i = P.cab.items.find(x => x.id === U.sel);
  return `<div class="hinweis">${P.cab.bau === 'AT' ? 'Aufbau nach österreichischem Muster: Nachzählerteil oben, drei Zählerplätze, plombierter Vorzählerteil unten. Je nach Bundesland und Netzbetreiber liegt der Vorzählerteil auch oben. ' : ''}Diese Planung ersetzt keine Fachplanung. Eine Elektrofachkraft muss den Schrank prüfen und anschließen, und der Netzbetreiber gibt Zählerplatz, Hauptsicherung und Überspannungsschutz vor.</div>
  <div class="spalten ${U.voll ? 'voll' : ''} ${U.vollListe ? 'mitliste' : ''}"><section>${umschalter()}<div class="leiste cabwerk"><button class="haupt" data-act="autoSchrank">Automatisch bestücken</button>
    <select id="feldneu" data-in="feldNeu" aria-label="Feld hinzufügen" style="width:auto"><option value="">+ Feld …</option><option value="V">Verteilerfeld</option><option value="Z">Zählerfeld</option><option value="K">Kommunikationsfeld</option></select>
    <select id="cabrows" data-in="cabRows" aria-label="Schrankhöhe" style="width:auto">${P.cab.bau === 'AT' ? [1, 2, 3, 4, 5, 6].map(r => `<option value="${r}" ${r === P.cab.nzr ? 'selected' : ''}>${mz(r, 'Nachzählerreihe', 'Nachzählerreihen')}, ${(r + 5) * 150} mm</option>`).join('') : [7, 8, 9].map(r => `<option value="${r}" ${r === P.cab.rows ? 'selected' : ''}>${r} Reihen, ${r * 150} mm</option>`).join('')}</select>
    ${P.cab.items.length ? '<button data-act="schrankLeer">Schrank leeren</button>' : ''}${P.cab.bau !== P.land ? `<button data-act="schrankNeu">Auf ${P.land === 'AT' ? 'österreichischen' : 'deutschen'} Aufbau umstellen</button>` : ''}</div>
    ${zoomLeiste()}<div class="schrankwrap">${schrankSvg()}</div>${legende()}
    <div class="leiste" style="margin-top:10px">${P.cab.fields.map((F, f) => `<span class="chip">${f + 1}. ${F.t === 'Z' ? (P.cab.bau === 'AT' ? (F.zp ? 'Zählerplatz' : 'Reserveplatz') : 'Zählerfeld') : F.t === 'V' ? 'Verteilerfeld' : 'Kommunikationsfeld'}${F.t === 'V' ? `<button data-act="apz" data-f="${f}" title="Die unteren 300 mm für den Netzbetreiber oder Kommunikation freihalten">${F.apz ? 'APZ entfernen' : 'APZ unten'}</button>` : ''}<button data-act="feldWeg" data-f="${f}" aria-label="Feld ${f + 1} entfernen">Entfernen</button></span>`).join('')}</div>
  </section><aside class="feld seite">
    <h2>${pl.res} % Reserve</h2><div class="balken"><i style="width:${pl.ges ? pl.bel / pl.ges * 100 : 0}%"></i></div><p class="leise" style="margin-top:6px">${zahl(pl.bel)} von ${pl.ges} Teilungseinheiten im Verteilerfeld belegt.</p>
    ${i ? teilInfo(i) : ''}
    ${offen.length ? `<h3>${sn('g')} zum Einbauen</h3><div class="stapel teile">${offen.map(d => `<button data-neu="knx" data-dev="${d.id}">${bauteilMini('knx', d.id)}<span>${esc(d.name)}</span><span class="leise">${prod(d).te} TE</span></button>`).join('')}</div>` : ''}
    <h3>Bauteile</h3><p class="leise">In den Schrank ziehen oder antippen.</p><div class="stapel teile">${Object.entries(TEIL).filter(([k]) => k !== 'knx').map(([k, t]) => `<button data-neu="${k}">${bauteilMini(k)}<span>${t.n}</span><span class="leise">${zahl(t.te)} TE</span></button>`).join('')}</div>
  </aside></div>`;
}
const umschalter = () => { const n = P.cab.items.filter(i => S.aus.has(i.id)).length; return `<div class="leiste"><button data-act="cabModus" data-m="" aria-pressed="${!U.draht}">Bauteile bestücken</button><button data-act="cabModus" data-m="1" aria-pressed="${U.draht === '1'}">Verkabelung</button><button data-act="cabModus" data-m="k" aria-pressed="${U.draht === 'k'}">Kasten suchen</button>${n ? `<button data-act="alleEin">${mz(n, 'Schalter ist aus', 'Schalter sind aus')}, alle einschalten</button>` : '<span class="leise">FI und Sicherungen am Hebel antippen, um sie zu schalten.</span>'}</div>`; };
function seiteDraht() {
  const m = []; pruefeDraht((s, t, x) => m.push([s, x])); const f = m.filter(x => x[0] === 'f');
  return `<div class="hinweis">Nur zum Planen und Üben. Den echten Zählerkasten darf nur eine befugte Elektrofachkraft verdrahten.</div><div class="spalten ${U.voll ? 'voll' : ''} ${U.vollListe ? 'mitliste' : ''}"><section>${umschalter()}${zoomLeiste()}
    <div class="schrankwrap">${schrankSvg(false, true)}</div>
    <div class="feld" style="margin-top:12px"><h2>${!P.cab.wires.length ? 'Noch keine Leitungen' : f.length ? `${f.length} Fehler in der Verkabelung` : P.cab.echt ? 'Verkabelung ohne Fehler' : 'Verkabelung wird noch nicht geprüft'}</h2>${m.map(([s, x]) => `<div class="meld"><i class="${s}">${s === 'f' ? 'Fehler' : 'Hinweis'}</i><span>${esc(x)}</span></div>`).join('')}</div>${legende()}
  </section><aside class="feld seite">${drahtPanel()}</aside></div>`;
}
function teilInfo(i) {
  const last = P.points.filter(p => p.ls === i.id), fis = P.cab.items.filter(x => x.k === 'fi'), istLs = i.k === 'ls' || i.k === 'ls3', psus = P.devices.filter(d => prod(d).t === 'psu');
  return `<h3>${esc(teilName(i))}</h3><div class="stapel">${SCHALTER.includes(i.k) ? `<button class="haupt" data-act="schalte" data-id="${i.id}">${S.aus.has(i.id) ? 'Einschalten' : 'Ausschalten'}</button>` : ''}${i.dev ? `${foto(geraet(i.dev).prod, 120)}<p class="leise" style="margin:0">${esc(geraet(i.dev).prod)}${istLox() ? '' : ', ' + esc(geraet(i.dev).pa)}</p><button data-act="geh" data-tab="geraete" data-id="${i.dev}">Gerät öffnen</button>` : `<label>Beschriftung<input id="tl" data-in="teil" data-f="label" value="${esc(i.label)}" placeholder="${esc(TEIL[i.k].n)}"></label>${SCHRANKTYP[i.k] ? schrankEinstellen(i) : `<label>Nennwert<input id="ta" data-in="teil" data-f="amp" value="${esc(i.amp)}" placeholder="zum Beispiel B16"></label>`}`}
    ${istLs ? `<label>Hinter welchem FI<select id="tf" data-in="teil" data-f="fi"><option value="">Keiner</option>${fis.map(f => `<option value="${f.id}" ${i.fi === f.id ? 'selected' : ''}>${esc(teilName(f))}</option>`).join('')}</select></label>
      <label>Verbraucher anschließen<select id="tv" data-in="teilLast"><option value="">Auswählen …</option>${[...P.points.filter(p => p.t !== 'fen' && p.ls !== i.id), ...psus.filter(d => d.ls !== i.id)].map(p => `<option value="${p.id}">${esc(p.prod ? p.name : raum(p.room).name + ', ' + p.name)}</option>`).join('')}</select></label>
      <div>${[...last, ...psus.filter(d => d.ls === i.id)].map(p => `<span class="chip">${esc(p.prod ? p.name : raum(p.room).name + ', ' + p.name)}<button data-act="lastWeg" data-id="${p.id}" aria-label="Trennen">×</button></span>`).join('') || '<span class="leise">Noch kein Verbraucher angeschlossen.</span>'}</div>` : ''}
    ${infoFeld(i.id)}<button class="weg" data-act="teilWeg" data-id="${i.id}">Aus dem Schrank nehmen</button></div>`;
}
function drahtZiehen(e) {
  const hb = e.target.closest('#main [data-hebel]'); if (hb && !U.kl) { schalteTeil(hb.dataset.hebel); return true; }
  const k = e.target.closest('#main [data-kl]'), w = e.target.closest('#main [data-draht]');
  if (!k) { if (w) { U.sel = w.dataset.draht; U.kl = ''; zeichne(); return true; } if (e.target.closest('#schrank') && (U.kl || U.sel)) { U.kl = ''; U.sel = ''; zeichne(); } return false; }
  const t = k.dataset.kl; if (U.kl && U.kl !== t) { verbindeKlemmen(U.kl, t); return true; }
  const war = U.kl === t, a = klemmPos(t), b = document.getElementById('schrank').getBoundingClientRect(), st = [e.clientX, e.clientY], sk = schrankSkala(); let weit = false;
  ziehe(e, ev => { if (!weit && Math.hypot(ev.clientX - st[0], ev.clientY - st[1]) < 7) return; weit = true; document.getElementById('ziehdraht')?.setAttribute('d', `M${a.x} ${a.y}L${(ev.clientX - b.left) / sk} ${(ev.clientY - b.top) / sk}`); },
    (ab, ev) => { if (ab) return zeichne(); if (!weit) { U.kl = war ? '' : t; U.sel = ''; return zeichne(); } const z = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-kl]')?.dataset.kl; U.kl = ''; if (z && z !== t) verbindeKlemmen(t, z); else zeichne(); });
  return true;
}
function schrankOrt(e, i, dx = 0) {
  const svg = document.getElementById('schrank'); if (!svg) return null; const b = svg.getBoundingClientRect(), sk = schrankSkala(), x = (e.clientX - b.left - dx) / sk, y = (e.clientY - b.top) / sk;
  if (e.clientX < b.left || e.clientX > b.right || y < 0 || y * sk > b.height) return null;
  const f = klemme(Math.floor((x + breite(i) * TE / 2 - 10) / (FB + FG)), 0, P.cab.fields.length - 1), r = klemme(Math.floor((y - 30) / RH), 0, P.cab.rows - 1);
  return { f, r, x: klemme(Math.round((x - feldX(f)) / TE * 2) / 2, 0, 12 - breite(i)) };
}
function schrankZiehen(e) {
  if (e.button > 0) return false;
  if (U.draht) return drahtZiehen(e);
  const nb = e.target.closest('[data-neu]'), tg = e.target.closest('#main [data-teil]'); if (!nb && !tg) return false;
  const vor = JSON.stringify(P), alt = tg && P.cab.items.find(i => i.id === tg.dataset.teil), i = alt || { id: 'neu', k: nb.dataset.neu, ...(nb.dataset.dev ? { dev: nb.dataset.dev } : {}) };
  const start = [e.clientX, e.clientY], sk = schrankSkala(), dx = tg ? e.clientX - tg.getBoundingClientRect().left : breite(i) * TE * sk / 2; let bewegt = false, geist, ort = null;
  ziehe(e, ev => {
    if (!bewegt && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 6) return;
    if (!bewegt) { bewegt = true; geist = document.createElement('div'); geist.className = 'geist'; geist.textContent = i.dev ? geraet(i.dev).name : TEIL[i.k].n; geist.style.width = breite(i) * TE * sk + 'px'; document.body.append(geist); }
    ort = schrankOrt(ev, i, dx); const ok = ort && passt(i, ort.f, ort.r, ort.x), b = document.getElementById('schrank').getBoundingClientRect();
    geist.style.background = ok ? '' : ort ? '#b3261e' : '#58635c';
    geist.style.left = (ort ? b.left + (feldX(ort.f) + ort.x * TE) * sk : ev.clientX - dx) + 'px'; geist.style.top = (ort ? b.top + (30 + ort.r * RH + RH / 2) * sk - 20 : ev.clientY - 20) + 'px';
  }, abbruch => {
    geist?.remove(); if (abbruch) return;
    if (!bewegt) { if (alt) { U.sel = alt.id; if (e.target.closest('[data-hebel]')) schalteTeil(alt.id); else zeichne(); } return; }
    klickSperre = true; setTimeout(() => klickSperre = false, 50);
    if (!ort) { if (alt) sage('Zum Entfernen das Bauteil antippen und „Aus dem Schrank nehmen“ wählen.'); return; }
    if (!passt(i, ort.f, ort.r, ort.x)) { sage(erlaubt(i.k, zone(ort.f, ort.r)) ? 'Dort ist kein Platz frei.' : `${TEIL[i.k].n} darf in diesem Bereich nicht sitzen.`); return; }
    if (alt) Object.assign(alt, ort); else { const { k, dev } = i, neu = { id: nid('s'), k, ...(dev ? { dev } : {}), label: '', amp: '', fi: '', ...ort }; P.cab.items.push(neu); U.sel = neu.id; }
    merke(vor); zeichne();
  });
  return true;
}
