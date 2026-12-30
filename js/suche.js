// Bauteilsuche über die Produktpalette von knx.org und die Preisliste.
const TYPREGEL = [['Spannungsversorgung', /spannungsversorg|power suppl|\bpsu\b|netzteil/], ['Schaltaktor', /schaltakt|switch(ing)? act|relay|relais|\bon.?off act/], ['Dimmer und LED', /dimm|\bled\b|\bdali\b|rgb/], ['Jalousie und Rollladen', /jalous|rollla|shutter|blind|curtain|awning|raffstore/], ['Heizung, Klima, Lüftung', /heiz|heating|hvac|thermost|fan ?coil|valve|\bac\b|vrf|air.?con|klima|ventil|temperat|boiler/], ['Taster und Bedienung', /taster|push.?button|tastsensor|glass|touch|keypad|panel|display|switch\b|bedien/], ['Präsenz und Bewegung', /presence|präsenz|motion|bewegung|occupan|pir\b/], ['Wetter und Umwelt', /wetter|weather|wind|rain|regen|co2|humid|feucht|air quality/], ['Eingänge', /binär|binary|input|eingang|universal interface/], ['Schnittstellen und Gateways', /gateway|interface|schnittstelle|router|coupler|koppler|\busb\b|\bip\b|bridge/]];
// Kategorien der Seite Material. knx.org nennt keine Einbauart, bei KNX entscheidet daher die Bezeichnung.
const MATKAT = [['verteiler', 'Verteiler', 'Was in den Zählerkasten oder Verteiler kommt'], ['schalter', 'Schalter und Präsenzmelder', 'Taster, Bediengeräte, Präsenz- und Bewegungsmelder'], ['lampen', 'Lampen', 'Leuchten, Spots und LED-Streifen'], ['normal', 'Normale Bauteile', 'Alles ohne Smart Home: Sicherungen, FI, Kabel, Dosen, Schalter, Steckdosen und Lampen'], ['sonst', 'Sonstiges', 'Alles andere']];
const KR = { reg: /\breg\b|reg-?k|\breg[ -]|din.?rail|\bdin\b|hutschien|\b\d+ ?te\b|\bmdrc\b|\brmd\b|rail.?mount|reiheneinbau|\b[a-z]{1,4}\/s ?\d/, wand: /\bup\b|\bunterputz|flush|in.?wall|\bfm\b|\bap\b|aufputz|surface|einbaudose|\bwg\b|ceiling|decke|\brf\b|funk|wireless|plug|zwischenstecker|\beb\b|flex|inwall|back.?box|junction|\bmini\b|micro|ip ?[56]\d/,
  aktor: /akt[ou]r|actuator|actor|aktuator|dimmakt|ausgang|output|relay|relais|dimmer|dimming|spannungsversorg|power.?suppl|netzteil|\bpsu\b|\bdali\b|gateway|router|koppler|coupler|schnittstelle|interface|binär|binary|logi[ck]|energiezähler|energy meter|smart meter|\bmeter\b|zeitschalt|time.?switch|\busb\b|linienverst|repeater|server|baos|fan.?coil|modul/,
  schalt: /taster|tastsensor|push.?button|\bbutton|pushbutton|keypad|schalter|glass.?switch|touch|bedien|panel|display|\bswitch\b|rocker|wippe|remote|fernbedien|tasten|\bgang\b/, melder: /präsenz|praesenz|presence|motion|movement|bewegung|occupan|\bpir\b|\bmelder|detector|automatikschalter/, lampe: /leuchte(?!n)|\blamp|luminaire|downlight|\bspot|leuchtmittel|\bbulb|pendant|chandelier|led.?strip|led.?streifen|\bpendel/, raus: /thermost|raumtemperatur|temperature (control|unit)|binär(ein|aus)gang|smoke|rauch|wasser|leak|co2|ventil|valve|stellantrieb/ };
