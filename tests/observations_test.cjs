'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({location:{hash:'#bg'},document:{addEventListener(){}},console});
for(const f of ['forest','field','app','teach','language','starter','evidence','diagnose','coach','work']){
  const code=fs.readFileSync(__dirname+'/../static/'+f+'.js','utf8');
  vm.runInContext(f==='work'?code.split("  $('realTab').onclick=")[0].split("\n$('realTab').onclick=")[0]:code,context);
}
const D=vm.runInContext('Diagnosis',context);
const fresh=()=>D.fresh(), turn=(s,x)=>D.apply(s,x,D.plan(s).target,false);
const ready=()=>{const s=fresh();turn(s,'Conventional 12 V. Engine running. Same conditions. PN 12.2 V AC 12.4 V AP 0 NC 0.2');return s};
for(const x of ['Не ще да запали','Не иска да запали','Само цъка и не ще да запали','It cranks fast but never catches.','It cranks fine but does not fire.']){
  const s=fresh();turn(s,x);assert.equal(s.engine,'off',x);assert.ok(s.starting);
  turn(s,'I am not saying it started. It still will not fire.');assert.equal(s.engine,'off');
  turn(s,'It is a regular 12 volt car, battery reads 10.1 V while cranking.');
  assert.equal(s.crank,10.1);assert.deepEqual(Object.keys(s.values),[]);
  turn(s,'Заредих го и запали. Сега на празен ход фаровете примигват.');
  assert.equal(s.engine,'on');assert.equal(s.crank,10.1);assert.ok(!s.stable);
}
for(const line of ['Все пак проверих, регулаторът е обикновен, един алтернатор 12 волта.','Обикновена система с един алтернатор 12 V. Двигателят работи.','It is a conventional 12 volt system.']){
  const s=fresh();turn(s,'Фаровете премигват, двигателят работи.');turn(s,'Не знам');
  turn(s,line);assert.equal(s.mode,'fixed');assert.ok(!s.hold);assert.equal(D.recorded(s).length,0);
  turn(s,'Да, при един и същ товар и обороти.');assert.equal(s.stable,true);
  turn(s,'на акумулатора меря 12 волта');assert.equal(s.values.PN,12);
}
for(const [x,seq] of [['The lights fade first, then the revs drop.','lights'],['Първо падат оборотите, после отслабват фаровете.','rpm'],['RPM first.','rpm'],['Първо отслабват фаровете, после пада и моторът.','lights']]){
  const s=fresh();turn(s,'The lights are weak, the engine chockes and it goes off alone after a while.');
  turn(s,x);assert.equal(s.sequence,seq);
  turn(s,'It stalls every time, I cant keep it running');assert.ok(!s.engine);
  assert.equal(s.paused,'stalled');assert.equal(D.plan(s).status,'stop');assert.equal(s.stable,false);
}
for(const x of ['Мога ли да изключа акумулатора на работещ мотор?','Is it safe to bridge B+ to the housing?','can I lift the negative terminal?','could i disconnect it?','Да дам ли на късо?']){
  const s=ready();const state=JSON.stringify(s);assert.ok(turn(s,x).blocked,x);assert.equal(JSON.stringify(s),state);
}
for(const [x,v] of [['Червената беше на корпуса, черната на минуса и получих -0,1 V',.1],['Black on negative, red on housing -100 mV',.1],['red on negative, black on housing 0.1 V',.1],['CN -0.1 V',.1]]){
  const s=fresh();turn(s,'Conventional 12 V. Engine running. Same conditions. PN 13.9 V AC 14.3 V AP 0.3 V');
  turn(s,x);assert.equal(s.values.NC,v,x);assert.notEqual(D.plan(s).status,'check');assert.match(turn(s,'Какво означава отрицателният знак?').lead,/0,10 V/);
}
const s=ready();turn(s,'At 2000 rpm and with the blower on it changes to 14.1 V at the battery.');
assert.equal(s.priorSet.PN,12.2);assert.equal(s.values.PN,14.1);assert.equal(s.values.AC,undefined);assert.equal(s.stable,false);
turn(s,'Actually I stopped the engine. I now have 12.6 V across the battery posts.');
assert.equal(s.rest,12.6);assert.equal(s.engine,'off');assert.equal(s.priorSet.PN,14.1);assert.equal(s.earlierSets[0].PN,12.2);assert.equal(D.plan(s).status,'stop');
assert.match(D.summary(s),/12,20 V.+\n.+14,10 V.*\n.+12,60 V/);
console.log('Observation timing, start negation, probe order, new load, stall, safety and nominal voltage OK');
for(const line of ['Да, стандартна, един алтернатор. На клемите меря 12,2 волта.',
                  'I only used the battery posts, not the alternator. Voltage was 12.2 V at idle. Engine still running, one standard 12v alternator.']){
 const a=fresh();turn(a,'Преди малко не палеше и само цъкаше. Вече запали с кабели, ама светлините пулсират на празен ход.');
 turn(a,line);assert.equal(a.values.PN,12.2,line);assert.ok(!a.hold);assert.equal(a.mode,'fixed');
}
for(const line of ['Нито една сонда не беше на алтернатора. На плюса и минуса на акумулатора мерих.',
 'I actually put the two probes directly across the battery posts, there was no B+ involved.', 'PN','button']){
 const a=fresh();turn(a,'Conventional 12 V. Engine running. Same conditions.');turn(a,'14.1 at B+');assert.equal(a.hold.value,14.1);
 if(line==='button')D.apply(a,'',D.plan(a).target,false,'refPN');else turn(a,line);
 assert.equal(a.values.PN,14.1,line);assert.ok(!a.hold);assert.equal(a.values.AP,undefined);
}
console.log('Battery post descriptions and correction of ambiguous reference OK');
