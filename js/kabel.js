// Verkabelung im Zählerschrank: Klemmen, Leitungen, automatisches Verdrahten, Stromweg und Prüfung.
// Aderfarben Österreich: Zählerzuleitung schwarz, Zählerableitung braun, N hellblau, PE grün-gelb.
const ADER = { sw: ['Schwarz', '#1c1c1c'], br: ['Braun', '#8a4b1c'], gr: ['Grau', '#8d959b'], bl: ['Hellblau', '#2b8fe0'], gg: ['Grün-gelb', '#2e9a3c'], br_: ['Bus rot', '#e0261b'], bs_: ['Bus schwarz', '#555'], or: ['24 V orange', '#f07d1a'], ow: ['0 V orange-weiß', '#c9a27c'] };
const QUER = [0.8, 1.5, 2.5, 4, 6, 10, 16, 25];
const zaehlerFeld = () => P.cab.fields.findIndex(f => f.zp);
const zfReihen = () => { const f = zaehlerFeld(), l = []; if (f >= 0) for (let r = 0; r < P.cab.rows; r++) if (zone(f, r) === 'zf') l.push(r); return l; };

// Klemmen eines Bauteils: k Schlüssel, x 0..1 über die Breite, s Seite (o oben, u unten), n Beschriftung
function klemmen(i) {
  const v = (l, s, a = 0, b = 1) => l.map((q, j) => ({ k: q[0], n: q[1] ?? q[0], s, x: a + (b - a) * (j + .5) / l.length }));
  switch (i.k) {
    case 'hlk': return v([['L1'], ['L2'], ['L3'], ['N'], ['PE']], 'o');
    case 'vor': return [...v([['2'], ['4'], ['6']], 'o'), ...v([['1'], ['3'], ['5']], 'u')];
    case 'zak': return v([['e1', 'E1'], ['e2', 'E2'], ['e3', 'E3'], ['n', 'N'], ['a1', 'A1'], ['a2', 'A2'], ['a3', 'A3']], 'u');
    case 'hs': case 'ls3': return [...v([['2'], ['4'], ['6']], 'o'), ...v([['1'], ['3'], ['5']], 'u')];
    case 'spd': return v([['L1'], ['L2'], ['L3'], ['N'], ['PE']], 'u');
    case 'fi': return [...v([['1'], ['3'], ['5'], ['N1', 'N']], 'o'), ...v([['2'], ['4'], ['6'], ['N2', 'N']], 'u')];
    case 'ls': return [...v([['2']], 'o'), ...v([['1']], 'u')];
    case 'lsn': return [...v([['2'], ['N2', 'N']], 'o'), ...v([['1'], ['N1', 'N']], 'u')];
    case 'ls2': return [...v([['2'], ['N2', '4']], 'o'), ...v([['1'], ['N1', '3']], 'u')];
    case 'ls3n': return [...v([['2'], ['4'], ['6'], ['N2', 'N']], 'o'), ...v([['1'], ['3'], ['5'], ['N1', 'N']], 'u')];
    case 'nkl': return v([1, 2, 3, 4, 5].map(j => ['n' + j, 'N']), 'u');
    case 'pe': return v([1, 2, 3, 4, 5, 6].map(j => ['p' + j, 'PE']), 'u');
    case 'knx': {
      const d = geraet(i.dev), p = d && prod(d); if (!p) return []; const rb = Object.hasOwn(REGBILD, d.prod) ? REGBILD[d.prod] : null, b = v([['+'], ['-', '−']], 'u', 0, Math.min(1, 2 / p.te)); if (rb) { b[0].x = rb[0]; b[1].x = rb[1]; } const gr = rb?.[2] || [.04, .96];
      if (p.t === 'psu') return [...v([['L'], ['N'], ['PE']], 'o', ...gr), ...b];
      if (['ip', 'bin', 'wetter', 'ext', 'mess'].includes(p.t)) return b;
      return [...Array.from({ length: p.ch }, (_, j) => j + 1).filter(c => d.ch[c]).map(c => ({ k: 'L' + c, n: 'L' + c, s: 'o', x: gr[0] + (gr[1] - gr[0]) * (c - .5) / p.ch })), ...b];
    }
    default: return [];
  }
}
const pseudoZaehler = () => ({ id: 'z0', k: 'zak' });
const kabelTeil = id => id === 'z0' ? (zaehlerFeld() >= 0 ? pseudoZaehler() : null) : P.cab.items.find(i => i.id === id);
function klemme_(t) { const [id, k] = t.split(':'), i = kabelTeil(id); return i && klemmen(i).find(q => q.k === k) ? { i, k, q: klemmen(i).find(q => q.k === k) } : null; }
const klName = t => { const x = klemme_(t); return x ? `${x.i.id === 'z0' ? 'Zähler' : teilName(x.i)}, Klemme ${x.q.n}` : 'Unbekannt'; };
function putzeDraehte() { if (P.cab.wires?.length) P.cab.wires = P.cab.wires.filter(w => klemme_(w.a) && klemme_(w.b)); }

