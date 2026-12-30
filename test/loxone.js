const fs=require('fs'),vm=require('vm'),assert=require('assert');const D=require('path').join(__dirname,'../js/');
const files=[...fs.readFileSync(D+'../index.html','utf8').matchAll(/src="js\/(\w+)\.js"/g)].map(m=>m[1]).filter(f=>!['app'].includes(f));
const src=files.map(f=>fs.readFileSync(D+f+'.js','utf8')).join('\n');
const ctx={console,setTimeout,document:{addEventListener(){},getElementById(){}},addEventListener(){},sage:t=>ctx.msg=t,innerWidth:1000,U:{},el:()=>null};vm.createContext(ctx);vm.runInContext(src,ctx);
const R=c=>vm.runInContext(c,ctx),ok=(c,t)=>{assert(R(c),t||c)};
R('beispiel()');const knx=R('JSON.stringify([P.devices,P.gas])');
R("sysWechsel('lox');simNeu()");console.log(R("P.devices.map(d=>prod(d).n).join(', ')"),R('P.lp.b.length'),R('P.lp.c.length'));
console.log(R('pruefe().map(x=>x.s+" "+x.text).join("\\n")'));
ok('!pruefe().some(x=>x.s==="f")','keine fehler');ok('P.points.every(p=>kanalVon(p.id))');ok("P.devices.every(d=>prod(d).sys==='lox')");
ok('P.cab.items.length>0');console.log('draht',R("P.cab.echt+' '+P.cab.wires.length"),R("JSON.stringify(pruefeDraht?.()||[])").slice(0,600));
R('const lauf=(n,d=.1)=>{for(let i=0;i<n;i++)simLauf(d)}; const Ta=(f,room)=>{for(const d of P.devices)if(prod(d).t==="taster"&&(!room||d.room===room))for(const c of P.lp.s.c)if(c.a.startsWith(d.id+":T")){const b=P.lp.s.b.find(b=>b.id===c.b.split(":")[0]);if(b&&b.t+c.b.split(":")[1]===f)return [d,+c.a.split(":T")[1],b]}};S.tempo=10;');
const ziel=f=>`P.lp.s.c.filter(c=>c.a.startsWith(${f}[2].id+":")&&c.b[0]==="p").map(c=>S.pt[c.b.split(":")[0]])`;
R('var L=Ta("lichtT")');R('taste(L[0],L[1])');ok(ziel('L')+'.every(r=>r.on)','licht ein');R('taste(L[0],L[1])');ok(ziel('L')+'.every(r=>!r.on)','licht aus');
R('var J=Ta("jalAb")');R('taste(J[0],J[1]);lauf(20)');let a=R(ziel('J')+'[0].pos');R('taste(J[0],J[1]);lauf(5)');let b=R(ziel('J')+'[0].pos');console.log('jal',a,b);assert(a>5&&a<95&&Math.abs(a-b)<3,'stopp');
R('taste(J[0],J[1]);lauf(100)');ok(ziel('J')+'[0].pos===100','ganz zu');R('S.wind=25;lauf(100)');ok(ziel('J')+'[0].pos===0','wind');R('taste(J[0],J[1]);lauf(20)');ok(ziel('J')+'[0].pos===0','gesperrt');R('S.wind=2;lauf(20)');
// präsenz
R('var pr=P.devices.find(d=>prod(d).t==="pir");S.person=pr.room;S.zeit=22*3600;lauf(5)');ok('P.points.some(p=>p.room===pr.room&&S.pt[p.id].on)','praesenz');R('S.person="";S.tempo=60;lauf(200)');ok('P.points.filter(p=>p.room===pr.room&&["licht","dim"].includes(p.t)).every(p=>!S.pt[p.id].on)','praesenz aus');
// heizung
R('S.tempo=600;var mn=99,mx=0,wz=P.rooms[0].id;for(let i=0;i<1440;i++){simLauf(.1);if(i>500){mn=Math.min(mn,S.rm[wz].temp);mx=Math.max(mx,S.rm[wz].temp)}}');console.log('temp',R('mn'),R('mx'));ok('mn>20&&mx<22.5','heizung');
// strom weg
R('S.tempo=10;S.stoppt=0;taste(L[0],L[1]);if(!'+ziel('L')+'[0].on)taste(L[0],L[1]);var ps=P.devices.find(d=>prod(d).t==="psu");S.aus.add(ps.ls||P.cab.items.find(i=>i.k==="ls"&&/etz/.test(i.label)).id);S.netz=null;lauf(5)');console.log('bus',R('busEin()'));ok('!busEin()');ok(ziel('L')+'.every(r=>!r.on)','aus ohne strom');R('var jp='+ziel('J')+'.map(r=>r.pos);S.aus.clear();S.netz=null;lauf(20)');ok('busEin()');ok(ziel('J')+'.every((r,i)=>r.pos===jp[i])','jal bleibt nach strom');
R('taste(L[0],L[1])');ok(ziel('L')+'.every(r=>r.on)','nach strom');
// eigene logik + erst nach speichern aktiv
R(`var fz=P.points.find(p=>p.t==='fen'),li=P.points.find(p=>p.t==='dose');P.lp.c=P.lp.c.filter(c=>c.b!==li.id+':E');var nb=neuerBaustein('nicht','','N');verbindeLox(fz.id+':Z',nb.id+':'+BS.nicht.e[0][0]);verbindeLox(nb.id+':Q',li.id+':E')`);ok('!progOk()');R('ladeAlles();simAbgleich();lauf(3)');ok('progOk()');const vor=R('S.pt[li.id].on');assert(vor===true);R('fenster(fz.id)');ok('!S.pt[li.id].on','nicht');
// PV
R(`P.pv=neuePv();P.pv.fl.push(neueFlaeche('Süd',180));simNeu()`);console.log('kwp',R('pvKwp()'),R('JSON.stringify(pvJahr())').slice(0,700));console.log(R('JSON.stringify(strings(P.pv.fl[0]))').slice(0,400));
ok('pvSchrank()');ok('P.cab.items.some(i=>i.pv&&i.k==="fi")');console.log('cab',R('pruefe().map(x=>x.s+" "+x.text).join("\\n")'));
R(`P.pv.kwWb=3.6;P.pv.kwWw=2;neuesGeraet('100567');autoSchrank();autoVerdrahte();var en=neuerBaustein('energie','','E');verbindeLox('h0:ueb',en.id+':Ueb');verbindeLox(en.id+':V1','h0:wb');verbindeLox(en.id+':V2','h0:ww');en.par.k1=1.4;en.par.k2=2;ladeAlles();simNeu();S.monat=6;S.zeit=12*3600;S.wolken=0;S.tempo=60;lauf(200)`);console.log(R('JSON.stringify(pvJetzt())'),'kwh',R('S.kwh'));ok('pvJetzt().pv>1');ok('S.lox.wb===1||S.lox.ww===1','energie');
// Drehe zurück
R("var lz=JSON.stringify(P.lp);sysWechsel('knx');simNeu()");console.log('dateien',R('P.sys'),R('P.devices.length'));assert.equal(R('JSON.stringify([P.devices,P.gas])'),knx);ok('!pruefe().some(x=>x.s==="f")');
R("sysWechsel('lox');simNeu()");assert.equal(R('JSON.stringify(P.lp)'),R('lz'));
// Datei
R('var q=pruefeDatei(JSON.parse(JSON.stringify(P)))');for(const k of ['devices','lp','pv','cab','alt','points'])assert.deepEqual(JSON.parse(R(`JSON.stringify(q.${k})`)),JSON.parse(R(`JSON.stringify(P.${k})`)),k);ok('q.n>=P.n');ok('P.n>0&&!new Set(P.lp.b.map(b=>b.id)).has("b"+P.n)');
console.log('mat',R('(m=>[m.sum,m.sumP,m.offen,m.pv.length])(material())'));console.log(R('exportProgramm()').split('\n').length,'Zeilen');
R("simNeu();S.monat=10;S.zeit=43200;S.wolken=0");console.log('Licht Okt',R('tageslicht()'));console.log('OK');
