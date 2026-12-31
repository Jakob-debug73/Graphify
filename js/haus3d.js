// Haus in 3D: Rundblick, Durchgehen und selbst installieren. Lädt js/three.js erst beim Öffnen.
// Maße im Haus in Metern (x nach rechts, z nach unten im Plan, y nach oben), auf der Werkbank in Zentimetern.
const H3 = { auf: false, modus: 'oben', sel: '', bank: null, taste: {}, aus: new Set(), box: {} };
let T3 = null, h3r, h3kam, h3haus, h3dinge, h3alt = null, h3sig = '', h3karteAlt = '', h3tick = 0;
const HOCH = 2.5, WAND = .06, TUER = .9;
const h3farbe = n => ({ schwarz: '#23272a', anthrazit: '#3a3f42', gold: '#c9a24a', silber: '#b9bec1', aluminium: '#b9bec1', stahl: '#a9afb2', bronze: '#80664a', messing: '#c2a154' }[Object.keys({ schwarz: 1, anthrazit: 1, gold: 1, silber: 1, aluminium: 1, stahl: 1, bronze: 1, messing: 1 }).find(k => String(n || '').toLowerCase().includes(k))] || '#f5f5f0');

// ---------- Öffnen und Schließen ----------
function h3Laden() {
  return window.THREE ? Promise.resolve() : new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'js/three.js'; s.onload = ok; s.onerror = () => { s.remove(); nein(); }; document.head.append(s); });
}
async function h3Auf(id) {
  if (H3.auf || H3.laedt) return; if (!P.rooms.length) return sage('Lege zuerst einen Raum an, dann gibt es etwas zu sehen.');
  H3.laedt = true; try { await h3Laden(); } catch { H3.laedt = false; return sage('Die 3D-Ansicht ließ sich nicht laden. Versuche es noch einmal.'); } H3.laedt = false; T3 = window.THREE;
  const h = el('h3');
  h.innerHTML = `<div id="h3bild"><canvas id="h3c" tabindex="0" aria-label="3D-Ansicht. Pfeiltasten bewegen, Ziehen dreht."></canvas><div id="h3oben"></div><div id="h3unten"></div><div id="h3pad" hidden>${[['v', '▲', 'Vorwärts'], ['l', '◀', 'Nach links drehen'], ['z', '▼', 'Rückwärts'], ['r', '▶', 'Nach rechts drehen']].map(([k, z, n]) => `<button data-geh="${k}" aria-label="${n}">${z}</button>`).join('')}</div></div><aside id="h3karte" hidden></aside>`;
  try { h3r = new T3.WebGLRenderer({ canvas: el('h3c'), antialias: true }); } catch { h.innerHTML = ''; return sage('Dieses Gerät oder dieser Browser kann keine 3D-Grafik anzeigen.'); }
  h3r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); h.hidden = false; document.body.style.overflow = 'hidden'; h3kam = new T3.PerspectiveCamera(50, 1, .05, 200);
  Object.assign(H3, { auf: true, modus: 'oben', sel: '', bank: null, taste: {}, aus: new Set() }); if (!by(P.floors, U.floor)) U.floor = P.floors[0].id; if (!P.rooms.some(r => r.floor === U.floor)) U.floor = P.rooms[0].floor;
  h3Bauen(); h3Oben(true); h3Leiste(); h3Karte(); h3Zeiger(); if (id) h3Waehle(id); el('h3c').focus({ preventScroll: true }); H3.t = performance.now(); requestAnimationFrame(h3Bild);
}
function h3Zu() {
  H3.auf = false; for (const i of H3.aus) S.aus.delete(i); S.netz = null; H3.bank = null; h3Weg(h3haus); h3haus = null; h3r.dispose(); h3r.forceContextLoss(); h3r = null; h3karteAlt = '';
  el('h3').innerHTML = ''; el('h3').hidden = true; document.body.style.overflow = ''; zeichne();
}
function h3Weg(g) { g?.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); }

// ---------- Bausteine ----------
const h3mat = (f, o = {}) => new T3.MeshLambertMaterial({ color: f, ...o });
function h3box(g, w, h, d, m, x = 0, y = 0, z = 0) { const k = new T3.Mesh(new T3.BoxGeometry(w, h, d), typeof m === 'string' ? h3mat(m) : m); k.position.set(x, y, z); g.add(k); return k; }
function h3rund(g, r, h, m, x = 0, y = 0, z = 0, liegt, r2 = r) { const k = new T3.Mesh(new T3.CylinderGeometry(r2, r, h, 28), typeof m === 'string' ? h3mat(m) : m); if (liegt) k.rotation.x = Math.PI / 2; k.position.set(x, y, z); g.add(k); return k; }
function h3blatt(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t; }
function h3text(text, b, farbe = '#17201b', grund = '') {
  const t = h3blatt(512, 128, (c, w, h) => { if (grund) { c.fillStyle = grund; c.beginPath(); c.roundRect(4, 14, w - 8, h - 28, 20); c.fill(); } c.fillStyle = farbe; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 78; do c.font = `600 ${s}px "Barlow Semi Condensed",Arial,sans-serif`; while (c.measureText(text).width > w - 40 && (s -= 4) > 20); c.fillText(text, w / 2, h / 2 + 4); });
  return new T3.Mesh(new T3.PlaneGeometry(b, b / 4), new T3.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
const BODEN = {
  holz: c => { for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) { c.fillStyle = ['#c79f6e', '#bd9361', '#cfa979', '#b98d5b'][(i * 3 + j + 4) % 4]; c.fillRect(j * 150 + (i % 2) * 75, i * 64, 149, 63); } },
  fliese: c => { c.fillStyle = '#b9bfbd'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { c.fillStyle = ['#dfe3e1', '#d8dddb', '#e3e6e4', '#dadfdd'][i]; c.fillRect((i % 2) * 128 + 2, (i >> 1) * 128 + 2, 124, 124); } },
  estrich: c => { c.fillStyle = '#a9aca9'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? '#a0a3a0' : '#b2b5b2'; c.fillRect(i * 97 % 256, i * 61 % 256, 3, 3); } }
};
const bodenArt = r => /bad|wc|küche|dusch/i.test(r.typ + r.name) ? 'fliese' : /technik|keller|garage|lager/i.test(r.typ + r.name) ? 'estrich' : 'holz';

// ---------- Grundriss lesen: Wände, Türen, Plätze ----------
// Seite 0 oben, 1 unten, 2 links, 3 rechts; c = Abstand entlang der Wand
const wandVon = (r, o) => { const s = [[o.y, 0], [r.h - o.y, 1], [o.x, 2], [r.w - o.x, 3]].sort((a, b) => a[0] - b[0])[0][1]; return { s, c: s < 2 ? o.x : o.y }; };
const h3Ort = (r, s, c, y, d = 0) => { const i = WAND + d; return s === 0 ? [r.x + c, y, r.y + i, 0] : s === 1 ? [r.x + c, y, r.y + r.h - i, Math.PI] : s === 2 ? [r.x + i, y, r.y + c, Math.PI / 2] : [r.x + r.w - i, y, r.y + c, -Math.PI / 2]; };
function h3Tueren(fid) {
  const rs = P.rooms.filter(r => r.floor === fid), an = r => [...P.points, ...P.devices].filter(o => o.room === r.id && amRand(o)).map(o => wandVon(r, o)), kand = [], flur = r => /flur|gang|diele|vorraum|stiege/i.test(r.typ + r.name);
  for (const a of rs) for (const b of rs) if (a !== b) for (const q of [0, 1]) {
    const [p, l, n, m] = q ? ['y', 'h', 'x', 'w'] : ['x', 'w', 'y', 'h']; if (Math.abs(a[p] + a[l] - b[p]) > .11) continue;
    const lo = Math.max(a[n], b[n]) + .15 + TUER / 2, hi = Math.min(a[n] + a[m], b[n] + b[m]) - .15 - TUER / 2; if (hi < lo) continue;
    const sa = q ? 1 : 3, sb = q ? 0 : 2, bel = [...an(a).filter(w => w.s === sa).map(w => a[n] + w.c), ...an(b).filter(w => w.s === sb).map(w => b[n] + w.c)];
    let best = lo, bd = -1; for (let v = lo; v <= hi + 1e-6; v += .1) { const d = Math.min(.75, ...bel.map(x => Math.abs(x - v))) - Math.abs(v - (lo + hi) / 2) * .01; if (d > bd) { bd = d; best = v; } }
    kand.push({ a, b, sa, sb, p: best, ca: best - a[n], cb: best - b[n], x: q ? best : a.x + a.w, z: q ? a.y + a.h : best, q, g: (flur(a) || flur(b) ? 0 : 10) - (hi - lo) * .1 });
  }
  const von = new Map(rs.map(r => [r, r])), f = r => von.get(r) === r ? r : f(von.get(r)); return kand.sort((x, y) => x.g - y.g).filter(t => { const x = f(t.a), y = f(t.b); if (x === y) return false; von.set(x, y); return true; });
}
function h3Kasten(fid, tueren) {
  const r = P.rooms.find(q => /technik|hauswirtschaft|keller/i.test(q.typ + q.name)) || P.rooms.find(q => /flur|vorraum|diele/i.test(q.typ + q.name)) || P.rooms[0]; if (r.floor !== fid) return null;
  const bel = [...P.points, ...P.devices].filter(o => o.room === r.id && amRand(o)).map(o => wandVon(r, o)); tueren.forEach(t => { if (t.a === r) bel.push({ s: t.sa, c: t.ca, t: 1 }); if (t.b === r) bel.push({ s: t.sb, c: t.cb, t: 1 }); });
  let best = null, bd = -9; for (let s = 0; s < 4; s++) { const L = s < 2 ? r.w : r.h; for (let c = .7; c <= L - .7 + 1e-6; c += .1) { const d = Math.min(1.6, ...bel.filter(b => b.s === s).map(b => Math.abs(b.c - c) - (b.t ? .4 : 0))); if (d > bd) { bd = d; best = { r, s, c }; } } } return best || { r, s: 0, c: r.w / 2 };
}
const h3Leuchtet = p => !istOffen(p.id) && punktEin(p) && (p.t === 'dim' ? S.pt[p.id].wert > 0 : S.pt[p.id].on);
const h3Hell = r => Math.min(1, P.points.filter(p => p.room === r.id && ['licht', 'dim'].includes(p.t) && h3Leuchtet(p)).reduce((s, p) => s + (p.t === 'dim' ? .25 + S.pt[p.id].wert / 133 : 1), 0));

