'use strict';
const $ = id => document.getElementById(id);
let lang = 'en', current, activeCase = 0, tests = [], red = '', running = false, busy = false, timer;
const i18n = {
  lab:['12 V lab   /   charging system','12 V стенд   /   зарядна система'],
  title:['Where did the volts go?','Къде се губи напрежението?'],
  how:['How it works','Как работи'], board:['Virtual multimeter','Виртуален мултицет'],
  load:['Running · under load','Двигател под товар'],agent:['Diagnostic agent','Диагностичен агент'],
  trace:['Test log','Измервания'],save:['↓ Report','↓ Отчет'],undo:['↶ Undo','↶ Назад'],poss:['Possible causes','Възможни причини'],
  warning:['Simulated readings only. Follow the manufacturer’s procedure on real equipment.','Симулация. При работа с реална машина следвай указанията на производителя.'],
  ok:['Back to the bench','Към стенда'], auto:['▶  Run agent','▶  Автоматично'],pause:['Ⅱ  Pause','Ⅱ  Пауза'],
  sample:['Local sample','Локален пример'], live:['GitHub connector · synced','GitHub · синхронизиран'],
  fallback:['Connector unavailable · sample','Липсва връзка · локален пример'], cached:['GitHub · cached data','GitHub · запазени данни'],
  case:['Case','Казус'], reset:['Restart case','Започни отначало'], read:['Measure','Измери'],
  manual:['Select any two points, red probe first.','Избери точка за червената, после за черната сонда.'],
  black:['Now choose a different point for the black probe.','Сега избери друга точка за черната сонда.'],
  next:['Next measurement','Следващо измерване'], found:['Fault isolated','Открит проблем'],good:['Within model range','В норма за модела'],
  verified:['Retest passed','Успешна проверка'], verify:['Simulate repair & retest','Симулирай ремонт и провери'],check:['Confirm reading','Потвърди показанието'],
  again:['Next case →','Следващ казус →'], simulation:['Model time','Време в модела'], remaining:['expected left','очаквано до извод'],
  after:['After repair','След ремонт'], confirm:['Control','Контрола'], record:['simulated jobs','примерни случая'], cancel:['Cancel probe','Отмени сондата'],
  error:['Check the local server and reload this page.','Провери сървъра и презареди страницата.'], unit:['s','сек'],
  limit:['Test limit reached. Undo a measurement or reset.','Лимит на измерванията. Върни стъпка или започни отначало.'],
  done:['The meter now shows the retest. Undo to try another test.','Мултицетът показва проверката. Върни стъпка за нов тест.'],
  intact:['No repair needed','Без ремонт'],buy:['Parts decision','Решение за части'], node:['Follow the amber rings or tap two points, red first.','Следвай оранжевите пръстени или избери две точки, първо червената.'],
  A:['Alternator B+','Изход B+'], C:['Alternator case','Корпус'], P:['Battery +','Акумулатор +'], N:['Battery −','Акумулатор −'], J:['Junction','Връзка'], E:['Chassis ground','Маса'],
  AP:['Positive path','Плюсова верига'], NC:['Ground path','Верига на масата'], PN:['Battery voltage','Акумулатор'], AC:['Alternator output','Изход на алтернатора'],
  JP:['Positive link','Плюсова връзка'], AJ:['Output cable','Изходен кабел'], NE:['Negative cable','Минусов кабел'], EC:['Ground strap','Маса към корпуса'],
  lead:['Output cable','Изходен кабел'],link:['Positive link','Плюсова връзка'],strap:['Ground strap','Маса на корпуса'],
  return:['Negative cable','Минусов кабел'],source:['Low output','Слаб изход'],okState:['Healthy','Изправна'],
  leadText:['The loss is between B+ and the junction. The alternator produces voltage that does not reach the battery.','Загубата е между B+ и връзката J. Алтернаторът произвежда напрежение, което не достига до акумулатора.'],
  linkText:['The voltage is lost after the junction, on the last section to battery positive.','Загубата е след J, в последния участък до плюса на акумулатора.'],
  strapText:['The return path loses voltage between the chassis and the alternator case.','По обратния път напрежението пада между шасито и корпуса на алтернатора.'],
  returnText:['The loss is on the cable between battery negative and chassis ground.','Загубата е по кабела между минуса на акумулатора и шасито.'],
  sourceText:['The model points to low generation. These readings cannot distinguish the drive, excitation, regulator or internal failure.','Моделът сочи слабо генериране. Данните не разграничават задвижване, възбуждане, регулатор или вътрешна повреда.'],
  okText:['The battery voltage matches the healthy case in this limited model. A control reading can confirm the simulation.','Напрежението на акумулатора съвпада с изправния случай в модела. Потвърди с контролно измерване.'],
  wait:['Hold off on an alternator purchase. Check this section first.','Отложи покупката на алтернатор. Провери първо този участък.'],
  more:['Keep the purchase on hold. More evidence is needed to choose a part.','Отложи покупката. За избор на част са нужни още данни.'],
  APwhy:['A low battery reading alone cannot condemn the alternator. Check how much voltage is lost on the positive path.','Само ниското напрежение на акумулатора не доказва повреден алтернатор. Измери загубата по плюсовата верига.'],
  NCwhy:['Measure the return path. A large drop would put the fault on the ground side.','Измери обратния път. Голям пад би насочил към проблем по масата.'],
  ACwhy:['Compare local generator voltage with the voltage reaching the battery.','Сравни напрежението на алтернатора с това при акумулатора.'],
  JPwhy:['Split the positive path at J. A small drop from J to P moves suspicion upstream, towards B+.','Раздели плюсовата верига при J. Малък пад от J до P насочва към участъка преди J, откъм B+.'],
  AJwhy:['Test the first cable from B+ to the junction to separate it from the rest of the circuit.','Провери първия кабел от B+ до връзката J, за да го отделиш от останалата верига.'],
  NEwhy:['Split the return path at E. Check the battery cable separately from the ground strap.','Раздели веригата при E. Провери минусовия кабел отделно от масата на корпуса.'],
  ECwhy:['Isolate the strap between ground and the alternator housing.','Отдели връзката между масата и корпуса на алтернатора.']
};
const labels = ['lead','link','strap','return','source','ok'];
const sections = {lead:'AJ',link:'JP',strap:'EC',return:'NE',source:'AC',ok:'PN'};
const coords = {P:[130,60],J:[370,60],A:[610,60],N:[130,336],E:[370,336],C:[610,336]};
const t = k => i18n[k][lang === 'bg' ? 1 : 0];
const local = (en,bg) => lang === 'bg' ? bg : en;
const pair = k => k.split('').join(' → ');
const nameOf = key => t(key === 'ok' ? 'okState' : key);
const fmt = n => (n/100).toFixed(2).replace('.',local('.',','));
const volt = v => fmt(v) + ' V';
const testName = p => i18n[p] ? t(p) : t(p[0]) + ' → ' + t(p[1]);
const seconds = n => n.toLocaleString(lang === 'bg' ? 'bg-BG' : 'en-US') + ' ' + t('unit');
const range = n => ['< 0.50 V','0.50 – <5 V','5 – <13 V','≥ 13 V'][n].replaceAll('.',local('.',','));
function el(tag,css,txt){
  const n = document.createElement(tag); n.className = css;
  if(txt !== undefined) n.textContent = txt;
  return n;
}
function svg(tag,attrs){
  const n = document.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));return n;
}
function wire(point,left){
  const [x,y] = coords[point], start = left ? 298 : 442;
  const edge = x<370 ? 235 : x>370 ? 505 : (left ? 236 : 504);
  const mid = start === 298 ? 293 : 447;
  const path = y>200 ? 'M'+start+' 273 C'+start+' 395 '+x+' 394 '+x+' '+y :
    'M'+start+' 273 C'+mid+' 347 '+edge+' 326 '+edge+' 256 S'+edge+' 92 '+edge+' 91 Q'+edge+' 60 '+x+' '+y;
  const g = $('leads');
  for(const [color,w] of [['#09121988',10],[left?'#fc5340':'#101619',7],[left?'#ff8b67':'#465257',1.8]])
    g.append(svg('path',{d:path,stroke:color,'stroke-width':w}));
  g.append(svg('circle',{cx:start,cy:272,r:6,fill:left?'#fa5037':'#060a0e'}));
}
function setupBoard(){
  $('tags').replaceChildren();$('points').replaceChildren();
  for(const [k,[x,y]] of Object.entries(coords)){
    const label=svg('text',{x:x===370&&y>300?x+51:x,y:y<200?25:382});
    label.textContent=t(k);$('tags').append(label);
    const button=el('button','node',k);button.id='n'+k;
    button.style.left=x/7.4+'%';button.style.top=y/3.96+'%';
    button.title=k+' · '+t(k);button.setAttribute('aria-label',button.title);
    button.onclick=()=>probe(k);$('points').append(button);
  }
}
function drawBench(d){
  const [contacts,val] = d.verified?d.after[0]:d.log.at(-1), active = red || contacts;
  $('leads').replaceChildren();if(!red)wire(active[1],false);wire(active[0],true);
  $('digits').textContent=red ? '––.––' : fmt(val);
  $('digits').setAttribute('font-size',$('digits').textContent.length>5?'38':'46');
  $('ports').textContent=red ? red+' → ?' : pair(contacts);
  $('hint').textContent=t(red?'black':d.verified?'done':d.next?'node':'manual');
  $('cancel').hidden=!red;
  Object.keys(coords).forEach(k=>{
    const ready=!red && d.next?.includes(k);
    const n=$('n'+k); n.className='node'+(ready?' ready':'')+
      (k===active[0]?' red':k===active[1]?' black':'');
    n.disabled=d.verified||running||busy;
  });
}
function populate(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(n => n.textContent = t(n.dataset.t));
  ['en','bg'].forEach(k => $(k).setAttribute('aria-pressed',String(lang===k)));
  for(const key of ['case','reset','learn','cancel','close']){
    $(key).title=key==='close'?t('ok'):key==='learn'?t('how'):t(key);
    $(key).setAttribute('aria-label',$(key).title);
  }
  $('case').replaceChildren();
  for(let i=0;i<6;i++)$('case').add(new Option(t('case')+' 0'+(i+1),i));
  $('case').value=activeCase;
  $('instructions').replaceChildren(...[
    local('A charging complaint arrives at the workshop. Can you isolate it before buying an alternator? Each case starts with battery voltage under load.','В сервиза пристига машина с оплакване за зареждането. Можеш ли да откриеш причината, преди да купиш алтернатор? Всеки казус започва с напрежение на акумулатора под товар.'),
    local('Run the agent, take one suggested measurement, or choose any two letters on the circuit. The first is red, the second is black. Reverse them to reverse the sign.','Пусни агента, измери предложената двойка или избери две букви. Първата е за червената сонда, втората за черната. Размени ги, за да обърнеш знака.'),
    local('The planner sees the readings, never the hidden case. It compares all remaining test sequences using fictional repair counts and test times. The orange rings mark its next choice.','Агентът вижда показанията. Скритата повреда е известна само на симулатора. По примерни честоти на повредите и времена за тестовете той търси най-краткия път средно. Оранжевите пръстени показват избора му.'),
    local('On a configured Sprite the GitHub connector reads fieldbook/repairs.json. Change those weights in the repository to change the plan. A local sample keeps the simulator usable offline.','При настроен Sprite връзката с GitHub чете fieldbook/repairs.json. Промяна на числата в хранилището може да промени плана. Офлайн има локални примерни данни.'),
    local('The bench assumes a single fault or a healthy system. Bands and test times belong only to this model. The repair button restores the simulated circuit.','Стендът допуска една повреда или изправна система. Границите и времената важат само за модела. Бутонът за ремонт възстановява симулираната верига.')
  ].map(str=>el('p','',str)));
  setupBoard();if(current)render();
}
function row(p,v,i,note){
  const r=el('div','reading'+(note?' after':''));
  r.append(el('i','',note?'✓':('0'+i).slice(-2)),el('b','',p[0]+'–'+p[1]),el('span','',(note?note+' · ':'')+testName(p)),el('strong','',volt(v)));
  return r;
}
// Sum measured potential differences only. Never infer a precise value from a band.
function evidence(path,log){
  const [start,end]=path,queue=[[start,[]]],seen=new Set([start]);
  while(queue.length){
    const [point,terms]=queue.shift();
    for(const [[a,b],n] of log){
      if(a!==point&&b!==point)continue;
      const next=a===point?b:a;
      if(seen.has(next))continue;
      const values=[...terms,a===point?n:-n];
      if(next===end){
        const sum=values.reduce((s,v)=>s+v,0);
        const parts=values.map((v,i)=> (v<0?(i?' − ':'−'):i?' + ':'')+fmt(Math.abs(v))).join('');
        return start+'−'+end+' = '+(values.length>1?parts+' = ':'')+volt(sum);
      }
      seen.add(next);queue.push([next,values]);
    }
  }
  return '';
}
function render(){
  const d=current, k=d.next, h=d.candidates[0], done=d.verified, num=d.candidates.length, atLimit=tests.length>=24;
  drawBench(d);
  $('auto').textContent=t(running?'pause':'auto');$('auto').disabled=done||(!running&&(busy||atLimit&&!!k));
  $('case').disabled=busy;$('reset').disabled=busy;$('undo').disabled=busy||(!tests.length&&!done&&!red);
  $('count').textContent=local('Case ','Казус ')+'0'+(activeCase+1);
  $('stage').textContent=t(done?'verified':k?'next':h==='ok'?'good':'found');
  $('target').textContent=k?t(k)+' · '+pair(k):done?volt(d.log[0][1])+' → '+volt(d.after[0][1]):nameOf(h)+' · '+pair(sections[h]);
  $('why').textContent=k?t(k+'why'):done?(h==='ok'?t('okText'):local('The simulated circuit is restored. The battery voltage now rises under load. See the four control readings in the log.','Виртуалната верига е възстановена. Напрежението на акумулатора вече се повишава под товар. Виж четирите контролни показания.')):t(h+'Text');
  const box=$('insight');box.replaceChildren();
  if(k){
    for(const o of d.outcomes){
      const b=el('div','branch');b.append(el('b','',range(o.band)),el('span','',local('→ '+o.count+(o.count===1?' cause':' causes'),'→ '+o.count+(o.count===1?' причина':' причини'))));
      box.append(b);
    }
  }else if(done){
    box.textContent=local('Positive drop ','Пад по плюса ')+volt(d.after[2][1])+local(' · Ground drop ',' · Пад по масата ')+volt(d.after[3][1]);
  }else{
    const proof=evidence(sections[h],d.log);
    if(proof)box.append(el('div','proof',proof));
    box.append(el('b','',t('buy')+' · '),document.createTextNode(t(h==='ok'?'intact':h==='source'?'more':'wait')));
  }
  $('step').textContent=done?t('again'):k?t('read')+' '+pair(k)+'   ·   '+seconds(d.costs[k]):t(h==='ok'?'check':'verify');
  $('step').classList.toggle('good',!k);
  $('step').disabled=busy||running||!!k&&atLimit;
  $('forecast').textContent=k&&atLimit?t('limit'):t('simulation')+' '+seconds(d.elapsed)+(k?' · '+seconds(d.seconds)+' '+t('remaining'):' · '+tests.length+local(tests.length===1?' extra test':' extra tests',tests.length===1?' нов тест':' нови теста'));
  $('log').replaceChildren(...d.log.map(([p,v],i)=>row(p,v,i+1)));
  if(done)$('log').append(...d.after.map(([p,v])=>row(p,v,0,t(h==='ok'?'confirm':'after'))));
  $('tally').textContent=num+' / 6';
  $('list').replaceChildren(...labels.map(code=>{
    const f=el('div','fault'+(!d.candidates.includes(code)?' out':num===1?' found':''));
    f.append(el('b','',sections[code]),el('span','',nameOf(code)));
    return f;
  }));
  $('source').textContent=t(d.book.source)+' · '+d.book.jobs+' '+t('record')+(d.book.revision?' · '+d.book.revision:'');
  $('source').className=d.book.source;
}
function stop(){running=false;clearTimeout(timer)}
async function update(nextTests,verify=false,nextCase=activeCase){
  if(busy)return;
  busy=true;red='';$('error').hidden=true;
  if(current)render();
  try{
    const response=await fetch('/api/trace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({case:nextCase,tests:nextTests,verify})});
    if(!response.ok)throw Error();
    const d=await response.json();current=d;activeCase=nextCase;tests=nextTests;$('case').value=activeCase;
    if(d.verified||tests.length>=24)stop();
  }catch{
    stop();$('error').textContent=t('error');$('error').hidden=false;
  }finally{busy=false;if(current)render()}
  if(running)timer=setTimeout(advance,current.next?2400:3300);
}
function advance(){
  if(!current||busy)return;
  if(current.verified){stop();update([],false,(activeCase+1)%6)}
  else if(current.next)update([...tests,current.next]);
  else update(tests,true);
}
function probe(k){
  if(!current||running||busy||current.verified)return;
  if(!red){red=k;render();return}
  if(red===k){red='';render();return}
  if(tests.length>=24){$('error').textContent=t('limit');$('error').hidden=false;red='';render();return}
  update([...tests,red+k]);
}
$('case').onchange=e=>{stop();update([],false,Number(e.target.value))};
$('auto').onclick=()=>{
  if(!current)return;
  if(running)stop();else{running=true;red='';timer=setTimeout(advance,850)}
  render();
};
$('step').onclick=advance;
$('undo').onclick=()=>{stop();if(!current)return;if(red){red='';render()}else update(current.verified?tests:tests.slice(0,-1))};
$('reset').onclick=()=>{stop();update([])};
$('cancel').onclick=()=>{red='';render()};
$('learn').onclick=()=>{stop();if(current)render();$('dialog').showModal()};
$('close').onclick=$('ok').onclick=()=>$('dialog').close();
$('en').onclick=$('bg').onclick=e=>{lang=e.target.id;populate()};
$('save').onclick=()=>{
  if(!current)return;
  const report=['One More Test · '+$('count').textContent,t('warning'),$('source').textContent,'',
    ...Array.from($('log').children,r=>[...r.children].map(c=>c.textContent).join('   ')),'',
    ...(current.verified?[t(current.candidates[0]+'Text'),evidence(sections[current.candidates[0]],current.log)]:[]),
    ...['stage','target','why','insight','forecast'].map(k=>$(k).innerText)];
  const a=el('a','');a.href=URL.createObjectURL(new Blob([report.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
  a.download='one-more-test-0'+(activeCase+1)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
populate();update([]);
