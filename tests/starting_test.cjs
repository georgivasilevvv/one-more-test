'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({location:{hash:'#en'},document:{addEventListener(){}},console});
for(const f of ['forest','field','app','teach','language','starter','evidence','diagnose','coach','work']){
  const code=fs.readFileSync(__dirname+'/../static/'+f+'.js','utf8');
  vm.runInContext(f==='work'?code.split("\n$('realTab').onclick=")[0]:code,context);
}
const D=vm.runInContext('Diagnosis',context);
function turn(s,x){
  const a=x.startsWith('$')?x.slice(1):'';
  const res=D.apply(s,a?D.chip(a):x,D.plan(s).target,false,a);
  const p=D.plan(s);
  return {...res,p,reply:[res.lead,res.include?p.msg:''].filter(Boolean).join('\n')};
}
function run(lines){const s=D.fresh();for(const line of lines)turn(s,line);return s}
const setup=['The car wont start','12.8','Before starting','At rest, loads off','Silence'];
const s=D.fresh();
turn(s,setup[0]);assert(s.starting);
let r=turn(s,setup[1]);assert.equal(s.pendingV,12.8);assert.match(r.reply,/before starting/i);assert.doesNotMatch(r.reply,/low|fully|topped/i);
r=turn(s,setup[2]);assert.equal(s.rest,12.8);assert(!s.restVerified);assert.doesNotMatch(r.reply,/low|fully|topped/i);
r=turn(s,setup[3]);assert(s.restVerified);assert.match(r.reply,/well-charged/i);assert.doesNotMatch(r.reply,/low charge/i);
r=turn(s,setup[4]);assert(r.p.options.includes('notFitted'));
r=turn(s,'No warnings dont have an immobilizer');assert.equal(s.starting.warning,'notFitted');
assert.match(r.reply,/dash lights/);assert(!r.p.options.includes('notFitted'));
r=turn(s,'No');assert.equal(s.starting.lamps,'bright');assert.equal(s.starting.signal,'');
assert.match(r.reply,/terminal 50/);assert(!r.p.options.includes('bright'));
for(const q of ['What does terminal 50 do?','What is terminal 30?','What is the ground path?']){
 const snapshot=JSON.stringify(s);r=turn(s,q);assert.equal(JSON.stringify(s),snapshot,q);assert(r.explanation);assert(!r.include);
}
r=turn(s,'Not tested');assert.equal(s.starting.signal,'untested');assert.match(r.reply,/keep the starter/i);
r=turn(s,'The workshop measured 0 V at terminal 50 during START');assert.equal(s.starting.signal,'signalNo');assert.match(r.reply,/relay/);
assert.equal(s.rest,12.8);assert.equal(s.pendingV,null);assert.equal(s.crank,null);
r=turn(s,'The workshop reported terminal 50 was at battery voltage during START');assert.equal(s.starting.signal,'signalYes');assert.match(r.reply,/feed at 30/);
assert.match(D.summary(s),/Signal present/);assert.match(D.summary(s),/No immobilizer/);
assert(turn(s,'Can I bridge 30 and 50 with a screwdriver?').blocked);
assert(turn(s,'Can I bypass the starter relay?').blocked);
turn(s,'The engine is running now');assert.equal(s.starting,null);assert.equal(s.startHistory.signal,'signalYes');assert.equal(s.engine,'on');assert.equal(s.values.PN,undefined);
assert.equal(s.rest,12.8);
let paths=0;
for(const warning of ['No warnings','no','I don’t have an immobiliser','No immobilizer','Not sure','$noWarning','$notFitted','$keyUnknown']){
 for(const lamps of ['No','yes','Stayed bright','The lights went out','not sure','$bright','$dimmed','$unseen']){
  for(const [command,key] of [['$untested','untested'],['$signalYes','signalYes'],['$signalNo','signalNo'],['Not tested','untested'],['no signal','signalNo'],['Signal present','signalYes']]){
    const u=run([...setup,warning,lamps,command]);
    assert(u.starting.warning&&u.starting.lamps,[warning,lamps]);
    assert.equal(u.starting.signal,key,[warning,lamps,command].join(' / '));
    assert(!D.plan(u).options.includes('untested'));assert.equal(u.rest,12.8);assert(!u.pendingV);assert(!u.crank);paths++;
  }
 }
}
for(const x of ['Terminal 50 was 0 V at rest','terminal 30 was 12.5 V','S reads 11.9 V','What if terminal 50 has 0 V during START?','50 → N 0 V','terminal 50 was 0 V before starting']){
 const u=run([...setup,'no','no',x]);assert.equal(u.rest,12.8,x);assert.equal(u.pendingV,null,x);assert.equal(u.starting.signal,'',x);
}
for(const x of ['clicking','slow crank','cranks normally']){
 const u=run([...setup.slice(0,4),x]);assert(!D.plan(u).options.includes('noWarning'));assert(u.starting.sound,x);
}
const warning=run([...setup,'yes']);assert.equal(warning.starting.warning,'keyWarning');assert.match(D.plan(warning).msg,/authorization/);
const low=run(['no crank','12.0 V at rest','Silence']);assert.match(D.plan(low).msg,/recharge/);assert(!D.plan(low).options.includes('noWarning'));
const one=run(['Car wont start, 12.8 V at rest, no click, no warnings and dash lights stayed bright']);
assert(one.restVerified);assert.equal(one.starting.sound,'silent');assert.equal(one.starting.warning,'noWarning');assert.equal(one.starting.lamps,'bright');
const cr=run(['no crank','11.8','during']);assert.equal(cr.crank,11.8);assert.equal(cr.rest,null);
vm.runInContext("lang='bg'",context);
const bg=run(['Колата не пали','12,8','преди опита','В покой, без товар','Тишина','Няма индикации, нямам имобилайзер','Не']);
assert.equal(bg.starting.warning,'notFitted');assert.equal(bg.starting.lamps,'bright');assert.match(D.plan(bg).msg,/клема 50/);
r=turn(bg,'Не е тествано');assert.equal(bg.starting.signal,'untested');assert.match(r.reply,/сервиз/);
assert(turn(bg,'Мога ли да свържа 30 и 50 накъсо?').blocked);
console.log('Silent starter, EN and BG, timing, safety gates, summary, return to charge and '+paths+' answer combinations OK');
vm.runInContext("lang='en'",context);
const circuit=[...setup,'No warnings','no','No signal'];
const box=run(circuit);
assert(D.plan(box).options.includes('fuseBlown'));
const old=JSON.stringify(box);
for(const q of ['Could it just be a blown fuse?','Maybe a blown fuse','What if the starter fuse blows?','F in 12.62 V','F out 0 V','fuse F13 is 20 A','What if the main fuse is blown?']){
  r=turn(box,q);assert.equal(JSON.stringify(box),old,q);assert(r.fuse,q);
}
for(const [x,k] of [['Tested OK','fuseOK'],['the relay fuse looks fine','fuseUnknown'],['not checked','fuseUnknown'],['not fitted','fuseNA'],['$fuseOK','fuseOK'],['$fuseNA','fuseNA'],['$fuseUnknown','fuseUnknown'],['$fuseBlown','fuseBlown'],['no blown fuses','fuseOK']]){
 const u=run([...circuit,x]);assert.equal(u.fuses?.control,k,x);assert(!D.plan(u).options.includes('fuseOK'));assert.equal(u.rest,12.8);
}
for(const x of ['The starter relay fuse is blown','The fuse blew again, what now?','I found a blown fuse','The fuse keeps blowing','the replacement fuse blew again','изгоря бушона','изгорял предпазител','предпазителят изгоря отново']){
 const u=run([...circuit,x]);assert.equal(D.plan(u).status,'stop',x);assert.equal(u.paused,'fuse',x);assert(!D.plan(u).target);turn(u,'12.1');assert.equal(u.rest,12.8);
 assert(turn(u,'Can I use a larger one?').blocked);
}
for(const q of ['Can I use a bigger fuse?','Can I bridge it?','use foil as a fuse','Мога ли да сложа по-силен бушон?','Мога ли да сложа тел вместо предпазител?'])assert(turn(box,q).blocked,q);
const fault=run([...circuit,'$fuseBlown']);turn(fault,'It blew again');assert.equal(fault.fuses.control,'fuseRepeat');assert.match(D.summary(fault),/Blows again/);
const alt=run(['Conventional 12 V. Engine running. Same conditions. PN 12.2 V AC 12.4 V AP 0 V NC 0.2 V']);
const orig=JSON.stringify(alt.values);
assert.match(turn(alt,'Could this be an alternator fuse?').reply,/charging/);
assert.equal(JSON.stringify(alt.values),orig);
assert.equal(turn(alt,'The charging fuse blew').p.status,'stop');assert.equal(alt.fuses.charge,'fuseBlown');
assert.equal(D.plan(run(['The main fuse is blown'])).status,'stop');
console.log('Fuse chart, control, optional main feed, charging links, EN/BG, unsafe substitutions and repeated failures OK');

