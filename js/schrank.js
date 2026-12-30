// Zählerschrank: Zeichnen, Bestücken per Ziehen oder Antippen, Bereichsprüfung.
const TE = 24, FB = 12 * TE, TH = 92; let RH = 126, FG = 18;      // im Verdrahtungsmodus mehr Abstand
function massstab(draht) { RH = draht ? 172 : 126; FG = draht ? 56 : 18; }
const teilY = i => 30 + i.r * RH + (RH - TH) / 2;
//          // Breite je TE, Reihenhöhe, Feldbreite, Feldabstand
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
      if (z !== 'apz') s += `<rect x="${x}" y="${y + RH / 2 - 11}" width="${FB}" height="22" fill="var(--schiene)"/>`;
      s += `<path d="M${x} ${y + RH}h${FB}" stroke="var(--linie)"/>`;
    }
    const wort = (r, t) => `<text x="${x + 6}" y="${30 + r * RH + 13}" font-size="13" fill="var(--leise)">${esc(t)}</text>`, zn = ZONE[P.land];
    if (F.t === 'Z') {
      const zr = Array.from({ length: rows }, (_, r) => r).filter(r => zone(f, r) === 'zf'), y = 30 + zr[0] * RH, h = zr.length * RH; s += wort(0, zn.aar) + wort(rows - 2, zn.nar);
      if (!F.zp) s += `<rect x="${x + 30}" y="${y + 24}" width="${FB - 60}" height="${h - 48}" rx="4" fill="none" stroke="var(--schiene)" stroke-width="2" stroke-dasharray="8 7"/><text x="${x + FB / 2}" y="${y + h / 2}" text-anchor="middle" font-size="16" fill="var(--leise)">Reserve-Zählerplatz</text>`;
      else { s += `<rect x="${x + 18}" y="${y + 10}" width="${FB - 36}" height="${h - 20}" rx="4" fill="light-dark(#eef0ee,#323b35)" stroke="var(--schiene)"/><rect x="${x + 28}" y="${y + h - 62}" width="${FB - 56}" height="36" rx="3" fill="#d9dedb" stroke="#5b6670" stroke-width="1.5"/><text x="${x + FB / 2}" y="${y + h - 40}" text-anchor="middle" font-size="13" fill="#17201b">Zähleranschlussklemme</text>`;
      s += `<rect x="${x + 54}" y="${y + 24}" width="180" height="${h - 110}" rx="8" fill="light-dark(#fff,#38423c)" stroke="var(--ink)" stroke-width="2"/><rect x="${x + 82}" y="${y + 56}" width="124" height="42" fill="light-dark(#c9d4c4,#99a894)"/><text x="${x + 144}" y="${y + 84}" text-anchor="middle" font-size="20" font-weight="600" fill="#15200f" data-live="zaehler">${sim ? S.kwh.toFixed(2).replace('.', ',') + ' kWh' : 'Zähler'}</text><text x="${x + 144}" y="${y + 126}" text-anchor="middle" font-size="16" fill="var(--ink)">${sim ? Math.round(leistung()) + ' W' : 'kWh'}</text>`; }
    }
    if (F.apz) s += wort(rows - 2, zn.apz);
    if (F.t === 'K') s += `<text x="${x + FB / 2}" y="${30 + rows * RH / 2}" text-anchor="middle" font-size="15" fill="var(--leise)">Platz für Router und Netzwerk</text>`;
  });
  for (const i of P.cab.items) s += teilSvg(i, sim, draht);
  if (draht) s += drahtSvg(sim) + (sim ? '' : klemmenSvg() + '<path id="ziehdraht" fill="none" stroke="#ffc21a" stroke-width="4" pointer-events="none"/>');
  return `<svg class="schrank ${draht ? 'hell' : ''}" id="schrank" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Zählerschrank">${s}</svg>`;
}
const FEST = ['spd', 'kl', 'hlk', 'nkl', 'pe'];   // ohne Schalter
function teilSvg(i, sim, draht) {
  const w = breite(i) * TE - 2, x = feldX(i.f) + i.x * TE + 1, y = teilY(i), h = TH, t = TEIL[i.k], aus = sim && S.aus.has(i.id), schalt = !FEST.includes(i.k);
  const nm = teilName(i), zeile = w < 60 ? '' : nm, schmal = w < 60, d = i.dev && prod(geraet(i.dev));
  const kurz = (s, px) => { const n = Math.floor(px / 6.4); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  return `<g class="t ${U.sel === i.id ? 'an' : ''} ${aus ? 'aus' : ''}" data-teil="${i.id}" tabindex="0" role="button" aria-label="${esc(nm + (i.amp ? ' ' + i.amp : '') + (sim && schalt ? (aus ? ', aus' : ', ein') : ''))}" transform="translate(${x} ${y})"><title>${esc(nm)}</title>
    <rect width="${w}" height="${h}" rx="3" fill="light-dark(#fff,#d9dedb)" stroke="${t.f}" stroke-width="1.5"/><rect width="${w}" height="${schmal ? 5 : 20}" rx="2" fill="${t.f}"/>
    ${schmal ? `<text transform="translate(${w / 2 + 4} ${h - 5}) rotate(-90)" font-size="13" font-weight="600" fill="#17201b">${esc(kurz(nm, h - 14))}</text>` : `<text x="5" y="15" font-size="13" font-weight="600" fill="#fff">${esc(kurz(zeile, w - 8))}</text><text x="5" y="${h - 7}" font-size="13" fill="#17201b">${esc(kurz(d ? geraet(i.dev).pa : [i.amp, t.s].filter(Boolean).join(' '), w - 8))}</text>`}
    ${schalt && !d && !schmal ? `<rect x="${w / 2 - 9}" y="26" width="18" height="24" rx="2" fill="#cfd5d1"/><rect x="${w / 2 - 7}" y="${aus ? 38 : 27}" width="14" height="11" rx="2" fill="${aus ? '#b3261e' : '#17201b'}"/>` : ''}
    ${schmal && aus ? `<rect y="${h - 5}" width="${w}" height="5" fill="#b3261e"/>` : ''}${d ? `<circle cx="${w - 9}" cy="${h - 11}" r="4" fill="${sim ? (busAn(geraet(i.dev)) && !aus ? '#17a35b' : '#b3261e') : '#9aa59e'}"/>` : ''}</g>`;
}

function seiteSchrank() {
  if (U.draht) return seiteDraht();
  const pl = schrankPlatz(), offen = offeneSchiene(), i = P.cab.items.find(x => x.id === U.sel);
  return `<div class="hinweis">${P.cab.bau === 'AT' ? 'Aufbau nach österreichischem Muster: Nachzählerteil oben, drei Zählerplätze, plombierter Vorzählerteil unten. Je nach Bundesland und Netzbetreiber liegt der Vorzählerteil auch oben. ' : ''}Diese Planung ersetzt keine Fachplanung. Eine Elektrofachkraft muss den Schrank prüfen und anschließen, und der Netzbetreiber gibt Zählerplatz, Hauptsicherung und Überspannungsschutz vor.</div>
  <div class="spalten"><section>${umschalter()}<div class="leiste"><button class="haupt" data-act="autoSchrank">Automatisch bestücken</button>
    <select id="feldneu" data-in="feldNeu" aria-label="Feld hinzufügen" style="width:auto"><option value="">+ Feld …</option><option value="V">Verteilerfeld</option><option value="Z">Zählerfeld</option><option value="K">Kommunikationsfeld</option></select>
    <select id="cabrows" data-in="cabRows" aria-label="Schrankhöhe" style="width:auto">${P.cab.bau === 'AT' ? [3, 4, 5, 6].map(r => `<option value="${r}" ${r === P.cab.nzr ? 'selected' : ''}>${r} Nachzählerreihen, ${(r + 5) * 150} mm</option>`).join('') : [7, 8, 9].map(r => `<option value="${r}" ${r === P.cab.rows ? 'selected' : ''}>${r} Reihen, ${r * 150} mm</option>`).join('')}</select>
    ${P.cab.items.length ? '<button data-act="schrankLeer">Schrank leeren</button>' : ''}${P.cab.bau !== P.land ? `<button data-act="schrankNeu">Auf ${P.land === 'AT' ? 'österreichischen' : 'deutschen'} Aufbau umstellen</button>` : ''}</div>
    <div class="schrankwrap">${schrankSvg()}</div>
    <div class="leiste" style="margin-top:10px">${P.cab.fields.map((F, f) => `<span class="chip">${f + 1}. ${F.t === 'Z' ? (P.cab.bau === 'AT' ? (F.zp ? 'Zählerplatz' : 'Reserveplatz') : 'Zählerfeld') : F.t === 'V' ? 'Verteilerfeld' : 'Kommunikationsfeld'}${F.t === 'V' ? `<button data-act="apz" data-f="${f}" title="Die unteren 300 mm für den Netzbetreiber oder Kommunikation freihalten">${F.apz ? 'APZ entfernen' : 'APZ unten'}</button>` : ''}<button data-act="feldWeg" data-f="${f}" aria-label="Feld ${f + 1} entfernen">Entfernen</button></span>`).join('')}</div>
  </section><aside class="feld seite">
    <h2>${pl.res} % Reserve</h2><div class="balken"><i style="width:${pl.ges ? pl.bel / pl.ges * 100 : 0}%"></i></div><p class="leise" style="margin-top:6px">${zahl(pl.bel)} von ${pl.ges} Teilungseinheiten im Verteilerfeld belegt.</p>
    ${i ? teilInfo(i) : ''}
    ${offen.length ? `<h3>KNX-Geräte zum Einbauen</h3><div class="stapel teile">${offen.map(d => `<button data-neu="knx" data-dev="${d.id}"><span>${esc(d.name)}</span><span class="leise">${prod(d).te} TE</span></button>`).join('')}</div>` : ''}
    <h3>Bauteile</h3><p class="leise">In den Schrank ziehen oder antippen.</p><div class="stapel teile">${Object.entries(TEIL).filter(([k]) => k !== 'knx').map(([k, t]) => `<button data-neu="${k}"><span>${t.n}</span><span class="leise">${zahl(t.te)} TE</span></button>`).join('')}</div>
  </aside></div>`;
}
const umschalter = () => `<div class="leiste"><button data-act="cabModus" data-m="" aria-pressed="${!U.draht}">Bauteile bestücken</button><button data-act="cabModus" data-m="1" aria-pressed="${!!U.draht}">Verkabelung</button></div>`;
function seiteDraht() {
  const m = []; pruefeDraht((s, t, x) => m.push([s, x])); const f = m.filter(x => x[0] === 'f');
  return `<div class="hinweis">Nur zum Planen und Üben. Den echten Zählerkasten darf nur eine befugte Elektrofachkraft verdrahten.</div><div class="spalten"><section>${umschalter()}
    <div class="schrankwrap">${schrankSvg(false, true)}</div>
    <div class="feld" style="margin-top:12px"><h2>${!P.cab.wires.length ? 'Noch keine Leitungen' : f.length ? `${f.length} Fehler in der Verkabelung` : P.cab.echt ? 'Verkabelung ohne Fehler' : 'Verkabelung wird noch nicht geprüft'}</h2>${m.map(([s, x]) => `<div class="meld"><i class="${s}">${s === 'f' ? 'Fehler' : 'Hinweis'}</i><span>${esc(x)}</span></div>`).join('')}</div>
  </section><aside class="feld seite">${drahtPanel()}</aside></div>`;
}
function teilInfo(i) {
  const last = P.points.filter(p => p.ls === i.id), fis = P.cab.items.filter(x => x.k === 'fi'), istLs = i.k === 'ls' || i.k === 'ls3', psus = P.devices.filter(d => prod(d).t === 'psu');
  return `<h3>${esc(teilName(i))}</h3><div class="stapel">${i.dev ? `${foto(geraet(i.dev).prod, 120)}<p class="leise" style="margin:0">${esc(geraet(i.dev).prod)}, ${esc(geraet(i.dev).pa)}</p><button data-act="geh" data-tab="geraete" data-id="${i.dev}">Gerät öffnen</button>` : `<label>Beschriftung<input id="tl" data-in="teil" data-f="label" value="${esc(i.label)}" placeholder="${esc(TEIL[i.k].n)}"></label><label>Nennwert<input id="ta" data-in="teil" data-f="amp" value="${esc(i.amp)}" placeholder="zum Beispiel B16"></label>`}
    ${istLs ? `<label>Hinter welchem FI<select id="tf" data-in="teil" data-f="fi"><option value="">Keiner</option>${fis.map(f => `<option value="${f.id}" ${i.fi === f.id ? 'selected' : ''}>${esc(teilName(f))}</option>`).join('')}</select></label>
      <label>Verbraucher anschließen<select id="tv" data-in="teilLast"><option value="">Auswählen …</option>${[...P.points.filter(p => p.t !== 'fen' && p.ls !== i.id), ...psus.filter(d => d.ls !== i.id)].map(p => `<option value="${p.id}">${esc(p.prod ? p.name : raum(p.room).name + ', ' + p.name)}</option>`).join('')}</select></label>
      <div>${[...last, ...psus.filter(d => d.ls === i.id)].map(p => `<span class="chip">${esc(p.prod ? p.name : raum(p.room).name + ', ' + p.name)}<button data-act="lastWeg" data-id="${p.id}" aria-label="Trennen">×</button></span>`).join('') || '<span class="leise">Noch kein Verbraucher angeschlossen.</span>'}</div>` : ''}
    <button class="weg" data-act="teilWeg" data-id="${i.id}">Aus dem Schrank nehmen</button></div>`;
}
function drahtZiehen(e) {
  const k = e.target.closest('#main [data-kl]'), w = e.target.closest('#main [data-draht]');
  if (!k) { if (w) { U.sel = w.dataset.draht; U.kl = ''; zeichne(); return true; } if (e.target.closest('#schrank') && (U.kl || U.sel)) { U.kl = ''; U.sel = ''; zeichne(); } return false; }
  const t = k.dataset.kl; if (U.kl && U.kl !== t) { verbindeKlemmen(U.kl, t); return true; }
  const war = U.kl === t, a = klemmPos(t), b = document.getElementById('schrank').getBoundingClientRect(), st = [e.clientX, e.clientY]; let weit = false;
  ziehe(e, ev => { if (!weit && Math.hypot(ev.clientX - st[0], ev.clientY - st[1]) < 7) return; weit = true; document.getElementById('ziehdraht')?.setAttribute('d', `M${a.x} ${a.y}L${ev.clientX - b.left} ${ev.clientY - b.top}`); },
    (ab, ev) => { if (ab) return zeichne(); if (!weit) { U.kl = war ? '' : t; U.sel = ''; return zeichne(); } const z = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-kl]')?.dataset.kl; U.kl = ''; if (z && z !== t) verbindeKlemmen(t, z); else zeichne(); });
  return true;
}
function schrankOrt(e, i, dx = 0) {
  const svg = document.getElementById('schrank'); if (!svg) return null; const b = svg.getBoundingClientRect(), x = e.clientX - b.left - dx, y = e.clientY - b.top;
  if (e.clientX < b.left || e.clientX > b.right || y < 0 || y > b.height) return null;
  const f = klemme(Math.floor((x + breite(i) * TE / 2 - 10) / (FB + FG)), 0, P.cab.fields.length - 1), r = klemme(Math.floor((y - 30) / RH), 0, P.cab.rows - 1);
  return { f, r, x: klemme(Math.round((x - feldX(f)) / TE * 2) / 2, 0, 12 - breite(i)) };
}
function schrankZiehen(e) {
  if (e.button > 0) return false;
  if (U.draht) return drahtZiehen(e);
  const nb = e.target.closest('[data-neu]'), tg = e.target.closest('#main [data-teil]'); if (!nb && !tg) return false;
  const vor = JSON.stringify(P), alt = tg && P.cab.items.find(i => i.id === tg.dataset.teil), i = alt || { id: 'neu', k: nb.dataset.neu, ...(nb.dataset.dev ? { dev: nb.dataset.dev } : {}) };
  const start = [e.clientX, e.clientY], dx = tg ? e.clientX - tg.getBoundingClientRect().left : breite(i) * TE / 2; let bewegt = false, geist, ort = null;
  ziehe(e, ev => {
    if (!bewegt && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 6) return;
    if (!bewegt) { bewegt = true; geist = document.createElement('div'); geist.className = 'geist'; geist.textContent = i.dev ? geraet(i.dev).name : TEIL[i.k].n; geist.style.width = breite(i) * TE + 'px'; document.body.append(geist); }
    ort = schrankOrt(ev, i, dx); const ok = ort && passt(i, ort.f, ort.r, ort.x), b = document.getElementById('schrank').getBoundingClientRect();
    geist.style.background = ok ? '' : ort ? '#b3261e' : '#58635c';
    geist.style.left = (ort ? b.left + feldX(ort.f) + ort.x * TE : ev.clientX - dx) + 'px'; geist.style.top = (ort ? b.top + 30 + ort.r * RH + 30 : ev.clientY - 20) + 'px';
  }, abbruch => {
    geist?.remove(); if (abbruch) return;
    if (!bewegt) { if (alt) { U.sel = alt.id; zeichne(); } return; }
    klickSperre = true; setTimeout(() => klickSperre = false, 50);
    if (!ort) { if (alt) sage('Zum Entfernen das Bauteil antippen und „Aus dem Schrank nehmen“ wählen.'); return; }
    if (!passt(i, ort.f, ort.r, ort.x)) { sage(erlaubt(i.k, zone(ort.f, ort.r)) ? 'Dort ist kein Platz frei.' : `${TEIL[i.k].n} darf in diesem Bereich nicht sitzen.`); return; }
    if (alt) Object.assign(alt, ort); else { const { k, dev } = i, neu = { id: nid('s'), k, ...(dev ? { dev } : {}), label: '', amp: '', fi: '', ...ort }; P.cab.items.push(neu); U.sel = neu.id; }
    merke(vor); zeichne();
  });
  return true;
}
