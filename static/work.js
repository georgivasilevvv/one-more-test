'use strict';
let chatting=true,real=false, selected='PN', pending='', moving='', milli=false, drag=null, fieldExample=false, assessment=null, fieldRev=false, message='';
const reverse=k=>k[1]+k[0], safePair=k=>Field.keys.includes(k)?k:Field.keys.includes(reverse(k))?reverse(k):'';
const V=x=>(Number.isFinite(x)?x.toFixed(3).replace(/(\.\d\d)0$/,'$1').replace('.',local('.',','))+' V':'—');
const text=(id,value)=>$(id).textContent=value;
const each=(ids,fn)=>ids.split(' ').forEach(k=>fn($(k),k));
const pointsGuide={P:[43,91,'BATT +','АКУМ. +'],N:[180,87,'BATT −','АКУМ. −'],A:[558,74,'B+ OUT','B+ ИЗХОД'],C:[610,299,'HOUSING','КОРПУС'],E:[485,384,'CHASSIS','ШАСИ'],J:[427,22,'JOINT','ВРЪЗКА']};
const lines={AJ:'M610 108V62Q610 43 591 43H370',JP:'M370 43H102Q83 43 83 62V133',NE:'M177 133H210Q230 133 230 153V331Q230 353 252 353H370',EC:'M370 353H665Q685 353 685 333V242'};
function setupBoard(){
  $('tags').replaceChildren();$('points').replaceChildren();
  for(const [key,[x,y]] of Object.entries(coords)){
    const [tx,ty,en,bg]=pointsGuide[key], label=svg('text',{x:tx,y:ty});
    label.textContent=local(en,bg);$('tags').append(label);
    const b=el('button','node',key);b.id='n'+key;
    b.style.left=x/7.4+'%';b.style.top=y/3.96+'%';
    b.title=key+' · '+t(key);b.setAttribute('aria-label',b.title);
    b.onpointerdown=e=>{
      const c=shownPair().indexOf(key);
      if(c>=0)beginDrag(e,c);
    };
    b.onclick=e=>{if(!suppress(e))choose(key)};
    $('points').append(b);
  }
}
function beginDrag(e,index){
  if(e.button!==0||!chatting&&(busy||running||(!real&&current?.verified)))return;
  const r=$('diagram').getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,r,index,active:false,dest:null};
  e.currentTarget.setPointerCapture(e.pointerId);
}
let lastDrag=-1000;
function suppress(e){return e.detail>0&&performance.now()-lastDrag<300}
document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
  drag.active=true;
  const {r,index}=drag;
  const x=(e.clientX-r.left)*740/r.width,y=(e.clientY-r.top)*396/r.height;
  let min=Math.max(36,25*740/r.width);drag.dest=null;
  Object.entries(coords).forEach(([k,[u,v]])=>{
    const distance=Math.hypot(u-x,v-y);
    if(distance<min){min=distance;drag.dest=k}
  });
  for(const k in coords)$('n'+k).classList.toggle('over',drag.dest===k);
  $('leads').replaceChildren();wire(coords[shownPair()[1-index]],1-index);wire(drag.dest?coords[drag.dest]:[x,y],index);
  text('digits','––.––');text('hint',drag.dest?t(drag.dest):t(index?'chooseBlack':'chooseRed'));
});
function drop(e){
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;
  if(!d.active)return;
  lastDrag=performance.now();
  if(d.dest&&e.type==='pointerup')moveProbe(d.index,d.dest);
  else drawBench();
}
document.addEventListener('pointerup',drop);document.addEventListener('pointercancel',drop);
function wire(point,index){
  if(!point)return;
  const [x,y]=point;
  const start=index?442:298,side=x<370?1:-1, edge=side===1?(index?245:225):(index?510:495);
  let d='M'+start+' 272 ';
  if(y>305)d+='C'+start+' 333 '+x+' 314 '+x+' '+y;
  else if(x===370&&y<80)d+='C'+start+' 342 '+edge+' 326 '+edge+' 252 L'+edge+' 94 Q'+edge+' 20 370 43';
  else{
    const cross=(x<370&&index===1)||(x>=370&&index===0);
    const low=cross?368:342;
    d+='C'+start+' '+low+' '+edge+' '+low+' '+edge+' 266 Q'+edge+' '+(y+32)+' '+x+' '+y;
  }
  for(const [color,width] of [['#09121988',10],[index?'#0c1419':'#fb4835',7],[index?'#495b60':'#ff9677',1.8]])
    $('leads').append(svg('path',{d,stroke:color,'stroke-width':width}));
  $('leads').append(svg('circle',{cx:start,cy:272,r:6,fill:index?'#060a0e':'#fa5037'}));
}
function shownPair(){
  if(chatting&&Chat.inPractice())return Chat.labPair();
  if(chatting&&Chat.placing())return Chat.placing().leads;
  if(real)return fieldRev?reverse(selected):selected;
  return current?.verified?'PN':current?.log.at(-1)[0]||'PN';
}
function displayVal(){
  if(chatting)return Chat.reading();
  if(real){
    const value=Field.parse($('v'+selected).value);
    return Number.isFinite(value)?(fieldRev?-value:value):null;
  }
  return !current?null:(current.verified?current.after[0][1]:current.log.at(-1)[1])/100;
}
function drawBench(){
  if(chatting&&Chat.inPractice())return Chat.drawLab();
  const p=shownPair(), k=real?selected:current?.next;
  const val=displayVal();
  const linked=pending?[pending]:[p[0],p[1]];
  $('highlight').replaceChildren();
  const key=safePair(p);
  for(const path of (key==='AP'?['AJ','JP']:key==='NC'?['NE','EC']:[key])){
    if(lines[path]&&!pending)$('highlight').append(svg('path',{d:lines[path]}));
  }
  $('leads').replaceChildren();if(!pending)wire(coords[p[1]],1);wire(coords[linked[0]],0);
  const number=val===null||pending?'––.––':milli?String(Math.round(val*1000)):V(val).split(' ')[0];
  text('digits',number);$('digits').setAttribute('font-size',String(Math.min(45,227/number.length)));
  $('selector').setAttribute('transform','rotate('+(milli?32:-32)+' 370 241)');
  text('unit',milli?'mV':'V');text('units',milli?'mV → V':'V → mV');
  for(const k2 in coords){
    const n=$('n'+k2);
    n.className='node'+(k?.includes(k2)&&!pending?' ready':'')+
      (k2===linked[0]?' red':k2===linked[1]?' black':'');
    if(chatting&&Chat.placing()){
      const goal=Chat.placing().goal;
      n.className='node'+(goal[0]===k2?' goalRed':goal[1]===k2?' goalBlack':'')+
        (k2===linked[0]?' red':k2===linked[1]?' black':'')+(p===goal&&goal.includes(k2)?' connected':'');
    }
    n.disabled=!real&&(!!current?.verified||running||busy);
  }
  for(const [i,id] of ['redbtn','blackbtn'].entries()){
    text(id,(i?t('blackProbe'):t('red'))+' · '+(linked[i]==='-'?'?':linked[i]||'?'));
    $(id).classList.toggle('active',moving===String(i));
  }
  text('hint',message||(pending?t('chooseBlack'):moving?t(moving==='1'?'chooseBlack':'chooseRed'):chatting?Chat.hint():real?t('fieldHint'):current?.verified?t('done'):t('move')));
  $('cancel').hidden=!pending&&!moving&&!message;
  each('redbtn blackbtn redjack blackjack swap',n=>n.disabled=!real&&(running||busy||!!current?.verified));
}
function moveProbe(i,k){
  const p=shownPair();pending=moving=message='';
  if(k===p[1-i]){message=t('same');drawBench();return}
  if(k===p[i]){drawBench();return}
  take(i===0?k+p[1]:p[0]+k);
}
function choose(k){
  if(chatting&&(Chat.inPractice()||Chat.placing()))return Chat.touch(k);
  if(!real&&(!current||busy||running||current.verified))return;
  message='';
  if(moving){moveProbe(Number(moving),k);return}
  if(!pending){pending=k;drawBench();return}
  if(k===pending){pending='';drawBench();return}
  take(pending+k);
}
function take(p){
  pending=moving=message='';
  if(chatting){Chat.select(p,true);return;}
  if(real){
    const key=safePair(p);
    if(!key){message=local('Use a pair from the voltage form below.','Избери двойка от полетата под схемата.');drawBench();return}
    selected=key;fieldRev=p!==key;if(!['PN','AC','AP','NC'].includes(key))$('more').open=true;
    if(fieldRev)message=local('Reversed display. The input field always uses '+key+'.','Обърнат дисплей. Полето за въвеждане винаги е в посока '+key+'.');
    renderReal();return;
  }
  if(!current||current.verified||busy||running)return;
  if(tests.length>=24){message=t('limit');drawBench();return}
  update([...tests,p]);
}
function contacts(k){
  $('contacts').replaceChildren();
  if(!k)return;
  [0,1].forEach(i=>{
    const c=el('div','contact');
    c.append(el('b','',k[i]),el('span','',t(i?'blackProbe':'red')+' · '+t(k[i])));
    $('contacts').append(c);
  });
}
function lesson(p,value){
  const path=safePair(p);
  text('lastV',pair(p)+(value===null?'':' · '+V(value)));
  text('explain',path?t(path+'lesson'):local('The meter reads the difference between '+t(p[0])+' and '+t(p[1])+'. This spans more than one component. Split the path to locate a loss.', 'Уредът мери разликата между „'+t(p[0])+'“ и „'+t(p[1])+'“. Тук има повече от един елемент. Раздели пътя, за да локализираш загубата.'));
  const explain=local('Red − black','Червена − черна')+'  ·  U('+p[0]+') − U('+p[1]+')'+(value===null?'':' = '+V(value));
  text('meterMath',explain);
  if(path&&p!==path)$('explain').append(el('p','',local('The connection is reversed here. The magnitude stays the same and the sign changes.','Тук сондите са обърнати спрямо описанието. Големината остава същата, знакът се сменя.')));
}
function loadLab(){
  const a=Number($('ampRange').value);text('amps',a+' A');
  const track=$('track');track.replaceChildren();
  for(const [r,color] of [[.002,'#177e67'],[.05,'#e58c13']]){
    const line=el('div','resistance');
    const bar=el('span','');const inside=el('i','');inside.style.background=color;
    inside.style.width=a*r/3*100+'%';bar.append(inside);
    line.append(el('b','',Math.round(r*1000)+' mΩ'),bar,el('strong','',V(a*r)));track.append(line);
  }
  text('ohm',local('Separate example · U = I × R. With no current, both cables read 0 V. Drag the slider to reveal the resistance.','Отделен пример · U = I × R. Без ток и двата кабела показват пад 0 V. Премести плъзгача, за да видиш ефекта на съпротивлението.'));
}

