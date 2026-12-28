'use strict';
const $ = id => document.getElementById(id);
let lang = location.hash==='#bg'?'bg':'en', current, activeCase = 0, tests = [], running = false, busy = false, timer;
const i18n = {
  lab:['12 V lab   /   charging system','12 V стенд   /   зарядна система'],
  title:['Where did the volts go?','Къде се губи напрежението?'],
  how:['How it works','Как работи'], board:['Virtual multimeter','Виртуален мултицет'],
  load:['Running · under load','Двигател под товар'],agent:['Diagnostic agent','Диагностичен агент'],
  trace:['Test log','Измервания'],save:['↓ Report','↓ Отчет'],undo:['↶ Undo','↶ Назад'],poss:['Possible causes','Възможни причини'],
  warning:['Simulated readings only. Follow the manufacturer’s procedure on real equipment.','Симулация. При работа с реална машина следвай указанията на производителя.'],
  ok:['Back to the bench','Към стенда'], auto:['▶︎  Run agent','▶︎ Автоматично'],pause:['Ⅱ  Pause','Ⅱ  Пауза'],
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
const coords={P:[83,133],N:[177,133],J:[370,43],A:[610,108],E:[370,353],C:[685,242]};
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
