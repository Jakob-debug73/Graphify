// Bedienfeld in der Simulation: öffnet sich direkt neben dem angetippten Bauteil.
const popZiel = () => U.pop && (punkt(U.pop) || geraet(U.pop));
function bediene(p, fn, v) {
  if (istLox()) { if (!kanalVon(p.id)) return sage(`${p.name} hat noch keinen Ausgang. „Automatisch planen“ im Haus erledigt das.`); const t = loxHand(p, fn, v); if (t) sage(t); return simAnzeige(); }
  const k = kanalVon(p.id), g = P.gas.find(g => g.ref === p.id + ':' + fn);
  if (!k || !g) return sage(`${p.name} hängt noch an keinem Aktor. „Automatisch planen“ im Haus erledigt das.`);
  if (!busEin()) return sage('Der KNX-Bus ist ohne Spannung.');
  if (!(S.rx[g.a] || []).length) return sage('Der Aktor ist noch nicht geladen. Lade die Geräte zuerst.');
  S.q.push({ src: '1.1.250', wer: 'Bedienfeld', a: g.a, v }); bus(); simAnzeige();
}
const popKnopf = (a, t, w = '') => `<button data-pop="${a}" data-w="${w}">${t}</button>`;
function popSteuer(p) {
  const id = p.id, r = S.pt[id];
  if (p.t === 'licht' || p.t === 'dose') return `<div class="popz">${popKnopf('sw:' + id, 'Ein', 1)}${popKnopf('sw:' + id, 'Aus', 0)}</div>`;
  if (p.t === 'dim') return `<div class="popz">${popKnopf('sw:' + id, 'Ein', 1)}${popKnopf('sw:' + id, 'Aus', 0)}</div><label>Helligkeit<output data-popwert="${id}"></output><input type="range" min="0" max="100" value="${Math.round(r.wert)}" data-popreg="val:${id}"></label>`;
  if (p.t === 'jal') return `<div class="popz">${popKnopf('ud:' + id, 'Auf', 0)}${popKnopf('stopp:' + id, 'Stopp')}${popKnopf('ud:' + id, 'Ab', 1)}</div><label>Geschlossen<output data-popwert="${id}"></output><input type="range" min="0" max="100" value="${Math.round(r.pos)}" data-popreg="pos:${id}"></label>`;
  if (p.t === 'fen') return `<div class="popz"><button data-pop="fen:${id}" data-popfen="${id}"></button></div>`;
  return '';
}
const popRegler = d => `<label>Soll-Temperatur<output data-popsoll="${d}"></output><input type="range" min="15" max="26" step="0.5" value="${sollVon(d)}" data-soll="${d}"></label>`;
function popZustand(o) {
  if (o.prod) {
    const t = prod(o).t; if (!busAn(o)) return istLox() ? 'Ohne 24 V' : 'Ohne Busspannung'; if (!o.prog) return istLox() ? 'Noch nicht eingelernt' : 'Noch nicht geladen';
    return t === 'rtr' && o.room ? 'Im Raum ' + anzeige('9.001', S.rm[o.room].temp) : t === 'pir' ? (S.dev[o.id].an ? 'Bewegung erkannt' : 'Keine Bewegung') : t === 'taster' ? 'Bereit' : 'In Betrieb';
  }
  const r = S.pt[o.id]; if (o.t === 'fen') return r.offen ? 'Offen' : 'Geschlossen'; if (!punktEin(o)) return 'Ohne Strom';
  return o.t === 'dim' ? (r.wert > 0 ? `Ein, ${Math.round(r.wert)} %` : 'Aus') : o.t === 'jal' ? `${r.ziel !== null ? 'Fährt, ' : ''}${Math.round(r.pos)} % geschlossen` : o.t === 'heiz' ? `Ventil ${Math.round(r.ventil)} % offen` : r.on ? 'Ein' : 'Aus';
}
function popHtml(o) {
  const r = raum(o.room); let h = '';
  if (!o.prod) { h = popSteuer(o); if (o.t === 'heiz') { const g = reglerIm(o.room); h = g ? popRegler(g) : '<p class="leise">In diesem Raum fehlt ein Raumregler.</p>'; } }
  else {
    const t = prod(o).t, i = P.cab.items.find(i => i.dev === o.id);
    if (t === 'taster') h = `${wippeHtml(o)}<p class="leise">${istLox() ? 'Lang drücken dimmt. Ein zweiter Druck stoppt die Jalousie.' : 'Lang drücken dimmt oder fährt die Jalousie.'}</p>`;
    else if (t === 'rtr') { const g = reglerIm(o.room); h = g ? popRegler(g) : ''; }
    else if (t === 'pir') h = `<div class="popz"><button data-pop="da:${o.id}" data-popda="${o.room}"></button></div>`;
    else { const l = Object.entries(o.ch).map(([c, p]) => [c, punkt(p)]).filter(([, p]) => p); h = l.map(([c, p]) => `<div class="obj"><b>${kanalName(c)}: ${esc(raum(p.room).name)}, ${esc(p.name)}</b> <span class="leise" data-popst="${p.id}"></span>${popSteuer(p)}</div>`).join(''); }
    if (i) h += `<p style="margin:10px 0 0"><button data-pop="strom:${i.id}" data-popstrom="${i.id}"></button></p>`;
  }
  return `<div class="popk"><h2>${esc(o.name)}</h2>${infoKnopf(o.id)}<button data-pop="zu" aria-label="Schließen">×</button></div><p class="leise">${r ? esc(r.name) + ', ' : ''}<b data-popst="${o.id}"></b></p>${h}`;
}
function popOrt() {
  const b = el('simpop'), z = document.querySelector(`#stock [data-obj="${U.pop}"]`) || document.querySelector(`#simschrank [data-teil="${P.cab.items.find(i => i.dev === U.pop)?.id}"]`); if (!z) return popZu();
  const q = (z.querySelector('.rahmen') || z).getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, vw = document.documentElement.clientWidth, nav = el('reiter').getBoundingClientRect(), unten = nav.top > 100, vl = unten ? 8 : nav.right + 8, vh = unten ? nav.top : innerHeight; mx = v => Math.max(vl, Math.min(vw - w - 8, v)), oben = Math.max(8, document.querySelector('.zeile').getBoundingClientRect().bottom + 8), my = v => Math.max(oben, Math.min(vh - h - 8, v));
  // Von allen Seiten die nehmen, die Platz hat und die wenigsten anderen Bauteile verdeckt
  const andere = [...document.querySelectorAll('#stock [data-obj]')].filter(e => e !== z).map(e => e.getBoundingClientRect()), mitteX = mx(q.left + q.width / 2 - w / 2), mitteY = my(q.top + q.height / 2 - 40);
  const orte = [[q.right + 10, mitteY], [q.left - w - 10, mitteY], [mitteX, q.bottom + 10], [mitteX, q.top - h - 10]].map(([x, y]) => [x, y, (x < vl || x + w > vw - 8 ? 1000 : 0) + (y < oben || y + h > vh - 8 ? 100 : 0) + andere.filter(r => r.left < x + w && r.right > x && r.top < y + h && r.bottom > y).length]);
  let [x, y] = orte.reduce((a, o) => o[2] < a[2] ? o : a); x = mx(x); y = Math.max(oben, y);
  b.style.left = x + scrollX + 'px'; b.style.top = y + scrollY + 'px';
}
function popAuf(id) { U.pop = id; const o = popZiel(); if (!o) return popZu(); const b = el('simpop'); b.innerHTML = popHtml(o); b.hidden = false; b.setAttribute('aria-label', o.name); popLive(); popOrt(); simAnzeige(); }
const popAuf_ = () => { popLive(); popOrt(); };
function popZu() { U.pop = ''; el('simpop').hidden = true; }
function popLive() {
  const o = popZiel(), b = el('simpop'); if (b.hidden) return; if (!o || U.tab !== 'simulation') return popZu();
  const alle = (s, f) => b.querySelectorAll(s).forEach(f), text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  alle('[data-popst]', e => text(e, popZustand(punkt(e.dataset.popst) || geraet(e.dataset.popst))));
  alle('[data-popreg]', e => { const p = punkt(e.dataset.popreg.split(':')[1]), v = Math.round(p.t === 'dim' ? S.pt[p.id].wert : S.pt[p.id].pos); if (document.activeElement !== e) e.value = v; });
  alle('[data-popwert]', e => { const p = punkt(e.dataset.popwert), s = b.querySelector(`[data-popreg$=":${p.id}"]`); text(e, (document.activeElement === s ? s.value : Math.round(p.t === 'dim' ? S.pt[p.id].wert : S.pt[p.id].pos)) + ' %'); });
  alle('[data-popsoll]', e => text(e, zahl(sollVon(e.dataset.popsoll)) + ' °C')); alle('[data-popfen]', e => text(e, S.pt[e.dataset.popfen].offen ? 'Fenster schließen' : 'Fenster öffnen'));
  alle('[data-popda]', e => text(e, S.person === e.dataset.popda ? 'Raum verlassen' : 'Raum betreten')); alle('[data-popstrom]', e => text(e, S.aus.has(e.dataset.popstrom) ? 'Gerät einschalten' : 'Gerät ausschalten'));
  alle('[data-pop^="sw:"]', e => { const r = S.pt[e.dataset.pop.slice(3)]; e.setAttribute('aria-pressed', (r.on ? '1' : '0') === e.dataset.w); });
}
document.addEventListener('click', e => {
  const b = e.target.closest('#simpop [data-pop]'); if (!b) return; const [a, id] = b.dataset.pop.split(':');
  if (a === 'zu') { popZu(); return simAnzeige(); }
  if (a === 'sw' || a === 'ud') bediene(punkt(id), a, +b.dataset.w);
  if (a === 'stopp') { if (S.pt[id].ziel !== null) bediene(punkt(id), 'stp', 0); }
  if (a === 'fen') { fenster(id); simAnzeige(); }
  if (a === 'da') { const r = geraet(id).room; S.person = S.person === r ? '' : r; el('simraum').innerHTML = simRaum(); simAnzeige(); }
  if (a === 'strom') schalteTeil(id);
});
document.addEventListener('change', e => { const d = e.target.dataset.popreg; if (d) { const [a, id] = d.split(':'); e.target.blur(); bediene(punkt(id), a, +e.target.value); } });
document.addEventListener('input', e => { if (e.target.dataset.popreg) popLive(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && U.pop) popZu(); });
document.addEventListener('pointerdown', e => { if (U.pop && !e.target.closest('#simpop,[data-obj],[data-teil],#toast')) popZu(); });
addEventListener('resize', () => { if (typeof U !== 'undefined' && U.pop) popOrt(); });