// ---------- Soll-Verdrahtung ----------
const SCHRITT = ['Hauptleitungsklemme zur Vorzählersicherung', 'Vorzählersicherung und N zum Zähler', 'Zähler zur Nachzähler-Hauptsicherung', 'Hauptsicherung und N zu FI und Überspannungsschutz', 'Schutzleiter zur PE-Leiste', 'FI zu N-Leiste und Leitungsschutzschaltern', 'Stromkreise zu den Aktoren und zur KNX-Versorgung', 'KNX-Busleitung zu allen Geräten im Schrank'];
const schrittName = i => istLox() ? [6, 7].includes(i) ? ['Stromkreise zu den Relais, Dimmern und zum Netzteil', '24 V zu Miniserver und Extensions, Link und Tree laufen mit'][i - 6] : SCHRITT[i] : SCHRITT[i];
function sollDraehte() {
  const o = [], it = P.cab.items, eins = k => it.find(i => i.k === k), add = (s, a, b, f, q) => o.push({ s, a, b, f, q });
  const hlk = eins('hlk'), vor = eins('vor'), hs = eins('hs'), pe = eins('pe'), spd = it.filter(i => i.k === 'spd'), fis = it.filter(i => i.k === 'fi'), z = zaehlerFeld() >= 0, F = ['br', 'sw', 'gr'], sk = [0, 1, 2];
  if (hlk && vor) sk.forEach(j => add(0, `${hlk.id}:L${j + 1}`, `${vor.id}:${2 * j + 1}`, 'sw', 16));
  if (vor && z) sk.forEach(j => add(1, `${vor.id}:${2 * j + 2}`, `z0:e${j + 1}`, 'sw', 10));
  if (hlk && z) add(1, `${hlk.id}:N`, 'z0:n', 'bl', 10);
  if (z && hs) sk.forEach(j => add(2, `z0:a${j + 1}`, `${hs.id}:${2 * j + 1}`, 'br', 10));
  for (const f of fis) { if (hs) sk.forEach(j => add(3, `${hs.id}:${2 * j + 2}`, `${f.id}:${2 * j + 1}`, F[j], 10)); if (hlk) add(3, `${hlk.id}:N`, `${f.id}:N1`, 'bl', 10); }
  for (const s of spd) { const nar = zone(s.f, s.r) === 'nar'; sk.forEach(j => { if (nar ? hlk : hs) add(3, nar ? `${hlk.id}:L${j + 1}` : `${hs.id}:${2 * j + 2}`, `${s.id}:L${j + 1}`, nar ? 'sw' : F[j], 16); }); if (hlk) add(3, `${hlk.id}:N`, `${s.id}:N`, 'bl', 16); }
  if (hlk && pe) add(4, `${hlk.id}:PE`, `${pe.id}:p1`, 'gg', 16);
  if (pe) spd.forEach(s => add(4, `${s.id}:PE`, `${pe.id}:p2`, 'gg', 16));
  let ph = 0;
  for (const f of fis) {
    const n = it.find(i => i.k === 'nkl' && i.fi === f.id); if (n) add(5, `${f.id}:N2`, `${n.id}:n1`, 'bl', 10);
    for (const l of it.filter(i => i.fi === f.id && istLs(i))) { if (mitN(l)) add(5, n ? `${n.id}:n3` : `${f.id}:N2`, `${l.id}:N1`, 'bl', 6); if (LSPOLE[l.k] === 3) sk.forEach(j => add(5, `${f.id}:${2 * j + 2}`, `${l.id}:${2 * j + 1}`, F[j], 6)); else { const j = ph++ % 3; add(5, `${f.id}:${2 * j + 2}`, `${l.id}:1`, F[j], 6); } }
  }
  for (const l of it.filter(i => istLs(i))) {
    const q = /1[6-9]|20/.test(l.amp) ? 2.5 : 1.5; let von = `${l.id}:2`;
    for (const p of P.points.filter(p => p.ls === l.id)) { const k = kanalVon(p.id), a = k && it.find(i => i.dev === k.d.id); if (!a || PUNKT[p.t].akt === 'bin') continue; const zu = `${a.id}:L${k.c}`; add(6, von, zu, 'br', q); von = zu; }
    for (const d of P.devices.filter(d => d.ls === l.id && prod(d).t === 'psu')) { const a = it.find(i => i.dev === d.id), n = it.find(i => i.k === 'nkl' && i.fi === l.fi); if (!a) continue; add(6, `${l.id}:2`, `${a.id}:L`, 'br', q); if (mitN(l)) add(6, `${l.id}:N2`, `${a.id}:N`, 'bl', q); else if (n) add(6, `${a.id}:N`, `${n.id}:n2`, 'bl', q); if (pe) add(6, `${a.id}:PE`, `${pe.id}:p3`, 'gg', q); }
  }
  const psu = it.filter(i => i.dev && prod(geraet(i.dev)).t === 'psu'), rest = it.filter(i => i.dev && prod(geraet(i.dev)).t !== 'psu').sort((a, b) => a.f - b.f || a.r - b.r || a.x - b.x);
  if (psu[0]) { let v = psu[0]; for (const r of rest) { add(7, `${v.id}:+`, `${r.id}:+`, istLox() ? 'or' : 'br_', istLox() ? 1.5 : .8); add(7, `${v.id}:-`, `${r.id}:-`, istLox() ? 'ow' : 'bs_', istLox() ? 1.5 : .8); v = r; } }
  return o;
}
// nur über Leitungen verbundene Klemmen; Sammelleisten zählen als ein Punkt
const leiste = t => { const x = klemme_(t); return x && ['nkl', 'pe'].includes(x.i.k) ? x.i.id : t; };
function drahtGruppen() {
  const m = new Map(), f = a => { while (m.has(a) && m.get(a) !== a) a = m.get(a); return a; };
  for (const w of P.cab.wires || []) { const a = f(leiste(w.a)), b = f(leiste(w.b)); if (a !== b) m.set(a, b); }
  return (a, b) => f(leiste(a)) === f(leiste(b));
}
function autoVerdrahte(nurSchritt) {
  P.cab.wires = P.cab.wires || []; putzeDraehte(); let n = 0;
  for (const s of sollDraehte()) { if (nurSchritt != null && s.s !== nurSchritt) continue; if (drahtGruppen()(s.a, s.b)) continue; P.cab.wires.push({ id: nid('w'), a: s.a, b: s.b, f: s.f, q: s.q }); n++; }
  return n;
}
// Nach dem Tausch auf oder von +N nur die Neutralleiter dieser Stromkreise nachziehen, und nur wenn der LS schon verdrahtet ist
function nDraehte(l) {
  l = l.filter(i => (P.cab.wires || []).some(w => w.a === i.id + ':1' || w.b === i.id + ':1')); if (!l.length) return putzeDraehte();
  const ids = new Set(l.map(i => i.id)), netzN = new Set(P.devices.filter(d => ids.has(d.ls) && prod(d).t === 'psu').map(d => P.cab.items.find(i => i.dev === d.id)?.id + ':N')), meins = t => netzN.has(t) || (ids.has(t.split(':')[0]) && /:N\d$/.test(t));
  P.cab.wires = P.cab.wires.filter(w => !meins(w.a) && !meins(w.b)); putzeDraehte();
  for (const s of sollDraehte()) if (s.f === 'bl' && (meins(s.a) || meins(s.b))) P.cab.wires.push({ id: nid('w'), a: s.a, b: s.b, f: s.f, q: s.q });
}
// Ader und Querschnitt für eine selbst gezogene Leitung vorschlagen
function vorschlagAder(a, b) {
  const s = sollDraehte().find(s => (s.a === a && s.b === b) || (s.a === b && s.b === a)); if (s) return s;
  const x = klemme_(a), y = klemme_(b), k = [x.q.n, y.q.n], typ = [x.i.k, y.i.k];
  if (k.includes('+')) return istLox() ? { f: 'or', q: 1.5 } : { f: 'br_', q: .8 }; if (k.includes('−')) return istLox() ? { f: 'ow', q: 1.5 } : { f: 'bs_', q: .8 };
  const q = typ.includes('hlk') ? 16 : typ.some(t => ['zak', 'vor', 'hs', 'fi'].includes(t)) ? 10 : 1.5;
  if (k.includes('PE')) return { f: 'gg', q }; if (k.includes('N') || [a, b].some(t => /:N\d$/.test(t))) return { f: 'bl', q };
  return { f: typ.includes('vor') || typ.includes('hlk') ? 'sw' : 'br', q };
}

