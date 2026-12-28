'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({location:{hash:'#bg'},document:{addEventListener(){}},console});
for(const f of ['forest','field','app','teach','language','starter','evidence','diagnose','coach','work']){
 const source=fs.readFileSync(__dirname+'/../static/'+f+'.js','utf8');
 vm.runInContext(f==='work'?source.split("  $('realTab').onclick=")[0].split("\n$('realTab').onclick=")[0]:source,context);
}
const D=vm.runInContext('Diagnosis',context);
function turn(s,x){return D.apply(s,x,D.plan(s).target,false)}
const result=[];
function block(title,setup,inputs,goal){
 for(const user of inputs){
  const s=D.fresh();
  for(const x of setup)turn(s,x);
  const a=turn(s,user);
  const p=D.plan(s);
  result.push({title,user,goal:!!goal(s,p),engine:s.engine||'?',mode:s.mode||'?',readings:Object.fromEntries(D.recorded(s)),stage:p.status,next:p.target,hold:s.hold?.value??null,paused:s.paused||''});
 }
}
const run=['Conventional 12 V. Engine running. Same conditions.'];
const logged=[run[0]+' PN 13.80 V AC 14.10 V AP 0.20 V NC 0.10 V'];
block('Двигателят не пали',[],[
  'При опит да запаля цъка и не иска да запали.',
  'Не ще да запали дори с нов акумулатор.',
  'It turns over quickly but never catches.',
  "The starter spins but the motor won't fire."
],s=>s.engine==='off'&&s.starting);
block('От описание към измерване',[],[
  'Обикновена система с един алтернатор на 12 волта.',
  'Системата е стандартна, 12 V, с един алтернатор.',
  'Just a standard 12v car with one alternator.',
  'One alternator, conventional 12 volt system.'
],s=>s.mode==='fixed'&&!D.recorded(s).length&&!s.hold);
block('Разменени сонди по масата',run,[
 'Черната е на минуса, червената на корпуса, -90 мВ',
 'Червена сонда на корпуса, черна на минуса, -0,09 V',
 'Red probe on housing and black on battery negative, reading -0.09 V',
 'Black on negative, red on the alternator case, reading -90 mV'
],s=>s.values.NC===.09);
block('Отделяне след изгасване',logged,[
 'Изгасих мотора. Сега на клемите имам 12,7 V.',
 'Загасих двигателя и на акумулатора има 12,7 V.',
 'I turned the engine off and now I see 12.7 V across the battery.',
 'I have stopped the car. It reads 12.7 V at the battery.'
],s=>s.engine==='off'&&s.rest===12.7&&s.priorSet?.PN===13.8&&!s.stable);
block('Прекъсване при гаснене',[],[
 'Пали и гасне веднага на светофара.',
 'Колата гасне всеки път когато отпусна газта.',
 "Engine fires and dies right away.",
 "The engine won't stay running, it cuts out."
],s=>s.paused==='stalled'&&!s.stable);
block('Смяна на товара',logged,[
 'След като пуснах фаровете, на клемите стана 13,2 V.',
 'Включих вентилатора и сега по клемите имам 13,2 V.',
 'I switched the headlights on, battery reads 13.2 V.',
 'Turned on the headlights. It is now 13.2 V at the battery.'
],s=>s.priorSet?.PN===13.8&&s.values.PN===13.2&&!s.stable&&!Number.isFinite(s.values.AC));
block('Разпознаване на поредността',['The engine chokes and stalls and the lights flicker.'],[
 'First the lights fade, then the motor stalls.',
 'Първо отслабват светлините, след това гасне моторът.',
 'Фаровете потъмняват преди да паднат оборотите.',
 'The headlights dim a moment before the revs drop.'
],s=>s.sequence==='lights');
const failed=result.filter(x=>!x.goal);
if(failed.length){console.error(failed);process.exitCode=1;}
console.log('Additional bilingual state transitions',result.length-failed.length,'/',result.length);

