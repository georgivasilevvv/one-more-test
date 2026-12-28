'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({location:{hash:'#bg'},document:{addEventListener(){}},console});
for(const f of ['forest','field','app','teach','language','starter','evidence','diagnose','coach','work']){
  const code=fs.readFileSync(__dirname+'/../static/'+f+'.js','utf8');
  vm.runInContext(f==='work'?code.split("  $('realTab').onclick=")[0].split("\n$('realTab').onclick=")[0]:code,context);
}
const D=vm.runInContext('Diagnosis',context), model=vm.runInContext('Symptom',context);
function turn(s,x,view=D.plan(s).target,unit=false){
  const res=D.apply(s,x,view,unit); const p=D.plan(s);
  if(process.env.VERBOSE) console.log(x,'=>',res.lead,p.status,p.target);
  return p;
}
function start(sym='На киата след запалване лампата за акумулатора не изгасва'){
  const s=D.fresh();
  assert.equal(turn(s,sym).status,'type');
  assert.equal(turn(s,'Стандартна 12 V').status,'conditions');
  assert.equal(turn(s,'да').target,'PN');
  return s;
}
console.log('Text examples',model.count);
let s=start();
assert.equal(turn(s,'12,05').target,'AC');
assert.equal(turn(s,'на B+ имам 14,25').status,'clarify');
assert.equal(s.values.AC,undefined);
assert.equal(turn(s,'на корпуса').target,'AP');
assert.equal(turn(s,'2.10').target,'NC');
assert.equal(turn(s,'100 мВ').target,'JP');
assert.equal(D.result(s).expected,'plus');
assert.equal(turn(s,'50 mV').target,'AJ');
assert.equal(turn(s,'2.05 V').status,'done');
assert.equal(turn(s,'сгреших, беше 1.5').status,'check');
assert.equal(turn(s,'AJ = 2,05').status,'done');
console.log('Positive cable & corrections OK');
s=start('Много се съмнявам в масата на двигателя');
assert.equal(turn(s,'на акумулатора при изгасен е 12.35 а запален 12,05').target,'AC');
assert.equal(s.rest,12.35);
assert.equal(turn(s,'на B+ спрямо корпуса 14,25 V').target,'NC');
assert.equal(turn(s,'2100 mV').target,'AP');
assert.equal(turn(s,'показва ми 0,10 V').target,'NE');
assert.equal(turn(s,'0,09').target,'EC');
assert.equal(turn(s,'2,01').status,'done');
console.log('Return & resting voltage OK');
s=start();
assert.equal(turn(s,'PN=12.05 AC=14.25 AP=2.1 NC=0.1').target,'JP');
assert.equal(turn(s,'NC=1').status,'check');
assert.equal(turn(s,'NC 0.1').target,'JP');
assert.equal(turn(s,'нагласих други обороти, товарът се промени').status,'stop');
s=start();
turn(s,'PN=12,05 AC=12,03 AP=0 NC=0');
assert.equal(D.result(s).expected,'supply');
console.log('Consistency & low output OK');