// ---------- Stromweg ----------
function netz(aus) {
  const nb = new Map(), kante = (a, b) => { (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); };
  for (const w of P.cab.wires || []) kante(w.a, w.b);
  const it = P.cab.items, zu = i => !aus.has(i.id);
  for (const i of it) {
    const t = k => `${i.id}:${k}`;
    if (zu(i)) { if (['vor', 'hs', 'ls3', 'ls3n', 'fi'].includes(i.k)) for (const [a, b] of [['1', '2'], ['3', '4'], ['5', '6']]) kante(t(a), t(b)); if (i.k === 'fi' || mitN(i)) kante(t('N1'), t('N2')); if (LSPOLE[i.k] === 1) kante(t('1'), t('2')); }
    if (i.k === 'nkl' || i.k === 'pe') { const l = klemmen(i); l.slice(1).forEach(q => kante(t(l[0].k), t(q.k))); }
  }
  for (const j of [1, 2, 3]) kante('z0:e' + j, 'z0:a' + j);
  const pot = new Map(), kurz = new Map(), flute = (start, p) => { const q = [start]; while (q.length) { const n = q.pop(), s = pot.get(n) || pot.set(n, new Set()).get(n); if (s.has(p)) continue; s.add(p); if (s.size > 1) kurz.set([...s].sort().join('+'), n); (nb.get(n) || []).forEach(m => q.push(m)); } };
  const hlk = it.find(i => i.k === 'hlk'); if (hlk) for (const p of ['L1', 'L2', 'L3', 'N', 'PE']) flute(`${hlk.id}:${p}`, p);
  const hatL = n => ['L1', 'L2', 'L3'].some(p => pot.get(n)?.has(p)); let psu = false; const bus = new Set(), verpolt = new Set();
  const fehler = [...kurz.keys()], hart = fehler.filter(k => k !== 'N+PE');
  if (!hart.length) for (const i of it) if (i.dev && zu(i) && prod(geraet(i.dev)).t === 'psu' && hatL(i.id + ':L') && pot.get(i.id + ':N')?.has('N')) { psu = true; bus.add(i.dev); flute(i.id + ':+', 'Bus+'); flute(i.id + ':-', 'Bus-'); }
  for (const i of it) if (i.dev && prod(geraet(i.dev)).t !== 'psu') { const a = pot.get(i.id + ':+'), b = pot.get(i.id + ':-'); if (a?.has('Bus+') && b?.has('Bus-')) bus.add(i.dev); else if (a?.has('Bus-') && b?.has('Bus+')) verpolt.add(i.dev); }
  const alle = [...kurz.entries()], schlimm = alle.filter(([k]) => k !== 'N+PE');
  if (schlimm.length) { psu = false; bus.clear(); }          // Kurzschluss: die Vorzählersicherung löst aus
  return { pot, kurz: alle, ausgeloest: schlimm.length > 0, hatL: n => !schlimm.length && hatL(n), psu, bus, verpolt };
}
// Schaltet der LS den Neutralleiter mit, braucht der Stromkreis auch N an seinem Ausgang
const nAmLs = (id, n) => { const l = P.cab.items.find(i => i.id === id); return !mitN(l) || !!n.pot.get(id + ':N2')?.has('N'); };
function punktStrom(p, n, soll) { const k = kanalVon(p.id); if (!k || !nAmLs(p.ls, n)) return false; if (!prod(k.d).te) return p.t === 'heiz' ? n.psu : !!p.ls && n.hatL(p.ls + ':2'); const i = P.cab.items.find(i => i.dev === k.d.id); return !!i && (soll || !S?.aus.has(i.id)) && n.hatL(`${i.id}:L${k.c}`); }

