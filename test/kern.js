const fs=require('fs'),vm=require('vm'),assert=require('assert');const D=require('path').join(__dirname,'../js/');
const src=['katalog','mdt','produkte','loxprodukte','normdaten','normal','montage','modell','lox','pv','regbild','loxbild','kabel','bauteil','schutz','kastendaten','kasten','auswahl','sim','plan','schrank','ansichten'].map(f=>fs.readFileSync(D+f+'.js','utf8')).join('\n');
const ctx={console,setTimeout,document:{addEventListener(){}},addEventListener(){},U:{},el:()=>null,esc:s=>String(s)};vm.createContext(ctx);
vm.runInContext(src+';this.X={beispiel,pruefe,simNeu,schritt,simLauf,taste,fenster,exportXml,material,guenstigste,pruefeDatei,schrankPlatz,autoPlan,autoSchrank,ladeStatus,lade,simAbgleich,setzeTaste,loeschePunkt,loescheRaum,sendeHand,kanalVon,exportGeraete,get P(){return P},get S(){return S},set P(v){P=v},prod,busEin}',ctx);
const X=ctx.X;X.beispiel();const P=X.P;
console.log('pts',P.points.length,'dev',P.devices.length,'ga',P.gas.length,'cab',P.cab.items.length,'fields',P.cab.fields.length,X.schrankPlatz());
console.log(X.pruefe().map(x=>x.s+' '+x.text).join('\n'));
const m=X.material();console.log(m.sum,m.knx.map(x=>x.n+'x'+x.pn).join(' '));
const S=X.simNeu();
const wz=P.rooms[0],tk=P.devices.find(d=>d.room===wz.id&&X.prod(d).t==='taster');
console.log(JSON.stringify(tk.keys));
const dp=P.points.find(p=>p.id===tk.keys[1].p);
X.taste(tk,1);assert(S.pt[dp.id].wert===100,'on');X.taste(tk,1);assert(S.pt[dp.id].wert===0,'off');
X.taste(tk,1);X.taste(tk,1,true);for(let i=0;i<20;i++)X.simLauf(.1);X.taste(tk,1,true,true);console.log('dim',S.pt[dp.id].wert);assert(S.pt[dp.id].wert>40&&S.pt[dp.id].wert<75);
// Jalousie
const allT=P.devices.filter(d=>X.prod(d).t==='taster');const jt=allT.flatMap(d=>Object.keys(d.keys).map(i=>[d,i])).find(([d,i])=>d.keys[i].f==='ab');const jp=jt[0].keys[jt[1]].p;
X.taste(jt[0],jt[1],true);for(let i=0;i<20;i++)X.simLauf(.1);const mid=S.pt[jp].pos;X.taste(jt[0],jt[1]);X.simLauf(.1);assert(mid>30&&mid<70&&S.pt[jp].ziel===null);for(let i=0;i<60;i++)X.simLauf(.1);console.log('jal',mid,S.pt[jp].pos);
// Wind
S.wind=20;for(let i=0;i<100;i++)X.simLauf(.1);assert(S.pt[jp].pos===0,'wind');S.wind=2;for(let i=0;i<100;i++)X.simLauf(.1);
// Zentral aus
const fz=allT.find(d=>d.keys[2]?.f==='zaus');X.taste(fz,2);assert(P.points.filter(p=>p.t==='licht'||p.t==='dim').every(p=>!S.pt[p.id].on),'zentral');
// PIR
const wc=P.rooms.find(r=>r.name==='WC'),wl=P.points.find(p=>p.room===wc.id&&p.t==='licht');S.person=wc.id;for(let i=0;i<10;i++)X.simLauf(.1);assert(S.pt[wl.id].on,'pir');S.person='';for(let i=0;i<320;i++)X.simLauf(.1);assert(!S.pt[wl.id].on,'pir off');
// Heizung 24h
S.tempo=600;let mn=99,mx=0;for(let i=0;i<14400/10;i++){X.simLauf(.1);if(i>400){const t=S.rm[wz.id].temp;mn=Math.min(mn,t);mx=Math.max(mx,t)}}console.log('temp',mn,mx,'kwh',S.kwh,'log',S.nr,S.schleife);assert(mn>20&&mx<22.2);
// LS aus
S.tempo=10;const psu=P.devices.find(d=>X.prod(d).t==='psu');S.aus.add(psu.ls);S.netz=null;assert(!X.busEin());const w0=S.pt[dp.id].on;X.taste(tk,1);assert(S.pt[dp.id].on===w0);S.aus.clear();S.netz=null;
// Ladezustand
X.setzeTaste(tk,1,'aus',dp.id);let l=X.ladeStatus(tk);assert(!l.ok&&!l.par);X.lade(tk);assert(X.ladeStatus(tk).ok);
// Roundtrip
const j=JSON.stringify(P);const q=X.pruefeDatei(JSON.parse(j));{const a=JSON.parse(JSON.stringify(q)),b=JSON.parse(j);a.n=b.n;for(const k of Object.keys(b))try{assert.deepStrictEqual(a[k],b[k])}catch(e){console.log('DIFF',k,e.message.slice(0,600));process.exitCode=1}}
fs.writeFileSync(require('path').join(require('os').tmpdir(),'ga.xml'),X.exportXml());console.log(X.exportXml().slice(0,700));console.log(X.exportGeraete().slice(0,500));console.log('size',j.length);
// Löschen
X.loescheRaum(wz.id);console.log(X.pruefe().filter(x=>x.s==='f').map(x=>x.text));
console.log(X.guenstigste('sw',7),X.guenstigste('sw',30));
// Verkabelung
X.beispiel();{const V=c=>vm.runInContext(c,ctx),P=X.P,f=()=>X.pruefe().filter(x=>x.s==='f').map(x=>x.text);
assert.deepStrictEqual(f().length,0,f().join('|'));assert(P.cab.wires.length>60);
const w=JSON.stringify(P.cab.wires),neu=l=>{P.cab.wires=JSON.parse(w);l(P.cab.wires)};
neu(l=>{const x=l.find(x=>x.b==='z0:e1');l.push({id:'wx',a:x.b,b:'z0:n',f:'bl',q:10})});assert(f().some(t=>/Kurzschluss/.test(t)),'kurz');
neu(l=>{l.find(x=>x.b==='z0:n').f='sw'});assert(f().some(t=>/Aderfarbe/.test(t)),'farbe');
neu(l=>{l.find(x=>x.b==='z0:n').q=1.5});assert(f().some(t=>/dünn/.test(t)),'duenn');
neu(l=>{l.splice(l.findIndex(x=>x.b==='z0:e1'),1)});assert(f().some(t=>/keinen Strom/.test(t)),'strom');
P.cab.wires=[];assert(f().length);const n=V('autoVerdrahte()');console.log('auto',n,'alt',JSON.parse(w).length);assert(!f().length);
const hs=P.cab.items.find(i=>i.k==='hs');X.simNeu();assert(X.busEin());X.S.aus.add(hs.id);X.S.netz=null;assert(!X.busEin());
console.log('Felder',P.cab.fields.length,P.cab.items.map(i=>i.k+i.f+'/'+i.r+'/'+i.x).join(' '));console.log('KABEL OK')}
// Materialauswahl
X.beispiel();{const V=c=>vm.runInContext(c,ctx);V('var U={}');X.P=X.P;const P=()=>V('P');for(const t of V('WAHLGRUPPE')){const l=V(`angebote('${t}')`);assert(l.length,t);assert(l.filter(x=>x.an).length<=1,t+' an');for(const x of l){V(`waehle('${t}',${JSON.stringify(x.s)},${JSON.stringify(x.f||'')})`);const f=X.pruefe().filter(m=>m.s==='f');assert(!f.length,t+' '+x.s+' '+JSON.stringify(f));assert(V(`angebote('${t}')`).find(y=>y.s===x.s).an||x.passt===false||!P().points.some(p=>V('PUNKT')[p.t].akt===t),'nicht an '+t+x.s);assert(V('offeneSchiene()').length===0,'offen '+t+x.s)}}
const j=JSON.stringify(P());assert.equal(JSON.stringify(X.pruefeDatei(JSON.parse(j)).serie),JSON.stringify(P().serie));const m=X.material();console.log(m.sum,m.sumI,m.offenI,m.inst.map(x=>x.name+' '+x.menge).join(' | '));
console.log('AUSWAHL OK')}
// Selbst installieren (3D)
X.beispiel();{const V=c=>vm.runInContext(c,ctx);V('var merke=()=>{};mRohbau()');for(const id of V('mAlle().map(o=>o.id)')){assert(V(`mFehler(mObj('${id}'))`).length,id+' leer muss Fehler geben');V(`{const o=mObj('${id}');for(const [k,v] of Object.entries(mSoll(o)))o.klemmdose?mStecke(o,k,String(v)):mStecke(o,v,k)}`);assert.equal(V(`mFehler(mObj('${id}'))`).length,0,id)}
const dose=V("P.points.find(p=>p.t==='dose')").id;V(`mStecke(mObj('${dose}'),'gg','L')`);assert(/Schutzleiter/.test(V(`mFehler(mObj('${dose}')).join()`)));
const q=JSON.stringify(V('P.bau3d'));assert.equal(JSON.stringify(X.pruefeDatei(JSON.parse(JSON.stringify(V('P')))).bau3d),q);assert.equal(V("mFertig(mObj(P.rooms[0].id),1)"),18);assert.equal(JSON.stringify(V("mPruefe({p:'x',f:['<b>'],o:{r1:{w:{'0:br':9,L:'<i>'}},'<x>':{}}})")),'{"p":0,"f":[],"o":{"r1":{"w":{}}}}');console.log('MONTAGE OK')}
// Aussehen je Marke
{const V=c=>vm.runInContext(c,ctx);for(const h of V('MARKEN'))for(const [k,amp] of [['ls','B16'],['ls3','C32'],['lsn','B16'],['ls3n','C16'],['ls2','B16'],['fi','40 A / 30 mA Typ A']]){const f=a=>V(`bauteilBild({id:'muster',k:'${k}',her:'${h}',amp:'${amp}'},${a})`);assert(f(true)!==f(false),h+k);assert(!/undefined|NaN/.test(f(true)+f(false)));assert(f(false)!==V(`bauteilBild({id:'muster',k:'${k}',amp:'${amp}'},false)`))}console.log('MARKEN OK')}
// LS-Schalter mit mitgeschaltetem Neutralleiter: Tausch, Verkabelung, N hinter dem LS stromlos
X.beispiel();{const V=c=>vm.runInContext(c,ctx),fehler=()=>V("(()=>{const o=[];pruefeDraht((s,_,t)=>{if(s!=='i')o.push(t)});return o.join()})()");V('schrankNeu()');assert.equal(fehler(),'');assert.equal(V('stelleN(P.cab.items.filter(istLs),"mit")'),true);assert(V('P.cab.items.filter(istLs).every(mitN)&&P.cab.items.every(i=>passt(i,i.f,i.r,i.x))'));assert.equal(fehler(),'');
assert(V("(()=>{const i=P.cab.items.find(mitN),an=netz(new Set()),aus=netz(new Set([i.id]));return an.pot.get(i.id+':N2').has('N')&&!aus.pot.get(i.id+':N2')?.size})()"));assert.equal(V('stelleN(P.cab.items.filter(istLs),"zwei")'),true);assert.equal(fehler(),'');assert(V("P.cab.items.filter(istLs).every(i=>LSPOLE[i.k]===3||i.k==='ls2')&&P.cab.items.every(i=>passt(i,i.f,i.r,i.x))"));assert.equal(V('stelleN(P.cab.items.filter(istLs),"ohne")'),true);assert.equal(fehler(),'');console.log('NEUTRALLEITER OK')}