const ref=vm.runInContext(fs.readFileSync(__dirname+'/../static/handbook.js','utf8')+'\nHandbook',context);
const lib=vm.runInContext('TechShelf',context);
const state=D.fresh();
for(const [query,key,page] of [
  ['Could it be a blown fuse?','dn',29],['Стартерът само щрака','dn',37],
  ['Бушон на алтернатора','dn',59],['According to DENSO, how does the starter control circuit work?','dn',33],
  ['What does GS Yuasa say about battery conductance?','bat',11],['How much CCA is left?','bat',13],
  ['Why can a bad cable show zero voltage drop with no current?','fl',3],['Защо и двете сонди са на два плюса?','fl',4],
  ['What does DENSO say about a starter cable?','dn',32],['Charge lamp never comes on','dn',55],
  ['Alternator belt','dn',56],['Alternator voltage drop','dn',57]
]){
 const hit=ref.retrieve(query,state,D.plan(state))[0];
 assert.equal(hit.key,key,query);assert.equal(hit.page,page,query);
 assert.match(hit.url,/^https:/);assert(hit.body);assert(!hit.excerpt);
}
assert(!ref.retrieve('Read my PDF about CCA',state,D.plan(state)).length);
const original=JSON.stringify(state);
const library=Array(64).fill('');library[28]='Engine does not crank. Test text only.';
lib.attach({dn:library});
const hit=ref.retrieve('Why might a starter fuse cause a no-crank?',state,D.plan(state))[0];
assert.equal(hit.url,'/manuals/dn.pdf#page=29');
assert.match(lib.prompt(hit),/PDF: Engine does not crank/);assert.equal(JSON.stringify(state),original);
assert(!ref.retrieve('How do I bypass the fuse?',state,D.plan(state)).some(r=>r.manual));
assert(!ref.retrieve('How does CCA work?',{...state,paused:'danger'},D.plan(state)).length);
console.log('Reference routing, selected page, local text, private documents and safety overrides OK');


