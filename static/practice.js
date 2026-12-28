'use strict';
// Practice is a separate, local case. The simulated voltmeter reads node potentials,
// never the requested answer. Neither the text parser nor the model can log a sample.
const Practice=(()=>{
  const D=Diagnosis,L=local;
  const cases=[
    {P:12.30,N:0,A:12.30,C:0,J:12.30,E:0},
    {P:12.05,N:0,A:14.15,C:-.10,J:12.10,E:-.04},
    {P:12.20,N:0,A:12.25,C:-1.95,J:12.22,E:-.05},
    {P:12.20,N:0,A:12.20,C:-.20,J:12.20,E:-.10}
  ];
  const reference={P:14.10,N:0,A:14.15,C:-.05,J:14.12,E:-.02};
  const parked={P:12.30,N:0,A:12.30,C:0,J:12.30,E:0};
  const titles=()=>[L('01  ·  Lamp stays on','01  ·  Лампата не гасне'),L('02  ·  Dim headlights','02  ·  Слаби фарове'),L('03  ·  Slow restart','03  ·  Трудно повторно палене'),L('04  ·  Flicker at idle','04  ·  Фаровете премигват')];
  const scenario=i=>[
    L('The battery was charged. The engine starts, but the charging light stays on. Is it time to buy an alternator?','След зареждане на акумулатора колата пали, но лампата за зареждането свети. Трябва ли нов алтернатор?'),
    L('The headlights dim when the blower runs. Find where the voltage goes missing.','При пуснат вентилатор на парното фаровете отслабват. Къде се губи напрежението?'),
    L('The starter turned slowly after a long drive. The engine can run now. What reaches the battery?','След дълъг път стартерът върти бавно. Двигателят вече може да работи. Какво достига до акумулатора?'),
    L('The starter clicked. After a recharge the engine runs, but the lights flicker at idle. Would you remove the alternator?','Стартерът само щракаше. След зареждане колата запали, но фаровете премигват на празен ход. Би ли свалил алтернатора?')
  ][i];
  function make(index=0){
    return {s:{...D.fresh(),demo:true,kind:'charge',mode:'fixed',engine:'off'},log:[],manual:'',
      lab:{index,leads:'--',mode:'off',passed:false,reference:false,nextLead:0}};
  }
  const clone=obj=>JSON.parse(JSON.stringify(obj));
  const target=b=>b.s.stable?D.plan(b.s).target:'PN';
  function reading(b){
    const l=b.lab;
    if(l.mode!=='dc'||l.leads.includes('-'))return null;
    const volts=l.reference?reference:b.s.stable?cases[l.index]:parked;
    const [red,black]=l.leads;
    return Field.parse((volts[red]-volts[black]).toFixed(3));
  }
  function canLog(b){
    return !!(b.s.stable&&!b.lab.passed&&target(b)&&target(b)===b.lab.leads&&Number.isFinite(reading(b)));
  }
  function record(b,user,response,warning=false){
    b.log.push({old:clone(b.s),lab:clone(b.lab),milli,prev:'',user,response,warning});
    if(b.log.length>120)b.log.shift();
  }
  function capture(b){
    if(!canLog(b))return false;
    const k=target(b),v=reading(b),s=b.s;
    const result={
      PN:L('This is what the battery receives. To find out if voltage is lost on its way, compare the alternator end.','Толкова достига до акумулатора. Сравни с изхода на алтернатора, за да видиш дали има загуба по пътя.'),
      AC:L('Alternator minus battery','Алтернатор минус акумулатор')+' = '+V(v-s.values.PN)+'. '+L('Now separate the two paths.','Раздели двата пътя.'),
      AP:L('That’s the drop along the positive path. The return path is separate.','Това е падът по плюсовия път. Масата се измерва отделно.'),
      NC:L('Now we have both drops. Check their sum against the difference between the two voltages.','Имаме и двата пада. Сравни сбора им с разликата между двете напрежения.'),
      JP:L('We checked the battery end. Now isolate the other section.','Проверихме страната на акумулатора. Остава участъкът към алтернатора.'),
      NE:L('That covers the ground cable up to the chassis. Check the remaining section.','Проверихме кабела до шасито. Остава връзката към корпуса.'),
      AJ:L('The positive path has now been split at J.','Разделихме плюсовия път при J.'),
      EC:L('The return path has now been split at E.','Разделихме обратния път при E.')
    };
    record(b,pair(k)+'    '+V(v),result[k]);
    s.values[k]=v;s.last=k;b.lab.nextLead=0;
    return true;
  }
  function question(b){
    const k=target(b);
    if(!k)return b.lab.passed?conclusion(b):L('What do the readings actually support? Choose a conclusion below.','Какво показват измерванията? Избери извод отдолу.');
    const why={
      PN:L('What reaches the battery?','Какво достига до акумулатора?'),
      AC:L('What does the alternator deliver at its own terminals? A → C names two points. Stay in DC volts.','Какво отдава алтернаторът на собствените си изводи? A → C са две точки. Остави уреда на постоянно напрежение.'),
      AP:L('How much is lost along the positive cable? Both tips go on positive points.','Колко се губи по плюсовия кабел? Тук и двете сонди са на плюсови точки.'),
      NC:L('What is the drop on the return path? Red goes on battery negative this time.','Какъв е падът по масата? Сега червената сонда е на минуса на акумулатора.'),
      JP:L('Split the positive path at junction J. Start with the short section to the battery.','Раздели плюсовия път при връзката J. Провери участъка към акумулатора.'),
      AJ:L('Now check the section from the alternator to J.','Провери участъка от алтернатора до връзката J.'),
      NE:L('Split the return path at chassis point E. Check the connection to battery negative.','Раздели масовия път в точка E на шасито. Провери връзката към минуса на акумулатора.'),
      EC:L('Check the rest of the return path, from the chassis to the housing.','Провери останалата част от масовия път, от шасито до корпуса.')
    };
    const setup=!b.s.stable?L('Switch on the simulated engine under load. ','Включи симулирания двигател под товар. '):'';
    const mode=b.lab.mode==='dc'?'':L('Select DC voltage (V⎓). ','Избери постоянно напрежение (V⎓). ');
    return setup+mode+why[k]+'\n'+L('Red','Червена')+'  '+k[0]+' · '+t(k[0])+'\n'+L('Black','Черна')+'  '+k[1]+' · '+t(k[1]);
  }
  function conclusion(b){
    const v=b.s.values;
    if(b.lab.index===3)return Evidence.readout(D.result(b.s))+' '+L('Verify the drive and charging output before removal.','Провери задвижването и зареждането преди демонтаж.');
    if(b.lab.index===0)return L('Both points read ','И на двете места има ')+V(v.AC)+L('. There is no measurable cable drop at this load. Low current can hide resistance. The low output calls for a check of the drive, excitation and regulated output under the specified load before replacing anything.','. По кабелите няма измерим пад при този товар. Малък ток може да прикрие съпротивление. Преди смяна провери задвижването, възбуждането и регулирания изход при предписания товар.');
    const k=b.lab.index===1?'AJ':'EC',whole=b.lab.index===1?'AP':'NC';
    return pair(k)+'  '+V(v[k])+L(' out of ',' от общо ')+V(v[whole])+' ('+pair(whole)+'). '+L('That section accounts for most of the loss. Inspect its connections before considering a replacement alternator.','Този участък обяснява почти цялата загуба. Провери връзките му преди да обмисляш смяна на алтернатора.');
  }
  const ran=b=>Object.keys(b.s.values).length>0;
  function setting(b,mode){
    message=moving='';
    if(mode==='power'){
      if(ran(b))return;
      b.s.stable=!b.s.stable;b.s.engine=b.s.stable?'on':'off';
    }else if(mode==='reference'){
      if(b.lab.passed)b.lab.reference=!b.lab.reference;
    }else if(mode==='dial'){
      if(b.lab.mode==='dc')milli=!milli;
      else {b.lab.mode='dc';milli=false;}
    }else{b.lab.mode=mode;milli=false;}
  }
  function aim(b){
    const k=target(b),a=b.lab.leads;
    if(moving)return +moving;
    if(a.includes('-'))return a.indexOf('-');
    if(!k)return b.lab.nextLead||0;
    if(k&&a[0]===k[0]&&a!==k)return 1;
    return 0;
  }
  function contact(b,key){
    const idx=aim(b),a=b.lab.leads;
    message=moving='';
    b.lab.nextLead=1-idx;
    if(key===a[1-idx]){
      if(a[idx]==='-'){moving=String(idx);message=L('Use another point for the second probe.','Избери друга точка за втората сонда.');}
      else b.lab.leads=reverse(a);
    }else b.lab.leads=idx===0?key+a[1]:a[0]+key;
  }
  function hint(b){
    const l=b.lab,k=target(b),i=aim(b),a=l.leads;
    if(l.mode==='amps')return L('A measures current. Never bridge two live points in this mode. Choose V⎓.','A е за ток. Не свързвай така две точки под напрежение. Избери V⎓.');
    if(l.mode==='ac')return L('V~ is AC voltage. This is a DC circuit. Select V⎓.','V~ е променливо напрежение. За тази проверка избери V⎓.');
    if(l.mode==='off')return L('Select V⎓ below the meter or tap its dial.','Избери V⎓ под уреда или натисни въртящия ключ.');
    if(!b.s.stable)return L('Engine off. You can explore, but charging requires the virtual engine under load.','Двигателят е изгасен. За проверка на зареждането го включи под товар.');
    if(!k)return l.passed?L('Explore any two points. The report keeps the original readings.','Пробвай други две точки. Отчетът пази първата серия.'):L('Readings complete. Choose your conclusion in the chat.','Всички стойности са записани. Избери извод в чата.');
    if(canLog(b))return L('Correct contacts. Record the displayed voltage.','Точките са правилни. Запиши показанието от дисплея.');
    if(a===reverse(k))return L('Polarity reversed. Press ⇄ to exchange the probes.','Обърнат поляритет. Натисни ⇄ за размяна на сондите.');
    return (i?L('Black','Черна'):L('Red','Червена'))+'  →  '+k[i]+' · '+t(k[i])+L('. Tap the point or drag the probe.','. Натисни точката или премести сондата с влачене.');
  }
  function bench(b){
    const l=b.lab,a=l.leads,k=target(b),v=reading(b),ready=canLog(b);
    $('leads').replaceChildren();$('highlight').replaceChildren();
    for(const i of [1,0])wire(coords[a[i]],i);
    const path=safePair(a);
    for(const segment of (path==='AP'?['AJ','JP']:path==='NC'?['NE','EC']:[path])){
      if(lines[segment])$('highlight').append(svg('path',{d:lines[segment]}));
    }
    const display=l.mode==='off'?'OFF':l.mode!=='dc'?'STOP':v===null?'––.––':milli?String(Math.round(v*1000)):V(v).split(' ')[0];
    text('digits',display);$('digits').setAttribute('font-size',String(Math.min(45,227/display.length)));
    text('unit',l.mode==='dc'?milli?'mV':'V':'');
    $('selector').setAttribute('transform','rotate('+(l.mode==='dc'?milli?32:-32:0)+' 370 241)');
    for(const key in coords){
      const n=$('n'+key);
      n.className='node'+(a[0]===key?' red':a[1]===key?' black':'')+
        (k&&k[0]===key?' goalRed':k&&k[1]===key?' goalBlack':'')+
        (ready&&k.includes(key)?' connected':'');
      n.disabled=false;
    }
    for(const [i,id] of ['redbtn','blackbtn'].entries()){
      text(id,(i?t('blackProbe'):t('red'))+' · '+(a[i]==='-'?'?':a[i]));
      $(id).classList.toggle('active',moving===String(i)||!moving&&!ready&&aim(b)===i);
    }
    each('redbtn blackbtn redjack blackjack',n=>n.disabled=false);
    $('swap').disabled=a==='--';
    text('units',l.mode==='dc'?milli?'mV → V':'V → mV':'V ⎓');
    text('hint',message||hint(b));$('cancel').hidden=!moving&&!message;
    text('boardname',l.reference?L('Reference · virtual','Еталон · виртуално'):L('Virtual meter  /  12 V','Виртуален уред  /  12 V'));
    text('benchstate',k?L('Goal  ','Цел  ')+pair(k):l.passed?L('Explore','Сравнение'):L('Review','Извод'));
    for(const [id,mode] of [['dc','dc'],['ac','ac'],['ampsMode','amps']])$(id).setAttribute('aria-pressed',String(l.mode===mode));
    text('ignition',b.s.stable?L('● Under load','● Под товар'):L('▶ Run under load','▶ Пусни под товар'));
    $('ignition').setAttribute('aria-pressed',String(b.s.stable));$('ignition').disabled=ran(b);
    $('capture').disabled=!ready&&!l.passed;
    text('capture',l.passed?l.reference?L('Original circuit','Към случая'):L('Compare healthy','Сравни с изправна'):!k?L('Set complete','Серията е готова'):L('Record ','Запиши ')+(ready?(milli?Math.round(v*1000)+' mV':V(v)):k));
    $('labSettings').dataset.warn=(l.mode==='amps'||l.mode==='ac')?'1':'0';
    $('labSettings').dataset.ready=ready?'1':'0';
    if(l.passed&&v!==null){
      const get=pts=>V(Number((pts[a[0]]-pts[a[1]]).toFixed(3)));
      text('hint',pair(a)+L('   ·   Case ','   ·   Случай ')+get(cases[l.index])+L('   ·   Healthy example ','   ·   Изправен пример ')+get(reference));
    }
  }
  function options(b){
    if(b.lab.index===3)return [
      [0,L('Ground fault confirmed','Доказана повреда по масата')],
      [1,L('Loss on the positive cable','Загуба по плюса')],
      [2,L('Remove the alternator','Свали алтернатора')],
      [3,L('Verify output before removal','Провери изхода преди демонтаж')]
    ];
    return [
      [0,L('Low output, cause still open','Нисък изход, причината е неясна')],
      [1,L('Loss between A and J','Пад между A и J')],
      [2,L('Loss between E and C','Пад между E и C')],
      [3,L('Replace the alternator','Смяна на алтернатора')]
    ];
  }
  function assess(b,id){
    if(target(b)||b.lab.passed)return;
    const ok=b.lab.index===id;
    const feedback=ok?L('Correct. Compare with the healthy example on the same pair.','Точно така. Сравни със здрава система на същите точки.'):
      b.lab.index===3?L('A drop on N → C accounts for the difference between the two ends. Compare it with the reference and look at the output measured directly at A → C.','Падът по N → C обяснява разликата между двата края. Сравни го с ориентира и виж стойността директно на A → C.'):
      id===3?L('You measured voltages, not the cause. The drive, control and wiring are not ruled out. Look at where the loss appears.','Имаме напрежения, но още не сме изключили задвижването, управлението и връзките. Сравни къде е загубата.'):
      id===0?L('Compare A → C with P → N. If the source voltage is higher, which path accounts for that gap?','Сравни A → C с P → N. Ако изходът е по-висок, по кой път се губи разликата?'):
      L('Compare the two path drops and then the sections. Does your choice account for the difference between the two ends?','Сравни падовете по двата пътя, после и по участъците. Избраният участък обяснява ли разликата между двата края?');
    record(b,options(b)[id][1],feedback,!ok);
    b.lab.passed=ok;
    if(ok)b.log[b.log.length-1].conclusion=true;
  }
  function ask(b,user){
    const x=user.toLowerCase(),k=target(b);
    if(!k){
      const about=Evidence.explain(D.result(b.s),x,'');
      if(about){record(b,user,[about.answer,about.note].filter(Boolean).join('\n'));return;}
    }
    const response=/^[-+.,0-9]|measur.*\d|мер.*\d/.test(x)?L('Use Record on the virtual meter. To enter real values, return to your chat. No number has been copied.','Използвай „Запиши“ на виртуалния уред. За реални показания се върни в твоя чат. Не съм записал число.'):
      /chassis|minus|ground|earth|маса|минус|шаси/.test(x)?L('N is the negative battery post, E is the chassis connection and C is the alternator housing. A cable joins them. Under current they can be at slightly different potentials.','N е минусът на акумулатора, E е връзка към шасито, C е корпусът на алтернатора. Между тях има проводници. Когато тече ток, потенциалите им може да се различават.'):
      /m[vв]|unit|единиц|миливолт/.test(x)?L('1 V = 1000 mV. The dial changes the display unit. The log always saves volts.','1 V = 1000 mV. Ключът сменя единицата на дисплея. Записът винаги е във волтове.'):
      /swap|revers|negative|знак|размен|обърн|отриц/.test(x)?L('The meter subtracts the black probe potential from the red one. Swap the probes to reverse the sign.','Уредът изважда потенциала на черната сонда от този на червената. Размени сондите, за да обърнеш знака.'):
      /load|товар/.test(x)?L('Voltage drop is current times resistance. With no current, even a poor connection may show zero. Keep the same load for every measurement.','Падът е ток по съпротивление. Без ток дори лоша връзка може да покаже нула. Сравнявай при един и същ товар.'):
      /пад|сбор|сметк|баланс|разлик|difference|balance|sum|drop/.test(x)?L('Compare A → C minus P → N with the sum of A → P and N → C. Splitting the path locates the loss.','Сравни A → C минус P → N със сбора от A → P и N → C. Така се вижда по кой път има загуба.'):
      /why|защо|what does|какво мер|обясни/.test(x)&&k?t(k+'lesson'):
      /how to move|как да преместя/.test(x)?L('Tap the red or black probe button and choose its new point. You can also drag from V or COM onto a point. ⇄ swaps both probes.','Избери червената или черната сонда под уреда и натисни новата точка. Можеш и да влачиш от V или COM. Бутонът ⇄ разменя сондите.'):
      /how|where|next|как|къде|после|следва/.test(x)?hint(b):
      L('This exercise has short hints for the points, polarity and load. Return to your own case for open conversation.','В упражнението има кратки подсказки за точките, поляритета и товара. За свободен разговор се върни в твоя случай.');
    record(b,user,response);
  }
  function messages(b,button,draw,change,send,waiting){
    const l=b.lab,k=target(b),log=$('messages'),quick=$('quick');
    const frag=document.createDocumentFragment();
    const add=(side,txt)=>frag.append(el('div','bubble '+side,txt));
    add('reply scenarioStory',scenario(l.index));
    for(const row of b.log.slice(-35)){
      add('me',row.user);
      if(row.explanation){
        const text=el('div','bubble reply natural',row.explanation);
        text.dataset.author='Ollama · '+row.modelName;frag.append(text);
      }
      if(row.response&&(!row.explanation||row.keepGuide))add('reply'+(row.warning?' caution':''),row.response);
      if(row.conclusion)add('reply verifiedStep labQuestion',conclusion(b));
    }
    if(!l.passed)add('reply verifiedStep labQuestion',question(b));
    if(waiting)add('reply thinking',L('Ollama is responding…','Ollama подготвя отговор…'));
    log.replaceChildren(frag);
    quick.replaceChildren();
    if(k){
      for(const [id,label] of [['why',L('Why here?','Защо тук?')],['how',L('How to move?','Как да преместя?')],['load',L('Why load?','Защо под товар?')]])
        quick.append(button(label,id,()=>send(label)));
    }else if(!l.passed){
      for(const [id,label] of options(b))quick.append(button(label,'pick'+id,()=>{assess(b,id);draw()}));
    }else{
      quick.append(button(L('Next case →','Следващ случай →'),'another',()=>change((l.index+1)%cases.length)));
      quick.append(button(L('Repeat','Повтори'),'repeat',()=>change(l.index)));
    }
    log.scrollTop=log.scrollHeight;
  }
  function route(b,p,select){
    const r=$('route'),s=b.s,lab=b.lab;
    r.replaceChildren();
    const step=(title,value,done,now,click,warning=false)=>{
      const item=el(click?'button':'div','routeStep'+(done?' complete':'')+(now?' current':'')+(warning?' review':''));
      if(click){item.type='button';item.onclick=click;}
      if(now)item.setAttribute('aria-current','step');
      item.append(el('b','',warning?'!':done?'✓':String(r.childElementCount+1)),el('span','',title));
      if(value)item.append(el('small','',value));
      r.append(item);
    };
    if(s.starting){
      const a=s.starting;
      const vt=s.pendingV??s.rest??s.crank;
      step(L('Battery','Акумулатор'),V(vt),Number.isFinite(vt),!Number.isFinite(vt));
      step(L('Timing','Момент'),Number.isFinite(s.pendingV)?'':s.restVerified?L('At rest','В покой'):s.rest!==null?L('Engine off','Изгасен'):Number.isFinite(s.crank)?L('Attempt','Опит'):'',Number.isFinite(vt)&&!Number.isFinite(s.pendingV),Number.isFinite(s.pendingV));
      step(L('Starter','Стартер'),a.sound?D.chip(a.sound):'',!!a.sound,!a.sound&&s.rest!==null);
      if(a.sound==='silent'&&s.restVerified&&s.rest>=12.4){
        step(L('Key','Ключ'),a.warning?D.chip(a.warning):'',!!a.warning,!a.warning&&!a.signal);
        if(a.warning!=='keyWarning'){
          step(L('Dash','Табло'),a.lamps?D.chip(a.lamps):'',!!a.lamps,a.warning&&!a.lamps&&!a.signal);
          step(L('Signal 50','Команда 50'),a.signal?D.chip(a.signal):'',!!a.signal,a.lamps&&!a.signal);
          if(a.signal==='signalNo'&&(FuseCheck.pending(s)||s.fuses?.control)){
            step(L('Fuse','Бушон'),s.fuses?.control?D.chip(s.fuses.control):'',!!s.fuses?.control,FuseCheck.pending(s),null,!!s.fuseHold);
          }
        }
      }else step(L('Charging','Заряд'),L('Once running','След запалване'),false,false);
      return;
    }
    const check=lab?!!(s.stable&&lab.mode==='dc'):s.stable&&s.mode==='fixed'&&!s.paused;
    const problem=D.result(s).badLoop||[];
    const isReview=p.status==='check'||p.status==='stop'||p.status==='clarify';
    const current=lab?target(b):b.manual||p.target;
    step(lab?L('Set up','Подготовка'):L('Conditions','Условия'),lab?'V⎓ + '+L('load','товар'):check?L('Confirmed','Потвърдени'):stageLabel(s,p),check,!check&&!isReview);
    const keys=['PN','AC',...(s.kind==='earth'?['NC','AP']:['AP','NC']),...Field.keys.slice(4).filter(k=>current===k||Number.isFinite(s.values[k]))];
    for(const k of keys){
      const done=Number.isFinite(s.values[k]);
      const enabled=!lab&&s.stable&&s.mode==='fixed'&&['test','check','done'].includes(p.status)&&!(p.status==='check'&&!problem.length);
      step(pair(k),done?V(s.values[k]):'',done,check&&current===k&&!problem.length,enabled?()=>select(k):null,problem.includes(k));
    }
    const finish=lab?lab.passed:p.status==='done';
    step(isReview&&!lab?L('Review','Проверка'):L('Conclusion','Извод'),'',finish,!finish&&(lab?!current:isReview),null,isReview&&!lab);
  }
  function stageLabel(s,p){
    if(p.status==='stop')return L('On hold','Пауза');
    if(!s.mode)return L('System','Система');
    return s.engine==='on'?L('Load','Товар'):L('Engine','Двигател');
  }
  return {make,reading,canLog,capture,assess,target,setting,contact,bench,route,messages,ask,titles};
})();
