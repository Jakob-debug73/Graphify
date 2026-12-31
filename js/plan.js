// Grundriss: Zeichnen für den Editor (Haus) und die Simulation, dazu die Seite "Haus".
const M = 100;                                      // 1 Meter = 100 Zeicheneinheiten
const pt = o => ({ x: (raum(o.room).x + o.x) * M, y: (raum(o.room).y + o.y) * M });

// Form eines Zeichens. o: Lage im Raum r, S0: Zustand in der Simulation, n: Tasten
function zeichenForm(t, o, r, S0, n) {
  const quer = o.y === 0 || o.y === r.h, dreh = quer ? 0 : 90; let g = '';
  if (t === 'licht' || t === 'dim') g = `<circle class="l" r="19"/><path class="o" d="M-13-13L13 13M13-13L-13 13"/>` + (t === 'dim' ? '<path class="o" d="M-26 22L26-22M26-22l-10 1M26-22l-4 9"/>' : '');
  if (t === 'dose') { const w = [[o.y, 180], [r.h - o.y, 0], [o.x, 90], [r.w - o.x, 270]].sort((a, b) => a[0] - b[0])[0][1]; g = `<g transform="rotate(${w}) translate(0 12)"><path class="l" d="M-19 9a19 19 0 0 1 38 0z"/><path class="o" d="M0-10v-13M-14-23h28"/></g>`; }
  if (t === 'heiz') g = '<rect class="l" x="-27" y="-15" width="54" height="30" rx="4"/><path class="o" d="M-14-15v30M0-15v30M14-15v30"/>';
  if (t === 'jal') { const p = S0 ? S0.pos : 0; g = `<g transform="rotate(${dreh})"><rect class="l" x="-55" y="-11" width="110" height="22"/>${S0 ? `<rect x="-55" y="-11" width="${110 * p / 100}" height="22" fill="var(--schiene)"/>` : ''}<path class="o" d="M-55 0h110${S0 && S0.pos ? '' : 'M-35-11v22M0-11v22M35-11v22'}"/></g>`; }
  if (t === 'fen') g = `<g transform="rotate(${dreh})">${S0?.offen ? '<path class="o" d="M-34 0L-6-36" style="stroke:var(--rot);stroke-width:9"/>' : ''}<path class="l" d="M0-15L14 11h-28z"/></g>`;
  if (t === 'taster') {  g = '<rect class="l" x="-20" y="-20" width="40" height="40" rx="5"/>' + (n > 2 ? '<path class="o" d="M0-20v40M-20 0h40"/>' : '<path class="o" d="M-20 0h40"/>'); }
  if (t === 'rtr') g = '<rect class="l" x="-20" y="-20" width="40" height="40" rx="5"/><path class="o" d="M0 12v-22M-7 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0"/>';
  if (t === 'pir') g = '<circle class="l" r="19"/><path class="o" d="M-11 5a12 12 0 0 1 22 0M-5 9a6 6 0 0 1 10 0"/>';
  if (!g) g = '<rect class="l" x="-20" y="-20" width="40" height="40"/>';
  return g;
}
function symbol(o, sim) {
  const d = !!o.prod, t = d ? prod(o).t : o.t, { x, y } = pt(o), r = raum(o.room), S0 = sim && !d ? S.pt[o.id] : null;
  const ein = S0 && punktEin(o) && (t === 'licht' || t === 'dose' ? S0.on : t === 'dim' ? S0.wert > 0 : t === 'heiz' ? S0.ventil > 0 : false);
  const g = zeichenForm(t, o, r, S0, d && t === 'taster' ? prod(o).ch : 0);
  const an = (sim ? U.pop : U.sel) === o.id, na = d ? o.name : `${r.name}, ${o.name}`;
  return `<g class="sy ${ein ? 'ein' : ''} ${an ? 'an' : ''} ${sim ? '' : 'zieh'}" data-obj="${o.id}" ${sim ? 'style="cursor:pointer"' : ''} transform="translate(${x} ${y})" aria-label="${esc(na)}"><circle r="32" fill="transparent"/>${g}</g>`;
}
const raumHell = r => { const l = P.points.filter(p => p.room === r.id && (p.t === 'licht' || p.t === 'dim') && punktEin(p)); return Math.min(1, l.reduce((s, p) => s + (p.t === 'dim' ? S.pt[p.id].wert / 100 : S.pt[p.id].on ? 1 : 0), 0)); };

