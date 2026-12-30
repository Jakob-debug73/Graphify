// Seiten: Geräte, Gruppenadressen, Simulation, Material, ETS.
const opt = (v, t, w) => `<option value="${esc(v)}" ${v === w ? 'selected' : ''}>${esc(t)}</option>`;

// ---------- Geräte ----------
function flaggen(d) { const s = ladeStatus(d); return [['Adr', s.adr], ['Par', s.par], ['Grp', s.grp]].map(([n, o]) => `<span class="flag ${o ? 'ok' : ''}">${n}</span>`).join(''); }
function seiteGeraete() {
  const d = geraet(U.sel), alt = P.devices.filter(x => !ladeStatus(x).ok).length, orte = [...P.rooms.map(r => [r.id, r.name]), [null, 'Zählerschrank und außen']];
  return `<div class="spalten"><section><div class="leiste">
    <select id="gneu" data-in="geraetKat" aria-label="Gerät hinzufügen" style="width:auto;max-width:100%"><option value="">+ Gerät …</option>${Object.entries(TYPNAME).map(([t, n]) => `<optgroup label="${n}">${Object.entries(PROD).filter(([, p]) => p.t === t).map(([pn, p]) => `<option value="${pn}">${p.n}, ${euro(preis(pn))}</option>`).join('')}</optgroup>`).join('')}</select>
    <button class="haupt" data-act="alleLaden" ${alt ? '' : 'disabled'}>${alt ? mz(alt, 'geändertes Gerät laden', 'geänderte Geräte laden') : 'Alle Geräte sind geladen'}</button></div>
    <p class="leise">Laden überträgt die Einstellungen in die virtuellen Geräte der Simulation. Adr, Par und Grp zeigen, ob Adresse, Parameter und Gruppenadressen geladen sind.</p>
    <div class="feld scroll"><table><thead><tr><th>Adresse</th><th>Gerät</th><th class="nurbreit">Bestellnummer</th><th>Geladen</th></tr></thead><tbody>${orte.map(([id, n]) => { const l = P.devices.filter(x => x.room === id); return l.length ? `<tr class="gruppe"><td colspan="4">${esc(n)}</td></tr>` + l.map(x => `<tr data-act="sel" data-id="${x.id}" class="${x.id === U.sel ? 'an' : ''}"><td class="adr">${esc(x.pa)}</td><td>${esc(x.name)}</td><td class="nurbreit">${esc(x.prod)}</td><td style="white-space:nowrap">${flaggen(x)}</td></tr>`).join('') : ''; }).join('') || '<tr><td colspan="4">Noch keine Geräte. Setze im Haus Räume ein und wähle dort „Automatisch planen“.</td></tr>'}</tbody></table></div></section>
    <aside class="feld seite">${d ? `<h2>${esc(d.name)}</h2>${geraetInfo(d)}` : '<h2>Gerät wählen</h2><p>Links ein Gerät antippen, um Adresse, Parameter, Kanäle und Kommunikationsobjekte zu bearbeiten.</p>'}</aside></div>`;
}
function geraetInfo(d) {
  const p = prod(d), ob = objekte(d), par = PARAM[p.t] || {}, belegt = Math.max(0, ...Object.keys(d.ch).map(Number)), tausch = Object.entries(PROD).filter(([, q]) => q.t === p.t && q.ch >= belegt && (p.t !== 'taster' || q.ch >= Math.max(0, ...Object.keys(d.keys).filter(i => d.keys[i].f !== '-').map(Number))));
  const ziel = o => esc(raum(o.room).name + ', ' + o.name), akt = Object.keys(PUNKT).filter(t => PUNKT[t].akt === p.t), wahl = P.points.filter(q => akt.includes(q.t));
  return `<div class="stapel"><div class="zwei"><label>Physikalische Adresse<input id="dpa" data-in="dev" data-f="pa" value="${esc(d.pa)}"></label><label>Name<input id="dn" data-in="dev" data-f="name" value="${esc(d.name)}"></label></div>
    <label>Produkt<select id="dpr" data-in="devProd">${tausch.map(([pn, q]) => opt(pn, `${q.n} (${pn}), ${euro(preis(pn))}`, d.prod)).join('')}</select></label>
    <div class="leiste" style="margin:4px 0 0"><button class="haupt" data-act="laden" data-id="${d.id}" ${ladeStatus(d).ok ? 'disabled' : ''}>${ladeStatus(d).ok ? 'Geladen' : 'Laden'}</button><button class="weg" data-act="loeGeraet" data-id="${d.id}">Löschen</button></div></div>
    ${Object.keys(par).length ? `<h3>Parameter</h3><div class="zwei">${Object.entries(par).map(([k, q]) => `<label>${q[0]} (${q[2]})<input id="par-${k}" type="number" data-in="par" data-k="${k}" value="${esc(d.par[k] ?? q[1])}"></label>`).join('')}</div>` : ''}
    ${p.t === 'taster' ? `<h3>Tasten</h3>${Object.entries(d.keys).map(([i, k]) => { const z = tasteZiele(k.f); return `<div class="obj"><b>Taste ${i}</b><div class="stapel"><select id="kf${i}" data-in="keyF" data-i="${i}" aria-label="Funktion Taste ${i}">${Object.entries(TASTE).map(([f, n]) => opt(f, n, k.f)).join('')}</select>${z.length ? `<select id="kp${i}" data-in="keyP" data-i="${i}" aria-label="Ziel Taste ${i}"><option value="">Ziel wählen …</option>${P.points.filter(q => z.includes(q.t)).sort((a, b) => (b.room === d.room) - (a.room === d.room)).map(q => `<option value="${q.id}" ${q.id === k.p ? 'selected' : ''}>${ziel(q)}</option>`).join('')}</select>` : ''}</div></div>`; }).join('')}` : ''}
    ${akt.length ? `<h3>Kanäle</h3><div class="stapel">${Array.from({ length: p.ch }, (_, i) => i + 1).map(c => `<label>Kanal ${c}<select id="ch${c}" data-in="kanal" data-c="${c}"><option value="">Frei</option>${wahl.map(q => `<option value="${q.id}" ${d.ch[c] === q.id ? 'selected' : ''}>${ziel(q)}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
    ${ob.length ? `<h3>Kommunikationsobjekte</h3>${ob.filter(o => !/^c\d/.test(o.k) || d.ch[/^c(\d+)/.exec(o.k)[1]]).map(o => `<div class="obj"><b>${o.n}</b> <span class="leise">${DPT[o.dpt]} ${o.dpt}, ${o.f === 'W' ? 'empfängt' : 'sendet'}</span><div>${(d.links[o.k] || []).map(i => adr(i)).filter(Boolean).map(g => `<span class="chip" title="${esc(g.name)}"><span class="adr">${esc(g.a)}</span><button data-act="linkWeg" data-k="${o.k}" data-g="${g.id}" aria-label="${esc(g.a)} trennen">×</button></span>`).join('')}<select id="ln-${o.k.replace('.', '-')}" data-in="linkNeu" data-k="${o.k}" aria-label="Gruppenadresse verbinden" style="min-height:34px;margin-top:4px"><option value="">Adresse verbinden …</option>${P.gas.filter(g => g.dpt === o.dpt && !(d.links[o.k] || []).includes(g.id)).map(g => `<option value="${g.id}">${esc(g.a + ' ' + g.name)}</option>`).join('')}</select></div></div>`).join('')}` : ''}`;
}

// ---------- Gruppenadressen ----------
function teilnehmer(gid) { const o = []; for (const d of P.devices) for (const ob of objekte(d)) if (d.links[ob.k]?.includes(gid)) o.push({ d, ob, s: d.links[ob.k][0] === gid }); return o; }
function seiteGa() {
  const g = adr(U.sel), f = (U.suche || '').toLowerCase(), l = P.gas.filter(x => !f || (x.a + ' ' + x.name).toLowerCase().includes(f)).sort((a, b) => gaNum(a.a) - gaNum(b.a)), t = {};
  l.forEach(x => { const [h, m] = x.a.split('/'); (t[h + '/' + m] = t[h + '/' + m] || []).push(x); });
  return `<div class="spalten"><section><div class="leiste"><input id="gsuche" data-live-in="suche" placeholder="Adresse oder Name suchen" value="${esc(U.suche || '')}" style="width:240px"><button data-act="gaNeu">+ Gruppenadresse</button><button data-act="gaWeg">Unbenutzte löschen</button></div>
    <div class="feld scroll"><table><thead><tr><th>Adresse</th><th>Name</th><th class="nurbreit">Datenpunkttyp</th><th class="z">Geräte</th></tr></thead><tbody>${Object.keys(t).map(k => { const [h, m] = k.split('/'); return `<tr class="gruppe"><td class="adr">${esc(k)}</td><td colspan="3">${esc(hgName(h))}, ${esc(mgName(h, m))}</td></tr>` + t[k].map(x => `<tr data-act="sel" data-id="${x.id}" class="${x.id === U.sel ? 'an' : ''}"><td class="adr">${esc(x.a)}</td><td>${esc(x.name)}</td><td class="nurbreit">${esc(x.dpt)} ${DPT[x.dpt] || ''}</td><td class="z">${new Set(teilnehmer(x.id).map(q => q.d.id)).size}</td></tr>`).join(''); }).join('') || '<tr><td colspan="4">Keine Gruppenadressen gefunden.</td></tr>'}</tbody></table></div></section>
    <aside class="feld seite">${g ? gaInfo(g) : `<h2>${P.gas.length} Gruppenadressen</h2><p>Aufbau: Hauptgruppe für das Gewerk, Mittelgruppe für die Funktion, Untergruppe fortlaufend. „Automatisch planen“ im Haus legt sie an, eigene Adressen kannst du ergänzen.</p>`}</aside></div>`;
}
function gaInfo(g) {
  const [h, m] = g.a.split('/'), tn = teilnehmer(g.id);
  return `<h2>${esc(g.a)}</h2><div class="stapel"><label>Name<input id="gn" data-in="ga" data-f="name" value="${esc(g.name)}"></label><div class="zwei"><label>Adresse<input id="ga" data-in="ga" data-f="a" value="${esc(g.a)}"></label><label>Datenpunkttyp<select id="gd" data-in="ga" data-f="dpt">${Object.entries(DPT).map(([k, n]) => opt(k, `${k} ${n}`, g.dpt)).join('')}${DPT[g.dpt] ? '' : opt(g.dpt, g.dpt, g.dpt)}</select></label></div>
    <div class="zwei"><label>Hauptgruppe ${esc(h)}<input id="gh" data-in="gruppe" data-art="hg" data-k="${esc(h)}" value="${esc(hgName(h))}"></label><label>Mittelgruppe ${esc(m)}<input id="gm" data-in="gruppe" data-art="mg" data-k="${esc(h + '/' + m)}" value="${esc(mgName(h, m))}"></label></div></div>
    <h3>Verbundene Geräte</h3>${tn.map(x => `<div class="obj"><b>${esc(x.d.name)}</b><br>${x.ob.n} <span class="leise">${x.ob.f === 'W' ? 'empfängt' : x.s ? 'sendet' : 'verbunden, sendet auf andere Adresse'}</span> <button data-act="geh" data-tab="geraete" data-id="${x.d.id}" style="min-height:32px">Öffnen</button></div>`).join('') || '<p class="leise">Noch keine.</p>'}
    <p style="margin-top:14px"><button class="weg" data-act="loeGa" data-id="${g.id}">Löschen</button></p>`;
}

// ---------- Simulation ----------
const uhr = s => { const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
const uhrS = s => uhr(s) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function seiteSim() {
  const alt = P.devices.filter(d => !ladeStatus(d).ok).length;
  return `<div class="leiste"><span class="gross" data-live="uhr">${uhr(S.zeit)}</span><button data-act="simStopp" aria-pressed="${S.stopp}">${S.stopp ? 'Weiter' : 'Pause'}</button>${[[1, 'Echtzeit'], [10, '10-fach'], [60, '60-fach'], [600, '600-fach']].map(([v, n]) => `<button data-act="tempo" data-v="${v}" aria-pressed="${S.tempo === v}">${n}</button>`).join('')}<button data-act="simNeu">Neu starten</button></div>
  <div id="simwarn"></div>${alt ? `<div class="hinweis">${mz(alt, 'Gerät ist', 'Geräte sind')} geändert, die Simulation nutzt noch den alten Stand. <button data-act="alleLaden">Jetzt laden</button></div>` : ''}
  <div class="spalten"><section><div class="stock" id="stock">${stockHtml()}</div>
    <div class="feld" style="margin-top:14px"><h2>Umgebung</h2><div class="reg">${regler('zeit', 'Uhrzeit', 0, 86340, 60, uhr(S.zeit), S.zeit)}${regler('taus', 'Außentemperatur', -20, 38, 1, S.taus + ' °C', S.taus)}${regler('wind', 'Wind', 0, 25, 1, S.wind + ' m/s', S.wind)}${regler('wolken', 'Bewölkung', 0, 1, .1, Math.round(S.wolken * 100) + ' %', S.wolken)}</div></div>
    <div class="feld" style="margin-top:14px"><h2>Busmonitor</h2><div class="leiste"><select id="mga" aria-label="Gruppenadresse" style="flex:1 1 200px">${[...P.gas].sort((a, b) => gaNum(a.a) - gaNum(b.a)).map(g => opt(g.id, g.a + ' ' + g.name, U.mga)).join('')}</select><input id="mwert" type="number" aria-label="Wert" value="1" style="width:90px"><button data-act="monSende">Wert senden</button></div><div class="monitor" id="monitor">${monitorHtml()}</div></div>
    <div class="feld" style="margin-top:14px"><h2>Zählerschrank</h2><p class="leise">Ein Bauteil antippen, um es aus- und wieder einzuschalten. Leitungen ohne Spannung sind blass.</p><div class="scroll" id="simschrank">${P.cab.items.length ? schrankSvg(true, U.simkabel !== false && P.cab.wires.length > 0) : '<p>Der Schrank ist noch leer. Bestücke ihn im Bereich Zählerschrank.</p>'}</div></div>
  </section><aside class="feld seite" id="simraum">${simRaum()}</aside></div>`;
}
const regler = (k, n, a, b, s, t, v) => `<label>${n}<output data-live="${k}">${t}</output><input type="range" id="reg-${k}" data-regler="${k}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`;
const stockHtml = () => P.floors.map(f => `<div><h3>${esc(f.name)}</h3>${planSvg(f.id, true)}</div>`).join('');
const monitorHtml = () => S.log.length ? `<table><thead><tr><th>Zeit</th><th>Von</th><th>Adresse</th><th>Name</th><th>Wert</th></tr></thead><tbody>${S.log.slice(0, 60).map(l => `<tr class="${l.rx ? '' : 'tot'}" title="${esc(l.wer)}${l.rx ? '' : ': kein Gerät hört zu'}"><td class="adr">${uhrS(l.zeit)}</td><td class="adr">${esc(l.src)}</td><td class="adr">${esc(l.a)}</td><td>${esc(l.name)}</td><td>${esc(anzeige(l.dpt, l.v))}</td></tr>`).join('')}</tbody></table>` : '<p class="leise">Noch kein Telegramm. Drücke einen Taster.</p>';
function tastenText(d, i) { const k = (d.prog || d).keys[i], p = punkt(k?.p); return k.f === '-' ? 'Frei' : k.f.startsWith('z') ? TASTE[k.f].replace('Zentral: ', '') : `${p ? p.name : ''} ${{ um: '', ein: 'ein', aus: 'aus', dim: '', auf: 'auf', ab: 'ab' }[k.f]}`; }
function simRaum() {
  const r = raum(S.person); if (!r) return '<h2>Niemand im Haus</h2><p>Tippe einen Raum im Plan an. Dann stehst du dort, der Präsenzmelder merkt es und hier erscheinen die Taster des Raums.</p>';
  const ds = P.devices.filter(d => d.room === r.id), t = ds.filter(d => prod(d).t === 'taster'), reg = ds.find(d => prod(d).t === 'rtr'), fe = P.points.filter(p => p.room === r.id && p.t === 'fen');
  return `<h2>${esc(r.name)}</h2>${t.map(d => `<div class="wippe" style="grid-template-columns:repeat(${prod(d).ch > 1 ? 2 : 1},minmax(0,1fr))">${Object.keys(d.keys).map(i => `<button data-taste="${d.id}:${i}">${esc(tastenText(d, i))}</button>`).join('')}</div>`).join('') || '<p class="leise">Kein Taster in diesem Raum.</p>'}
    ${t.length ? '<p class="leise">Kurz drücken schaltet oder stoppt, lang drücken dimmt oder fährt die Jalousie.</p>' : ''}
    ${reg ? `<label>Soll-Temperatur<output data-live="soll" style="float:right;font-weight:600"></output><input type="range" id="simsoll" data-soll="${reg.id}" min="15" max="26" step="0.5" value="${S.dev[reg.id].soll}"></label>` : ''}
    ${fe.length ? `<div class="stapel" style="margin:10px 0">${fe.map(p => `<button data-act="fenster" data-id="${p.id}" data-fen="${p.id}">Fenster öffnen</button>`).join('')}</div>` : ''}
    <h3>Zustand</h3><dl class="werte" id="simwerte"></dl><button data-act="gehRaus">Haus verlassen</button>`;
}
function simWerte() {
  const r = raum(S.person); if (!r) return ''; const z = [['Temperatur', anzeige('9.001', S.rm[r.id].temp)]];
  for (const p of P.points.filter(p => p.room === r.id)) { const q = S.pt[p.id], s = punktEin(p); if (p.t === 'fen') continue; z.push([p.name, !s && p.t !== 'jal' ? 'Ohne Strom' : p.t === 'dim' ? Math.round(q.wert) + ' %' : p.t === 'jal' ? (q.ziel !== null ? 'fährt, ' : '') + Math.round(q.pos) + ' % zu' : p.t === 'heiz' ? 'Ventil ' + Math.round(q.ventil) + ' %' : q.on ? 'Ein' : 'Aus']); }
  return z.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
}
let simNr = -1;
function simAnzeige() {
  const $ = s => document.querySelector(s), live = (k, t) => document.querySelectorAll(`[data-live="${k}"]`).forEach(e => { if (e.textContent !== t) e.textContent = t; });
  $('#stock').innerHTML = stockHtml(); live('uhr', uhr(S.zeit)); live('zeit', uhr(S.zeit)); live('taus', S.taus + ' °C'); live('wind', S.wind + ' m/s'); live('wolken', Math.round(S.wolken * 100) + ' %'); live('zaehler', S.kwh.toFixed(2).replace('.', ',') + ' kWh');
  const rz = $('#reg-zeit'); if (rz && document.activeElement !== rz) rz.value = S.zeit;
  if (simNr !== S.nr) { simNr = S.nr; $('#monitor').innerHTML = monitorHtml(); }
  const w = $('#simwerte'); if (w) w.innerHTML = simWerte();
  const so = $('#simsoll'); if (so) live('soll', zahl(S.dev[so.dataset.soll].soll) + ' °C');
  document.querySelectorAll('[data-fen]').forEach(b => { const p = punkt(b.dataset.fen), t = (S.pt[p.id].offen ? 'Schließen: ' : 'Öffnen: ') + p.name; if (b.textContent !== t) b.textContent = t; });
  document.querySelectorAll('[data-taste]').forEach(b => { const [d, i] = b.dataset.taste.split(':'); b.classList.toggle('led', !!S.dev[d]?.val[`t${i}.st`]); });
  const k = echt() && jetztNetz().ausgeloest, t = k ? 'Kurzschluss in der Verkabelung: Die Vorzählersicherung hat ausgelöst. Der Fehler steht unter „Zählerschrank“, „Verkabelung“.' : !busEin() ? 'Der KNX-Bus ist ohne Spannung. Prüfe Spannungsversorgung, FI und Leitungsschutzschalter im Schrank unten.' : S.schleife ? 'Zu viele Telegramme auf einmal. Vermutlich lösen sich zwei Geräte gegenseitig aus.' : '', h = t ? `<div class="hinweis">${t}</div>` : '';
  if ($('#simwarn').innerHTML !== h) $('#simwarn').innerHTML = h;
}

// ---------- Material ----------
function seiteMaterial() {
  const m = material(), u = UST[P.land], v = vorschlaege(), ges = m.sum + m.sumS + m.sumE;
  const zeile = x => `<tr><td class="z">${x.n}</td><td>${esc(x.name)}<br><span class="leise">${esc(x.pn)}${x.eigen ? ', eigener Preis' : ''}</span></td><td class="z"><input id="pr-${esc(x.pn.replace(/\W/g, '_'))}" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(x.pn)}" value="${x.eur ?? ''}" placeholder="offen" style="width:100px;text-align:right"></td><td class="z">${x.eur == null ? 'offen' : euro(x.n * x.eur)}</td></tr>`;
  return `<div class="spalten"><section class="stapel" style="gap:16px">
    <div class="feld"><h2>Bauteilvorschläge für dein Haus</h2><div class="leiste"><label style="flex:1 1 220px">Schaltaktoren<select id="pref" data-in="pref">${opt('preis', 'Günstigste Ausführung', P.pref)}${opt('robust', 'Für hohe Einschaltströme (C-Last)', P.pref)}</select></label></div>
      <div class="scroll"><table><thead><tr><th>Aufgabe</th><th class="z">Kanäle</th><th>Vorschlag</th><th class="z">Preis</th><th></th></tr></thead><tbody>${v.map(x => { const same = x.kan >= x.n && x.ist.map(d => d.prod).sort().join() === [...x.best.l].sort().join(), z = {}; x.best.l.forEach(p => z[p] = (z[p] || 0) + 1); return `<tr><td>${TYPNAME[x.t]}</td><td class="z">${x.n}</td><td>${Object.entries(z).map(([p, n]) => `${n} × ${PROD[p].n}<br><span class="leise">${p}</span>`).join('<br>') || 'Nicht mehr nötig'}</td><td class="z">${euro(x.best.eur)}${!same && x.ist.length ? `<br><span class="leise">jetzt ${euro(x.istEur)}</span>` : ''}</td><td>${same ? 'Eingeplant' : `<button data-act="umbauen" data-t="${x.t}">Übernehmen</button>`}</td></tr>`; }).join('') || '<tr><td colspan="5">Setze im Haus zuerst Verbraucher in die Räume.</td></tr>'}</tbody></table></div></div>
    <div class="feld"><h2>KNX-Geräte</h2><div class="scroll"><table><thead><tr><th class="z">Stück</th><th>Artikel</th><th class="z">Preis in €</th><th class="z">Summe</th></tr></thead><tbody>${m.knx.map(zeile).join('')}</tbody></table></div></div>
    ${m.extra.length ? `<div class="feld"><h2>Weitere Bauteile aus der Suche</h2><p class="leise">Diese Teile zählen zur Summe, nehmen aber nicht an der Simulation teil.</p><div class="scroll"><table><tbody>${m.extra.map(x => zeile(x).replace('</tr>', `<td class="z" style="white-space:nowrap"><button data-act="extraN" data-id="${esc(x.pn)}" data-d="-1" aria-label="Eins weniger">−</button> <button data-act="extraN" data-id="${esc(x.pn)}" data-d="1" aria-label="Eins mehr">+</button></td></tr>`)).join('')}</tbody></table></div></div>` : ''}
    <div class="feld"><h2>Schrankbauteile</h2><p class="leise">Für diese Teile liegt keine Preisliste vor. Trage deine Einkaufspreise ein, dann zählen sie zur Summe.</p><div class="scroll"><table><tbody>${m.schrank.map(zeile).join('') || '<tr><td>Der Schrank ist noch leer.</td></tr>'}</tbody></table></div></div>
  </section><aside class="feld seite"><p style="margin:0">Summe netto</p><div class="gross">${euro(ges)}</div><p>${euro(ges * (1 + u / 100))} mit ${u} % USt.</p>${m.offen + m.offenE ? `<p class="hinweis">${mz(m.offen + m.offenE, 'Bauteil hat noch keinen Preis und fehlt', 'Bauteile haben noch keinen Preis und fehlen')} in der Summe.</p>` : ''}
    <button class="haupt" data-act="expMaterial">Stückliste speichern</button> <button data-act="geh" data-tab="bauteilsuche" data-id="">Bauteile suchen</button><h3>Woher die Preise kommen</h3><p>Listenpreise des Herstellers MDT: <a href="${PREIS_QUELLE.url}">${PREIS_QUELLE.name}</a>, abgerufen am ${PREIS_QUELLE.abruf}. Händler liegen oft darunter.</p><p>knx.org zeigt zertifizierte Geräte, aber keine Preise. Deshalb kommt von dort nur der Verweis auf den <a href="https://www.knx.org/de/gerate">Gerätekatalog</a>.</p></aside></div>`;
}

// ---------- ETS ----------
function seiteEts() {
  const m = pruefe(), n = { f: 0, w: 0, i: 0 }; m.forEach(x => n[x.s]++);
  return `<div class="spalten"><section class="stapel" style="gap:16px"><div class="feld"><h2>${n.f ? `${n.f} Fehler vor der Übergabe beheben` : n.w ? 'Keine Fehler, aber Warnungen' : 'Das Projekt ist bereit'}</h2>
      ${m.map(x => `<div class="meld"><i class="${x.s}">${{ f: 'Fehler', w: 'Warnung', i: 'Hinweis' }[x.s]}</i><span>${esc(x.text)}</span><button data-act="geh" data-tab="${x.tab}" data-id="${x.ziel || ''}">Öffnen</button></div>`).join('') || '<p>Keine Meldungen.</p>'}</div>
    <div class="feld"><h2>So kommt der Plan in die ETS</h2><ol style="padding-left:20px;margin:0"><li>Gruppenadressen als XML speichern.</li><li>In der ETS ein Projekt mit dreistufigen Gruppenadressen anlegen, dort „Gruppenadressen“ mit der rechten Maustaste anklicken und importieren. Gleiche Adressen werden dabei überschrieben.</li><li>Geräte aus dem Onlinekatalog einfügen und die physikalischen Adressen aus der Geräteliste eintragen.</li><li>Objekte nach der Geräteliste mit den Gruppenadressen verbinden, Parameter einstellen und Geräte programmieren.</li></ol></div></section>
    <aside class="feld seite"><h2>Übergabe</h2><div class="stapel"><button class="haupt" data-act="expXml" ${P.gas.length ? '' : 'disabled'}>Gruppenadressen für ETS (XML)</button><button data-act="expGeraete">Geräteliste mit Verknüpfungen (CSV)</button><button data-act="impXml">Gruppenadressen aus ETS einlesen</button></div>
    <h3>Was direkt geht und was nicht</h3><p>Die ETS nimmt Gruppenadressen aus dieser App an. Geräte, Parameter und Verknüpfungen lassen sich nicht über diese Datei übertragen.</p><p>Das Laden in dieser App programmiert nur die virtuellen Geräte der Simulation. An echte Geräte wird nichts gesendet.</p><p class="leise">Der Export ist nach dem ETS-Format gebaut, aber noch nicht mit einer echten ETS getestet. Probiere ihn zuerst in einem leeren Projekt aus.</p></aside></div>`;
}
