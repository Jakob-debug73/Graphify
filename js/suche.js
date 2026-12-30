// Bauteilsuche über die Produktpalette von knx.org und die Preisliste.
const TYPREGEL = [['Spannungsversorgung', /spannungsversorg|power suppl|\bpsu\b|netzteil/], ['Schaltaktor', /schaltakt|switch(ing)? act|relay|relais|\bon.?off act/], ['Dimmer und LED', /dimm|\bled\b|\bdali\b|rgb/], ['Jalousie und Rollladen', /jalous|rollla|shutter|blind|curtain|awning|raffstore/], ['Heizung, Klima, Lüftung', /heiz|heating|hvac|thermost|fan ?coil|valve|\bac\b|vrf|air.?con|klima|ventil|temperat|boiler/], ['Taster und Bedienung', /taster|push.?button|tastsensor|glass|touch|keypad|panel|display|switch\b|bedien/], ['Präsenz und Bewegung', /presence|präsenz|motion|bewegung|occupan|pir\b/], ['Wetter und Umwelt', /wetter|weather|wind|rain|regen|co2|humid|feucht|air quality/], ['Eingänge', /binär|binary|input|eingang|universal interface/], ['Schnittstellen und Gateways', /gateway|interface|schnittstelle|router|coupler|koppler|\busb\b|\bip\b|bridge/]];
let teileCache = null;
const pid = t => t.nr || t.seite || t.n;
function alleTeile() {
  if (teileCache) return teileCache;
  const l = PALETTE.liste.map(([n, h, seite, nr, eur, b]) => ({ sys: 'knx', n, h: PALETTE.her[h], seite, nr: nr || '', eur, b })), da = new Set(l.map(t => t.nr).filter(Boolean));
  for (const [nr, p] of Object.entries(PROD)) if (!da.has(nr) && !p.sys) l.push({ sys: 'knx', n: p.n, h: 'MDT technologies GmbH', seite: '', nr, eur: p.eur });
  // Deutsche Bezeichnung der einplanbaren Geräte mitsuchen lassen
  for (const t of l) { t.plan = !!PROD[t.nr]; const de = t.plan ? PROD[t.nr].n : '', s = (t.n + ' ' + de).toLowerCase(); t.de = de; t.typ = TYPREGEL.find(([, r]) => r.test(s))?.[0] || 'Sonstiges'; t.s = (s + ' ' + t.h + ' ' + t.nr + ' ' + t.typ).toLowerCase(); }
  for (const x of LOX) l.push({ sys: 'lox', n: x.n, de: x.n, h: 'Loxone', seite: '', nr: x.nr, eur: x.eur, typ: x.typ, plan: !!PROD[x.nr], s: `${x.n} loxone ${x.nr} ${x.typ}`.toLowerCase() });
  return teileCache = l;
}
const bildNr = id => PROD[id] ? 0 : alleTeile().find(t => pid(t) === id)?.b || 0;
const hatFoto = t => !!(t.b || BILD_MDT[t.nr] || BILD_LOX[t.nr]);
const teilPreis = t => P.preise[pid(t)] ?? t.eur;
const sucheSys = () => U.ss || P.sys;
function findeTeile() {
  const w = (U.sq || '').toLowerCase().split(/\s+/).filter(Boolean);
  const l = alleTeile().filter(t => (sucheSys() === 'alle' || t.sys === sucheSys()) && (!U.sh || t.h === U.sh) && (!U.st || t.typ === U.st) && (!U.sp || teilPreis(t) != null) && w.every(x => t.s.includes(x)));
  const name = (a, b) => a.n.localeCompare(b.n, 'de'), pr = t => teilPreis(t);
  const o = U.so || 'passend';
  return l.sort(o === 'auf' ? (a, b) => (pr(a) ?? 1e9) - (pr(b) ?? 1e9) || name(a, b) : o === 'ab' ? (a, b) => (pr(b) ?? -1) - (pr(a) ?? -1) || name(a, b) : o === 'name' ? name : (a, b) => (pr(b) != null) - (pr(a) != null) || hatFoto(b) - hatFoto(a) || b.plan - a.plan || name(a, b));
}
function treffer() {
  const l = findeTeile(), n = U.sn || 50;
  return `<p class="leise">${l.length.toLocaleString('de-AT')} Treffer, davon ${l.filter(t => teilPreis(t) != null).length.toLocaleString('de-AT')} mit Preis</p>${l.length ? `<div class="scroll"><table><thead><tr><th>Bauteil</th><th class="z">Preis netto</th><th></th></tr></thead><tbody>${l.slice(0, n).map(t => {
    const id = pid(t), e = teilPreis(t), eigen = P.preise[id] != null, m = P.extra.find(x => x.id === id);
    return `<tr><td><div style="display:flex;gap:12px;align-items:center">${foto(t.nr, 72, t.b, t.n)}<div><b style="font-weight:600">${esc(t.de || t.n)}</b><br><span class="leise">${esc([t.h, t.nr].filter(Boolean).join(', '))}</span>${/^[\w-]+$/.test(t.seite) ? `<br><a href="https://www.knx.org/de/gerate/${t.seite}">Auf knx.org ansehen</a>` : t.sys === 'lox' ? `<br><a href="https://shop.loxone.com/dede/search-result?query=${t.nr}">Im Loxone-Shop ansehen</a>` : ''}</div></div></td>
    <td class="z">${e != null ? `<b style="font-size:19px;font-weight:600">${euro(e)}</b><br><span class="leise">${eigen ? 'eigener Preis' : t.sys === 'lox' ? 'Shop-Preis' : 'Listenpreis'}</span>` : `<input id="sp-${esc(id.replace(/\W/g, '_'))}" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(id)}" placeholder="eintragen" aria-label="Preis für ${esc(t.n)}" style="width:104px;text-align:right">`}</td>
    <td class="z">${t.plan && t.sys === P.sys ? `<button data-act="katRein" data-pn="${esc(t.nr)}">Einplanen</button>` : `<button data-act="merkTeil" data-id="${esc(id)}">${m ? `Auf Liste: ${m.n}` : 'Auf Stückliste'}</button>`}</td></tr>`; }).join('')}</tbody></table></div>${l.length > n ? '<button data-act="mehrTeile" style="margin-top:12px">Weitere 50 anzeigen</button>' : ''}` : '<p>Nichts gefunden. Versuche es mit einem kürzeren Begriff oder ohne Filter.</p>'}`;
}
function seiteSuche() {
  const ss = sucheSys(), her = {}, da = alleTeile().filter(t => ss === 'alle' || t.sys === ss); da.forEach(t => her[t.h] = (her[t.h] || 0) + 1);
  return `<div class="feld"><h2>Zählerschrank-Material</h2><div class="leiste" role="group" aria-label="System">${[['knx', 'Nur KNX'], ['lox', 'Nur Loxone'], ['alle', 'Beide Systeme']].map(([k, n]) => `<button data-act="sucheSys" data-s="${k}" aria-pressed="${k === ss}">${n}</button>`).join('')}</div><input id="sq" type="search" data-suche placeholder="Zum Beispiel ${ss === 'lox' ? 'Touch, Leuchte oder 100335' : 'Schaltaktor, MDT oder AKK-0816'}" value="${esc(U.sq || '')}" aria-label="Bauteile suchen" style="font-size:19px;min-height:50px">
    <div class="reg" style="margin:10px 0 6px"><label>Hersteller<select id="sh" data-in="sfilter" data-k="sh"><option value="">Alle</option>${Object.keys(her).sort((a, b) => a.localeCompare(b, 'de')).map(h => opt(h, `${h} (${her[h]})`, U.sh)).join('')}</select></label>
    <label>Art<select id="st" data-in="sfilter" data-k="st"><option value="">Alle</option>${[...new Set(da.map(t => t.typ))].sort((a, b) => a.localeCompare(b, 'de')).map(t => opt(t, t, U.st)).join('')}</select></label>
    <label>Sortieren<select id="so" data-in="sfilter" data-k="so">${[['passend', 'Mit Preis zuerst'], ['auf', 'Günstigste zuerst'], ['ab', 'Teuerste zuerst'], ['name', 'Name']].map(([v, n]) => opt(v, n, U.so || 'passend')).join('')}</select></label>
    <label>Preis<select id="sp" data-in="sfilter" data-k="sp"><option value="">Alle Bauteile</option>${opt('1', 'Nur mit Preis', U.sp)}</select></label></div>
    <div id="treffer">${treffer()}</div>
    <p class="leise" style="margin-top:14px">${PALETTE.stand ? `Produktpalette: <a href="https://www.knx.org/de/gerate">Gerätekatalog von knx.org</a>, Stand ${esc(PALETTE.stand)}. Enthalten sind ${PALETTE.gesamt.toLocaleString('de-AT')} Geräte. ` : ''}Dort stehen keine Preise. Die KNX-Listenpreise stammen aus der <a href="${PREIS_QUELLE.url}">${PREIS_QUELLE.name}</a>, ohne USt. Loxone: Produkte und Nettopreise aus dem <a href="${LOX_SHOP}">Loxone-Shop</a>, Stand ${LOX_STAND}. Für andere Hersteller kannst du deinen Preis eintragen. Fotos: die jeweiligen Hersteller, über knx.org und mdt.de.</p></div>`;
}