function planSvg(fid, sim) {
  const rs = P.rooms.filter(r => r.floor === fid), ids = new Set(rs.map(r => r.id));
  const W = Math.max(sim ? 5 : 11, ...rs.map(r => r.x + r.w)), H = Math.max(sim ? 4 : 9, ...rs.map(r => r.y + r.h)), rand = 60;
  const tag = sim ? Math.min(1, tageslicht() / 12000) : 1;
  const zi = rs.map(r => {
    const hell = sim ? raumHell(r) : 0, an = sim ? S.person === r.id : U.sel === r.id;
    return `<g data-raum="${r.id}"><rect class="r ${an ? 'an' : ''} ${sim ? '' : 'zieh'} ${BODENART[r.typ] || ''}" x="${r.x * M}" y="${r.y * M}" width="${r.w * M}" height="${r.h * M}"/>${sim ? `<rect x="${r.x * M + 6}" y="${r.y * M + 6}" width="${r.w * M - 12}" height="${r.h * M - 12}" fill="#0c1830" opacity="${(.36 * (1 - tag) * (1 - hell)).toFixed(2)}" pointer-events="none"/><rect x="${r.x * M + 6}" y="${r.y * M + 6}" width="${r.w * M - 12}" height="${r.h * M - 12}" fill="#ffc21a" opacity="${(hell * .38).toFixed(2)}" pointer-events="none"/>` : ''}
    <text x="${r.x * M + 20}" y="${r.y * M + 47}" font-size="30" font-weight="600" pointer-events="none">${esc(r.name)}</text>
    <text x="${r.x * M + 20}" y="${r.y * M + r.h * M - 20}" font-size="25" pointer-events="none">${sim ? S.rm[r.id].temp.toFixed(1).replace('.', ',') + ' °C' : `${zahl(r.w)} × ${zahl(r.h)} m`}</text>
    ${!sim && an ? `<rect class="zieh" data-griff="${r.id}" x="${(r.x + r.w) * M - 26}" y="${(r.y + r.h) * M - 26}" width="52" height="52" rx="8" fill="var(--gruen)" style="cursor:nwse-resize"/>` : ''}</g>`;
  }).join('');
  const obj = [...P.points, ...P.devices].filter(o => o.room && ids.has(o.room)).map(o => symbol(o, sim)).join('');
  let wer = ''; if (sim && ids.has(S.person)) { const r = raum(S.person), x = (r.x + r.w / 2) * M, y = (r.y + r.h / 2 + .45) * M; wer = `<g pointer-events="none" fill="var(--gruen)" stroke="var(--blatt)" stroke-width="5"><path d="M${x - 24} ${y + 46}a24 30 0 0 1 48 0z"/><circle cx="${x}" cy="${y}" r="17"/></g>`; }
  return `<svg class="plan" data-plan="${fid}" viewBox="${-rand} ${-rand} ${W * M + 2 * rand} ${H * M + 2 * rand}" role="img" aria-label="Grundriss ${esc(by(P.floors, fid).name)}"><defs><pattern id="mm${fid}${sim ? 's' : ''}" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="var(--raster)" stroke-width="2"/></pattern></defs><rect x="${-rand}" y="${-rand}" width="100%" height="100%" fill="url(#mm${fid}${sim ? 's' : ''})"/>${zi}${obj}${wer}</svg>`;
}