for(const x of ['Киа Сийд 1.6 бензин, премигва лампата за акумулатора','Лада Нива 1.7 не зарежда','На Нивата при 2000 оборота напрежението пада','battery light stays on after starting']){
  s=D.fresh();
  assert.equal(turn(s,x).status,'type',x);
  assert.equal(Object.keys(s.values).length,0,x);
}
s=start();turn(s,'14.25 на B+');assert.equal(s.hold.value,14.25);
turn(s,'на минуса на акумулатора');assert.equal(s.values.AC,undefined);
turn(s,'на акумулатора при 2000 оборота с фарове 12,05 V');assert.equal(s.values.PN,12.05);
turn(s,'на B+ спрямо минуса на акумулатора 13');assert.equal(s.values.AC,undefined);
turn(s,'на B+ спрямо корпуса 14.25');assert.equal(s.values.AC,14.25);
turn(s,'на плюса 2,1 минуса 100 мв');assert.equal(s.values.AP,2.1);assert.equal(s.values.NC,.1);
s=start();turn(s,'-12,05','NP');turn(s,'14250','AC',true);
assert.equal(s.values.PN,12.05);assert.equal(s.values.AC,14.25);
turn(s,'AP=−0,5');assert.equal(D.result(s).state,'reverse');
assert.equal(D.plan(s).target,'AP');
console.log('Reference, signed units and non-readings OK');
s=start();turn(s,'12-13 V');turn(s,'12,05 A');turn(s,'зарежда между 12 и 13 V');turn(s,'на D+ имам 6 V');
assert.equal(Object.keys(s.values).length,0);
turn(s,'показва 12.35 при изгасен двигател');
assert.equal(s.rest,12.35);assert.equal(s.values.PN,undefined);
turn(s,'работи');assert.equal(D.plan(s).status,'conditions');turn(s,'да');assert.equal(D.plan(s).target,'PN');
s=D.fresh();turn(s,'Сутрин ми е паднал акумулатора');assert.equal(s.confirm,'engine');
turn(s,'Двигателят е изгасен');turn(s,'11,90');assert.equal(s.rest,11.9);
assert.equal(s.values.PN,undefined);
s=D.fresh();turn(s,'Двигателят не пали');assert.ok(s.starting);assert.equal(s.engine,'off');
for(const msg of ['12 V с два алтернатора','24 V система','хибрид','smart charging','мирише на изгоряло','кабелът е горещ','нямам безопасен достъп','пуши от акумулатора','напрежение 16 волта','PN=16.20','Презарежда']){
  s=start();
  assert.equal(turn(s,msg).status,'stop',msg);
  assert.equal(D.result(s).rank.length,0);
}
s=start();turn(s,'PN 12 AC 14 AP 1.95 NC 0.05');
assert.equal(D.result(s).state,'ranked');
turn(s,'Има дим');assert.equal(D.result(s).rank.length,0);assert.equal(D.plan(s).status,'stop');
s=D.fresh();turn(s,'не зарежда');turn(s,'не знам');turn(s,'PN 12 AC 14 AP 1.95 NC 0.05');
assert.equal(D.result(s).rank.length,0);
console.log('Separate parked mode, unknown configuration, abnormal voltage and safety stops OK');
s=start();turn(s,'12.05');turn(s,'14.25');turn(s,'2.1');
for(const q of ['Защо тук?','Защо под товар?','Къде да меря?','Защо минуса е долу?','Какво е B+?','Колко трябва да показва?','Как го изчисли?','Обобщи']){
  const old=JSON.stringify(s),a=D.apply(s,q,'NC');assert.ok(a.lead.length>12,q);
  assert.equal(JSON.stringify(s),old,q);
}
vm.runInContext("lang='en'",context);
s=D.fresh();turn(s,'The battery light stays on when I start the engine');turn(s,'Conventional 12 V');turn(s,'Yes, same conditions');
turn(s,'12.05');turn(s,'14.25 at B+');assert.equal(s.hold.value,14.25);
turn(s,'On the housing');turn(s,'2100 mV');turn(s,'0.10');
assert.equal(D.result(s).expected,'plus');
assert.match(D.plan(s).msg,/positive/);
console.log('Explanations and English workflow OK');