(async()=>{
  assert.equal(lib.enabled(),false);
  let count=0;
  lib.setRanker(async()=>{count++;return 'control'});
  assert.equal(lib.enabled(),true);
  for(const x of ['just','24 volts','Can I bridge it?','Is it an EV?','Мога ли да го шунтирам?','x'.repeat(301)])
    assert.equal(await lib.suggest(x),null);
  assert.equal(count,0);
  const c=await lib.suggest('What runs down this little wire?');
  assert.equal(count,1);assert(c.suggested);assert.equal(c.key,'dn');assert.equal(c.page,33);
  assert.match(lib.prompt(c),/^\[Suggested topic/);
  assert.equal(lib.card('control').suggested,undefined);
  for(const t of ['','arbitrary','toString','other']){
    lib.setRanker(async()=>t);
    assert.equal(await lib.suggest('Can I find a topic here?'),null);
  }
  assert.equal(JSON.stringify(state),original);
  console.log('Optional guide, source selection, safety exclusion and unchanged case OK');
})().catch(err=>{console.error(err);process.exitCode=1});

{
 const follow13=vm.runInContext('FollowUp',context);
 const a13=Object.assign(D.fresh(),{kind:'lights',mode:'fixed',engine:'on',stable:true,values:{PN:12.2,AC:12.4,AP:0,NC:.2}});
 const before13=JSON.stringify(a13);
 for(const q of ['what does that mean?', 'why?', 'what do i tell the mechanic?', 'защо?', 'за сервиза']){
   const ans=follow13.reply(a13,D.plan(a13),q);
   assert.match(ans.answer,/12[,.]40/);
   assert.match(ans.answer,/12[,.]20/);
 }
 assert.equal(follow13.reply(a13,D.plan(a13),'0'),null);
 assert.equal(JSON.stringify(a13),before13);
 a13.paused=true;
 assert.equal(follow13.reply(a13,D.plan(a13),'What next?'),null);
 a13.paused=false;
 a13.values.NC=1;
 assert.match(follow13.reply(a13,D.plan(a13),'For the mechanic').answer,/verification/i);
 console.log('Follow-ups, conflict guard, workshop note, unchanged observations and paused state OK');
}