const BODENART = { 'Wohnzimmer': 'holz', 'Schlafzimmer': 'holz', 'Kinderzimmer': 'holz', 'Büro': 'holz', 'Küche': 'stein', 'Flur': 'stein', 'Technikraum': 'stein', 'Bad': 'nass', 'WC': 'nass' };
// ---------- Zeichenleiste: antippen setzt in den gewählten Raum, ziehen setzt genau dort, wo man loslässt ----------
const ZEICHEN = [['licht', 'Licht'], ['dim', 'Dimmbar'], ['dose', 'Steckdose'], ['taster', 'Taster'], ['jal', 'Jalousie'], ['fen', 'Kontakt'], ['heiz', 'Heizung'], ['rtr', 'Regler'], ['pir', 'Präsenz']];
const zeichenSvg = t => `<svg viewBox="-34 -34 68 68" aria-hidden="true"><g class="sy" transform="${t === 'jal' ? 'scale(.58)' : t === 'dose' ? 'translate(0 -4)' : ''}">${zeichenForm(t, t === 'jal' || t === 'fen' ? { x: 1, y: 0 } : { x: 1, y: 1.9 }, { w: 2, h: 2 }, null, 4)}</g></svg>`;
const zeichenLeiste = () => `<div class="zeichen" role="toolbar" aria-label="Zeichen">${ZEICHEN.map(([t, n]) => `<button data-zeichen="${t}" ${RAUMGERAET[t] ? `data-act="geraetNeu" data-pn="${stdGeraet(t)}"` : `data-act="punktNeu" data-t="${t}"`}>${zeichenSvg(t)}<span>${n}</span></button>`).join('')}</div>`;
function zeichenZiehen(e) {
  const b = e.target.closest('[data-zeichen]'); if (!b || e.button > 0) return false; const t = b.dataset.zeichen, sx = e.clientX, sy = e.clientY; let geist = null;
  const ort = ev => { const s = document.querySelector('#planbox svg'); if (!s || !el('planbox').contains(document.elementFromPoint(ev.clientX, ev.clientY))) return null; const m = s.getScreenCTM(), x = (ev.clientX - m.e) / m.a / M, y = (ev.clientY - m.f) / m.d / M, r = P.rooms.find(r => r.floor === U.floor && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); return r && { r, x: x - r.x, y: y - r.y }; };
  ziehe(e, ev => { if (!geist && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return; if (!geist) { geist = document.createElement('div'); geist.className = 'zgeist'; geist.innerHTML = zeichenSvg(t); document.body.append(geist); } geist.style.left = ev.clientX + 'px'; geist.style.top = ev.clientY + 'px'; geist.classList.toggle('nein', !ort(ev)); },
    (ab, ev) => { if (!geist) return; geist.remove(); if (ab) return; klickSperre = true; setTimeout(() => klickSperre = false, 50); const z = ort(ev); if (!z) return sage('Zieh das Zeichen in einen Raum.'); tu(() => { const o = RAUMGERAET[t] ? neuesGeraet(stdGeraet(t), z.r.id) : neuerPunkt(z.r.id, t); o.x = klemme(Math.round(z.x * 10) / 10, .3, z.r.w - .3); o.y = klemme(Math.round(z.y * 10) / 10, .3, z.r.h - .3); if (amRand(o)) anWand(o); U.sel = o.id; }); });
  return true;
}

// ---------- Seite Haus ----------
function seiteHaus() {
  if (!by(P.floors, U.floor)) U.floor = P.floors[0].id;
  const F = by(P.floors, U.floor), R = raum(U.sel) || raum(punkt(U.sel)?.room) || raum(geraet(U.sel)?.room);
  return `<div class="spalten"><section>
    <div class="leiste">${P.floors.map(f => `<button data-act="floor" data-id="${f.id}" aria-pressed="${f.id === U.floor}">${esc(f.name)}</button>`).join('')}<button data-act="floorNeu">+ Geschoss</button>
    <select id="raumneu" data-in="raumNeu" aria-label="Raum hinzufügen" style="width:auto"><option value="">+ Raum …</option>${Object.keys(RAUMTYP).map(t => `<option>${t}</option>`).join('')}<option>Leerer Raum</option></select>
    <button class="haupt" data-act="autoplan" title="Aktoren ergänzen, Kanäle zuordnen und Taster belegen">Automatisch planen</button><button class="haupt" data-act="drei">In 3D ansehen</button><button data-act="scanAuf">Raum scannen</button></div>
    <div class="planreihe">${zeichenLeiste()}<div id="planbox">${planSvg(U.floor)}</div></div>
    <p class="leise" style="margin-top:8px">Zeichen aus der Leiste in den Raum ziehen oder antippen, dann kommt es in den gewählten Raum. Räume und Zeichen lassen sich verschieben. Am grünen Griff lässt sich der gewählte Raum vergrößern.</p>
  </section><aside class="feld seite">${hausInfo(F, R)}</aside></div>`;
}
function hausInfo(F, R) {
  const p = punkt(U.sel), d = geraet(U.sel);
  if (p) {
    const k = kanalVon(p.id), ga = P.gas.filter(g => g.ref.startsWith(p.id + ':')), ls = P.cab.items.filter(i => i.k === 'ls' || i.k === 'ls3');
    return `<button data-act="sel" data-id="${p.room}">Zurück zu ${esc(raum(p.room).name)}</button><h2 style="margin-top:12px">${esc(p.name)}</h2><div class="stapel">
      <label>Name<input id="pn" data-in="feld" data-art="points" data-f="name" value="${esc(p.name)}"></label>
      ${PUNKT[p.t].w ? `<label>Leistung in Watt<input id="pw" type="number" min="0" data-in="feld" data-art="points" data-f="w" value="${p.w}"></label>` : ''}
      ${p.t !== 'fen' ? `<label>Stromkreis<select id="pls" data-in="feld" data-art="points" data-f="ls"><option value="">Noch keiner</option>${ls.map(i => `<option value="${i.id}" ${p.ls === i.id ? 'selected' : ''}>${esc(teilName(i))}</option>`).join('')}</select></label>` : ''}</div>
      ${infoFeld(p.id)}<h3>Kanal</h3><p>${k ? `${esc(k.d.name)}, ${kanalName(k.c)} <button data-act="geh" data-tab="geraete" data-id="${k.d.id}">Öffnen</button>` : 'Noch nicht zugeordnet. „Automatisch planen“ erledigt das.'}</p>
      ${ga.length ? `<h3>Gruppenadressen</h3><table>${ga.map(g => `<tr><td class="adr">${esc(g.a)}</td><td>${esc(g.name)}</td></tr>`).join('')}</table>` : ''}
      <p style="margin-top:14px"><button class="weg" data-act="loePunkt" data-id="${p.id}">Löschen</button></p>`;
  }
  if (d && d.room) return `<button data-act="sel" data-id="${d.room}">Zurück zu ${esc(raum(d.room).name)}</button><h2 style="margin-top:12px">${esc(d.name)}</h2>${geraetInfo(d)}`;
  if (R) {
    const hier = P.points.filter(p => p.room === R.id), dev = P.devices.filter(d => d.room === R.id), v = RAUMTYP[R.typ], fehlt = v ? raumFehlt(R) : [];
    return `<h2>${esc(R.name)}</h2><div class="stapel"><label>Name<input id="rn" data-in="feld" data-art="rooms" data-f="name" value="${esc(R.name)}"></label>
      <div class="zwei"><label>Breite in m<input id="rw" type="number" step="0.5" min="1" max="30" data-in="feld" data-art="rooms" data-f="w" value="${R.w}"></label><label>Tiefe in m<input id="rh" type="number" step="0.5" min="1" max="30" data-in="feld" data-art="rooms" data-f="h" value="${R.h}"></label></div>
      <label>Raumart für Vorschläge<select id="rt" data-in="feld" data-art="rooms" data-f="typ"><option value="">Keine</option>${Object.keys(RAUMTYP).map(t => `<option ${t === R.typ ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      ${fehlt.length ? `<h3>Vorschlag für ${esc(R.typ)}</h3><p>${fehlt.map(([t, n]) => `${n} × ${esc(PUNKT[t]?.n || PROD[stdGeraet(t)].n)}${RAUMGERAET[t] ? `, ${euro(preis(stdGeraet(t)) * n)}` : ''}`).join('<br>')}</p><button data-act="raumVorschlag" data-id="${R.id}">Vorschlag übernehmen</button>` : ''}
      <p style="margin-top:12px"><button data-act="ordnen" data-id="${R.id}">Symbole ordnen</button></p>
      <h3>Im Raum</h3>${hier.length + dev.length ? `<div class="stapel" style="gap:4px">${[...hier, ...dev].map(o => `<button data-act="sel" data-id="${o.id}" style="text-align:left;font-weight:500">${esc(o.name)}</button>`).join('')}</div>` : '<p class="leise">Noch nichts eingebaut.</p>'}
      <p style="margin-top:14px"><button class="weg" data-act="loeRaum" data-id="${R.id}">Raum löschen</button></p>`;
  }
  return `<h2>${esc(F.name)}</h2><label>Name des Geschosses<input id="fn" data-in="floorName" value="${esc(F.name)}"></label>
    <p style="margin-top:12px">${P.rooms.some(r => r.floor === F.id) ? 'Wähle einen Raum im Plan, um Licht, Jalousien, Taster und mehr einzusetzen.' : 'Füge oben den ersten Raum hinzu. Er bringt passende Vorschläge für seine Ausstattung mit.'}</p>
    ${P.floors.length > 1 ? '<button class="weg" data-act="floorWeg">Geschoss löschen</button>' : ''}`;
}
function raumFehlt(R) {
  return Object.entries(raumBedarf(R.typ)).map(([t, n]) => [t, n - (PUNKT[t] ? P.points.filter(p => p.room === R.id && p.t === t).length : P.devices.filter(d => d.room === R.id && prod(d).t === t).length)]).filter(([, n]) => n > 0);
}

// Ziehen im Editor
function planZiehen(e) {
  const svg = e.target.closest('#planbox svg'); if (!svg || e.button > 0) return false;
  const g = e.target.closest('[data-griff]'), ob = e.target.closest('[data-obj]'), rg = e.target.closest('[data-raum]');
  const id = g ? g.dataset.griff : ob ? ob.dataset.obj : rg ? rg.dataset.raum : ''; if (!id) { if (U.sel) { U.sel = ''; zeichne(); } return true; }
  const o = raum(id) || punkt(id) || geraet(id), m = svg.getScreenCTM(), start = [e.clientX, e.clientY], alt = { x: o.x, y: o.y, w: o.w, h: o.h, room: o.room }, vor = JSON.stringify(P); let bewegt = false;
  const run = v => Math.round(v * 2) / 2, fein = v => Math.round(v * 10) / 10;
  ziehe(e, ev => {
    const dx = (ev.clientX - start[0]) / m.a / M, dy = (ev.clientY - start[1]) / m.d / M; if (!bewegt && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) < 5) return; bewegt = true;
    if (g) { o.w = klemme(run(alt.w + dx), 1, 30); o.h = klemme(run(alt.h + dy), 1, 30); raumEinpassen(o); }
    else if (!ob) { o.x = klemme(run(alt.x + dx), 0, 40); o.y = klemme(run(alt.y + dy), 0, 40); }
    else {
      const a = raum(alt.room), ax = a.x + alt.x + dx, ay = a.y + alt.y + dy, ziel = P.rooms.find(r => r.floor === U.floor && ax >= r.x && ax <= r.x + r.w && ay >= r.y && ay <= r.y + r.h);
      if (ziel && !o.prog && !kanalVon(o.id) && ziel.id !== o.room) o.room = ziel.id;
      const r = raum(o.room); o.x = klemme(fein(ax - r.x), .3, r.w - .3); o.y = klemme(fein(ay - r.y), .3, r.h - .3); if (amRand(o)) anWand(o);
    }
    U.sel = id; document.getElementById('planbox').innerHTML = planSvg(U.floor);
  }, () => { U.sel = id; if (bewegt) { merke(vor); } zeichne(); });
  return true;
}
function raumEinpassen(r) { for (const o of [...P.points, ...P.devices]) if (o.room === r.id) { const w = amRand(o), q = w ? 0 : .3; o.x = klemme(o.x, q, r.w - q); o.y = klemme(o.y, q, r.h - q); if (w) anWand(o); } }