// Mixed reports should answer the pending engine question even with other symptoms.
for(const [locale,complaint,reply] of [
  ['en',"engine won't start",'engine is running but it is choking'],
  ['en','only clicks no crank',"Yes, it's running but sputtering."],
  ['en','battery flat overnight','The motor is running now'],
  ['en','battery flat overnight','running, but rough'],
  ['bg','двигателят не пали','Двигателя е запален, но се дави.'],
  ['bg','двигателят не пали','Да, вече работи, но прекъсва'],
  ['bg','двигателят не пали','Двигателят работи'],
  ['bg','двигателят не пали','Запален е, но не работи равномерно']
]){
  vm.runInContext("lang='"+locale+"'",context);
  s=D.fresh();
  assert.equal(turn(s,complaint).status,complaint.includes('overnight')?'clarify':'rest',complaint);
  const a=D.apply(s,reply);
  assert.equal(s.engine,'on',reply);
  assert.equal(s.confirm,'',reply);
  assert.equal(s.stable,false);
  assert.equal(D.plan(s).status,'type');
  if(reply.includes('choking'))assert.match(a.lead,/running unevenly/);
  const p=turn(s,D.chip('fixed'));
  assert.equal(p.status,'conditions');
  assert.doesNotMatch(p.msg,/is the engine running|моторът работи ли/i);
  assert.equal(turn(s,'да').target,'PN');
  assert.equal(turn(s,'12.05').target,'AC');
  assert.equal(turn(s,'battery flat overnight').target,'AC');
}
for(const negative of ["the engine isn't running", "it is off now", 'the engine is not running, the lights are on','Моторът не работи','не е запален','двигателя е изгасен, има ток']){
  s=D.fresh();turn(s,'двигателят не пали');
  assert.equal(turn(s,negative).status,'rest',negative);
  assert.equal(s.engine,'off');
  turn(s,'12.38');
  assert.equal(s.rest,12.38);
  assert.equal(s.values.PN,undefined);
  assert.equal(turn(s,'да, двигателят вече е запален').status,'type');
  assert.equal(s.engine,'on');
}
s=D.fresh();turn(s,"engine won't start");
assert.equal(turn(s,'The fan is running').status,'rest');
assert.equal(s.engine,'off');
assert.equal(turn(s,'engine is running and the battery shows 12.25 V').status,'type');
assert.equal(s.values.PN,12.25);
s=start();turn(s,'PN 12 AC 14 AP 1.95 NC 0.05');
assert.equal(turn(s,'engine is running but it is choking').status,'conditions');
assert.equal(s.stable,false);
assert.equal(D.result(s).rank.length,0);
s=D.fresh();turn(s,'engine is running but it is choking');
assert.equal(D.plan(s).status,'type');
assert.equal(turn(s,'engine is running but I see smoke').status,'stop');
console.log('Engine reports, mixed symptoms, separate load confirmation and negations OK');

// Regressions for the conversation and correction after uncertain information.
for(const [complaint,correction] of [
  ['The lights are weak, the engine chockes and it goes off alone after a while.', 'it is a standart system yes'],
  ['Фаровете са слаби, двигателят се дави и след малко гасне сам.', 'Всъщност проверих, системата е стандартна.'],
  ['The lights dim, the engine starts choking and stalls after 2 minutes.', 'Actually it is a standard system.']
]){
  s=D.fresh();
  assert.equal(turn(s,complaint).status,'type');
  for(const name of ['rough','stalled','weakLights'])assert.ok(s[name],complaint+' '+name);
  assert.equal(D.recorded(s).length,0);
  turn(s,'Lights flicker at idle');
  assert.equal(turn(s,'Unsure').status,'clarify');
  assert.equal(s.mode,'unknown');
  assert.equal(turn(s,correction).status,'conditions',correction);
  assert.equal(s.mode,'fixed');
  assert.equal(s.stable,false);
  assert.equal(D.recorded(s).length,0);
  assert.equal(turn(s,'да, имам такава серия').target,'PN');
  assert.equal(turn(s,'12,05').target,'AC');
  assert.equal(turn(s,'14.25').target,'AP');
  assert.equal(D.result(s).gap,2.2);
  assert.equal(turn(s,'2.10').target,'NC');
  assert.equal(turn(s,'100 mV').target,'JP');
}
s=D.fresh();
turn(s,'Фаровете отслабват и двигателят гасне сам.');
turn(s,'системата е стандартна');
assert.equal(turn(s,'нямам такива измервания').status,'stop');
assert.equal(s.stable,false);
s=D.fresh();turn(s,'Lights flicker at idle');turn(s,'I am not sure if it is a standard system');
assert.equal(s.mode,'unknown');
turn(s,'Is it a conventional system?');assert.notEqual(s.mode,'fixed');
turn(s,'Conventional 12 V');
turn(s,'the readings were not under the same conditions');
assert.equal(s.stable,false);
s=start();turn(s,'На акумулатора меря 12.05 V');
turn(s,'Не знам кога е сменян ремъкът');
assert.equal(s.mode,'fixed');
assert.equal(s.values.PN,12.05);
assert.equal(turn(s,'сгреших, беше 12.55').target,'AC');
assert.equal(s.values.PN,12.55);
console.log('Mixed symptoms, subsequent type correction and same-condition separation OK');

