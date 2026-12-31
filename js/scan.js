// Räume mit der Handykamera messen. Alles rechnet im Gerät, Bilder verlassen es nicht.
// Weg 1 (live): Kamera und Neigung. Vom Standpunkt aus Boden-Ecken anpeilen, der Abstand folgt aus Kamerahöhe und Winkel.
// Weg 2 (Foto): bekannte Maße (zum Beispiel eine Tür) im Foto markieren, daraus folgt die Länge der Wand.
const SCAN = { auf: false, schritt: 'start', h: 1.4, raumH: 2.5, d: null, ecken: [], ding: [], foto: 0, mass: {} };
const SCANDING = { jal: 'Fenster', dose: 'Steckdose', taster: 'Taster', licht: 'Lampe' };

// ---------- Rechnen ----------
// Blickrichtung der Rückkamera aus den Winkeln des Handys: x Ost, y Nord, z oben
function blickAus(a, b, g) { const r = Math.PI / 180, ca = Math.cos(a * r), sa = Math.sin(a * r), cb = Math.cos(b * r), sb = Math.sin(b * r), cg = Math.cos(g * r), sg = Math.sin(g * r); return [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -(cb * cg)]; }
// Punkt am Boden, der Plan zeigt nach unten statt nach Norden; null, wenn das Handy nicht zum Boden zeigt oder der Punkt zu weit weg ist
function bodenPunkt(d, h) { if (!d || d[2] > -.08) return null; const t = h / -d[2]; return [d[0] * t, -d[1] * t]; }
// Rechteck in die Ecken legen: Hauptrichtung aus den Kanten, dann Breite und Tiefe
function rechteckAus(p) {
  let c = 0, s = 0; const n = p.length, kanten = n === 3 ? [[0, 1], [1, 2]] : p.map((_, i) => [i, (i + 1) % n]); for (const [i, j] of kanten) { const x = p[j][0] - p[i][0], y = p[j][1] - p[i][1], l = Math.hypot(x, y), w = Math.atan2(y, x) * 4; c += l * Math.cos(w); s += l * Math.sin(w); }
  const w = Math.atan2(s, c) / 4, dreh = ([x, y]) => [x * Math.cos(w) + y * Math.sin(w), -x * Math.sin(w) + y * Math.cos(w)], q = p.map(dreh), mitte = (l, a, b) => (l[a] + l[b]) / 2;
  const seite = k => { const l = q.map(v => v[k]).sort((a, b) => a - b); return n === 4 ? [mitte(l, 0, 1), mitte(l, 2, 3)] : [l[0], l.at(-1)]; }, [x0, x1] = seite(0), [y0, y1] = seite(1);
  return { w: x1 - x0, h: y1 - y0, dreh, x0, y0, stand: [-x0, -y0] };
}
// Gegenstand an der Wand: Blick waagrecht bis zur Wand verlängern. Lampe: bis zur Decke
function dingOrt(R, d, t, h, raumH) {
  const [vx, vy] = R.dreh([d[0], -d[1]]); let [x, y] = R.stand;
  if (t === 'licht' && d[2] > .1) { const k = (raumH - h) / d[2]; x += vx * k; y += vy * k; }
  else { let k = Infinity; if (vx > 1e-6) k = Math.min(k, (R.w - x) / vx); if (vx < -1e-6) k = Math.min(k, -x / vx); if (vy > 1e-6) k = Math.min(k, (R.h - y) / vy); if (vy < -1e-6) k = Math.min(k, -y / vy); if (Number.isFinite(k) && k > 0) { x += vx * k; y += vy * k; } }
  return [klemme(x, 0, R.w), klemme(y, 0, R.h)];
}
// Abbildung von vier Bildpunkten auf ein Rechteck b × h; liefert eine Funktion Bildpunkt → Meter oder null
function wandAbbildung(q, b, h) {
  const z = [[0, 0], [b, 0], [b, h], [0, h]], A = []; q.forEach(([x, y], i) => { const [u, v] = z[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let i = 0; i < 8; i++) { let p = i; for (let j = i; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (Math.abs(A[p][i]) < 1e-9) return null; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < 8; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < 9; k++) A[j][k] -= f * A[i][k]; } }
  const m = A.map((r, i) => r[8] / r[i]); return ([x, y]) => { const n = m[6] * x + m[7] * y + 1; return [(m[0] * x + m[1] * y + m[2]) / n, (m[3] * x + m[4] * y + m[5]) / n]; };
}
function wandLaenge(f) { const m = wandAbbildung(f.p.slice(0, 4), f.b / 100, f.h / 100); if (!m) return null; const l = Math.abs(m(f.p[5])[0] - m(f.p[4])[0]); return Number.isFinite(l) && l > .2 && l < 40 ? l : null; }
const aufFuenf = v => Math.round(v * 20) / 20, meter = v => v.toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';

// ---------- Fenster ----------
function scanAuf() { let e = el('scan'); if (!e) { e = document.createElement('div'); e.id = 'scan'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Raum scannen'); document.body.append(e); e.addEventListener('input', scanEin); e.addEventListener('change', scanEin); e.addEventListener('pointerdown', scanGriff); } Object.assign(SCAN, { auf: true, schritt: 'start', ecken: [], ding: [], foto: 0, mass: {}, bilder: [], name: '', typ: '', meld: '' }); e.hidden = false; scanZeichne(); }
function scanZu() { scanAus(); SCAN.auf = false; for (const b of SCAN.bilder || []) if (b?.url) URL.revokeObjectURL(b.url); SCAN.bilder = []; const e = el('scan'); if (e) { e.hidden = true; e.innerHTML = ''; } }
function scanAus() { SCAN.strom?.getTracks().forEach(t => t.stop()); SCAN.strom = null; removeEventListener('deviceorientation', scanLage); cancelAnimationFrame(SCAN.bild); }
function scanLage(e) { if (e.beta == null || e.gamma == null) return; const d = blickAus(e.alpha || 0, e.beta, e.gamma); SCAN.d = SCAN.d ? SCAN.d.map((v, i) => v * .75 + d[i] * .25) : d; SCAN.lage = true; }
const scanKopf = (t, z) => `<div class="popk"><h2>${t}</h2><button data-act="scanZu" aria-label="Schließen">×</button></div>${SCAN.meld ? `<p class="h3meld x">${esc(SCAN.meld)}</p>` : ''}${z || ''}`;
const scanZahl = (id, n, v, min, max, st = .05) => `<label>${n}<input id="${id}" data-scan="${id}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${st}" value="${v}"></label>`;
function scanZeichne() {
  const e = el('scan'), s = SCAN.schritt; e.className = s;
  if (s === 'start') e.innerHTML = `<div class="scanblatt">${scanKopf('Raum scannen')}
    <section><h3>Mit der Kamera rundum</h3><p>Stell dich in die Mitte. Ziele auf jede Ecke am Boden. Geht am Handy im Browser.</p><div class="zwei">${scanZahl('scanh', 'Kamera über dem Boden in m', SCAN.h, .5, 2.2)}${scanZahl('scanr', 'Raumhöhe in m', SCAN.raumH, 2, 6)}</div><p class="leise">Halte das Handy beim Messen immer gleich hoch. Miss die Höhe einmal nach, dann stimmen die Maße besser.</p><button class="haupt breit" data-act="scanLive">Kamera starten</button></section>
    <section><h3>Mit Fotos</h3><p>Fotografiere zwei Wände. Auf jedem Foto muss etwas mit bekannten Maßen sein, zum Beispiel eine Tür.</p><button class="breit" data-act="scanFoto">Mit Fotos messen</button></section>
    <p class="leise">Das Ergebnis ist ein Rechteck und nur ungefähr. Miss für die Bestellung mit dem Maßband nach. Bilder bleiben auf deinem Gerät.</p></div>`;
  if (s === 'live') { e.innerHTML = `<video id="scanv" playsinline muted autoplay></video><svg id="scanziel" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="22"/><path d="M-40 0h30M10 0h30M0-40v30M0 10v30"/><circle r="2"/></svg><div id="scantext" role="status"></div><svg id="scanplan" viewBox="-100 -100 200 200" aria-label="Grundriss"></svg><button id="scanx" data-act="scanZu" aria-label="Schließen">×</button><div id="scanknopf"></div>`; const v = el('scanv'); v.srcObject = SCAN.strom; v.play?.().catch(() => { }); scanKnoepfe(); scanLauf(); }
  if (s === 'foto') { const f = SCAN.bilder[SCAN.foto], w = SCAN.foto ? 'Tiefe' : 'Breite', l = f && wandLaenge(f);
    e.innerHTML = `<div class="scanblatt weit">${scanKopf(`Foto ${SCAN.foto + 1} von 2: ${w}`)}${!f ? `<p>Fotografiere ${SCAN.foto ? 'eine Wand daneben, also um die Ecke' : 'eine Wand von Ecke zu Ecke'}. Stell dich möglichst gerade davor.</p><label class="knopf haupt breit">Foto aufnehmen oder auswählen<input type="file" accept="image/*" id="scanf" ${matchMedia('(pointer:coarse)').matches ? 'capture="environment"' : ''}></label>`
      : `<p>Zieh die gelben Punkte auf die vier Ecken der Tür. Zieh die roten Punkte auf die zwei Enden der Wand am Boden.</p><div id="scanbild" style="aspect-ratio:${f.bw}/${f.bh};max-width:calc(62vh * ${f.bw / f.bh})"><img src="${f.url}" alt="Foto der Wand"><svg viewBox="0 0 ${f.bw} ${f.bh}"></svg><div id="scanlupe" hidden></div></div><div class="leiste" style="margin-top:10px">${[['Tür', 80, 200], ['Fenster', 100, 120], ['Blatt A4 quer', 29.7, 21]].map(([n, b, h]) => `<button data-act="scanMass" data-b="${b}" data-h="${h}" aria-pressed="${f.b === b && f.h === h}">${n}</button>`).join('')}</div><div class="zwei">${scanZahl('scanb', 'Breite in cm', f.b, 5, 600, .1)}${scanZahl('scanhh', 'Höhe in cm', f.h, 5, 400, .1)}</div><p class="gross" id="scanlang">${l ? w + ' ' + meter(l) : 'Punkte prüfen'}</p><div class="leiste"><button class="haupt" data-act="scanFotoOk">Weiter</button><button data-act="scanFotoNeu">Anderes Foto</button></div>`}
      ${SCAN.foto && !f ? '<button class="breit" data-act="scanFotoOhne">Tiefe selbst eintragen</button>' : ''}</div>`; if (f) scanPunkte(); }
  if (s === 'fertig') { const R = SCAN.R, n = Object.entries(SCANDING).map(([t, w]) => [SCAN.ding.filter(d => d.t === t).length, w]).filter(x => x[0]);
    e.innerHTML = `<div class="scanblatt">${scanKopf('Raum fertig gemessen')}<svg class="scanerg" viewBox="${-.3} ${-.3} ${R.w + .6} ${R.h + .6}">${`<rect width="${R.w}" height="${R.h}"/>`}${SCAN.ding.map(d => { const [x, y] = scanOrt(d); return `<circle class="${d.t}" cx="${x}" cy="${y}" r=".13"/>`; }).join('')}</svg>
    <div class="zwei">${scanZahl('scanw', 'Breite in m', aufFuenf(R.w), 1, 30)}${scanZahl('scant', 'Tiefe in m', aufFuenf(R.h), 1, 30)}</div><label>Raum<select id="scantyp" data-scan="scantyp">${[...Object.keys(RAUMTYP), 'Leerer Raum'].map(t => `<option ${t === SCAN.typ ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${n.length ? `<p style="margin-top:10px">Gefunden: ${n.map(([z, w]) => `${z} × ${w}`).join(', ')}</p>` : ''}<button class="haupt breit" data-act="scanRaum">Raum anlegen</button><button class="breit" data-act="scanAuf">Nochmal messen</button></div>`; }
}
const scanOrt = d => { const [x, y] = dingOrt(SCAN.R0, d.d, d.t, SCAN.h, SCAN.raumH); return [x / SCAN.R0.w * SCAN.R.w, y / SCAN.R0.h * SCAN.R.h]; };
function scanKnoepfe() {
  const k = el('scanknopf'); if (!k) return; const n = SCAN.ecken.length;
  k.innerHTML = SCAN.phase === 'ding' ? `<div>${Object.entries(SCANDING).map(([t, w]) => `<button data-act="scanDing" data-t="${t}">${w} ${SCAN.ding.filter(d => d.t === t).length || ''}</button>`).join('')}</div><div><button data-act="scanZurueck" ${SCAN.ding.length ? '' : 'disabled'}>Letztes weg</button><button class="haupt" data-act="scanFertig">Fertig</button></div>`
    : `<div><button class="haupt gross_" data-act="scanEcke">Ecke ${n + 1} setzen</button></div><div><button data-act="scanZurueck" ${n ? '' : 'disabled'}>Letzte weg</button><button data-act="scanWeiter" ${n > 2 ? '' : 'disabled'}>Alle Ecken gesetzt</button></div>`;
}
function scanLauf() {
  if (!SCAN.auf || SCAN.schritt !== 'live') return; const d = SCAN.d, ding = SCAN.phase === 'ding', p = bodenPunkt(d, SCAN.h), weit = p && Math.hypot(...p) > 12, t = el('scantext'), pl = el('scanplan'); if (!pl) return;
  const s = !SCAN.lage ? 'Bewege das Handy ein wenig.' : ding ? 'Bleib stehen. Ziele auf Fenster, Steckdose, Taster oder Lampe und tippe unten darauf.' : !p || weit ? 'Ziele auf eine Ecke am Boden.' : `${meter(Math.hypot(...p))} bis zum Zielpunkt`; if (t.textContent !== s) t.textContent = s;
  const e = SCAN.ecken, alle = [[0, 0], ...e, ...(p && !weit && !ding ? [p] : [])], m = Math.max(1.5, ...alle.map(q => Math.max(Math.abs(q[0]), Math.abs(q[1])))), z = q => `${(q[0] / m * 85).toFixed(1)},${(q[1] / m * 85).toFixed(1)}`;
  pl.innerHTML = `<rect x="-100" y="-100" width="200" height="200" rx="10"/>${e.length ? `<path class="${ding ? 'zu' : ''}" d="M${[...e, ...(!ding && p && !weit ? [p] : [])].map(z).join('L')}${ding ? 'Z' : ''}"/>` : ''}${e.map(q => `<circle r="6" cx="${z(q).split(',')[0]}" cy="${z(q).split(',')[1]}"/>`).join('')}<circle class="ich" r="7"/>${d ? `<path class="bl" d="M0 0L${(d[0] * 40).toFixed(1)} ${(-d[1] * 40).toFixed(1)}"/>` : ''}`;
  SCAN.bild = requestAnimationFrame(scanLauf);
}
// ---------- Foto ----------
function scanPunkte() {
  const f = SCAN.bilder[SCAN.foto], s = document.querySelector('#scanbild svg'); if (!s) return; const r = Math.max(f.bw, f.bh) * .02, p = f.p;
  s.innerHTML = `<path class="tuer" stroke-width="${r / 5}" d="M${p.slice(0, 4).map(q => q.join(' ')).join('L')}Z"/><path class="wand" stroke-width="${r / 5}" d="M${p[4].join(' ')}L${p[5].join(' ')}"/>${p.map((q, i) => `<g data-punkt="${i}" class="${i > 3 ? 'w' : ''}" transform="translate(${q.join(' ')})"><circle r="${r * 2.2}" fill="transparent"/><circle class="k" r="${r}" stroke-width="${r / 4}"/><path d="M${-r / 2} 0h${r}M0 ${-r / 2}v${r}" stroke-width="${r / 6}"/></g>`).join('')}`;
  const l = wandLaenge(f); if (el('scanlang')) el('scanlang').textContent = l ? (SCAN.foto ? 'Tiefe ' : 'Breite ') + meter(l) : 'Punkte prüfen';
}
function scanGriff(e) {
  const g = e.target.closest('[data-punkt]'); if (!g) return; e.preventDefault(); const f = SCAN.bilder[SCAN.foto], i = +g.dataset.punkt, box = el('scanbild').getBoundingClientRect(), k = f.bw / box.width, sx = e.clientX, sy = e.clientY, [ax, ay] = f.p[i], lu = el('scanlupe');
  const geh = ev => { f.p[i] = [klemme(ax + (ev.clientX - sx) * k, 0, f.bw), klemme(ay + (ev.clientY - sy) * k, 0, f.bh)]; const [x, y] = f.p[i], z = 2.5; lu.hidden = false; lu.style.cssText = `background-image:url("${f.url}");background-size:${box.width * z}px ${box.height * z}px;background-position:${55 - x / k * z}px ${55 - y / k * z}px;${x < f.bw / 2 ? 'right' : 'left'}:6px`; scanPunkte(); };
  ziehe(e, geh, () => { lu.hidden = true; });
}
function scanFotoLesen(datei) {
  const url = URL.createObjectURL(datei), b = new Image(); b.onload = () => { const w = b.naturalWidth, h = b.naturalHeight; SCAN.meld = ''; SCAN.bilder[SCAN.foto] = { url, bw: w, bh: h, b: SCAN.bilder[0]?.b || 80, h: SCAN.bilder[0]?.h || 200, p: [[.42, .3], [.58, .3], [.58, .8], [.42, .8], [.06, .82], [.94, .82]].map(([x, y]) => [x * w, y * h]) }; scanZeichne(); };
  b.onerror = () => { URL.revokeObjectURL(url); SCAN.meld = 'Dieses Bild lässt sich nicht öffnen. Nimm ein JPG.'; scanZeichne(); }; b.src = url;
}
function scanEin(e) {
  const t = e.target; if (t.id === 'scanf') { if (e.type === 'change' && t.files[0]) scanFotoLesen(t.files[0]); return; } const v = +String(t.value).replace(',', '.'); if (t.dataset.scan === 'scantyp') SCAN.typ = t.value; if (!Number.isFinite(v) || v <= 0) return;
  const f = SCAN.bilder?.[SCAN.foto]; switch (t.dataset.scan) { case 'scanh': SCAN.h = klemme(v, .5, 2.2); break; case 'scanr': SCAN.raumH = klemme(v, 2, 6); break; case 'scanb': f.b = v; scanPunkte(); break; case 'scanhh': f.h = v; scanPunkte(); break; case 'scanw': SCAN.R.w = klemme(v, 1, 30); break; case 'scant': SCAN.R.h = klemme(v, 1, 30); }
}
function scanErgebnis(R0) { scanAus(); SCAN.R0 = R0; SCAN.R = { w: klemme(aufFuenf(R0.w), 1, 30), h: klemme(aufFuenf(R0.h), 1, 30) }; SCAN.typ = SCAN.typ || 'Wohnzimmer'; SCAN.schritt = 'fertig'; SCAN.meld = ''; scanZeichne(); }
const SCANAKT = {
  scanAuf, scanZu,
  scanLive: async () => {
    const nein = t => { scanAus(); if (!SCAN.auf) return; SCAN.meld = t; SCAN.schritt = 'start'; scanZeichne(); }, um = ' Nimm sonst „Mit Fotos messen“.'; SCAN.meld = ''; SCAN.lage = false; SCAN.d = null; SCAN.ecken = []; SCAN.ding = []; SCAN.phase = 'ecke';
    try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return nein('Ohne Bewegungssensor geht das Messen nicht. Erlaube „Bewegung und Ausrichtung“.' + um); } catch { return nein('Der Bewegungssensor ist hier gesperrt. Öffne die App im Browser am Handy, nicht in der Claude-App.' + um); }
    if (!navigator.mediaDevices?.getUserMedia) return nein('Die Kamera ist hier nicht verfügbar. Öffne die App im Browser am Handy.' + um);
    let st; try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (x) { return nein(x.name === 'NotFoundError' ? 'Hier ist keine Kamera.' + um : 'Die Kamera ist nicht erlaubt. Erlaube sie und versuch es noch einmal. In der Claude-App geht das nicht, öffne die App dafür im Browser am Handy.' + um); }
    if (!SCAN.auf) { st.getTracks().forEach(t => t.stop()); return; } SCAN.strom = st; addEventListener('deviceorientation', scanLage); SCAN.schritt = 'live'; scanZeichne();
    setTimeout(() => { if (SCAN.auf && SCAN.schritt === 'live' && !SCAN.lage) nein('Dieses Gerät meldet keine Neigung. Am Computer geht das nicht.' + um); }, 2500);
  },
  scanEcke: () => { const p = bodenPunkt(SCAN.d, SCAN.h); if (!p || Math.hypot(...p) > 12) return sage('Ziele auf eine Ecke am Boden.'); if (SCAN.ecken.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < .25)) return sage('Diese Ecke hast du schon.'); SCAN.ecken.push(p); navigator.vibrate?.(30); scanKnoepfe(); },
  scanWeiter: () => { const R = rechteckAus(SCAN.ecken); if (R.w < .8 || R.h < .8) return sage('Der Raum ist zu schmal. Setze die Ecken noch einmal.'); SCAN.phase = 'ding'; scanKnoepfe(); },
  scanDing: d => { if (!SCAN.d) return; SCAN.ding.push({ t: d.t, d: [...SCAN.d] }); navigator.vibrate?.(30); scanKnoepfe(); },
  scanZurueck: () => { (SCAN.phase === 'ding' ? SCAN.ding : SCAN.ecken).pop(); scanKnoepfe(); },
  scanFertig: () => scanErgebnis(rechteckAus(SCAN.ecken)),
  scanFoto: () => { SCAN.schritt = 'foto'; SCAN.foto = 0; SCAN.meld = ''; SCAN.ding = []; scanZeichne(); },
  scanMass: d => { const f = SCAN.bilder[SCAN.foto]; f.b = +d.b; f.h = +d.h; scanZeichne(); },
  scanFotoNeu: () => { const f = SCAN.bilder[SCAN.foto]; URL.revokeObjectURL(f.url); SCAN.bilder[SCAN.foto] = null; scanZeichne(); },
  scanFotoOk: () => { const l = wandLaenge(SCAN.bilder[SCAN.foto]); if (!l) return sage('Zieh die Punkte genauer auf Tür und Wand.'); if (!SCAN.foto) { SCAN.mass.w = l; SCAN.foto = 1; return scanZeichne(); } scanErgebnis({ w: SCAN.mass.w, h: l }); },
  scanFotoOhne: () => scanErgebnis({ w: SCAN.mass.w, h: 4 }),
  scanRaum: () => { const { w, h } = SCAN.R, orte = SCAN.ding.map(d => [d.t, scanOrt(d)]), v = SCAN.typ; let id;
    tu(() => { const r = neuerRaum(v, w, h); id = r.id; for (const [t, [x, y]] of orte) { const o = t === 'taster' ? neuesGeraet(stdGeraet('taster'), r.id) : neuerPunkt(r.id, t); o.x = klemme(x, 0, w); o.y = klemme(y, 0, h); if (t !== 'licht') anWand(o); } U.sel = r.id; }); scanZu(); gehe('haus', id); sage(`Raum angelegt: ${meter(w)} × ${meter(h)}.`); }
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && SCAN.auf) scanZu(); });