function pruefeDraht(add) {
  if (!P.cab.echt) { if (P.cab.items.length) add('i', 'schrank', 'Der Schrank ist noch nicht verdrahtet. Die Simulation nimmt an, dass alles richtig angeschlossen ist.'); return; }
  const n = netz(new Set()), fis = new Set(P.cab.items.filter(i => i.k === 'fi').map(i => i.id)), ohneFi = netz(fis), W = P.cab.wires;
  const wort = { 'Bus+': 'Bus rot', 'Bus-': 'Bus schwarz' };
  n.kurz.forEach(([k, t]) => { const [a, b] = k.split('+').length > 2 ? [k.split('+')[0], k.split('+').slice(1).join('+')] : k.split('+'); add('f', 'schrank', k === 'N+PE' ? `N und PE sind nach der Hauptleitungsklemme verbunden (${klName(t)}).` : k.includes('Bus') ? `Netzspannung und ${sn('bus')} sind verbunden oder ${istLox() ? 'die 24 V sind' : 'der Bus ist'} kurzgeschlossen (${klName(t)}).` : `Kurzschluss zwischen ${a} und ${b} (${klName(t)}).`); });
  if (n.ausgeloest) return;
  const falsch = W.filter(w => { const s = n.pot.get(w.a); if (!s) return false; const N = s.has('N'), E = s.has('PE'); return N ? w.f !== 'bl' : E ? w.f !== 'gg' : ['L1', 'L2', 'L3'].some(l => s.has(l)) && ['bl', 'gg'].includes(w.f); });
  if (falsch.length) add('f', 'schrank', `${mz(falsch.length, 'Leitung hat', 'Leitungen haben')} die falsche Aderfarbe, zum Beispiel an ${klName(falsch[0].a)}. N ist hellblau, PE grün-gelb.`, falsch[0].id);
  const teil = t => klemme_(t)?.i, duenn = W.filter(w => { const a = teil(w.a), b = teil(w.b), k = [a?.k, b?.k]; if (BUSF.includes(w.f)) return false; if (k.some(x => ['zak', 'vor', 'hs'].includes(x)) || (k.includes('fi') && k.includes('hlk'))) return w.q < 10; if (k.includes('fi')) return w.q < 4; const l = [a, b].find(x => x && istLs(x)); return w.q < (l && /1[6-9]|20/.test(l.amp) ? 2.5 : 1.5); });
  if (duenn.length) add('f', 'schrank', `${mz(duenn.length, 'Leitung ist', 'Leitungen sind')} zu dünn, zum Beispiel von ${klName(duenn[0].a)} nach ${klName(duenn[0].b)}.`, duenn[0].id);
  const tot = P.points.filter(p => PUNKT[p.t].akt !== 'bin' && kanalVon(p.id) && !punktStrom(p, n, 1));
  if (tot.length) add('f', 'schrank', `${mz(tot.length, 'Verbraucher bekommt', 'Verbraucher bekommen')} keinen Strom, zum Beispiel ${raum(tot[0].room).name}, ${tot[0].name}.`);
  const um = P.cab.items.filter(i => istLs(i) && ohneFi.hatL(i.id + ':1')); if (um.length) add('f', 'schrank', `${mz(um.length, 'Stromkreis umgeht', 'Stromkreise umgehen')} den FI, zum Beispiel ${teilName(um[0])}.`, um[0].id);
  P.cab.items.filter(i => i.k === 'fi' && !n.pot.get(i.id + ':N1')?.has('N')).forEach(i => add('f', 'schrank', `${teilName(i)}: der Neutralleiter fehlt.`, i.id));
  P.cab.items.filter(i => mitN(i) && !n.pot.get(i.id + ':N1')?.has('N')).forEach(i => add('f', 'schrank', `${teilName(i)}: am LS-Schalter fehlt der Neutralleiter am Eingang.`, i.id));
  for (const d of P.devices.filter(d => prod(d).t === 'psu')) { const l = P.cab.items.find(i => i.id === d.ls), a = P.cab.items.find(i => i.dev === d.id); if (a && mitN(l) && n.pot.get(a.id + ':N')?.has('N') && !drahtGruppen()(l.id + ':N2', a.id + ':N')) add('w', 'schrank', `${teilName(a)}: der Neutralleiter umgeht den LS-Schalter ${teilName(l)}. Schließe ihn an dessen Ausgang N an.`, l.id); }
  P.cab.items.filter(i => i.k === 'spd' && !n.pot.get(i.id + ':PE')?.has('PE')).forEach(i => add('f', 'schrank', 'Der Überspannungsschutz ist nicht mit PE verbunden.', i.id));
  if (!n.psu && P.devices.some(d => prod(d).t === 'psu')) add('f', 'schrank', `Die ${sn('psu')} bekommt keinen Strom.`);
  else { const o = P.cab.items.filter(i => i.dev && !n.bus.has(i.dev)); if (o.length) add('f', 'schrank', `${mz(o.length, sn('e') + ' ist', sn('g') + ' sind')} nicht ${istLox() ? 'an 24 V' : 'am Bus'} angeschlossen, zum Beispiel ${teilName(o[0])}${n.verpolt.has(o[0].dev) ? ' (Plus und Minus vertauscht)' : ''}.`, o[0].id); }
}