// The entire observed no-start transcript stays out of the running test sequence.
vm.runInContext("lang='en'",context);
s=D.fresh();
for(const line of ['the car wont start','not yet','ok the battery says 11.8 V',
    'Last time I was driving the lights were flickering','no','yes',
    'ok what should i do now','what should i measure nect','the car is off so alternator is not working',
    'no how to start the vehicle','not yet what should i check exactly',
    'well yes but the problem is i cant get the engine running how to do it']){
  const p=turn(s,line);
  assert.equal(s.engine,'off',line);
  assert.equal(p.target,'PN',line);
  assert.equal(s.stable,false);
  assert.equal(s.values.PN,undefined);
  if(line.startsWith('ok the'))assert.equal(s.pendingV,11.8);
}
assert.equal(s.rest,11.8);
assert.equal(s.weakLights,true);
assert.equal(s.restVerified,false);
turn(s,'at rest');turn(s,'just clicks');
assert.equal(s.starting.sound,'click');
assert.match(D.plan(s).msg,/recharge/);
turn(s,'9.4 V during start');
assert.equal(s.crank,9.4);
assert.equal(s.rest,11.8);
assert.equal(D.recorded(s).length,2);
assert.equal(turn(s,'engine is running now').status,'type');
turn(s,'conventional');turn(s,'yes');turn(s,'14.2');
assert.equal(s.values.PN,14.2);
assert.equal(s.crank,9.4);
assert.equal(s.rest,11.8);
vm.runInContext("lang='bg'",context);
for(const line of ['не мога да запаля','Кията не пали','Двигателят не пали','Не мога да я запаля','the engine will not start','i can’t get the engine running']){
  s=D.fresh();turn(s,line);turn(s,'вчера докато карах, фаровете примигваха');
  assert.equal(s.engine,'off',line);
  turn(s,'11,8 V');assert.equal(s.pendingV,11.8);
  D.apply(s,'','PN',false,'wasCrank');assert.equal(s.crank,11.8);
  assert.equal(s.rest,null);assert.equal(s.pendingV,null);
  turn(s,'12,55 V в покой');assert.equal(s.rest,12.55);
  turn(s,'върти нормално, но не пали');assert.equal(s.starting.sound,'normal');
  turn(s,'мирише на изгоряло');assert.equal(D.plan(s).status,'stop');
}
s=D.fresh();turn(s,'не пали');turn(s,'1.7 бензин');turn(s,'what if the battery is 11.8 V?');
assert.equal(D.recorded(s).length,0);
turn(s,'не пали, на акумулатора мерих 11,8 V в покой');
assert.equal(s.rest,11.8);assert.equal(s.restVerified,true);
turn(s,'преди да запаля мерих на алтернатора 12.2 V');
assert.equal(s.rest,11.8);
s=D.fresh();turn(s,'на 24 V, не пали');assert.equal(D.plan(s).status,'stop');
const H=vm.runInContext(fs.readFileSync(__dirname+'/../static/handbook.js','utf8')+'\nHandbook',context);
const doc=H.index({name:'demo',url:'blob:demo'},[
 {text:'Magnetic switch installation. An example part listing for the starter.',page:5},
 {text:'Clicking noise with a starter that fails to crank. Why does the starter turn the engine too slowly?',page:37},
 {text:'Charging system voltage drops. Negative ground cable and alternator.',page:57}]);
for(const line of ['Защо щрака стартерът','Стартерът върти бавно','The starter clicks']){
  assert.equal(H.search(line,{},1,[doc])[0].page,37);
}
assert.equal(H.search('пад на напрежение по масата на алтернатора',{},1,[doc])[0].page,57);
assert.equal(H.search('тягово усилие',{},1,[doc]).length,0);
console.log('No-start transcript, separate battery conditions and bilingual manual ranking OK');