// ---------- Haus bauen ----------
function h3Bauen() {
  h3Weg(h3haus); const g = h3haus = new T3.Scene(), fid = U.floor, rs = P.rooms.filter(r => r.floor === fid), tueren = h3Tueren(fid), dinge = h3dinge = { id: {}, treff: [], wand: [], boden: [], raum: {}, tueren, decke: [] };
  h3alt = P; h3sig = h3Sig(); H3.mitte = rs.length ? [(Math.min(...rs.map(r => r.x)) + Math.max(...rs.map(r => r.x + r.w))) / 2, (Math.min(...rs.map(r => r.y)) + Math.max(...rs.map(r => r.y + r.h))) / 2] : [0, 0];
  H3.gross = rs.length ? Math.hypot(Math.max(...rs.map(r => r.x + r.w)) - Math.min(...rs.map(r => r.x)), Math.max(...rs.map(r => r.y + r.h)) - Math.min(...rs.map(r => r.y))) : 8;
  g.add(dinge.himmel = new T3.HemisphereLight('#ffffff', '#b8b2a4', 2.2)); const so = new T3.DirectionalLight('#fff4de', 1.1); so.position.set(-6, 12, 9); g.add(so); dinge.sonne = so;
  const gr = new T3.Mesh(new T3.CircleGeometry(60, 48), h3mat('#8fa67a')); gr.rotation.x = -Math.PI / 2; gr.position.set(H3.mitte[0], -.13, H3.mitte[1]); g.add(gr); dinge.gras = gr.material;
  const treff = (id, o, w, h, d, x = 0, y = 0, z = 0) => { const k = new T3.Mesh(new T3.BoxGeometry(w, h, d)); k.visible = false; k.position.set(x, y, z); k.userData.id = id; o.add(k); dinge.treff.push(k); };
  const neu = (id, [x, y, z, w]) => { const o = new T3.Group(); o.position.set(x, y, z); o.rotation.y = w; g.add(o); dinge.id[id] = { g: o }; return o; };
  for (const r of rs) {
    const art = bodenArt(r), nass = art === 'fliese', bt = h3blatt(256, 256, BODEN[art]); bt.wrapS = bt.wrapT = T3.RepeatWrapping; bt.repeat.set(r.w / 1.2, r.h / 1.2);
    const bm = h3mat('#ffffff', { map: bt }), b = new T3.Mesh(new T3.PlaneGeometry(r.w, r.h), bm); b.rotation.x = -Math.PI / 2; b.position.set(r.x + r.w / 2, 0, r.y + r.h / 2); b.userData.raum = r.id; g.add(b); dinge.boden.push(b); h3box(g, r.w + .16, .12, r.h + .16, '#8c908d', r.x + r.w / 2, -.07, r.y + r.h / 2);
    const dm = h3mat('#f7f6f2'), de = new T3.Mesh(new T3.PlaneGeometry(r.w, r.h), dm); de.rotation.x = Math.PI / 2; de.position.set(r.x + r.w / 2, HOCH, r.y + r.h / 2); g.add(de); dinge.decke.push(de);
    const na = h3text(r.name, Math.min(2.2, r.w * .75), '#17201b', '#fffefbcc'); na.rotation.x = -Math.PI / 2; na.position.set(r.x + r.w / 2, .02, r.y + r.h * .72); na.material.depthTest = false; na.renderOrder = 4; g.add(na);
    const R = dinge.raum[r.id] = { m: [bm, dm], name: na, farbe: ['#ffffff', '#f7f6f2'] }, loch = [[], [], [], []];
    tueren.forEach(t => { if (t.a === r) loch[t.sa].push({ c: t.ca, w: TUER, u: 0, o: 2.05 }); if (t.b === r) loch[t.sb].push({ c: t.cb, w: TUER, u: 0, o: 2.05 }); });
    // Fenster: je Jalousie eines, Kontakte sitzen am Fenster mit derselben Nummer
    const pts = P.points.filter(p => p.room === r.id), jal = pts.filter(p => p.t === 'jal'), fen = pts.filter(p => p.t === 'fen'), fenster = jal.map((j, i) => ({ j, f: fen[i] })); fen.slice(jal.length).forEach(f => fenster.push({ f }));
    for (const { j, f } of fenster) {
      const w0 = wandVon(r, j || f), L = w0.s < 2 ? r.w : r.h, b = Math.min(1.2, L - .5), c = klemme(w0.c, b / 2 + .2, L - b / 2 - .2); loch[w0.s].push({ c, w: b, u: .9, o: 2.1 });
      const o = neu((j || f).id, h3Ort(r, w0.s, c, 1.5, -WAND / 2)), D = dinge.id[(j || f).id], rm = h3mat('#fdfdfb'), gl = h3mat('#bfe0ee', { transparent: true, opacity: .35, side: T3.DoubleSide }); D.fenster = 1;
      h3box(o, b, .06, .1, rm, 0, .57); h3box(o, b, .06, .1, rm, 0, -.57); h3box(o, .06, 1.2, .1, rm, -b / 2 + .03); h3box(o, .06, 1.2, .1, rm, b / 2 - .03);
      const fl = new T3.Group(); fl.position.set(-b / 2 + .06, 0, .03); o.add(fl); const q = b - .12; h3box(fl, q, 1.08, .012, gl, q / 2); for (const [x, y, w, h] of [[q / 2, .51, q, .06], [q / 2, -.51, q, .06], [.03, 0, .06, 1.08], [q - .03, 0, .06, 1.08]]) h3box(fl, w, h, .04, rm, x, y); h3box(fl, .025, .13, .05, '#9aa19c', q - .03, 0, .04);
      if (f) { D.fluegel = fl; if (j) dinge.id[f.id] = { g: o, fluegel: fl }; const k = new T3.Group(); k.position.set(b / 2 - .1, -.42, .07); o.add(k); h3box(k, .05, .16, .035, '#e9ebe9'); treff(f.id, k, .2, .28, .14); if (j) dinge.id[f.id].kopf = k; else D.kopf = k; }
      if (j) { const l = new T3.Mesh(new T3.PlaneGeometry(b - .04, 1.14), h3mat('#ffffff', { side: T3.DoubleSide, map: h3blatt(64, 256, c => { for (let i = 0; i < 16; i++) { c.fillStyle = '#c3c9c6'; c.fillRect(0, i * 16, 64, 12); c.fillStyle = '#8d9591'; c.fillRect(0, i * 16 + 12, 64, 4); } }) })); l.geometry.translate(0, -.57, 0); l.position.set(0, .57, -.07); o.add(l); D.lamelle = l; const k = new T3.Group(); k.position.set(0, .68, .04); o.add(k); h3box(k, b, .15, .1, '#e4e7e4'); D.kopf = k; treff(j.id, o, b, 1.35, .16, 0, .1, 0); }
    }
    for (let s = 0; s < 4; s++) {
      const L = s < 2 ? r.w : r.h, wm = h3mat(nass ? '#e8eeee' : '#f3efe6'), w = new T3.Group(), [x, , z, dr] = h3Ort(r, s, 0, 0, -WAND / 2); w.position.set(x, 0, z); w.rotation.y = dr; g.add(w); R.m.push(wm); R.farbe.push('#' + wm.color.getHexString());
      const st = (a, b, u, o) => { if (b - a > .005 && o - u > .005) { const m = (a + b) / 2; const k = h3box(w, b - a, o - u, WAND, wm, s === 0 || s === 3 ? m : -m, (u + o) / 2); k.userData.w = 1; } };
      let v = 0; for (const l of loch[s].sort((a, b) => a.c - b.c)) { const a = Math.max(v, l.c - l.w / 2), b = l.c + l.w / 2; if (b <= v) continue; st(v, a, 0, HOCH); st(a, b, 0, l.u); st(a, b, l.o, HOCH); v = b; } st(v, L, 0, HOCH);
      const n = [[0, 1], [0, -1], [1, 0], [-1, 0]][s]; dinge.wand.push({ g: w, m: wm, n, p: h3Ort(r, s, L / 2, 0) });
    }
  }
  for (const t of tueren) { const o = new T3.Group(); o.position.set(t.x, 0, t.z); if (!t.q) o.rotation.y = Math.PI / 2; g.add(o); const m = h3mat('#d9cdb8'); for (const x of [-1, 1]) h3box(o, .05, 2.05, .16, m, x * TUER / 2, 1.02); h3box(o, TUER + .05, .05, .16, m, 0, 2.06); }
  // Geräte und Verbraucher
  for (const o of [...P.points, ...P.devices]) {
    const r = raum(o.room); if (!r || r.floor !== fid || o.t === 'jal' || o.t === 'fen') continue; const ort = einbauort(o), w = wandVon(r, o);
    if (ort === 'mitte') { const q = neu(o.id, [r.x + o.x, HOCH, r.y + o.y, 0]), D = dinge.id[o.id], k = new T3.Group(); q.add(k); D.kopf = k; h3rund(k, .02, .28, '#d8dbd8', 0, -.14); h3rund(k, .16, .1, '#fbfbf8', 0, -.33, 0, 0, .12); D.birne = h3rund(k, .15, .02, new T3.MeshBasicMaterial({ color: '#d8d8d0' }), 0, -.39);
      D.schein = new T3.Sprite(new T3.SpriteMaterial({ map: h3Schein(), color: '#ffdf9a', transparent: true, depthWrite: false, blending: T3.AdditiveBlending })); D.schein.scale.set(1.5, 1.5, 1); D.schein.position.y = -.42; q.add(D.schein);
      D.fleck = new T3.Mesh(new T3.PlaneGeometry(1, 1), new T3.MeshBasicMaterial({ map: h3Schein(), color: '#ffcf7a', transparent: true, depthWrite: false, blending: T3.AdditiveBlending })); D.fleck.rotation.x = -Math.PI / 2; D.fleck.position.y = -HOCH + .015; const f = Math.min(3.4, r.w, r.h); D.fleck.scale.set(f, f, 1); q.add(D.fleck); treff(o.id, q, .5, .5, .5, 0, -.25); }
    else if (ort === 'decke') { const q = neu(o.id, [r.x + o.x, HOCH, r.y + o.y, 0]), D = dinge.id[o.id], k = new T3.Group(); q.add(k); D.kopf = k; h3rund(k, .055, .04, h3farbe(prod(o).farbe), 0, -.02); const kg = new T3.Mesh(new T3.SphereGeometry(.035, 18, 12), h3mat('#e9eceb')); kg.position.y = -.045; k.add(kg); treff(o.id, q, .34, .24, .34, 0, -.08); }
    else {
      const t = o.prod ? prod(o).t : o.t, L = w.s < 2 ? r.w : r.h, y = t === 'dose' ? (/küche/i.test(r.typ + r.name) ? 1.15 : .3) : t === 'heiz' ? .42 : t === 'rtr' ? 1.5 : t === 'pir' ? 2.1 : 1.1, q = neu(o.id, h3Ort(r, w.s, klemme(w.c, .12, L - .12), y)), D = dinge.id[o.id], k = new T3.Group(); q.add(k); D.kopf = k; const f = o.prod ? h3farbe(prod(o).farbe) : '#f7f7f3';
      if (t === 'heiz') { for (let i = 0; i < 9; i++) h3box(q, .07, .55, .06, D.hk = D.hk || h3mat('#f4f4f1'), -.34 + i * .085, 0, .05); h3box(q, .76, .04, .04, D.hk, 0, .25, .05); h3box(q, .76, .04, .04, D.hk, 0, -.25, .05); h3rund(k, .03, .1, '#ffffff', .43, .22, .05); treff(o.id, q, .95, .66, .2, .03, 0, .05); }
      else {
        h3box(k, .086, .086, .012, f, 0, 0, .006); const n = o.prod ? prod(o).ch : 0;
        if (t === 'dose') { h3rund(k, .021, .006, '#dfe2df', 0, 0, .014, 1); for (const x of [-.009, .009]) h3rund(k, .003, .004, '#30363a', x, 0, .018, 1); D.led = h3rund(k, .004, .004, new T3.MeshBasicMaterial({ color: '#5a625d' }), .03, -.03, .014, 1); }
        else if (t === 'taster') { const zeilen = Math.max(1, Math.ceil(n / 2)), sp = n > 1 ? 2 : 1, tm = h3mat(new T3.Color(f).lerp(new T3.Color(f === '#f5f5f0' ? '#d9dcd8' : '#ffffff'), f === '#f5f5f0' ? .55 : .12)); for (let i = 0; i < zeilen * sp; i++) h3box(k, .066 / sp - .003, .066 / zeilen - .003, .006, tm, (i % sp - (sp - 1) / 2) * .066 / sp, ((zeilen - 1) / 2 - (i / sp | 0)) * .066 / zeilen, .014); }
        else if (t === 'rtr') h3box(k, .05, .035, .004, '#27323a', 0, .01, .014); else { const kg = new T3.Mesh(new T3.SphereGeometry(.024, 16, 10), h3mat('#e4e8e6')); kg.position.z = .012; k.add(kg); }
        treff(o.id, q, .3, .3, .16, 0, 0, .04);
      }
    }
  }
  for (const r of rs) { const d = mDosen(r.id); if (!d.length) continue; const w = wandVon(r, d[0]), L = w.s < 2 ? r.w : r.h, q = neu(r.id, h3Ort(r, w.s, klemme(w.c, .2, L - .2), 2.28)), k = new T3.Group(); q.add(k); dinge.id[r.id].kopf = k; h3box(k, .12, .12, .02, '#e6e6df', 0, 0, .01); for (const x of [-1, 1]) for (const y of [-1, 1]) h3rund(k, .006, .004, '#9aa09c', x * .045, y * .045, .021, 1); treff(r.id, q, .32, .3, .18, 0, 0, .05); }
  const kz = h3Kasten(fid, tueren); if (kz) { const q = neu('schrank', h3Ort(kz.r, kz.s, kz.c, 1.15)); const svg = h3KastenSvg(), h = 1.5, b = Math.min(1.5, h * svg.w / svg.h); h3box(q, b + .06, h + .06, .12, '#eef0ee', 0, 0, .06); for (const x of [-1, 1]) { h3box(q, .03, h + .06, .2, '#dfe3e0', x * (b / 2 + .015), 0, .1); h3box(q, b + .06, .03, .2, '#dfe3e0', 0, x * (h / 2 + .015), .1); } const f = dinge.front = new T3.Mesh(new T3.PlaneGeometry(b, h), new T3.MeshBasicMaterial({ color: '#c9cec9' })); f.position.z = .135; q.add(f); dinge.frontB = b; h3Front(); treff('schrank', q, b + .1, 1.6, .3, 0, 0, .1); }
  // offene Stellen: Loch mit losen Adern und gelber Punkt
  for (const [id, D] of Object.entries(dinge.id)) { if (!D.kopf) continue; const o = mObj(id), oben = o && ['mitte', 'decke'].includes(o.klemmdose ? '' : einbauort(o)), z = new T3.Group(); z.visible = false; (D.kopf.parent).add(z); z.position.copy(D.kopf.position); if (oben) z.rotation.x = Math.PI / 2;
    h3rund(z, .034, .006, '#3b2c22', 0, 0, .004, 1); mAdern(o).slice(0, 5).forEach((a, i) => { const x = (i - 1.5) * .016, k = h3rund(z, .0035, .09, MADER[mFarbe(a)][1], x, -.02, .035); k.rotation.set(.9, 0, x * 9); }); D.offen = z;
    D.punkt = new T3.Sprite(new T3.SpriteMaterial({ map: h3Punkt(), depthTest: false, transparent: true })); D.punkt.scale.set(.26, .26, 1); D.punkt.position.copy(D.kopf.position); D.punkt.position[oben ? 'y' : 'z'] += oben ? -.3 : .16; D.kopf.parent.add(D.punkt); D.punkt.renderOrder = 5; }
  h3Zustand();
}
// Der offene Zählerkasten zeigt dieselbe Zeichnung wie der Schrankplaner, als Bild auf der Fläche
function h3KastenSvg() {
  const a = bauteilBild.ohneFoto, F = { ink: '#17201b', blatt: '#fbfbf8', linie: '#d5d8d1', leise: '#58635c', rotbg: '#fbe9e7', gelbbg: '#fff3cf', schiene: '#b9c0bb', gelb: '#ffc21a', wahl: '#e3f0e7', gruen: '#0b6b3b' }; bauteilBild.ohneFoto = true; let s; try { s = schrankSvg(true, false); } finally { bauteilBild.ohneFoto = a; }
  const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(s); return { w: +w, h: +h, s: s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif" ').replace(/light-dark\(([^,]+),[^)]+\)/g, '$1').replace(/var\(--(\w+)\)/g, (_, k) => F[k] || '#888').replace(/ (tabindex|role|aria-[\w-]+|data-[\w-]+)="[^"]*"/g, '') };
}
const h3FrontSig = () => [...S.aus].join() + P.cab.fields.length + P.cab.rows + P.cab.items.map(i => [i.id, i.f, i.r, i.x, i.her, i.amp, i.pn]).join();
function h3Front() {
  const D = h3dinge, f = D.front; if (!f) return; const q = h3KastenSvg(), sig = D.frontSig = h3FrontSig(), bild = new Image(); bild.onload = () => { if (!H3.auf || h3dinge !== D || D.frontSig !== sig) return; const k = Math.min(2, 2048 / Math.max(q.w, q.h)); const t = h3blatt(Math.round(q.w * k), Math.round(q.h * k), (c, w, h) => { c.fillStyle = '#eef0ec'; c.fillRect(0, 0, w, h); c.drawImage(bild, 0, 0, w, h); }); f.material.map?.dispose(); f.material.map = t; f.material.color.set('#ffffff'); f.material.needsUpdate = true; D.frontDa = true; };
  bild.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q.s.replace(/width="[\d.]+" height="[\d.]+" viewBox="0 0/, `width="${q.w * 2}" height="${q.h * 2}" viewBox="0 0`)); D.frontMass = q;
}
// Bauteil unter dem Finger im offenen Zählerkasten
function h3ImKasten(s) {
  const f = h3dinge.front, t = f && s.intersectObject(f)[0]; if (!t) return null; const q = h3dinge.frontMass, x = t.uv.x * q.w, y = (1 - t.uv.y) * q.h; massstab(false);
  return P.cab.items.find(i => SCHALTER.includes(i.k) && x >= feldX(i.f) + i.x * TE && x <= feldX(i.f) + (i.x + breite(i)) * TE && y >= teilY(i) && y <= teilY(i) + TH);
}
const h3Schein = () => h3blatt(128, 128, c => { const v = c.createRadialGradient(64, 64, 2, 64, 64, 64); v.addColorStop(0, 'rgba(255,255,255,.85)'); v.addColorStop(.35, 'rgba(255,255,255,.28)'); v.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = v; c.fillRect(0, 0, 128, 128); });
const h3Punkt = () => h3blatt(64, 64, c => { c.fillStyle = '#17201b'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill(); c.fillStyle = '#ffc21a'; c.beginPath(); c.arc(32, 32, 23, 0, 7); c.fill(); c.fillStyle = '#17201b'; c.beginPath(); c.moveTo(36, 12); c.lineTo(20, 36); c.lineTo(31, 36); c.lineTo(27, 53); c.lineTo(44, 28); c.lineTo(33, 28); c.closePath(); c.fill(); });
const h3Sig = () => U.floor + JSON.stringify([P.rooms, P.points.map(p => [p.id, p.x, p.y, p.t, p.room]), P.devices.map(d => [d.id, d.x, d.y, d.prod, d.room])]);

// Zustand aus der Simulation in die Szene übertragen
function h3Zustand() {
  if (P !== h3alt) { h3alt = P; if (!by(P.floors, U.floor)) U.floor = P.floors[0].id; if (h3Sig() !== h3sig) { H3.sel = ''; H3.bank = null; h3Bauen(); h3Leiste(); return; } }
  const D = h3dinge; if (D.front && D.frontSig !== h3FrontSig()) h3Front(); const tag = Math.min(1, tageslicht() / 9000), grund = .66 + .32 * tag, oben = H3.modus === 'oben'; h3haus.background = new T3.Color('#51637c').lerp(new T3.Color('#cfe3ee'), tag); D.himmel.intensity = 2.3 + .6 * tag; D.sonne.intensity = .5 + .9 * tag; D.gras.color.set('#6f8768').lerp(new T3.Color('#93aa7c'), tag);
  for (const [id, R] of Object.entries(D.raum)) { const h = h3Hell(raum(id)), v = Math.min(1.05, grund + h * .4); R.m.forEach((m, i) => { m.color.set(R.farbe[i]).multiplyScalar(v); if (h) { m.color.g *= 1 - .03 * h; m.color.b *= 1 - .14 * h; } }); R.name.visible = oben; }
  D.decke.forEach(d => d.visible = !oben);
  for (const [id, d] of Object.entries(D.id)) {
    const p = punkt(id), zu = !istOffen(id); if (d.kopf) { d.kopf.visible = zu; d.offen.visible = !zu; d.punkt.visible = !zu; } if (!p) continue; const s = S.pt[id];
    if (d.birne) { const h = h3Leuchtet(p) ? p.t === 'dim' ? .25 + s.wert / 133 : 1 : 0; d.birne.material.color.set(h ? '#fff3cf' : '#c9cbc4'); d.schein.visible = d.fleck.visible = h > 0; d.schein.material.opacity = h; d.fleck.material.opacity = h * .5; }
    if (d.lamelle) d.lamelle.scale.y = Math.max(.02, s.pos / 100); if (d.fluegel && p.t === 'fen') d.fluegel.rotation.y = s.offen ? -1.1 : 0; if (d.hk) d.hk.color.set('#f4f4f1').lerp(new T3.Color('#ff9a6a'), punktEin(p) && zu ? s.ventil / 160 : 0); if (d.led) d.led.material.color.set(h3Leuchtet(p) ? '#38d66b' : '#5a625d');
  }
}

// ---------- Kamera und Bild ----------
function h3Oben(neu) { H3.modus = 'oben'; if (neu) { H3.dreh = .45; H3.neig = .72; H3.weit = 0; H3.ziel = [H3.mitte[0], .6, H3.mitte[1]]; } }
function h3Gehen(rid) {
  const r = raum(rid) || raum(U.sel) || P.rooms.find(q => q.floor === U.floor); if (!r) return; if (r.floor !== U.floor) { U.floor = r.floor; h3Bauen(); }
  H3.modus = 'gehen'; H3.pos = [r.x + r.w / 2, r.y + r.h / 2]; const t = P.devices.find(d => d.room === r.id && prod(d).t === 'taster') || P.points.find(p => p.room === r.id && p.t !== 'licht' && p.t !== 'dim'); H3.blick = t ? Math.atan2(H3.pos[0] - r.x - t.x, H3.pos[1] - r.y - t.y) : 0; H3.hoch = -.05; H3.lauf = null; H3.sel = ''; h3Leiste(); h3Karte(); h3Zustand();
}
const h3Frei = (x, z) => P.rooms.some(r => r.floor === U.floor && x > r.x + .28 && x < r.x + r.w - .28 && z > r.y + .28 && z < r.y + r.h - .28) || h3dinge.tueren.some(t => { const a = t.q ? x - t.x : z - t.z, b = t.q ? z - t.z : x - t.x; return Math.abs(a) < TUER / 2 - .18 && Math.abs(b) < .45; });
function h3Schritt(dt) {
  const k = H3.taste, v = (k.v ? 1 : 0) - (k.z ? 1 : 0), d = (k.l ? 1 : 0) - (k.r ? 1 : 0), q = (k.q ? 1 : 0) - (k.e ? 1 : 0); H3.blick += d * dt * 1.7; let dx = 0, dz = 0;
  if (v || q) { H3.lauf = null; const s = 2 * dt; dx = (-Math.sin(H3.blick) * v - Math.cos(H3.blick) * q) * s; dz = (-Math.cos(H3.blick) * v + Math.sin(H3.blick) * q) * s; }
  else if (H3.lauf) { const [zx, zz] = H3.lauf[0], ax = zx - H3.pos[0], az = zz - H3.pos[1], l = Math.hypot(ax, az), s = Math.min(l, 2.6 * dt); if (l < .05) { H3.lauf.shift(); if (!H3.lauf.length) H3.lauf = null; return; } dx = ax / l * s; dz = az / l * s; H3.pos[0] += dx; H3.pos[1] += dz; return; }
  if (dx && h3Frei(H3.pos[0] + dx, H3.pos[1])) H3.pos[0] += dx; if (dz && h3Frei(H3.pos[0], H3.pos[1] + dz)) H3.pos[1] += dz;
}
const raumBei = (x, z) => P.rooms.find(r => r.floor === U.floor && x >= r.x && x <= r.x + r.w && z >= r.y && z <= r.y + r.h);
// Weg zum angetippten Punkt über die Türen
function h3Weg_(x, z) {
  const a = raumBei(...H3.pos), b = raumBei(x, z); if (!a || !b) return; const ziel = [klemme(x, b.x + .4, b.x + b.w - .4), klemme(z, b.y + .4, b.y + b.h - .4)], q = [[a]], da = new Set([a]);
  while (q.length) { const w = q.shift(), r = w[w.length - 1]; if (r === b) { H3.lauf = [...w.slice(1).flatMap((n, i) => { const t = h3dinge.tueren.find(t => (t.a === w[i] && t.b === n) || (t.b === w[i] && t.a === n)), v = m => { const e = m === t.a ? -1 : 1; return t.q ? [t.x, t.z + e * .55] : [t.x + e * .55, t.z]; }; return [v(w[i]), v(n)]; }), ziel]; return; } for (const t of h3dinge.tueren) { const n = t.a === r ? t.b : t.b === r ? t.a : null; if (n && !da.has(n)) { da.add(n); q.push([...w, n]); } } }
}
function h3Groesse() { const b = el('h3bild'), w = b.clientWidth, h = b.clientHeight; if (H3.w !== w || H3.h !== h || H3.gr !== h3r) { H3.w = w; H3.h = h; H3.gr = h3r; h3r.setSize(w, h, false); h3kam.aspect = w / Math.max(1, h); } }
function h3Bild(t) {
  if (!H3.auf) return; requestAnimationFrame(h3Bild); const dt = Math.min(.1, (t - H3.t) / 1000); H3.t = t; h3Groesse();
  if (t - h3tick > 150) { h3tick = t; h3Zustand(); h3Karte(); }
  if (H3.bank) return bankBild(dt);
  const k = h3kam; if (H3.modus === 'gehen') { h3Schritt(dt); k.fov = 68; k.position.set(H3.pos[0], 1.62, H3.pos[1]); k.rotation.set(H3.hoch, H3.blick, 0, 'YXZ'); }
  else { k.fov = 42; const d = (H3.gross * .5 + 1.1) / Math.tan(.366) / Math.min(1.05, k.aspect * 1.12) * Math.exp(H3.weit), [x, y, z] = H3.ziel, s = Math.sin(H3.neig) * d; k.position.set(x + Math.sin(H3.dreh) * s, y + Math.cos(H3.neig) * d, z + Math.cos(H3.dreh) * s); k.lookAt(x, y, z); }
  k.updateProjectionMatrix(); k.updateMatrixWorld();
  for (const w of h3dinge.wand) { const weg = H3.modus === 'oben' && (k.position.x - w.p[0]) * w.n[0] + (k.position.z - w.p[2]) * w.n[1] < 0; if (w.weg !== weg) { w.weg = weg; w.m.transparent = weg; w.m.opacity = weg ? .14 : 1; w.m.depthWrite = !weg; w.m.needsUpdate = true; } }
  const puls = .24 + Math.sin(t / 260) * .03; for (const d of Object.values(h3dinge.id)) if (d.punkt?.visible) d.punkt.scale.set(puls, puls, 1);
  h3Marke(t); h3r.render(h3haus, k);
}
function h3Marke(t) {
  let m = h3dinge.marke; if (!m) { m = h3dinge.marke = new T3.Mesh(new T3.RingGeometry(.16, .19, 40), new T3.MeshBasicMaterial({ color: '#ffc21a', depthTest: false, transparent: true, side: T3.DoubleSide })); m.renderOrder = 6; h3haus.add(m); }
  const D = h3dinge.id[H3.sel]; m.visible = !!D && H3.sel !== 'schrank'; if (!m.visible) return; (D.kopf || D.g).getWorldPosition(m.position); if (D.birne) m.position.y -= .3; m.quaternion.copy(h3kam.quaternion); const s = 1 + Math.sin(t / 200) * .06; m.scale.set(s, s, 1);
}
// Bildschirmort einer Stelle, auch für Prüfungen
function h3Schirm(v) { const r = el('h3c').getBoundingClientRect(), p = v.clone().project(h3kam); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height, p.z]; }

// ---------- Zeiger ----------
const h3strahl = e => { const r = el('h3c').getBoundingClientRect(), s = new T3.Raycaster(); s.setFromCamera(new T3.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), h3kam); return s; };
function h3Zeiger() {
  const c = el('h3c'), z = new Map(); let start = null, bewegt = false, abst = 0;
  c.addEventListener('pointerdown', e => { if (e.button > 0 && e.button !== 2) return; c.setPointerCapture(e.pointerId); z.set(e.pointerId, [e.clientX, e.clientY]); c.focus({ preventScroll: true }); if (z.size === 1) { start = [e.clientX, e.clientY]; bewegt = false; if (H3.bank) bankRunter(e); } else { bewegt = true; const [a, b] = [...z.values()]; abst = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  c.addEventListener('pointermove', e => {
    const a = z.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; if (!bewegt && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7) return; bewegt = true;
    if (z.size === 2) { z.set(e.pointerId, [e.clientX, e.clientY]); const [p, q] = [...z.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); if (abst && n) h3Zoom(Math.log(abst / n)); abst = n; return; }
    z.set(e.pointerId, [e.clientX, e.clientY]); if (H3.bank) return bankZieh(e, dx, dy);
    if (H3.modus === 'gehen') { H3.blick += dx * .0042; H3.hoch = klemme(H3.hoch + dy * .0042, -1.2, 1.3); }
    else if (e.shiftKey || e.buttons === 2) { const s = H3.gross / 700, co = Math.cos(H3.dreh), si = Math.sin(H3.dreh); H3.ziel[0] -= (dx * co + dy * si) * s; H3.ziel[2] -= (dy * co - dx * si) * s; }
    else { H3.dreh -= dx * .007; H3.neig = klemme(H3.neig - dy * .006, .08, 1.4); }
  });
  const auf = e => { if (!z.delete(e.pointerId)) return; if (z.size) return; if (H3.bank) return bankHoch(e, bewegt, e.type === 'pointercancel'); if (!bewegt && e.type === 'pointerup') h3Tipp(e); }; c.addEventListener('pointerup', auf); c.addEventListener('pointercancel', auf); c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('wheel', e => { e.preventDefault(); h3Zoom(e.deltaY * .0012); }, { passive: false });
  el('h3pad').querySelectorAll('[data-geh]').forEach(b => { const k = b.dataset.geh, an = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); H3.taste[k] = 1; }, aus = () => { H3.taste[k] = 0; }; b.addEventListener('pointerdown', an); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, aus)); b.addEventListener('contextmenu', e => e.preventDefault()); });
}
function h3Zoom(d) { if (H3.bank) H3.bank.weit = klemme(H3.bank.weit + d, -.5, .4); else if (H3.modus === 'oben') H3.weit = klemme(H3.weit + d, -1.6, .5); }
function h3Tipp(e) {
  const s = h3strahl(e), wand = s.intersectObjects(h3dinge.wand.filter(w => !w.weg).map(w => w.g), true)[0]?.distance ?? 99, t = s.intersectObjects(h3dinge.treff, false).filter(x => x.distance < wand + .15).sort((a, b) => a.object.geometry.parameters.width * a.object.geometry.parameters.height - b.object.geometry.parameters.width * b.object.geometry.parameters.height)[0];
  if (t?.object.userData.id === 'schrank' && H3.modus === 'gehen') { const i = h3ImKasten(s); if (i && (H3.sel === 'schrank' || t.distance < 2)) { H3AKT.ls(i.id); sage(`${teilName(i)} ${S.aus.has(i.id) ? 'aus' : 'ein'}geschaltet.`); H3.sel = 'schrank'; h3Zustand(); return h3Karte(); } }
  if (t) return h3Waehle(t.object.userData.id); const b = s.intersectObjects(h3dinge.boden, false)[0]; if (b && b.distance < wand + .1) { if (H3.modus === 'gehen') return h3Weg_(b.point.x, b.point.z); H3.sel = 'boden:' + b.object.userData.raum; return h3Karte(); }
  H3.sel = ''; h3Karte();
}
function h3Waehle(id) { H3.sel = id; h3Karte(); }
function h3Taste(e) {
  const k = { ArrowUp: 'v', w: 'v', ArrowDown: 'z', s: 'z', ArrowLeft: 'l', ArrowRight: 'r', a: 'q', d: 'e' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (e.key === 'Escape') { e.preventDefault(); return H3.bank ? bankZu() : h3Zu(); }
  if (e.key === 'Tab') { const l = [...el('h3').querySelectorAll('button:not(:disabled),canvas,select,input,summary')].filter(x => x.offsetParent), a = document.activeElement, i = l.indexOf(a); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0]?.focus(); } return; }
  if (!k || e.metaKey || e.ctrlKey || e.target.closest('input,select')) return; e.preventDefault(); if (H3.modus === 'gehen') H3.taste[k] = 1; else if (!H3.bank) { if (k === 'l' || k === 'r') H3.dreh += k === 'l' ? .12 : -.12; else if (k === 'v' || k === 'z') H3.neig = klemme(H3.neig + (k === 'v' ? -.08 : .08), .08, 1.4); }
}
document.addEventListener('keyup', e => { const k = { ArrowUp: 'v', w: 'v', ArrowDown: 'z', s: 'z', ArrowLeft: 'l', ArrowRight: 'r', a: 'q', d: 'e' }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) H3.taste[k] = 0; });
addEventListener('blur', () => { H3.taste = {}; });

// ---------- Leiste und Karte ----------
const h3k = (a, t, k = '', m = '') => `<button data-h3="${a}" class="${k}" ${m}>${t}</button>`;
function h3Leiste() {
  const alle = mAlle(), offen = alle.filter(o => istOffen(o.id)), selbst = alle.filter(o => b3().f.includes(o.id)).length, b = H3.bank;
  el('h3oben').innerHTML = b ? `${h3k('bankzu', 'Zurück zum Haus')}` : `${h3k('oben', 'Von oben', '', `aria-pressed="${H3.modus === 'oben'}"`)}${h3k('gehen', 'Durchgehen', '', `aria-pressed="${H3.modus === 'gehen'}"`)}${P.floors.length > 1 ? `<select id="h3fl" aria-label="Geschoss">${P.floors.map(f => `<option value="${f.id}" ${f.id === U.floor ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select>` : ''}<span></span>${h3k('zu', 'Schließen')}`;
  el('h3unten').innerHTML = b ? '' : offen.length ? `<b>${selbst} von ${alle.length} installiert, ${b3().p} Punkte</b>${h3k('naechste', 'Nächste offene Stelle', 'haupt')}` : selbst ? `<b>${selbst} von ${alle.length} selbst installiert, ${b3().p} Punkte</b>` : `<span>Tippe auf einen Schalter, eine Lampe oder eine Dose.</span>`; if (!b && !offen.length && H3.modus === 'oben') el('h3unten').innerHTML += h3k('spiel', 'Selbst installieren', 'haupt');
  el('h3pad').hidden = !!b || H3.modus !== 'gehen'; el('h3unten').classList.toggle('schmal', !el('h3pad').hidden);
}
function h3KarteHtml() {
  const id = H3.sel, o = mObj(id), kopf = (n, r) => `<div class="popk"><h2>${esc(n)}</h2>${mInfo(id) ? infoKnopf(id) : ''}${h3k('weg', '×', '', 'aria-label="Schließen"')}</div>${r ? `<p class="leise">${esc(r)}</p>` : ''}`;
  if (H3.bank) return bankKarte();
  if (id.startsWith('boden:')) { const r = raum(id.slice(6)); return r ? `${kopf(r.name, `${zahl(r.w)} × ${zahl(r.h)} m`)}${h3k('hinein:' + r.id, 'Hier hineingehen', 'haupt')}` + h3SpielHtml() : ''; }
  if (id === 'spiel') return `<div class="popk"><h2>Selbst installieren</h2>${h3k('weg', '×', '', 'aria-label="Schließen"')}</div>` + h3SpielHtml().replace('<h3>Selbst installieren</h3>', '');
  if (id === 'schrank') return kopf('Zählerkasten', 'Sicherungen und FI ein- und ausschalten') + `<div class="h3ls">${P.cab.items.filter(i => ['fi', 'ls', 'ls3', 'hs'].includes(i.k)).map(i => `<button data-h3="ls:${i.id}" aria-pressed="${!S.aus.has(i.id)}"><i>${h3Teil(i)}</i><span data-info="${i.id}">${esc(teilName(i))}<small>${esc([i.her, i.amp].filter(Boolean).join(', '))}</small></span><b>${S.aus.has(i.id) ? 'Aus' : 'Ein'}</b></button>`).join('') || '<p>Der Zählerkasten ist noch leer.</p>'}</div>`;
  if (!o) return H3.modus === 'oben' && !id ? '' : '';
  const r = raum(o.room), offen = istOffen(id); let h = kopf(o.name, r.name + (offen ? ', ausgebaut' : ', ' + (o.klemmdose ? 'geschlossen' : popZustand(o))));
  if (!offen && !o.klemmdose) {
    if (o.prod) { const t = prod(o).t; if (t === 'taster') h += wippeHtml(o); if (t === 'rtr') { const g = reglerIm(o.room); if (g) h += `<label>Soll-Temperatur ${zahl(sollVon(g))} °C<input type="range" id="h3soll" min="15" max="26" step="0.5" value="${sollVon(g)}" data-soll="${g}"></label>`; } if (t === 'pir') h += h3k('da:' + r.id, S.person === r.id ? 'Raum verlassen' : 'Raum betreten'); }
    else if (o.t === 'fen') h += h3k('fen:' + id, S.pt[id].offen ? 'Fenster schließen' : 'Fenster öffnen'); else if (o.t === 'jal') h += `<div class="popz">${h3k('ud:' + id + ':0', 'Auf')}${h3k('stopp:' + id, 'Stopp')}${h3k('ud:' + id + ':1', 'Ab')}</div>`; else if (o.t !== 'heiz') h += `<div class="popz">${h3k('sw:' + id + ':1', 'Ein')}${h3k('sw:' + id + ':0', 'Aus')}</div>`;
  }
  return h + h3k('bank:' + id, offen ? 'Jetzt einbauen' : o.klemmdose ? 'Öffnen und klemmen' : 'Herausnehmen und verkabeln', 'haupt breit');
}
const h3Teil = (i, h = 62) => { const w = breite(i) * TE; return `<svg class="schrank" width="${Math.round(w * h / TH)}" height="${h}" viewBox="-1 -1 ${w + 1} ${TH + 2}" aria-hidden="true">${VERLAUF}${bauteilBild(i, S.aus.has(i.id))}</svg>`; };
const mInfo = id => !!(punkt(id) || geraet(id));
const h3SpielHtml = () => `<h3>Selbst installieren</h3><p>Im Rohbau ist alles ausgebaut. Du schließt jede Leuchte, jeden Schalter und jede Dose selbst an. Ein neuer Rohbau beginnt wieder bei 0 Punkten.</p><div class="popz">${h3k('rohbau', 'Rohbau starten')}${mAlle().some(o => istOffen(o.id)) ? h3k('montiert', 'Alles fertig montieren') : ''}</div>`;
function h3Karte() {
  const k = el('h3karte'), a = document.activeElement; let h = h3KarteHtml(); if (!h && !H3.sel && H3.modus === 'oben' && innerWidth > 800) h = `<h2>Haus in 3D</h2><p>Ziehen dreht das Haus, das Mausrad zoomt. Tippe auf ein Bauteil, um es zu bedienen oder herauszunehmen. Tippe auf den Boden, um den Raum zu betreten.</p>${h3SpielHtml()}<p class="leise">Nur zum Üben. Echte Arbeiten an der Elektroanlage macht eine Elektrofachkraft.</p>`;
  if (h === h3karteAlt || k.contains(a) && a.type === 'range') return; h3karteAlt = h; const f = k.contains(a) && a.dataset.h3, off = k.scrollTop, d = [...k.querySelectorAll('details')].map(x => x.open), fid = k.contains(a) && a.id; k.innerHTML = h; k.hidden = !h; k.scrollTop = off; k.querySelectorAll('details').forEach((x, i) => { x.open = !!d[i]; }); if (f) k.querySelector(`[data-h3="${CSS.escape(f)}"]`)?.focus(); else if (fid) el(fid)?.focus();
}
const H3AKT = {
  zu: () => h3Zu(), weg: () => { H3.sel = ''; }, spiel: () => { H3.sel = 'spiel'; }, oben: () => { h3Oben(); H3.sel = ''; h3Zustand(); }, gehen: () => h3Gehen(H3.sel && !H3.sel.startsWith('boden') ? mObj(H3.sel)?.room : H3.sel.slice(6)), hinein: r => h3Gehen(r),
  ls: id => { S.aus.has(id) ? S.aus.delete(id) : S.aus.add(id); S.netz = null; H3.aus.delete(id); }, da: r => { S.person = S.person === r ? '' : r; }, fen: id => fenster(id), sw: (id, w) => bediene(punkt(id), 'sw', +w), ud: (id, w) => bediene(punkt(id), 'ud', +w), stopp: id => { if (S.pt[id].ziel !== null) bediene(punkt(id), 'stp', 0); },
  rohbau: () => { mRohbau(); H3.sel = ''; sage('Rohbau: Alle Stellen sind offen. Die gelben Punkte zeigen, wo etwas fehlt.'); }, montiert: () => { mMontiert(); H3.sel = ''; },
  naechste: () => { const l = mAlle().filter(o => istOffen(o.id)), da = H3.modus === 'gehen' ? raumBei(...H3.pos)?.id : '', o = l.find(o => o.room === da) || l.find(o => raum(o.room).floor === U.floor) || l[0]; if (o) { if (raum(o.room).floor !== U.floor) { U.floor = raum(o.room).floor; h3Bauen(); } bankAuf(o.id); } },
  bank: id => bankAuf(id), bankzu: () => bankZu()
};
document.addEventListener('click', e => { const b = e.target.closest('#h3 [data-h3]'); if (!b || !H3.auf) return; const [a, ...x] = b.dataset.h3.split(':'); (H3AKT[a] || BANKAKT[a])(...x); if (!H3.auf) return; h3Zustand(); h3Leiste(); h3Karte(); });
document.addEventListener('change', e => { if (e.target.id === 'h3fl') { U.floor = e.target.value; H3.sel = ''; h3Bauen(); if (H3.modus === 'gehen') h3Gehen(P.rooms.find(r => r.floor === U.floor)?.id); else h3Oben(true); if (!P.rooms.some(r => r.floor === U.floor)) sage('In diesem Geschoss gibt es noch keinen Raum.'); h3Leiste(); h3Karte(); } if (e.target.dataset.bk) { const [a, ...k] = e.target.dataset.bk.split('|'); bankWahl(a, k.join('|'), e.target.value); } });

// ---------- Werkbank: eine Stelle aus der Nähe ----------
// Schritte: Sicherung aus, Spannung prüfen, Abdeckung ab, herausnehmen, klemmen, einbauen, testen
function bankAuf(id) {
  const o = mObj(id); if (!o) return; H3.sel = id; H3.bank = { id, gepr: false, ab: istOffen(id), ader: '', patzer: 0, weit: 0, sicht: [0, 0], meld: null, bew: {} }; H3.taste = {}; bankBauen(); h3Leiste(); h3Karte();
}
function bankZu() { if (!H3.bank) return; const o = mObj(H3.bank.id); h3Weg(H3.bank.sz); H3.bank = null; if (o && !istOffen(o.id) && o.ls && H3.aus.has(o.ls)) { S.aus.delete(o.ls); H3.aus.delete(o.ls); S.netz = null; } h3kam.clearViewOffset(); h3Zustand(); h3Leiste(); h3Karte(); }
const bankStrom = o => mVolt(o) && (o.klemmdose ? mDosen(o.id).some(d => punktEin(d)) : punktEin(o));
const bankSchritt = o => { const b = H3.bank; if (mVolt(o) && !b.gepr) return bankStrom(o) ? 0 : 1; if (!b.ab) return 2; if (!istOffen(o.id)) return 3; return 4; };
function bankMeld(t, art = '') { H3.bank.meld = { t, art }; h3Karte(); }
function bankTeil(m) {
  const b = H3.bank, o = mObj(b.id), s = bankSchritt(o);
  if (s < 2) { b.patzer++; return bankMeld(bankStrom(o) ? 'Halt! Hier liegen 230 V an. Schalte zuerst die Sicherung aus.' : 'Halt! Prüfe zuerst, ob wirklich keine Spannung anliegt.', 'x'); }
  if (s === 2) { b.ab = true; bankMeld(o.klemmdose ? 'Der Deckel ist ab.' : 'Die Abdeckung ist ab. Jetzt kommt der Einsatz heraus.'); if (o.klemmdose) mAus(o); }
  else if (s === 3 && m !== 'rahmen') { mAus(o); bankMeld('Ausgebaut. Tippe eine Ader an, um sie zu lösen oder umzustecken.'); }
  bankAdern(); h3Zustand(); h3Karte();
}
const BANKAKT = {
  sicher: () => { const o = mObj(H3.bank.id); if (o.ls && teil(o.ls)) { S.aus.add(o.ls); H3.aus.add(o.ls); S.netz = null; if (bankStrom(o)) return bankMeld('Die Sicherung ist aus, aber es liegt noch Spannung an. Prüfe die Verdrahtung im Zählerschrank.', 'x'); bankMeld(`${teilName(teil(o.ls))} ist aus und gegen Wiedereinschalten gesichert.`, 'ok'); } },
  prueft: () => { const b = H3.bank, o = mObj(b.id); if (bankStrom(o)) { b.patzer++; return bankMeld('Der Spannungsprüfer zeigt 230 V. Schalte zuerst die Sicherung aus.', 'x'); } b.gepr = true; bankMeld('Der zweipolige Spannungsprüfer zeigt 0 V. Du kannst arbeiten.', 'ok'); },
  teil: m => bankTeil(m), loesen: () => { const o = mObj(H3.bank.id); b3tu(b => { b.o[o.id].w = {}; }); H3.bank.ader = ''; H3.bank.meld = null; bankAdern(); },
  einbau: () => { const b = H3.bank, o = mObj(b.id), f = mFehler(o); if (f.length) { b.patzer++; b.meld = { t: f.slice(0, 3).join(' '), art: 'x' }; return; } const p = mFertig(o, b.patzer); b.ab = false; b.fertig = true; b.ader = ''; b.meld = { t: `Richtig angeschlossen und eingebaut.${p ? ` Das gibt ${p} Punkte.` : ''}`, art: 'ok' }; bankAdern(); },
  test: () => {
    const o = mObj(H3.bank.id), id = o.id; if (o.ls) { S.aus.delete(o.ls); H3.aus.delete(o.ls); S.netz = null; } bankZu(); H3.sel = id; if (o.klemmdose) return sage(mDosen(id).some(d => punktEin(d)) ? 'Die Steckdosen in diesem Raum haben wieder Strom.' : 'Die Dose ist zu, aber es kommt kein Strom an. Prüfe FI und Sicherung im Zählerkasten.');
    if (o.prod) return sage(busAn(o) ? `${o.name} ist wieder am ${istLox() ? 'Tree' : 'Bus'} und bereit.` : 'Es kommt keine Busspannung an. Prüfe den Zählerkasten.'); if (o.t === 'fen') return sage('Der Fensterkontakt meldet wieder. Öffne das Fenster zum Testen.'); if (!punktEin(o)) return sage('Es kommt kein Strom an. Prüfe FI und Sicherung im Zählerkasten.');
    if (['licht', 'dim', 'dose'].includes(o.t)) { bediene(o, 'sw', 1); sage(o.t === 'dose' ? 'Die Steckdose hat Strom.' : 'Das Licht brennt.'); } else sage(o.t === 'jal' ? 'Der Motor hat Strom. Fahre die Jalousie zum Testen.' : 'Der Stellantrieb hat Strom.');
  },
  weiter: () => { bankZu(); H3AKT.naechste(); }
};
function bankKarte() {
  const b = H3.bank, o = mObj(b.id); if (!o) return ''; const s = b.fertig ? 5 : bankSchritt(o), volt = mVolt(o), pl = o.klemmdose ? null : mPlan(o), offen = istOffen(o.id), ls = o.ls && teil(o.ls), w = mBel(o), meld = b.meld ? `<p class="h3meld ${b.meld.art}" role="status">${esc(b.meld.t)}</p>` : '<p hidden></p>';
  const li = [volt && [0, 'Sicherung ausschalten'], volt && [1, 'Spannung prüfen'], [2, o.klemmdose ? 'Deckel abnehmen' : 'Abdeckung abnehmen'], !o.klemmdose && [3, 'Herausnehmen'], [4, 'Adern klemmen und einbauen'], [5, 'Testen']].filter(Boolean), da = s === 0 && !bankStrom(o) ? 1 : s;
  let h = `<h2>${esc(o.name)}</h2><p class="leise">${esc(raum(o.room).name)}, ${o.klemmdose ? 'Verbindungsdose' : pl.n}</p><ol class="h3s">${li.map(([n, t]) => `<li class="${n < da ? 'ok' : n === da ? 'da' : ''}">${t}</li>`).join('')}</ol>${meld}`;
  if (!volt && s === 2) h += `<p class="leise">${o.prod || pl === MKL.tree ? (istLox() ? 'Tree arbeitet mit 24 V.' : 'Der KNX-Bus arbeitet mit rund 30 V.') : 'Der Kontakt arbeitet mit Kleinspannung.'} Die Sicherung kann eingeschaltet bleiben.</p>`;
  if (s === 0) h += `<div class="h3tun">${ls ? `<div class="h3sich">${h3Teil(ls, 96)}</div>` : ''}${ls ? h3k('sicher', esc(teilName(ls)) + ' ausschalten', 'haupt breit') : '<p>Diese Stelle hat noch keinen Stromkreis.</p>'}${h3k('prueft', 'Spannung prüfen', 'breit')}</div>`; if (s === 1) h += h3k('prueft', 'Spannung prüfen', 'haupt breit'); if (s === 2) h += h3k('teil:rahmen', o.klemmdose ? 'Deckel abnehmen' : 'Abdeckung abnehmen', 'haupt breit'); if (s === 3) h += h3k('teil:einsatz', 'Einsatz herausnehmen', 'haupt breit');
  if (s === 4) {
    const frei = mAdern(o).filter(a => mZiel(o, a) === null), nk = o.klemmdose ? 0 : Object.keys(pl.kl).length;
    h += `<p>${b.ader ? `<b>${esc(bankName(o, b.ader))}</b> gewählt. Tippe jetzt auf ${o.klemmdose ? 'eine Klemme' : 'einen Anschluss'}.` : frei.length > (o.klemmdose ? 0 : mAdern(o).length - nk) ? 'Tippe im Bild auf eine Ader und dann auf die Klemme. Du kannst sie auch hinziehen.' : 'Alles geklemmt. Passt es, dann baue ein.'}</p><div class="h3tun">${h3k('einbau', o.klemmdose ? 'Prüfen und Deckel zu' : 'Prüfen und einbauen', 'haupt breit')}${Object.keys(w).length ? h3k('loesen', 'Alle Adern lösen', 'breit') : ''}</div>
    <details><summary>So gehört es</summary>${o.klemmdose ? '<p>Alle braunen Adern (L) kommen in eine Klemme, alle hellblauen (N) in die zweite und alle grün-gelben (PE) in die dritte.</p>' : pl.egal ? '<p>Der Kontakt hat keine Polung. Beide Adern dürfen an beide Anschlüsse.</p>' : `<table>${Object.entries(pl.kl).map(([k, f]) => `<tr><td><b>${k}</b></td><td><i class="ad" style="background:${bankStreif(f)}"></i>${MADER[f][0]}</td></tr>`).join('')}</table>${pl === MKL.knx ? '<p>Gelb und Weiß bleiben frei. Sie sind Reserve.</p>' : pl === MKL.tree ? '<p>Die Farben gelten für das Übungskabel in dieser App. Am echten Gerät zählt die Beschriftung der Klemmen.</p>' : ''}`}</details>
    <details><summary>Ohne Bild anschließen</summary>${mAdern(o).map(a => `<label>${esc(bankName(o, a))}<select id="bk${a.replace(':', '_')}" data-bk="${a}"><option value="">Lose</option>${(o.klemmdose ? [0, 1, 2] : Object.keys(pl.kl)).map(k => `<option value="${k}" ${String(mZiel(o, a)) === String(k) ? 'selected' : ''}>${o.klemmdose ? 'Klemme ' + (k + 1) : k}</option>`).join('')}</select></label>`).join('')}</details>`;
  }
  if (s === 5) h += `<div class="h3tun">${h3k('test', volt ? 'Sicherung ein und testen' : 'Testen', 'haupt breit')}${mAlle().some(q => istOffen(q.id)) ? h3k('weiter', 'Nächste offene Stelle', 'breit') : ''}</div>`;
  return h + '<p class="leise">Nur zum Üben. Echte Arbeiten macht eine Elektrofachkraft.</p>';
}
const bankStreif = f => MADER[f][2] ? `repeating-linear-gradient(45deg,${MADER[f][1]} 0 5px,${MADER[f][2]} 5px 9px)` : MADER[f][1];
const bankName = (o, a) => o.klemmdose ? `${mKabel(o)[+a.split(':')[0]]}, ${MADER[mFarbe(a)][0]}` : MADER[a][0];
function bankWahl(a, _, k) { const o = mObj(H3.bank?.id); if (!o || !istOffen(o.id)) return; mStecke(o, a, k === '' ? null : k); H3.bank.ader = ''; H3.bank.meld = null; bankAdern(); h3Karte(); }

function bankBauen() {
  const b = H3.bank, o = mObj(b.id), sz = b.sz = new T3.Scene(), art = o.klemmdose ? 'klemm' : o.prod ? prod(o).t : o.t, gross = !!o.klemmdose; sz.background = new T3.Color('#dfe0da'); sz.add(new T3.HemisphereLight('#ffffff', '#a9a594', 2.4)); const l = new T3.DirectionalLight('#fff', 1.5); l.position.set(-14, 22, 30); sz.add(l);
  b.treff = []; b.kl = {}; b.adern = {}; const treff = (d, w, h, t, x, y, z, g = sz) => { const k = new T3.Mesh(new T3.BoxGeometry(w, h, t)); k.visible = false; k.position.set(x, y, z); k.userData = d; g.add(k); b.treff.push(k); return k; };
  h3box(sz, 90, 90, 1, new T3.MeshLambertMaterial({ map: h3blatt(256, 256, c => { c.fillStyle = '#efece3'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { c.fillStyle = i % 2 ? '#e8e4d9' : '#f4f1e9'; c.fillRect(i * 89 % 256, i * 151 % 256, 3, 2); } }), color: '#fff' }), 0, 0, -3.6);
  { const t = sz.children[sz.children.length - 1].material.map; t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(5, 5); }
  const schraube = (g, x, y, z, r = .42) => { h3rund(g, r, .3, '#b8bfbc', x, y, z, 1); h3box(g, r * 1.5, .12, .1, '#5a625d', x, y, z + .16); };
  if (gross) {
    const n = mKabel(o).length, m = h3mat('#d8d9d2'); h3box(sz, 17, 17, .4, m, 0, 0, -2.9); for (const [x, y, w, h] of [[-8.5, 0, .6, 17.6], [8.5, 0, .6, 17.6], [0, 8.5, 17.6, .6], [0, -8.5, 17.6, .6]]) h3box(sz, w, h, 4, m, x, y, -1);
    b.kx = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * Math.min(5, 14 / n)); mKabel(o).forEach((t, i) => { h3rund(sz, .75, 5.5, '#c9ccc8', b.kx[i], 9.9, -1); const s = h3text(t, 4.4, '#17201b', '#fffefb'); s.position.set(b.kx[i], 13.4 + (n > 3 && i % 2 ? 1.2 : 0), 1); sz.add(s); });
    b.kp = [-5.4, 0, 5.4]; b.kp.forEach((x, k) => { const br = Math.max(2.4, n * .92 + .4), g = new T3.Group(); g.position.set(x, -4.6, .2); sz.add(g); h3box(g, br, 3, 1.6, h3mat('#cfd8dc', { transparent: true, opacity: .72 })); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * .92; h3box(g, .7, 1.9, .4, '#ef7d13', q, -.4, .95); h3rund(g, .3, .1, '#39424a', q, 1.5, .1).rotation.set(0, 0, 0); } const s = h3text('Klemme ' + (k + 1), 4, '#17201b'); s.position.set(x, -6.9, .6); sz.add(s); treff({ kl: k }, 5.2, 4.6, 3, x, -4.8, .6); });
    const d = b.rahmen = new T3.Group(); h3box(d, 18, 18, .7, '#e9eae4'); [-1, 1].forEach(x => [-1, 1].forEach(y => schraube(d, x * 7.6, y * 7.6, .4, .6))); const s = h3text('Verbindungsdose', 11, '#59625d'); s.position.z = .4; d.add(s); sz.add(d); treff({ teil: 'rahmen' }, 18, 18, 1.2, 0, 0, 0, d); b.zu = { r: [0, 0, 1.6] }; b.off = { r: [0, -24, 6] }; b.hoehe = 32; b.breite = 20; b.mitte = 2.4;
  } else {
    const pl = mPlan(o), kl = Object.keys(pl.kl), n = kl.length, decke = ['mitte', 'decke'].includes(einbauort(o)), f = o.prod ? h3farbe(prod(o).farbe) : '#f5f5f0', dunkel = ['#23272a', '#3a3f42'].includes(f); b.oy = 6;
    const ring = new T3.Mesh(new T3.TorusGeometry(3.4, .35, 12, 40), h3mat('#e27a1c')); ring.position.set(0, b.oy, -3); sz.add(ring); h3rund(sz, 3.4, .1, '#2b2420', 0, b.oy, -3.05, 1); h3rund(sz, .9, .8, '#c9ccc8', 0, b.oy, -2.8, 1); [-1, 1].forEach(x => schraube(sz, x * 3.1, b.oy, -2.8, .3));
    const e = b.einsatz = new T3.Group(), r = b.rahmen = new T3.Group(); sz.add(r, e);
    // Vorderseite des Einsatzes
    if (art === 'licht' || art === 'dim') { h3rund(e, 4.4, 1.1, f, 0, 0, .6, 1); h3rund(e, 3.7, .3, '#fff6dc', 0, 0, 1.25, 1); } else if (art === 'pir') { h3rund(e, 3.2, .9, f, 0, 0, .5, 1); const k = new T3.Mesh(new T3.SphereGeometry(1.9, 24, 14, 0, 7, 0, 1.6), h3mat('#eef1ef')); k.rotation.x = Math.PI / 2; k.position.z = .9; e.add(k); }
    else if (art === 'heiz') { h3rund(e, 2.6, 4, '#fbfbf8', 0, 0, 2, 1); h3rund(e, 1.4, .3, '#c33', 0, 0, 4.1, 1); } else if (art === 'jal') { h3box(e, 6.4, 6.4, 1.2, '#e8ebe8', 0, 0, .6); const s = h3text('Motor', 5, '#17201b'); s.position.set(0, 0, 1.25); e.add(s); } else if (art === 'fen') { h3box(e, 2.4, 6.4, 1.3, '#f1f3f1', 0, 0, .7); h3box(e, 1.2, .3, .1, '#3a7', 0, 2, 1.4); }
    else { h3box(e, 5.6, 5.6, .7, f, 0, 0, .7); if (art === 'dose') { h3rund(e, 2.15, .3, '#d5d9d5', 0, 0, 1.05, 1); h3rund(e, 1.95, .1, '#eceeea', 0, 0, 1.2, 1); for (const x of [-.95, .95]) h3rund(e, .27, .15, '#22282b', x, 0, 1.27, 1); for (const y of [-1.85, 1.85]) h3box(e, .5, .35, .3, '#c9a24a', 0, y, 1.2); } else if (art === 'rtr') h3box(e, 3.8, 2.4, .1, '#27323a', 0, .7, 1.1); else { const c = prod(o).ch, sp = c > 1 ? 2 : 1, ze = Math.max(1, Math.ceil(c / 2)); for (let i = 0; i < sp * ze; i++) h3box(e, 5.6 / sp - .15, 5.6 / ze - .15, .3, dunkel ? '#34393c' : '#fdfdfb', (i % sp - (sp - 1) / 2) * 5.6 / sp, ((ze - 1) / 2 - (i / sp | 0)) * 5.6 / ze, 1.15); } }
    // Rückseite mit Anschlüssen; beim Herausnehmen dreht sich der Einsatz um
    const breit = Math.max(5.6, n * 2.7 + .8), rk = pl === MKL.knx ? '#3f6f4d' : pl === MKL.tree ? '#5d9b2e' : '#e3e5df'; h3box(e, breit, 5.4, 2, rk, 0, 0, -1.1); b.tx = kl.map((_, i) => (i - (n - 1) / 2) * 2.7);
    kl.forEach((k, i) => { const x = -b.tx[i], fk = pl === MKL.knx ? MADER[pl.kl[k]][1] : pl.volt ? '#fafaf7' : '#4a5254'; h3box(e, 2.2, 1.9, 1.2, fk, x, 1.9, -2.3); const h = h3rund(e, .4, .12, '#22282b', x, 2.87, -2.3); h.rotation.x = 0; schraube(e, x, 1.8, -2.75, .4); const hell = rk === '#e3e5df', s = h3text(k === '+' || k === '−' ? 'Bus ' + k : k, k.length > 2 ? 2.8 : 2.4, hell ? '#17201b' : '#ffffff'); s.scale.multiplyScalar(k.length > 2 ? 1 : 1.5); s.rotation.y = Math.PI; s.position.set(x, -.1, -2.16); e.add(s); });
    treff({ teil: 'einsatz' }, 7, 7, 2, 0, 0, .8, e); kl.forEach((k, i) => treff({ kl: k }, 2.6, 6, 3, b.tx[i], -6.4, 3));
    if (art === 'licht' || art === 'dim' || art === 'pir') { const t = new T3.Mesh(new T3.TorusGeometry(art === 'pir' ? 3.9 : 5, .6, 12, 44), h3mat(f)); r.add(t); } else { const a = 4.3, c = new T3.Shape(); c.moveTo(-a, -a); c.lineTo(a, -a); c.lineTo(a, a); c.lineTo(-a, a); const q = 2.9, h = new T3.Path(); h.moveTo(-q, -q); h.lineTo(-q, q); h.lineTo(q, q); h.lineTo(q, -q); c.holes.push(h); r.add(new T3.Mesh(new T3.ExtrudeGeometry(c, { depth: .5, bevelEnabled: true, bevelSize: .12, bevelThickness: .15, bevelSegments: 2 }), h3mat(f))); }
    treff({ teil: 'rahmen' }, 10, 10, .8, 0, 0, .3, r); if (decke) { const s = h3text('Blick zur Decke', 6, '#59625d'); s.position.set(-7, 14, -3); sz.add(s); }
    b.zu = { r: [0, b.oy, -2.6], e: [0, b.oy, -2.9], d: 0 }; b.off = { r: [10.5, 8.5, -2.6], e: [0, -8, 0], d: Math.PI }; b.hoehe = 27; b.breite = 17; b.mitte = 0;
  }
  bankAdern(); bankStell(1);
}
// Adern neu legen: lose Enden zeigen nach vorn, geklemmte stecken in der Klemme
function bankEnde(o, a) {
  const b = H3.bank, z = mZiel(o, a);
  if (o.klemmdose) { const [i, f] = a.split(':'), j = ['br', 'bl', 'gg'].indexOf(f), sx = b.kx[+i] + (j - 1) * .5, n = b.kx.length; if (z !== null) { const s = mAdern(o).filter(q => mZiel(o, q) === z).indexOf(a), p = Math.min(s, n - 1); return { von: [sx, 7.6, -1], ende: [b.kp[z] + (p - (n - 1) / 2) * .92, -3.1, .3 + (s >= n ? .7 : 0)], fest: 1 }; } return { von: [sx, 7.6, -1], ende: [b.kx[+i] + (j - 1) * 1.15, 1.6 + (j === 1 ? -.8 : 0), 2.2] }; }
  const l = mAdern(o), i = l.indexOf(a), m = (l.length - 1) / 2, von = [(i - m) * .35, b.oy, -2.4]; return z !== null ? { von, ende: [b.tx[Object.keys(mPlan(o).kl).indexOf(z)], -5, 2.3], fest: 1 } : { von, ende: [(i - m) * 2.4, .4 - Math.abs(i - m) * .3, 4] };
}
function bankAdern(nur) {
  const b = H3.bank, o = mObj(b.id); if (!nur) { b.treff = b.treff.filter(k => !k.userData.ader); for (const g of Object.values(b.adern)) { b.sz.remove(g); h3Weg(g); } b.adern = {}; }
  for (const a of nur ? [nur] : mAdern(o)) {
    if (nur && b.adern[a]) { b.treff = b.treff.filter(k => k.userData.ader !== a); b.sz.remove(b.adern[a]); h3Weg(b.adern[a]); }
    const e = bankEnde(o, a), zieh = b.zieh?.a === a && b.zieh.p, ende = zieh || e.ende, fest = e.fest && !zieh, g = b.adern[a] = new T3.Group(), f = MADER[mFarbe(a)], an = b.ader === a, r = o.klemmdose ? .24 : .32, [x0, y0, z0] = e.von, V = (x, y, z) => new T3.Vector3(x, y, z);
    const c = new T3.CatmullRomCurve3(fest ? [V(x0, y0, z0), V(x0 * 1.2, y0 - 1.6, z0 + 3.4), V((x0 + ende[0]) / 2, (y0 + ende[1]) / 2, ende[2] + 2.2), V(ende[0], ende[1] + 1.6, ende[2] + .3), V(...ende)] : [V(x0, y0, z0), V(x0 * 1.2, y0 - 1, z0 + 3), V(ende[0], ende[1] + 1.6, ende[2]), V(...ende)]);
    let m; if (f[2]) { const t = h3blatt(32, 32, c => { c.fillStyle = f[1]; c.fillRect(0, 0, 32, 32); c.fillStyle = f[2]; c.fillRect(0, 0, 32, 14); }); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(1, 3); m = h3mat('#fff', { map: t }); } else m = h3mat(f[1]);
    g.add(new T3.Mesh(new T3.TubeGeometry(c, 40, r, 10), m)); if (an) g.add(new T3.Mesh(new T3.TubeGeometry(c, 40, r + .2, 10), new T3.MeshBasicMaterial({ color: '#ffc21a', side: T3.BackSide }))); if (!fest) h3rund(g, r * .55, 1.2, '#d08a4e', ende[0], ende[1] - .5, ende[2]);
    const q = c.getPoint(fest ? .62 : .8); for (const [p, w, h] of fest ? [[q, o.klemmdose ? .8 : 1.5, 3]] : [[V(ende[0], ende[1] + .2, ende[2]), o.klemmdose ? 1.05 : 2.2, 3.4]]) { const k = new T3.Mesh(new T3.BoxGeometry(w, h, 1)); k.visible = false; k.position.copy(p); k.userData = { ader: a }; g.add(k); b.treff.push(k); }
    g.visible = istOffen(o.id); b.sz.add(g);
  }
}
function bankStell(a) {
  const b = H3.bank, o = mObj(b.id), offen = istOffen(o.id), zu = !b.ab; const nach = (g, p) => { g.position.x += (p[0] - g.position.x) * a; g.position.y += (p[1] - g.position.y) * a; g.position.z += (p[2] - g.position.z) * a; };
  nach(b.rahmen, zu ? b.zu.r : b.off.r); if (b.einsatz) { nach(b.einsatz, offen ? b.off.e : b.zu.e); b.einsatz.rotation.y += ((offen ? b.off.d : 0) - b.einsatz.rotation.y) * a; }
  for (const g of Object.values(b.adern)) g.visible = offen;
}
function bankBild(dt) {
  const b = H3.bank, k = h3kam; if (!mObj(b.id)) { H3.bank = null; return h3Leiste(); } if (P !== b.p) { b.p = P; bankAdern(); } bankStell(1 - Math.exp(-dt * 8)); k.fov = 32; const t = Math.tan(Math.PI * 16 / 180), d = Math.max(b.hoehe / 2 / t, b.breite / 2 / t / k.aspect) * Math.exp(b.weit) + 4, [x, y] = b.sicht;
  k.position.set(Math.sin(x) * d, b.mitte + Math.sin(y) * d, Math.cos(x) * Math.cos(y) * d); k.lookAt(0, b.mitte, 0); k.updateProjectionMatrix(); k.updateMatrixWorld(); h3r.render(b.sz, k);
}
function bankTreffer(e, art) { const b = H3.bank, offen = istOffen(b.id); return h3strahl(e).intersectObjects(b.treff, false).map(x => x.object.userData).find(u => art ? u[art] !== undefined : offen ? u.ader !== undefined || u.kl !== undefined : u.teil !== undefined && (b.ab ? u.teil === 'einsatz' : true)); }
function bankRunter(e) { const b = H3.bank, u = bankTreffer(e); b.zieh = istOffen(b.id) && u?.ader ? { a: u.ader, p: null } : null; }
function bankZieh(e, dx, dy) {
  const b = H3.bank; if (!b.zieh) { b.sicht = [klemme(b.sicht[0] - dx * .005, -.7, .7), klemme(b.sicht[1] + dy * .005, -.4, .6)]; return; }
  if (b.ader !== b.zieh.a) { const alt = b.ader; b.ader = b.zieh.a; if (alt) bankAdern(alt); h3Karte(); } const s = h3strahl(e).ray, t = (3.4 - s.origin.z) / s.direction.z; b.zieh.p = [s.origin.x + s.direction.x * t, s.origin.y + s.direction.y * t + 1, 3.4]; bankAdern(b.zieh.a);
}
function bankHoch(e, bewegt, ab) {
  const b = H3.bank, z = b.zieh, o = mObj(b.id); b.zieh = null; if (ab) return bankAdern();
  if (bewegt) { if (z?.p) { const u = bankTreffer(e, 'kl'); if (u) { mStecke(o, z.a, String(u.kl)); b.meld = null; } else if (mZiel(o, z.a) !== null) mStecke(o, z.a, null); b.ader = ''; bankAdern(); h3Karte(); } return; }
  if (!istOffen(o.id)) { const u = bankTreffer(e); if (u && !b.fertig) bankTeil(u.teil); return; }
  let u = bankTreffer(e); if (b.ader) { const k = bankTreffer(e, 'kl'); if (k && u?.ader !== b.ader) u = k; }
  if (u?.kl !== undefined) { if (b.ader) { mStecke(o, b.ader, String(u.kl)); b.ader = ''; b.meld = null; } else bankMeld('Tippe zuerst auf eine Ader.'); } else if (u?.ader) { if (b.ader === u.ader) { if (mZiel(o, u.ader) !== null) mStecke(o, u.ader, null); b.ader = ''; } else { b.ader = u.ader; b.meld = null; } } else b.ader = '';
  bankAdern(); h3Karte();
}