function matKat(t) {
  const p = Object.hasOwn(PROD, t.nr) ? PROD[t.nr] : null, s = `${t.n} ${t.de}`.toLowerCase();
  if (p) return ['taster', 'pir'].includes(p.t) ? 'schalter' : p.te ? 'verteiler' : 'sonst';
  if (t.sys === 'lox') { if (t.typ === 'Leuchten') return 'lampen'; if (/präsenz|bewegungsmelder/.test(s) || t.typ === 'Taster und Bedienung' && !/ipad|wall display|grill/.test(s)) return 'schalter'; return /extension|^miniserver compact|^netzteil 24 v|power supply & backup|energiezähler|stromwandler|koppelrelais|^audioserver|rgbw 24v dimmer|klemme/.test(s) && !/ir-|exosphere/.test(s) ? 'verteiler' : 'sonst'; }
  if (KR.reg.test(s)) return 'verteiler'; if (KR.lampe.test(s) && !/akt|actuator|dimm|taster|button|sensor/.test(s)) return 'lampen'; if (KR.melder.test(s) && !/smoke|rauch|leak|wasser|glasbruch|brand|gas\b/.test(s)) return 'schalter';
  const ak = KR.aktor.test(s) && !/tastermodul|tastsensormodul|tastermod|bedienmodul|button modul|sensormodul/.test(s); if (ak && !KR.wand.test(s) && !/taster|tastsensor|button|touch|keypad|\bgang\b/.test(s)) return 'verteiler';
  return KR.schalt.test(s) && !KR.raus.test(s) && !/akt[ou]r|actuator|dimmakt|\bip switch|ethernet/.test(s) ? 'schalter' : 'sonst';
}
let teileCache = null;
const pid = t => t.id || t.nr || t.seite || t.n;
const alleTeile = () => (P.eigen || []).length ? [...grundTeile(), ...eigeneTeile()] : grundTeile();
function grundTeile() {
  if (teileCache) return teileCache;
  const l = PALETTE.liste.map(([n, h, seite, nr, eur, b]) => ({ sys: 'knx', n, h: PALETTE.her[h], seite, nr: nr || '', eur, b })), da = new Set(l.map(t => t.nr).filter(Boolean));
  for (const [nr, p] of Object.entries(PROD)) if (!da.has(nr) && !p.sys) l.push({ sys: 'knx', n: p.n, h: 'MDT technologies GmbH', seite: '', nr, eur: p.eur });
  // Deutsche Bezeichnung der einplanbaren Geräte mitsuchen lassen
  for (const t of l) { t.plan = !!PROD[t.nr]; const de = t.plan ? PROD[t.nr].n : '', s = (t.n + ' ' + de).toLowerCase(); t.de = de; t.typ = TYPREGEL.find(([, r]) => r.test(s))?.[0] || 'Sonstiges'; t.s = (s + ' ' + t.h + ' ' + t.nr + ' ' + t.typ).toLowerCase(); }
  for (const x of LOX) l.push({ sys: 'lox', n: x.n, de: x.n, h: 'Loxone', seite: '', nr: x.nr, eur: x.eur, typ: x.typ, plan: !!PROD[x.nr], s: `${x.n} loxone ${x.nr} ${x.typ}`.toLowerCase() });
  for (const t of l) t.kat = matKat(t);
  l.push(...normListe());
  // Schrankbauteile ohne Hersteller, gelten für beide Systeme. Der Schlüssel ist derselbe wie in der Stückliste.
  const GTYP = { ls: 'Leitungsschutzschalter', ls3: 'Leitungsschutzschalter', fi: 'FI-Schutzschalter', spd: 'Überspannungsschutz', vor: 'Schmelzsicherungen', hs: 'Schmelzsicherungen' }, AMP = { vor: ['25 A', '35 A'], ls: ['B10', 'B13', 'B16', 'C16'], ls3: ['B16', 'C16'] };
  for (const [k, x] of Object.entries(TEIL)) if (k !== 'knx') for (const a of AMP[k] || ['']) l.push({ sys: 'beide', id: k + (a ? ' ' + a : ''), k, amp: a, n: x.n + (a || k === 'fi' ? ', ' + (a || x.s) : ''), de: '', h: 'Ohne Hersteller', seite: '', nr: '', eur: null, typ: GTYP[k] || 'Klemmen', kat: 'normal', w: k === 'fi' ? { a: '40', ma: '30', p: '4-polig' } : /^ls/.test(k) ? { c: a[0], a: a.slice(1), p: k === 'ls' ? '1-polig' : '3-polig' } : a ? { a: a.slice(0, 2) } : {}, plan: false, s: `${x.n} ${a} ${x.s} schutzgeräte klemmen sicherung fi ls ohne hersteller`.toLowerCase() });
  return teileCache = l;
}
const bildNr = id => PROD[id] ? 0 : alleTeile().find(t => pid(t) === id)?.b || 0;
const hatFoto = t => !!(t.b || BILD_MDT[t.nr] || BILD_LOX[t.nr]);
const teilPreis = t => P.preise[pid(t)] ?? t.eur;
const sucheSys = () => U.ss || P.sys;
function findeTeile(kat = U.mk) {
  const w = (U.sq || '').toLowerCase().split(/\s+/).filter(Boolean);
  const l = alleTeile().filter(t => (sucheSys() === 'alle' || t.sys === 'beide' || t.sys === sucheSys()) && (!kat || t.kat === kat) && (!U.sh || t.h === U.sh) && (!U.st || t.typ === U.st) && (!U.sp || teilPreis(t) != null) && (U.mk !== 'normal' || Object.entries(U.wf || {}).every(([k, v]) => !v || t.w?.[k] === v)) && w.every(x => t.s.includes(x)));
  const name = (a, b) => a.n.localeCompare(b.n, 'de', { numeric: true }), pr = t => teilPreis(t);
  const o = U.so || 'passend';
  return l.sort(o === 'auf' ? (a, b) => (pr(a) ?? 1e9) - (pr(b) ?? 1e9) || name(a, b) : o === 'ab' ? (a, b) => (pr(b) ?? -1) - (pr(a) ?? -1) || name(a, b) : o === 'name' ? name : (a, b) => !!b.eig - !!a.eig || (pr(b) != null) - (pr(a) != null) || hatFoto(b) - hatFoto(a) || b.plan - a.plan || name(a, b));
}
// Kategorien mit der Zahl der Treffer für die übrigen Filter
function matKatHtml() {
  const l = findeTeile(''), z = k => (k ? l.filter(t => t.kat === k) : l).length.toLocaleString('de-AT'), b = (k, n) => `<button data-act="matKat" data-k="${k}" aria-pressed="${(U.mk || '') === k}">${n} <span class="leise">${z(k)}</span></button>`;
  return b('', 'Alles') + MATKAT.map(([k, n]) => b(k, n)).join('');
}
function treffer() {
  const l = findeTeile(), n = U.sn || 50;
  if (!l.length && U.mk === 'lampen' && sucheSys() === 'knx' && !U.sq && !U.sh && !U.st && !U.sp) return '<p>In der KNX-Produktpalette stehen keine Lampen. Bei KNX nimmst du normale Lampen und schaltest sie über einen Schalt- oder Dimmaktor.</p><button data-act="sucheSys" data-s="lox">Loxone-Lampen ansehen</button>';
  return `<p class="leise">${U.mk ? MATKAT.find(k => k[0] === U.mk)[2] + '. ' : ''}${U.mk === 'verteiler' ? 'FI, Sicherungen und Klemmen findest du unter Normale Bauteile. ' : ''}${l.length.toLocaleString('de-AT')} Treffer, davon ${l.filter(t => teilPreis(t) != null).length.toLocaleString('de-AT')} mit Preis</p>${l.length ? `<div class="scroll"><table><thead><tr><th>Bauteil</th><th class="z">Preis netto</th><th></th></tr></thead><tbody>${l.slice(0, n).map(t => {
    const id = pid(t), e = teilPreis(t), eigen = P.preise[id] != null, m = P.extra.find(x => x.id === id);
    return `<tr><td><div style="display:flex;gap:12px;align-items:center">${t.kat === 'normal' ? normBild(t) : foto(t.nr, 72, t.b, t.n)}<div><b style="font-weight:600">${esc(t.de || t.n)}</b><br><span class="leise">${esc([t.h, t.nr].filter(Boolean).join(', '))}</span>${/^[\w-]+$/.test(t.seite) ? `<br><a href="https://www.knx.org/de/gerate/${t.seite}">Auf knx.org ansehen</a>` : t.sys === 'lox' ? `<br><a href="https://shop.loxone.com/dede/search-result?query=${t.nr}">Im Loxone-Shop ansehen</a>` : t.url ? `<br><a href="${esc(t.url)}">Preisquelle ansehen</a>` : ''}</div></div></td>
    <td class="z">${e != null ? `<b style="font-size:19px;font-weight:600">${euro(e)}</b><br><span class="leise">${eigen ? 'eigener Preis' : t.eig ? 'dein Preis' : t.norm ? 'Händlerpreis' : t.sys === 'lox' ? 'Shop-Preis' : 'Listenpreis'}</span>` : `<input id="sp-${esc(id.replace(/\W/g, '_'))}" type="number" min="0" step="0.01" data-in="preis" data-pn="${esc(id)}" placeholder="eintragen" aria-label="Preis für ${esc(t.n)}" style="width:104px;text-align:right">`}</td>
    <td class="z">${t.k ? `<button data-act="teilRein" data-k="${t.k}" data-amp="${esc(t.amp)}" data-id="${t.norm ? esc(id) : ''}">In den Schrank</button>` : t.plan && t.sys === P.sys ? `<button data-act="katRein" data-pn="${esc(t.nr)}">Einplanen</button>` : `<button data-act="merkTeil" data-id="${esc(id)}">${m ? `Auf Liste: ${m.n}` : 'Auf Stückliste'}</button>`}${t.norm ? `<br><button data-act="eigenVon" data-id="${esc(id)}" style="margin-top:6px">Werte ändern</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>${l.length > n ? '<button data-act="mehrTeile" style="margin-top:12px">Weitere 50 anzeigen</button>' : ''}` : '<p>Nichts gefunden. Versuche es mit einem kürzeren Begriff oder ohne Filter.</p>'}`;
}
function seiteSuche() {
  const ss = sucheSys(), her = {}, da = alleTeile().filter(t => (ss === 'alle' || t.sys === 'beide' || t.sys === ss) && (!U.mk || t.kat === U.mk)), nm = U.mk === 'normal'; (nm && U.st ? da.filter(t => t.typ === U.st) : da).forEach(t => her[t.h] = (her[t.h] || 0) + 1);
  return `<div class="feld"><h2>Material</h2><div class="leiste" role="group" aria-label="System">${[['knx', 'Nur KNX'], ['lox', 'Nur Loxone'], ['alle', 'Beide Systeme']].map(([k, n]) => `<button data-act="sucheSys" data-s="${k}" aria-pressed="${k === ss}">${n}</button>`).join('')}</div><div class="leiste" id="matkat" role="group" aria-label="Kategorie">${matKatHtml()}</div><input id="sq" type="search" data-suche placeholder="Zum Beispiel ${nm ? 'B16, Hager oder NYM-J 3x1,5' : ss === 'lox' ? 'Touch, Leuchte oder 100335' : 'Schaltaktor, MDT oder AKK-0816'}" value="${esc(U.sq || '')}" aria-label="Bauteile suchen" style="font-size:19px;min-height:50px">
    <div class="reg" style="margin:10px 0 6px"><label>Hersteller<select id="sh" data-in="sfilter" data-k="sh"><option value="">Alle</option>${Object.keys(her).sort((a, b) => a.localeCompare(b, 'de')).map(h => opt(h, `${h} (${her[h]})`, U.sh)).join('')}</select></label>
    <label>Art<select id="st" data-in="sfilter" data-k="st"><option value="">Alle</option>${[...new Set(da.map(t => t.typ))].sort((a, b) => a.localeCompare(b, 'de')).map(t => opt(t, t, U.st)).join('')}</select></label>
    <label>Sortieren<select id="so" data-in="sfilter" data-k="so">${[['passend', 'Mit Preis zuerst'], ['auf', 'Günstigste zuerst'], ['ab', 'Teuerste zuerst'], ['name', 'Name']].map(([v, n]) => opt(v, n, U.so || 'passend')).join('')}</select></label>
    <label>Preis<select id="sp" data-in="sfilter" data-k="sp"><option value="">Alle Bauteile</option>${opt('1', 'Nur mit Preis', U.sp)}</select></label></div>
    ${nm ? wertFilter(da.filter(t => t.typ === U.st && (!U.sh || t.h === U.sh))) + eigenHtml() : ''}<div id="treffer">${treffer()}</div>
    <p class="leise" style="margin-top:14px">${PALETTE.stand ? `Produktpalette: <a href="https://www.knx.org/de/gerate">Gerätekatalog von knx.org</a>, Stand ${esc(PALETTE.stand)}. Enthalten sind ${PALETTE.gesamt.toLocaleString('de-AT')} Geräte. ` : ''}Dort stehen keine Preise. Die KNX-Listenpreise stammen aus der <a href="${PREIS_QUELLE.url}">${PREIS_QUELLE.name}</a>, ohne USt. Loxone: Produkte und Nettopreise aus dem <a href="${LOX_SHOP}">Loxone-Shop</a>, Stand ${LOX_STAND}. ${NORM_DATEN.liste.length ? `Normale Bauteile: Händlerpreise von <a href="https://www.elektrikshop.de/">elektrikshop.de</a> und <a href="https://geizhals.at/?cat=eislslt">geizhals.at</a>, Stand ${NORM_STAND}, hier ohne USt. gerechnet. ` : ''}Für andere Hersteller kannst du deinen Preis eintragen. Fotos: die jeweiligen Hersteller, über knx.org und mdt.de.</p></div>`;
}