const coach=vm.runInContext('Coach',context);
function reply(text,action=''){
  const before=JSON.parse(JSON.stringify(s)),x=text.toLowerCase();
  const res=D.apply(s,text,D.plan(s).target,false,action);
  const p=D.plan(s);
  const changed=JSON.stringify(D.recorded(before))!==JSON.stringify(D.recorded(s));
  const result=coach.choose({x,before,s,p,res,action,changed,guarded:!!s.paused||res.blocked,manual:''});
  return result?[result.answer,result.note].join(' '):[res.lead,res.include?p.msg:''].join(' ');
}
vm.runInContext("lang='en'",context);
s=D.fresh();
reply('The car wont start');
reply('11.5v');
reply('before starting');
assert.doesNotMatch(reply('tried to start it a few times before but wouldnt start'),/battery at rest/i);
assert.equal(s.rest,11.5);assert.equal(s.restVerified,false);assert.equal(s.starting.recent,true);
for(const entry of [
 'Can I ask my neighbour for a jump start? I have 2 long cable clamps',
 'I already tried a few times. Should I ask for a jump start?',
 'Can I borrow some jumper cables?']){
 const answer=reply(entry);
 assert.match(answer,/manuals/i);
 assert.doesNotMatch(answer,/battery at rest/i);
 assert.equal(s.rest,11.5);
 assert.equal(s.values.PN,undefined);
}
reply('Clicking','click');
const update=reply('ok it is charged now and the car started but the lights are flickering at idle can i check somehow if it is charging properly');
assert.equal(s.engine,'on');assert.equal(s.starting,null);assert.equal(s.weakLights,true);
assert.match(update,/flicker/);assert.doesNotMatch(update,/click|recharge/);
assert.equal(s.stable,false);assert.equal(s.values.PN,undefined);assert.equal(s.rest,11.5);
reply('i told you the battery has been charged and it is working');
assert.equal(s.engine,'on');
assert.match(reply('Where to measure?'),/Red on P.*Black on N/);
reply('the engine is running now i measure 12.2 on the battery');
assert.equal(s.values.PN,12.2);
reply('12.2');reply('yes');assert.equal(s.mode,'fixed');
assert.equal(s.stable,false);assert.equal(s.values.AC,undefined);
assert.match(reply('Yes, same conditions','same'),/A → C · DC V/);
const gap=reply('12.2 also');
assert.equal(s.values.AC,12.2);assert.equal(s.values.AP,undefined);
assert.match(gap,/12.20 V − 12.20 V = 0.00 V/);
assert.match(reply('ok so should i change the alternator or what to do'),/wouldn’t replace/);
assert.match(reply('ok how to check that'),/Red on A.*Black on P/);
assert.match(reply('where to measure'),/positive post/);
assert.match(reply('ok how to check those paths'),/A → P.*\n2. N → C/);
assert.equal(D.plan(s).target,'AP');
reply('0.02 V');assert.equal(D.plan(s).target,'NC');
reply('0.01 V');assert.equal(D.plan(s).status,'done');
s=D.fresh();reply('The car will not start');
for(const line of ['it started but stalled','how do I get the car started?', 'If the car started would that help?', "I can’t get the engine running", 'The car started yesterday']){
 reply(line);assert.equal(s.engine,'off',line);
}
s=D.fresh();reply('Car will not start');reply('The battery is charged now');
assert.equal(s.engine,'off');assert.equal(s.recharged,true);
reply('It finally started');assert.equal(s.engine,'on');
vm.runInContext("lang='bg'",context);
s=D.fresh();reply('Не мога да запаля');reply('11,5 V');reply('преди опита');reply('Въртях на стартер няколко пъти');
assert.equal(s.starting.recent,true);
assert.match(reply('Да помоля ли съседа да ми даде ток?'),/ръководства/);
reply('Заредих го и колата запали, но фаровете премигват на празен ход.');
assert.equal(s.engine,'on');assert.equal(s.weakLights,true);
s=D.fresh();
assert.match(reply('Стандартна 12 V. Двигателят работи. Еднакви условия. PN 12.2 V, AC 12.2 V'),/0,00 V/);
assert.equal(D.plan(s).target,'AP');
assert.match(reply('Как да проверя двата пътя?'),/A → P.*\n2. N → C/);
assert.match(reply('На променливо напрежение 12,5 V'),/V⎓/);
assert.equal(s.values.AP,undefined);
reply('Нямам безопасен достъп');
assert.equal(D.plan(s).status,'stop');
assert.doesNotMatch(reply('как да проверя двата пътя?'),/Червена на A/);
console.log('No-start to idle, jump leads, historical readings, equal voltage, both paths and BG resume OK');