// The one-click demonstration uses the same planner, connector and virtual meter as a manual run.
let storytelling=false;
function storyIntro(first,practice,waiting){
  const area=$('demoChoices');
  area.hidden=!!practice;
  if(practice)return;
  area.classList.toggle('compact',!first);
  area.setAttribute('aria-label',local('Interactive demos','Интерактивни примери'));
  text('dStarterType',local('Starter demo','Демо на стартера'));
  text('dStarterTitle',local('Which car blew a fuse?', 'Коя кола е с изгорял бушон?'));
  text('dStarterLabel',local('Compare 3 cars','Сравни 3 коли'));
  text('dChargeType',local('Charging demo','Демо на зареждането'));
  text('dChargeTitle',local('Dim lights. Bad alternator?', 'Слаби фарове. Алтернаторът ли е?'));
  text('dChargeLabel',local('Watch the case','Виж примера'));
  $('openStarter').onclick=StarterBoard.openLab;
  $('openCharge').disabled=!!waiting;
  $('openCharge').onclick=()=>startStory(0);
}
function startStory(which=0){
  if(busy)return;
  stop();storytelling=true;
  activeCase=which;
  setMode(false,true);
  running=true;
  update([],false,which);
}
function storyFrame(d){
  if(!storytelling||real||chatting)return;
  const L=local,n=d.candidates.length,h=d.candidates[0],done=d.verified;
  const last=d.log.at(-1),v=volt(d.log[0][1]),cause=h==='lead'?L('The loss is in the cable between the alternator and the joint.','Загубата е в кабела между алтернатора и връзката.'):h==='source'?L('The alternator end is low too. The drive and control system still matter.','Напрежението е ниско и на изхода. Остават за проверка задвижването и управлението.'):nameOf(h);
  const title=done?h==='lead'?L('A cable fix restored the voltage. The alternator stayed.','След ремонта на кабела напрежението се възстанови. Алтернаторът остана.'):L('Same symptom. This time the supply was low.','Същият симптом. Този път напрежението беше ниско още при източника.'):
    n===1?cause:d.log.length===1?L('The engine is running. The lights are dim.','Двигателят работи. Фаровете са слаби.'):
      L('The meter has narrowed the search.','Измерването стесни кръга от причини.');
  const source=d.book.source==='live'?L('GitHub connector · synced','GitHub · синхронизиран'):t(d.book.source);
  let body=done?L('After the simulated repair, the battery went from ','След симулирания ремонт на акумулатора измерваме ')+v+' → '+volt(d.after[0][1])+'. '+
    (h==='lead'?L('Try the same first reading with a different fault.','Сравни със същото начално показание при друга повреда.'):L('This simulation isolates low output. It cannot identify an internal part.','Примерът показва слаб изход, без да посочва конкретен вътрешен дефект.')):
    n===1?L('One possibility fits this simulation. The agent will retest after a simulated repair.','Остана една причина в модела. Следва проверка след симулиран ремонт.'):
    d.log.length===1?L('The battery reads ','Акумулаторът показва ')+v+L('. That alone cannot tell us whether the loss is in a wire or at the source.','. Само това число не показва дали проблемът е в кабел или в източника.'):
    L('The last reading was ','Последното измерване е ')+volt(last[1])+L('. The next test separates the remaining possibilities.','. Следващата проверка разделя оставащите възможности.');
  if(!done&&n===2&&last[0]==='AP'&&last[1]>50)body=L('The positive cable loses ','По плюсовия кабел се губят ')+volt(last[1])+L('. Which half of the cable is responsible?','. В коя половина е проблемът?');
  $('story').hidden=false;$('story').className=done?'resultCase':'runningCase';
  text('storyTag',L('Simulation','Симулация')+'   /   '+source+' · '+d.book.jobs+L(' sample jobs',' примерни случая'));
  text('storyTitle',title);text('storyText',body);
  const trail=$('storyTrail');trail.replaceChildren();
  const add=(a,b)=>{const chip=el('div','');chip.append(el('span','',a),el('b','',b));trail.append(chip)};
  add(L('Battery','Акумулатор'),v);
  if(done)add(L('After repair','След ремонт'),volt(d.after[0][1]));
  else add(L('Possibilities','Причини'),String(n)+' / 6');
  $('storyOther').hidden=!done;
  text('storyOther',activeCase===0?L('Compare another fault','Сравни с друга повреда'):L('See the cable case','Случай с кабел'));
  $('storyOther').onclick=()=>startStory(activeCase===0?2:0);
  text('storyPlay',L('Back to chat','Към чата'));
  $('storyPlay').onclick=()=>$('chatTab').click();
}
function render(){
  if(chatting){Chat.draw();return;}
  if(real){renderReal();return}
  const d=current, k=d.next, h=d.candidates[0], done=d.verified, num=d.candidates.length, atLimit=tests.length>=24;
  storyFrame(d);
  drawBench();contacts(k);lesson(shownPair(),displayVal());
  $('decision').classList.remove('warn');
  if(!done){
    const value=displayVal(), path=safePair(shownPair());
    const meaning=path==='PN'?(value<0?local('Reverse polarity. The sign follows the leads.','Знакът следва сондите. Тук са разменени.'):h==='ok'?t('okText'):local('Low in this case. Compare the output and cable losses before choosing parts.','Ниско за този казус. Сравни изхода и падовете, преди да избираш части.')):
      path==='AC'?(Math.abs(value)<13?local('Local output is low in this case.','Изходното напрежение е ниско за този казус.'):local('Local generation is present. Compare with battery voltage.','Има изходно напрежение. Сравни го с това на акумулатора.')):
      path?(Math.abs(value)>=0.5?local('Large drop in this simulated section.','Голям пад в този симулиран участък.'):local('Small drop in this simulated section.','Малък пад в този симулиран участък.')):'';
    if(meaning)$('explain').append(el('p','meaning',meaning));
  }
  $('source').hidden=false;
  $('auto').textContent=t(running?'pause':'auto');$('auto').disabled=done||(!running&&(busy||atLimit&&!!k));
  $('case').disabled=busy;$('reset').disabled=busy;$('undo').disabled=busy||(!tests.length&&!done&&!pending);
  $('count').textContent=local('Case ','Казус ')+'0'+(activeCase+1);
  $('stage').textContent=t(done?'verified':k?'next':h==='ok'?'good':'found');
  $('target').textContent=k?t(k)+' · '+pair(k):done?volt(d.log[0][1])+' → '+volt(d.after[0][1]):nameOf(h)+' · '+pair(sections[h]);
  $('why').textContent=k?t(k+'why'):done?(h==='ok'?t('okText'):local('The simulated circuit is restored. The battery voltage now rises under load. See the four control readings in the log.','Виртуалната верига е възстановена. Напрежението на акумулатора вече се повишава под товар. Виж четирите контролни показания.')):t(h+'Text');
  const box=$('insight');box.replaceChildren();
  if(k){
    box.append(el('div','pred',t('whyBand')));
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
  $('plan')?.remove();
  if(d.ranking?.length){
    const plan=el('details','plan');plan.id='plan';
    plan.append(el('summary','',local('Why this test first? Compare plans','Защо точно този тест? Сравни плановете')));
    plan.append(el('p','',local('Test time → expected time to isolate the fault. Each alternative includes its follow-up tests, weighted by the fieldbook.','Време за тест → очаквано време до извод. Всеки вариант включва и следващите тестове, претеглени по примерните случаи.')));
    d.ranking.forEach(row=>{
      const line=el('div','branch');line.append(el('b','',pair(row.pair)),el('span','',seconds(row.start)+' → '+seconds(row.total)));
      plan.append(line);
    });
    plan.append(el('p','',t(d.book.source)+' · '+d.book.jobs+' '+t('record')));
    $('possibilities').append(plan);
  }
  $('source').textContent=t(d.book.source)+' · '+d.book.jobs+' '+t('record')+(d.book.revision?' · '+d.book.revision:'');
  $('source').className=d.book.source;
}
function stop(){running=false;clearTimeout(timer)}
async function update(nextTests,verify=false,nextCase=activeCase){
  if(busy)return;
  busy=true;pending=moving=message='';$('error').hidden=true;
  if(current)render();
  try{
    const response=await fetch('/api/trace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({case:nextCase,tests:nextTests,verify})});
    if(!response.ok)throw Error();
    const d=await response.json();current=d;activeCase=nextCase;tests=nextTests;$('case').value=activeCase;
    if(d.verified||tests.length>=24)stop();
  }catch{
    stop();$('error').textContent=t('error');$('error').hidden=false;
  }finally{busy=false;if(current)render()}
  if(running)timer=setTimeout(advance,storytelling?4200:current.next?3350:4400);
}
function advance(){
  if(!current||busy)return;
  if(current.verified){stop();storytelling=false;$('story').hidden=true;update([],false,(activeCase+1)%6)}
  else if(current.next)update([...tests,current.next]);
  else update(tests,true);
}
function createForm(){
  for(const [i,k] of Field.keys.entries()){
    const lab=el('label','valuebox'),input=el('input','');
    lab.htmlFor=input.id='v'+k;input.type='text';input.inputMode='decimal';input.autocomplete='off';input.maxLength=14;input.placeholder='—';
    lab.append(el('b','',k[0]+'−'+k[1]),el('span',''),input,el('small','','V'));
    $(i<4?'readings':'segments').append(lab);
    input.onfocus=()=>{selected=k;pending=moving=message='';fieldRev=false;renderReal()};
    input.oninput=()=>{selected=k;fieldRev=false;renderReal()};
  }
  for(const id of ['system','stable','limit'])$(id).oninput=()=>renderReal();
}
function loadExample(which){
  const values=which===1?['12.05','14.25','2.10','0.10','','0.05']:which===2?['12.05','14.25','0.10','0.10']:[];
  Field.keys.forEach((k,i)=>$('v'+k).value=(values[i]||'').replace('.',local('.',',')));
  fieldExample=!!which;pending=moving=message='';fieldRev=false;
  $('system').value=which?'fixed':'unknown';$('stable').checked=!!which;$('limit').value=local('0.20','0,20');
  $('more').open=which===1;selected=which?'AP':'PN';renderReal();
}
function realCopy(r){
  const b=local;
  switch(r.state){
    case 'empty':return [t('enter')+' P → N',b('Start with battery voltage under load. Then compare it with B+ to the alternator housing. You can try either example first.','Започни с напрежението на акумулатора под товар. После го сравни с B+ спрямо корпуса. Можеш първо да заредиш пример.')];
    case 'invalid':return [b('Check the number','Провери числото'),b('Use a decimal number in volts or add mV. Do not mix units.','Въведи десетично число във волтове или добави mV. Провери мерните единици.')];
    case 'limit':return [b('Check the limit','Провери границата'),b('Enter the applicable per-side limit in volts, above 0 and up to 2 V.','Въведи приложимата граница за едната страна във волтове, над 0 и до 2 V.')];
    case 'unstable':return [b('Were conditions comparable?','Еднакви ли са условията?'),b('The readings must come from the same stable electrical load and speed. Leave the box unchecked if you cannot confirm that.','Товарът и оборотите трябва да са еднакви и стабилни. Ако това не е сигурно, остави полето без отметка.')];
    case 'other':return [b('Outside this model','Извън обхвата'),b('This single-alternator circuit cannot represent dual alternators, hybrid vehicles or 24 V systems. Use the actual machine schematic.','Схемата с един алтернатор не описва системи с два алтернатора, хибриди и 24 V. Използвай схемата на конкретната машина.')];
    case 'smart':return [b('Check the charging strategy','Уточни управлението'),b('Confirm the system type. A smart regulator may deliberately lower output. Compare the commanded voltage and actual output with the service specification. The model stays off.','Провери типа на системата. Управляем регулатор може умишлено да понижава напрежението. Сравни зададеното с действителното по заводската процедура. Моделът остава изключен.')];
    case 'range':case 'outside':return [b('Outside the trained range','Извън работния диапазон'),b('Verify polarity, units and system type against the manual. Do not continue the test with abnormal voltage.','Провери поляритет, единици и типа на системата по ръководството. При необичайно напрежение прекрати теста.')];
    case 'conflict':return [b('These readings disagree','Данните си противоречат'),b('The voltage balance misses by ','Разминаването в баланса е ')+V(Math.abs(r.residual))+b('. Check the pair labels, polarity and whether load or speed changed. These numbers cannot isolate a part.','. Провери двойките, поляритета и дали товарът или оборотите са се променили. Тези числа не могат да локализират дефект.')];
    case 'reverse':return [b('Check direction','Провери посоката'),b('This drop has a negative sign. Confirm probe order and current direction. Keep the sign as measured.','Този пад има отрицателен знак. Провери реда на сондите и посоката на тока. Запази измерения знак.')];
    case 'segment':return [b('Section exceeds total','Участъкът надхвърля общия пад'),b('Verify that these points lie on the same series path and that the load was unchanged.','Увери се, че точките са от една последователна верига и товарът не се е променял.')];
    case 'partial':return [t('enter')+' '+pair(r.next),t(r.next+'lesson')];
    case 'mixed':case 'uncertain':return [b('What the readings show','Какво показват данните'),Evidence.readout(r)];
    default:return [t(r.expected+'ML'),t(r.expected+'Note')];
  }
}
function renderReal(){
  if(!real)return;
  const raw={};for(const k of Field.keys)raw[k]=$('v'+k).value;
  const r=assessment=Field.analyze(raw,$('system').value,$('stable').checked,$('limit').value);
  const keys=Field.keys.slice(0,4),rated=r.state==='ranked',warn=!['empty','ranked','partial'].includes(r.state);
  const [title,why]=realCopy(r);
  drawBench();lesson(shownPair(),displayVal());contacts(r.next);
  if(r.next)$('contacts').prepend(el('div','declared',t('next')+' · '+pair(r.next)));
  $('decision').classList.toggle('warn',warn);
  text('stage',Evidence.limited(r)?local('Readings assessed · cause open','Оценени данни · причината е неясна'):rated?local('Model hypothesis · verify','Хипотеза на модела · провери'):warn?local('Diagnosis paused','Диагнозата е спряна'):t('next'));
  text('target',title);text('why',why);
  text('count',keys.filter(k=>Number.isFinite(r.v[k])).length+' / 4');
  text('realSource',t(fieldExample?'fieldEx':'fieldOwn'));
  text('benchstate',fieldExample?t('fieldEx'):t('display'));
  $('source').hidden=true;
  const box=$('insight');box.replaceChildren();
  if(r.state==='conflict'){
    const [main,...parts]=r.badLoop;
    box.append(el('b','proof',main+' = '+V(r.v[main])+'   ≠   '+parts.join(' + ')+' = '+V(r.v[main]-r.residual)));
  }else if(Number.isFinite(r.gap)&&r.stable&&r.mode==='fixed'){
    box.append(el('div','proof','AC − PN = '+V(r.gap)));
    if(rated&&r.next){
      const estimate=r.math.find(m=>m.key===r.next);
      box.append(el('span','',estimate?local('Calculated drop to verify · ','Изчислен пад за проверка · ')+r.next+' ≈ '+V(estimate.estimate):t(r.next+'why')));
    }
    else if(Evidence.limited(r))box.append(el('span','',Evidence.prep()+' '+Evidence.test()));
    else if(rated)box.append(el('span','',local('Compare both drops with ','Сравни двата пада с ')+V(r.limit)+local(' per side.',' на страна.')));
    else if(!warn)box.append(el('span','',local('How much is lost on each side?','Как се разпределя тази разлика?')));
  }else box.append(el('span','',local('Real readings stay in this tab. The model needs four independent readings.','Стойностите остават в този раздел. Моделът изисква четири отделни измервания.')));
  for(const k of Field.keys){
    const lab=$('v'+k).parentNode;
    lab.classList.toggle('picked',selected===k);
    lab.classList.toggle('bad',Number.isNaN(r.v[k])||!!r.badLoop?.includes(k));
    lab.querySelector('span').textContent=t(k);
  }
  const math=$('math');math.replaceChildren();
  for(const rec of r.math){
    const [main,...pieces]=rec.loop;
    const pass=rec.err!==undefined&&Math.abs(rec.err)<=0.15;
    const item=el('div','balance'+(rec.err===undefined?' calc':pass?' pass':' fail'));
    item.append(el('b','',main+' = '+pieces.join(' + ')));
    item.append(el('div','',rec.err===undefined?local('Calculated only · ','Само по сметка · ')+rec.key+' ≈ '+V(rec.estimate):local('Residual ','Разлика ')+V(rec.err)+(pass?' ✓':' !')));
    math.append(item);
  }
  if(!math.childElementCount)math.append(el('div','balance calc','AC = PN + AP + NC'));
  if(r.mode!=='other'&&r.state!=='conflict'&&r.mode==='fixed'&&r.stable){
    for(const k of ['AP','NC'])if(Number.isFinite(r.v[k])&&Number.isFinite(r.limit)){
      math.append(el('div','small',t(k)+' · '+V(r.v[k])+(r.v[k]>r.limit?' > ':' ≤ ')+V(r.limit)));
    }
  }
  const ml=$('ml');ml.replaceChildren();
  if(rated){
    ml.append(el('strong','',t(r.expected+'ML')));
    for(const row of r.sections)ml.append(el('div','small',t(row.key)+' · '+V(row.value)));
    ml.append(el('p','small',local('31 trees · synthetic training · verify the result independently.','31 дървета · синтетично обучение · провери извода независимо.')));
  }else ml.append(el('p','small',local('No model diagnosis released.','Моделът не дава диагноза.')));
  text('step',r.next?t('enter')+' '+pair(r.next):Evidence.complete(r)?t('save'):t('repeat'));
  $('step').disabled=false;$('step').classList.toggle('good',rated);
  text('forecast',local('Local inference · synthetic training','Локален анализ · синтетично обучение'));
}
function focusInput(k){
  if(k&&!Field.keys.slice(0,4).includes(k))$('more').open=true;
  const n=k?$('v'+k):$('system');
  n.scrollIntoView({block:'center',behavior:'smooth'});n.focus({preventScroll:true});
}
function realAction(){
  if(assessment.next)focusInput(assessment.next);
  else if(Evidence.complete(assessment))saveReport();
  else if(assessment.state==='limit')$('limit').focus();
  else if(assessment.state==='unstable')$('stable').focus();
  else focusInput(assessment.badLoop?.[0]);
}
function saveReport(){
  const lines=['One More Test   /   '+(real?t('realSub'):t('lab'))];
  if(real){
    lines.push($('realSource').textContent,$('system').selectedOptions[0].textContent,
     local('Stable load','Стабилен товар')+' · '+($('stable').checked?local('yes','да'):local('unconfirmed','непотвърден')),
     t('maxDrop')+' · '+$('limit').value,'');
    for(const k of Field.keys)if($('v'+k).value.trim())lines.push(k+' ('+t(k)+')   '+$('v'+k).value+(Number.isNaN(assessment.v[k])?' ?':'  = '+V(assessment.v[k])));
    lines.push('',$('target').innerText,$('why').innerText,$('math').innerText,$('ml').innerText,t('modelnote'),t('safe'));
  }else if(current){
    lines.push($('count').innerText,$('source').innerText,t('warning'),'',
      ...Array.from($('log').children,r=>[...r.children].map(c=>c.textContent).join('   ')));
    if(current.candidates.length===1)lines.push(t(current.candidates[0]+'Text'),evidence(sections[current.candidates[0]],current.log));
  }
  lines.push('',$('advice').innerText,$('forecast').innerText,'',$('meterlesson').innerText);
  const a=el('a','');a.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
  a.download='one-more-test-'+(real?'field':'0'+(activeCase+1))+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1800);
}
function populate(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  ['en','bg'].forEach(k=>$(k).setAttribute('aria-pressed',String(lang===k)));
  for(const [key,name] of Object.entries({case:'case',reset:'reset',learn:'how',cancel:'cancel',close:'ok',swap:'flip'})){
    $(key).title=t(name);$(key).setAttribute('aria-label',t(name));
  }
  $('dial').title=local('Rotate between V and mV','Превключи между V и mV');
  $('case').replaceChildren();for(let i=0;i<6;i++)$('case').add(new Option(t('case')+' 0'+(i+1),i));
  $('case').value=activeCase;
  $('instructions').replaceChildren(...[
    local('Describe a symptom in AI chat. Confirm the type of charging system and operating conditions. Read the red and black points, send a signed voltage or ask why. Use Guided meter to rehearse a case with synthetic readings. Use Place probes in your own case for a dry run without a simulated value.','Опиши симптом в AI чата. Потвърди вида на системата и условията. Виж червената и черната точка и напиши напрежението със знака или попитай „Защо?“. „Упражнение с уреда“ отваря отделен случай с примерни данни. В личния чат „Постави сондите“ упражнява само местата, без измислени показания.'),
    local('Choose Car won’t start for the starter circuit. Tap 30, 50 or G to trace the path. Compare two faults opens a separate virtual meter. These fictional readings stay out of your case.','Избери „Не пали“ за схемата на стартера. Натисни 30, 50 или G за съответния път. „Сравни две повреди“ отваря отделен виртуален уред. Примерните стойности не се записват в твоя случай.'),
    local('In Guided meter, run the virtual engine under load. Select V⎓, place the probes and press Record. Choose a conclusion, then compare the same points with the healthy reference.','В упражнението пусни виртуалния двигател под товар. Избери V⎓, постави сондите и натисни „Запиши“. Избери извод и сравни същите точки с изправна верига.'),
    local('Can one more measurement save an unnecessary alternator purchase? Start a simulated case or enter your own readings.','Може ли още едно измерване да спести ненужна покупка на алтернатор? Пусни симулация или въведи свои показания.'),
    local('On the bench, the rings mark the suggested pair. Tap two points, red first. You can also drag a connected probe, select its color below the meter, swap leads or turn the dial.','На стенда пръстените показват предложената двойка. Натисни две точки, първо за червената сонда. Можеш също да влачиш свързана сонда, да избереш цвета ѝ, да размениш сондите или да завъртиш ключа.'),
    local('The planner sees measurements only. It tries alternative test orders and chooses the shortest expected time, using simulated job counts and durations from the sample fieldbook.','Планировчикът вижда само показанията. Сравнява различни последователности и избира най-кратката средно спрямо примерните случаи и времена в примерния дневник.'),
    local('The simulator assumes at most one fault. My readings can flag loss on both paths or reject inconsistent data. With Ollama enabled, the conversation and readings go to your local model. Export saves a report to your device.','Симулаторът допуска най-много една повреда. „Мои измервания“ разпознава и загуба по двата пътя или несъвместими данни. Когато използваш Ollama, разговорът и показанията се изпращат на локалния модел. Отчетът се сваля на устройството.'),
    t('safe')].map(a=>el('p','',a)));
  const g=$('guide');g.replaceChildren(el('p','',t('safe')),el('p','',t('refnote')),el('p','',t('modelnote')));
  for(const k of Field.keys){
    const div=el('div','gloss');
    div.append(el('b','',pair(k)+' · '+t(k)),el('p','',t(k+'lesson')));g.append(div);
  }
  for(const [label,url] of [
    ['DENSO · Starter troubleshooting','https://www.denso-am.eu/news/starter-troubleshooting'],
    ['HELLA · Starter operation','https://www.hella.com/techworld/us/technical/car-electronics-and-electrics/starting-and-charging-system/checking-the-starter/'],
    ['DENSO · Alternator diagnosis','https://www.denso-am.eu/news/denso-techtip-diagnosing-alternator-faults-the-right-way'],
    ['DENSO · Charging system tests','https://www.densoautoparts.com/reference-charging-system-troubleshooting/'],
    ['HELLA · Alternator safety','https://www.hella.com/techworld/us/technical/car-electronics-and-electrics/starting-and-charging-system/checking-the-alternator/'],
    ['HELLA · Smart regulation','https://www.hella.com/techworld/sg/technical/car-electronics-and-electrics/starting-and-charging-system/checking-an-alternator-regulator/']]){
    const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';g.append(a);
  }
  setupBoard();loadLab();setMode(chatting?"chat":real);
}
function setMode(mode,fromStory=false){
  if(mode!==false)storytelling=false;
  $('story').hidden=true;
  chatting=mode==='chat'; if(!chatting)document.body.classList.remove('practice'); document.body.classList.toggle('chat',chatting);milli=false;
  $('chatTab').setAttribute('aria-pressed',String(chatting));
  text('chatTab',local('Guided chat','Воден чат'));
  if(chatting){
    stop(); real=true; pending=moving=message=''; document.body.classList.remove('real');
    each('simTab realTab',n=>n.setAttribute('aria-pressed','false'));
    Chat.draw(); return;
  }
  stop();pending=moving=message='';fieldRev=false;real=mode;
  $('realTab').setAttribute('aria-pressed',String(real));$('simTab').setAttribute('aria-pressed',String(!real));
  each('safe formCard aiCard fieldTools',n=>n.hidden=!real);
  each('history loadlab possibilities simTools',n=>n.hidden=real);
  document.body.classList.toggle('real',real);
  text('pageTitle',t(real?'realTitle':'title'));text('eyebrow',t(real?'realSub':'lab'));
  text('boardname',t(real?'realBoard':'board'));text('agentName',t(real?'realAgent':'agent'));
  text('benchstate',t(real?'display':'load'));text('disclaimer',real?local('Readings stay in this tab. No data is sent for analysis.','Стойностите остават в този раздел. Анализът е локален.'):t('warning'));
  if(fromStory){current=null;tests=[];return;}
  if(real||current)render();
  else if(!busy)update([]);
}
$('realTab').onclick=()=>setMode(true);$('simTab').onclick=()=>setMode(false);
$('ampRange').oninput=loadLab;
$('example').onclick=()=>loadExample(1);$('mismatch').onclick=()=>loadExample(2);$('erase').onclick=()=>loadExample(0);
$('reportReview').onclick=()=>$('decision').scrollIntoView({block:'center',behavior:'smooth'});
$('fieldSave').onclick=$('save').onclick=saveReport;
$('en').onclick=$('bg').onclick=e=>{lang=e.target.id;populate()};
$('learn').onclick=()=>{stop();if(current||real)render();$('dialog').showModal()};
$('close').onclick=$('ok').onclick=()=>$('dialog').close();
$('case').onchange=e=>{stop();storytelling=false;$('story').hidden=true;update([],false,Number(e.target.value))};
$('auto').onclick=()=>{
  if(!current)return;
  if(running)stop();else{running=true;pending=moving=message='';timer=setTimeout(advance,850)}
  render();
};
$('step').onclick=()=>real?realAction():advance();
$('undo').onclick=()=>{stop();if(!current)return;if(pending||moving){pending=moving=message='';render()}else update(current.verified?tests:tests.slice(0,-1))};
$('reset').onclick=()=>{stop();milli=false;update([])};
$('cancel').onclick=()=>{pending=moving=message='';drawBench()};
$('swap').onclick=()=>take(reverse(shownPair()));
$('dial').onclick=$('units').onclick=()=>{if(chatting&&Chat.inPractice())return Chat.dial();milli=!milli;drawBench();if(chatting)Chat.prompt()};
for(const [i,name] of ['red','black'].entries())for(const suffix of ['btn','jack']){
  const n=$(name+suffix);
  n.onpointerdown=e=>beginDrag(e,i);
  n.onclick=e=>{if(!suppress(e)){pending=message='';moving=moving===String(i)?'':String(i);drawBench()}};
}
createForm();
