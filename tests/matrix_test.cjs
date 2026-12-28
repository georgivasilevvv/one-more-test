'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({location:{hash:'#bg'},document:{addEventListener(){}},console});
for(const f of ['forest','field','app','teach','language','starter','evidence','diagnose','coach','work']){
  const code=fs.readFileSync(__dirname+'/../static/'+f+'.js','utf8');
  vm.runInContext(f==='work'?code.split("  $('realTab').onclick=")[0].split("\n$('realTab').onclick=")[0]:code,context);
}
const D=vm.runInContext('Diagnosis',context);
function turn(s,x){D.apply(s,x,D.plan(s).target,false);return D.plan(s)}
function perm(a){return !a.length?[[]]:a.flatMap(t=>perm(a.filter(e=>e!==t)).map(u=>[t,...u]))}
let failures=0,all=0;
for(const lang of ['en','bg'])for(const order of perm(['PN','AC','AP','NC']))for(const pos of [0,.03,.20,.4])for(const neg of [0,.10,.2,.3])for(const reversed of [true,false]){
 const s=D.fresh();
 const v={PN:12.2,AC:+(12.2+pos+neg).toFixed(2),AP:pos,NC:neg};
 const text=[lang==='bg'?'Стандартна 12 V. Двигателят работи. Еднакви условия.':'Conventional 12 V. Engine running. Same conditions.'];
 turn(s,text[0]);
 for(const k of order){
   const mv=k==='NC'||k==='AP';
   const label=reversed?k[1]+k[0]:k;
   const val=((reversed?-v[k]:v[k])*(mv?1000:1)).toFixed(mv?0:2);
   const reading=label+' '+(lang==='bg'?val.replace('.',','):val)+(mv?' mV':' V');
   text.push(reading);turn(s,reading);
 }
 const p=D.plan(s);
 const ok=order.every(k=>s.values[k]===v[k])&&p.status!=='check'&&s.engine==='on'&&s.stable&&s.mode==='fixed';
 if(!ok){if(failures<4)console.log(JSON.stringify({text,v,got:s.values,st:p.status}));failures++}
 all++;
}
console.log({all,failures});if(failures)process.exitCode=1;