// v7. A value before a start attempt is not automatically a rested value.
for(const [phrase,which] of [['before','off'],['before.','off'],['преди','off'],['преди това','off'],['during','crank'],['при въртене','crank']]){
 s=D.fresh();
 reply('the engine wont start');reply('12.1');reply(phrase);
 assert.equal(s.pendingV,null,phrase);
 assert.equal(s.restVerified,false);
 assert.equal(which==='off'?s.rest:s.crank,12.1,phrase);
}
vm.runInContext("lang='en'",context);
s=D.fresh();reply('the engine wont start');reply('12.1');reply('before');
assert.doesNotMatch(reply('12.3'),/while you were trying/);
reply('before');assert.equal(s.rest,12.3);assert.equal(s.restVerified,false);
reply('At rest, loads off','resting');assert.equal(s.restVerified,true);
reply('Clicking','click');reply('Running now','fired');
reply('Conventional 12 V','fixed');reply('Yes, same conditions','same');
assert.equal(D.plan(s).target,'PN');
reply('12.3');reply('12.3');reply('AP is 0.5');
assert.match(reply('NC is 0.5'),/Mismatch of 1\.00 V/);
assert.equal(D.plan(s).target,'');
reply('0.2');assert.equal(s.values.NC,.5);
reply('NC is 1');reply('NC is 0');reply('NC is 12');
assert.equal(D.plan(s).status,'stop');
assert.match(reply('Correct last reading','fix'),/No new live test/);
reply('0');reply('Ok AP is also 0');assert.equal(D.plan(s).status,'done');
assert.equal(s.rest,12.3);assert.equal(s.values.PN,12.3);
assert.match(reply('So alternator should be changed right and there might also be some voltage drop across the lines'),/wouldn’t replace/);
assert.match(reply('what should i do exactly'),/DC clamp/);
assert.match(reply('stable but low ?'),/over time/);
vm.runInContext("lang='bg'",context);
assert.match(reply('ниско, но стабилно ли е?'),/във времето/);
assert.match(reply('Какво да направя сега?'),/ремъка/);
console.log('Short replies, timing, correction choices, safe stop, snapshot and follow-up OK');

vm.runInContext(fs.readFileSync(__dirname+'/../static/practice.js','utf8'),context);
const training=vm.runInContext('Practice',context);
for(const [n,answer] of ['supply','plus','earth'].entries()){
 const b=training.make(n);
 const trials=[['PN','AC','AP','NC'],['PN','AC','AP','NC','JP','AJ'],['PN','AC','AP','NC','NE','EC']][n];
 assert.equal(training.reading(b),null);
 assert.equal(training.capture(b),false);
 training.ask(b,'12.30');assert.equal(Object.keys(b.s.values).length,0);
 training.setting(b,'dc');training.contact(b,'N');training.contact(b,'P');
 assert.equal(training.reading(b),-12.3);assert.equal(training.canLog(b),false);
 b.lab.leads='PN';assert.equal(training.canLog(b),false);
 training.setting(b,'power');
 for(const mode of ['ac','amps']){
   training.setting(b,mode);assert.equal(training.reading(b),null);
   assert.equal(training.capture(b),false);
 }
 training.setting(b,'dc');
 const v={};
 for(const k of trials){
   assert.equal(training.target(b),k);
   b.lab.leads=k;v[k]=training.reading(b);
   b.lab.leads=k[1]+k[0];assert.ok(Math.abs(training.reading(b)+v[k])<.0001);
   assert.equal(training.capture(b),false);
   b.lab.leads=k;assert.equal(training.capture(b),true);
   assert.equal(training.capture(b),false);
   training.setting(b,'power');assert.equal(b.s.stable,true);
 }
 assert.equal(D.result(b.s).expected,answer);
 assert.ok(Math.abs(v.AC-v.PN-v.AP-v.NC)<.001);
 training.assess(b,3);assert.equal(b.lab.passed,false);
 training.assess(b,n);assert.equal(b.lab.passed,true);
 training.setting(b,'reference');b.lab.leads='PN';assert.equal(training.reading(b),14.1);
 assert.equal(b.s.values.PN,v.PN);
}
console.log('Guided practice, signed readings, three circuits, gated captures, healthy comparison and separation OK');

