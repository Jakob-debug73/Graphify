// Selbst installieren: welche Ader gehört wohin, was ist offen, was ist falsch. Reine Logik ohne 3D.
// P.bau3d = { p: Punkte, f: [selbst installierte Stellen], o: { id: { w: Belegung } } }; in o steht nur, was gerade ausgebaut ist.
const MADER = { br: ['Braun', '#8a4b1c'], sw: ['Schwarz', '#1c1c1c'], bl: ['Hellblau', '#2b8fe0'], gg: ['Grün-gelb', '#2e9a3c', '#ffe14a'], rt: ['Rot', '#e0261b'], sb: ['Schwarz', '#1c1c1c'], ge: ['Gelb', '#f2cf1d'], ws: ['Weiß', '#f2f2ee'], or: ['Orange', '#f07d1a'], ow: ['Orange-weiß', '#f07d1a', '#ffffff'], gn: ['Grün', '#2e9a3c'], gw: ['Grün-weiß', '#2e9a3c', '#ffffff'] };
const MKL = {
  dose: { n: 'Steckdose', kl: { L: 'br', PE: 'gg', N: 'bl' }, a: ['gg', 'bl', 'br'], volt: 1 },
  licht: { n: 'Leuchte', kl: { L: 'br', N: 'bl', PE: 'gg' }, a: ['bl', 'gg', 'br'], volt: 1 },
  jal: { n: 'Jalousiemotor', kl: { Auf: 'sw', Ab: 'br', N: 'bl', PE: 'gg' }, a: ['bl', 'br', 'gg', 'sw'], volt: 1 },
  heiz: { n: 'Stellantrieb', kl: { L: 'br', N: 'bl' }, a: ['bl', 'br'], volt: 1 },
  fen: { n: 'Fensterkontakt', kl: { 1: 'ws', 2: 'ge' }, a: ['ge', 'ws'], egal: 1 },
  knx: { n: 'KNX-Gerät', kl: { '+': 'rt', '−': 'sb' }, a: ['ge', 'sb', 'ws', 'rt'] },
  tree: { n: 'Loxone Tree', kl: { '24V': 'or', GND: 'ow', 'Tree grün': 'gn', 'Tree weiß': 'gw' }, a: ['gw', 'or', 'gn', 'ow'] }
};
const b3 = () => P.bau3d || { p: 0, f: [], o: {} };
const b3tu = f => { const v = JSON.stringify(P); P.bau3d = P.bau3d || { p: 0, f: [], o: {} }; f(P.bau3d); if (JSON.stringify(P) !== v) merke(v); };
const istOffen = id => Object.hasOwn(b3().o, id);
const mDosen = rid => P.points.filter(p => p.room === rid && p.t === 'dose').slice(0, 4);
const mObj = id => punkt(id) || geraet(id) || (raum(id) && mDosen(id).length ? { id, room: id, klemmdose: 1, name: 'Verbindungsdose ' + raum(id).name, ls: mDosen(id)[0].ls } : null);
const mArt = o => o.prod ? (istLox() ? 'tree' : 'knx') : o.t === 'heiz' && istLox() ? 'tree' : o.t === 'dim' ? 'licht' : o.t;
const mPlan = o => MKL[mArt(o)];
const mVolt = o => !!(o.klemmdose || mPlan(o).volt);
const mKabel = o => ['Zuleitung', ...mDosen(o.id).map((d, i) => 'Dose ' + (i + 1))];
// alle Stellen, die man installieren kann
const mAlle = () => [...P.points, ...P.devices.filter(d => d.room), ...P.rooms.filter(r => mDosen(r.id).length).map(r => mObj(r.id))].filter(o => raum(o.room));
const mAdern = o => o.klemmdose ? mKabel(o).flatMap((k, i) => ['br', 'bl', 'gg'].map(f => i + ':' + f)) : mPlan(o).a;
const mFarbe = a => a.split(':').pop();
const mSoll = o => o.klemmdose ? Object.fromEntries(mAdern(o).map(a => [a, { br: 0, bl: 1, gg: 2 }[mFarbe(a)]])) : { ...mPlan(o).kl };
// Belegung: Gerät { Klemme: Ader }, Verbindungsdose { Ader: Nummer der Klemme }
const mBel = o => istOffen(o.id) ? b3().o[o.id].w : mSoll(o);
const mZiel = (o, a) => { const w = mBel(o); return o.klemmdose ? w[a] ?? null : Object.keys(w).find(k => w[k] === a) ?? null; };
function mStecke(o, a, k) {
  b3tu(b => { const w = b.o[o.id].w; if (o.klemmdose) { delete w[a]; if (k !== null) w[a] = +k; } else { for (const x of Object.keys(w)) if (w[x] === a) delete w[x]; if (k !== null) w[k] = a; } });
}
const mAus = o => b3tu(b => { b.o[o.id] = { w: mSoll(o) }; });
function mFehler(o) {
  const w = mBel(o), l = [], n = f => MADER[f][0];
  if (o.klemmdose) {
    const lose = mAdern(o).filter(a => w[a] == null); if (lose.length) l.push(`${mz(lose.length, 'Ader ist', 'Adern sind')} noch nicht geklemmt.`);
    for (let k = 0; k < 3; k++) { const f = [...new Set(mAdern(o).filter(a => w[a] === k).map(mFarbe))]; if (f.length > 1) l.push(`In Klemme ${k + 1} stecken ${f.map(n).join(' und ')} zusammen. ${f.includes('br') ? 'Beim Einschalten gibt das einen Kurzschluss oder Spannung am Gehäuse.' : 'N und Schutzleiter dürfen hier nicht verbunden sein.'}`); }
    if (!lose.length && !l.length) for (const f of ['br', 'bl', 'gg']) if (new Set(mAdern(o).filter(a => mFarbe(a) === f).map(a => w[a])).size > 1) l.push(`${n(f)} ist auf mehrere Klemmen verteilt. Alle Adern einer Farbe gehören zusammen.`);
    return l;
  }
  const p = mPlan(o);
  for (const [k, f] of Object.entries(p.kl)) {
    if (!w[k]) l.push(p.egal ? `Klemme ${k} ist leer.` : `Klemme ${k} ist leer. Dort gehört ${n(f)} hin.`);
    else if (w[k] !== f && !p.egal) l.push(w[k] === 'gg' ? `Grün-gelb steckt an ${k}. Diese Farbe ist nur für den Schutzleiter erlaubt.` : k === 'PE' ? `Am Schutzleiter steckt ${n(w[k])}. Das Gehäuse könnte unter Spannung stehen.` : `An ${k} steckt ${n(w[k])}. Dort gehört ${n(f)} hin.`);
  }
  return l;
}
// fertig einbauen; Punkte gibt es je Stelle einmal
function mFertig(o, patzer) {
  const neu = !b3().f.includes(o.id), pkt = neu ? Math.max(2, (o.klemmdose ? 20 : 10) - 2 * patzer) : 0;
  b3tu(b => { delete b.o[o.id]; if (neu) { b.f.push(o.id); b.p += pkt; } }); return pkt;
}
const mRohbau = () => b3tu(b => { b.p = 0; b.f = []; b.o = Object.fromEntries(mAlle().map(o => [o.id, { w: {} }])); });
const mMontiert = () => b3tu(b => { b.o = {}; });
function mPruefe(q) {
  const idOk = v => /^[a-z]\d{1,9}$/.test(v), o = {}; if (!q || typeof q !== 'object' || !q.o || typeof q.o !== 'object') return null;
  for (const [id, v] of Object.entries(q.o).slice(0, 3000)) if (idOk(id)) { const w = {}; for (const [k, f] of Object.entries(v?.w && typeof v.w === 'object' ? v.w : {}).slice(0, 20)) if (/^[0-4]:(br|bl|gg)$/.test(k) ? [0, 1, 2].includes(f) : Object.values(MKL).some(m => Object.hasOwn(m.kl, k)) && Object.hasOwn(MADER, f)) w[k] = f; o[id] = { w }; }
  return { p: Number.isFinite(+q.p) ? Math.max(0, Math.round(+q.p)) : 0, f: (Array.isArray(q.f) ? q.f : []).filter(idOk).slice(0, 3000), o };
}