// ---------- Zeichnen ----------
function klemmPos(t) {
  const x = klemme_(t); if (!x) return null; const { i, q } = x;
  if (i.id === 'z0') { const f = zaehlerFeld(), r = zfReihen(); if (!r.length) return null; return { x: feldX(f) + 30 + q.x * (FB - 60), y: 30 + (r.at(-1) + 1) * RH - 26, s: 'u', r: r.at(-1), f }; }
  return { x: feldX(i.f) + i.x * TE + q.x * breite(i) * TE, y: teilY(i) + (q.s === 'u' ? TH - 12 : 12), s: q.s, r: i.r, f: i.f };
}
function drahtPfad(w, j) {
  const a = klemmPos(w.a), b = klemmPos(w.b); if (!a || !b) return '';
  const o1 = ((j * 7) % 13 - 6) * 2.6, o2 = ((j * 5) % 13 - 6) * 2.4, kanal = p => { const r = p.r + (p.s === 'u' ? 1 : 0); return 30 + r * RH + (r ? o1 : 27 + o1 * .5); }, ka = kanal(a), kb = kanal(b), n = v => v.toFixed(1);
  if (Math.abs(ka - kb) < 1) return `M${n(a.x)} ${n(a.y)}V${n(ka)}H${n(b.x)}V${n(b.y)}`;
  const mitte = (a.x + b.x) / 2; let g = 0, d = 1e9; for (let f = 0; f <= P.cab.fields.length; f++) { const x = feldX(f) - FG / 2, e = Math.abs(x - mitte) + Math.abs(x - b.x) * .5; if (e < d) { d = e; g = x; } }
  return `M${n(a.x)} ${n(a.y)}V${n(ka)}H${n(g + o2)}V${n(kb)}H${n(b.x)}V${n(b.y)}`;
}
const NETZE = { haupt: 'Zähler, Haupt- und Schutzleitungen', kreis: 'Stromkreise', bus: 'KNX-Bus' }, netzArt = w => BUSF.includes(w.f) ? 'bus' : w.q >= 6 ? 'haupt' : 'kreis';
function drahtSvg(sim) {
  const zeigeTot = sim || S.aus.size > 0, n = zeigeTot ? jetztNetz() : null;
  return (P.cab.wires || []).map((w, j) => {
    const d = drahtPfad(w, j); if (!d) return ''; const dick = w.q <= 1 ? 2 : w.q < 6 ? 2.6 : 3.8, an = !sim && U.sel === w.id, tot = zeigeTot && (n.ausgeloest || !n.pot.get(w.a)?.size);
    return `<g data-draht="${w.id}" ${tot ? 'opacity=".22"' : !sim && U.netzart && !an && netzArt(w) !== U.netzart ? 'opacity=".1" pointer-events="none"' : ''}>${sim ? '' : `<path d="${d}" fill="none" stroke="transparent" stroke-width="10" style="cursor:pointer"/>`}<path d="${d}" fill="none" stroke="${an ? '#ffc21a' : '#fff'}" stroke-width="${dick + (an ? 6 : 1.6)}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${ADER[w.f][1]}" stroke-width="${dick}" stroke-linejoin="round"/>${w.f === 'gg' ? `<path d="${d}" fill="none" stroke="#ffe14a" stroke-width="${dick * .55}" stroke-dasharray="7 7"/>` : ''}</g>`;
  }).join('');
}
function klemmenSvg() {
  const l = [...P.cab.items, ...(zaehlerFeld() >= 0 ? [pseudoZaehler()] : [])], belegt = new Set((P.cab.wires || []).flatMap(w => [w.a, w.b]));
  return l.flatMap(i => klemmen(i).map(q => { const t = `${i.id}:${q.k}`, p = klemmPos(t); if (!p) return ''; return `<g data-kl="${t}" tabindex="0" role="button" aria-label="${esc(klName(t))}" style="cursor:crosshair"><title>${esc(klName(t))}</title><circle cx="${p.x}" cy="${p.y}" r="${['+', '-'].includes(q.k) ? 7 : 10}" fill="transparent"/><circle cx="${p.x}" cy="${p.y}" r="${U.kl === t ? 7 : 4.6}" fill="${U.kl === t ? '#ffc21a' : belegt.has(t) ? '#c9a227' : '#fff'}" stroke="#17201b" stroke-width="1.6"/></g>`; })).join('');
}
function verbindeKlemmen(a, b) {
  if (a === b) return; if (P.cab.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { sage('Diese Verbindung gibt es schon.'); return; }
  const v = vorschlagAder(a, b); tu(() => { const w = { id: nid('w'), a, b, f: U.ader || v.f, q: U.quer || v.q }; P.cab.wires.push(w); U.sel = w.id; U.kl = ''; });
}
function drahtPanel() {
  const w = P.cab.wires.find(x => x.id === U.sel), gr = drahtGruppen(), soll = sollDraehte(), farben = (id, val, auto) => `<select id="${id}" data-in="${id}">${auto ? '<option value="">Automatisch</option>' : ''}${Object.entries(ADER).map(([k, [n]]) => opt(k, n, val)).join('')}</select>`, quer = (id, val, auto) => `<select id="${id}" data-in="${id}">${auto ? '<option value="">Automatisch</option>' : ''}${QUER.map(q => opt(String(q), zahl(q) + ' mm²', String(val || ''))).join('')}</select>`;
  return `<h2>Verdrahten</h2><p>${U.kl ? `Start: <b>${esc(klName(U.kl))}</b>. Tippe jetzt die zweite Klemme an.` : 'Tippe eine Klemme an und dann die zweite, oder ziehe eine Leitung von Klemme zu Klemme.'}</p>
    <label style="margin-bottom:8px">Hervorheben<select id="netzart" data-in="netzart"><option value="">Alle Leitungen</option>${Object.entries(NETZE).map(([k, n]) => opt(k, k === 'bus' ? sn('bus') : n, U.netzart)).join('')}</select></label>
    <div class="zwei"><label>Aderfarbe${farben('ader', U.ader, 1)}</label><label>Querschnitt${quer('quer', U.quer, 1)}</label></div>
    ${w ? `<h3>Gewählte Leitung</h3><p class="leise">${esc(klName(w.a))}<br>nach ${esc(klName(w.b))}</p><div class="zwei"><label>Aderfarbe${farben('wf', w.f)}</label><label>Querschnitt${quer('wq', w.q)}</label></div><p style="margin-top:8px"><button class="weg" data-act="drahtWeg" data-id="${w.id}">Leitung entfernen</button></p>` : ''}
    <h3>Schritt für Schritt</h3>${SCHRITT.map((n, i) => { const l = soll.filter(s => s.s === i), ok = l.filter(s => gr(s.a, s.b)).length; return `<div class="obj"><b>${i + 1}. ${schrittName(i)}</b><div style="display:flex;align-items:center;gap:8px"><span class="leise" style="flex:1">${!l.length ? 'Bauteile fehlen noch' : ok === l.length ? 'Fertig' : `${ok} von ${l.length} Verbindungen`}</span>${l.length && ok < l.length ? `<button data-act="drahtSchritt" data-s="${i}" style="min-height:34px">Zeigen und verdrahten</button>` : ''}</div></div>`; }).join('')}
    <div class="stapel" style="margin-top:12px"><button class="haupt" data-act="drahtAuto">Alles automatisch verdrahten</button>${P.cab.wires.length ? '<button data-act="drahtLeer">Alle Leitungen entfernen</button>' : ''}<label style="display:flex;gap:8px;align-items:center;min-height:40px"><input type="checkbox" id="echt" data-in="echt" ${P.cab.echt ? 'checked' : ''} style="width:20px;height:20px;margin:0"> Simulation nach dieser Verkabelung</label></div>`;
}