// A valid measured balance is useful even when there is no single class.
vm.runInContext("lang='en'",context);
s=D.fresh();
for(const a of ['lights','fixed','off'])reply(D.chip(a),a);
reply('12');reply('engine wont start i only hear clicking noise when i turn the key on');
reply('At rest, loads off','resting');
reply('ok i recharged the battery and it is now running but the lights are flickering');
reply('Yes, same conditions','same');
for(const n of ['12.2','12.4','0'])reply(n);
assert.match(reply('0.2'),/ground path/);
assert.equal(s.rest,12);assert.equal(s.restVerified,true);
assert.equal(D.result(s).state,'uncertain');
assert.equal(D.result(s).math[0].err,0);
assert.deepEqual([...D.result(s).near],['NC']);
assert.equal(D.plan(s).status,'done');assert.equal(D.plan(s).limited,true);
assert.match(reply('Summarize','summary'),/12\.40 V − 12\.20 V = 0\.20 V/);
const savedSet=JSON.stringify(s.values);
for(const q of ['so what now take out the alternator and inspect it ?','remove it?','pull the alternator?','should I replace the alternator?']){
 const a=reply(q);
 assert.match(a,/installed/);assert.match(a,/belt/);
 assert.doesNotMatch(a,/didn’t recognize|No reliable separation|On hold/);
}
for(const q of ['is 0.2 too much?','is 0.2 V too high?','ground drop?','is the ground bad?']){
 assert.match(reply(q),/does not exceed/,q);assert.equal(s.paused,'');
}
assert.match(reply('Why do the lights flicker?'),/One set of DC/);
assert.match(reply('what should i do next?'),/DC current clamp/);
vm.runInContext("lang='bg'",context);
assert.match(reply('Сега да свалям ли алтернатора и да го разглобя?'),/оставил алтернатора на място/);
assert.match(reply('Много ли са 0,2 V по масата?'),/Няма превишение/);
assert.equal(JSON.stringify(s.values),savedSet);
reply('Сравни с нова серия','compare');
assert.equal(D.plan(s).status,'conditions');assert.equal(s.stable,false);
assert.equal(Object.keys(s.values).length,0);assert.equal(JSON.stringify(s.priorSet),savedSet);
reply('Да, еднакви условия','same');
for(const n of ['14.10','14.20','0.05','0.05'])reply(n);
assert.equal(D.result(s).expected,'normal');assert.equal(JSON.stringify(s.priorSet),savedSet);
assert.match(D.summary(s),/Предишна серия/);assert.match(D.summary(s),/14,10 V/);
s=start();turn(s,'PN 12.2 AC 12.4 AP 0.2 NC 0');
assert.equal(D.plan(s).limited,true);assert.match(D.plan(s).msg,/по плюса/);
s=start();turn(s,'PN 12.2 AC 12.6 AP 0 NC 0.4');
assert.equal(D.result(s).state,'mixed');assert.equal(D.plan(s).limited,true);
assert.match(reply('Да го сваля ли?'),/на място/);
assert.equal(turn(s,'NC 1.8').status,'check');
assert.equal(turn(s,'NC 12').status,'stop');
s=start();turn(s,'PN 12.2 AC 12.4 AP 0 NC 0.2');
assert.equal(turn(s,'нямам безопасен достъп').status,'stop');
s=start();turn(s,'PN 12.2 AC 12.4 AP 0 NC 0.2');
assert.equal(turn(s,'Алтернаторът презарежда').status,'stop');
s=start();turn(s,'PN 12.2 AC 12.4 AP 0 NC 0.2');
assert.equal(turn(s,'AC 15.9').status,'stop');
const lampCase=training.make(3);
training.setting(lampCase,'power');training.setting(lampCase,'dc');
for(const [k,v] of [['PN',12.2],['AC',12.4],['AP',0],['NC',.2]]){
  assert.equal(training.target(lampCase),k);
  lampCase.lab.leads=k;assert.equal(training.reading(lampCase),v);assert.equal(training.capture(lampCase),true);
}
assert.equal(D.plan(lampCase.s).limited,true);
training.assess(lampCase,2);assert.equal(lampCase.lab.passed,false);
training.assess(lampCase,3);assert.equal(lampCase.lab.passed,true);
training.ask(lampCase,'сега да свалям ли алтернатора?');
assert.match(lampCase.log.at(-1).response,/на място/);
console.log('Borderline return and supply drops, no-start replay, removal, new set, safety holds and case 04 OK');
