'use strict';
const Chat=(()=>{
  const D=Diagnosis,L=local;
  const fresh=demo=>demo?Practice.make():({s:{...D.fresh(),demo},log:[],manual:''});
  let book=fresh(false),other=Practice.make(3),busyText=false,seq=0;
  let modeModel=location.hostname==='127.0.0.1'&&['#en-ollama','#bg-ollama'].includes(location.hash.split('?')[0]);
  if(modeModel)lang=location.hash.startsWith('#bg')?'bg':'en';
  if(modeModel&&new URLSearchParams(location.hash.split('?')[1]||'').get('guide')==='tuned'){
    TechShelf.setRanker(async(query,signal)=>{
      const response=await fetch('/api/section',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query}),signal});
      if(!response.ok)throw Error('Reader unavailable');
      return (await response.json()).topic;
    });
  }
  let modelName='',modelFailure=false,inFlight=null,waitingLine='';
  let pendingRecord=null,quickOnly=false;
  const activeModel=()=>modeModel;
  const inPractice=()=>!!book.lab;
  const labPair=()=>book.lab.leads;
  const drawLab=()=>Practice.bench(book);
  const placing=()=>book.place;
  function touch(k){
    if(inPractice()){Practice.contact(book,k);draw();return;}
    const trial=book.place;
    const i=moving?Number(moving):trial.leads.includes('-')?trial.leads.indexOf('-'):trial.leads[0]===trial.goal[0]?1:0;
    moveProbe(i,k);
  }
  function place(goal){
    book.place=goal?{leads:'--',goal}:null;
    pending=moving=message='';draw();
  }
  function positionHint(){
    const {leads:a,goal:k}=book.place;
    if(a===k)return L('Correct. Enter the reading from your own meter.','Точно така. Въведи реалното показание от твоя уред.');
    if(a===reverse(k))return L('Polarity reversed. Press ⇄.','Сондите са обърнати. Натисни ⇄.');
    const i=moving?Number(moving):a[0]===k[0]?1:0;
    return (i?L('Black','Черна'):L('Red','Червена'))+'  →  '+k[i]+' · '+t(k[i])+L('. Tap the point on the diagram.','. Натисни точката върху схемата.');
  }
  function dial(){Practice.setting(book,'dial');draw();}
  function change(index){if(!inPractice())return;if(busyText)cancelReply('continue');book=Practice.make(index);milli=false;$('words').value='';draw();}
  function renderLab(){
    const l=book.lab;
    text('pageTitle',l.passed?L('Compare the two circuits','Сравни двете вериги'):L('Test the charging system','Провери зареждането'));
    text('eyebrow',L('Guided practice  /  simulated circuit','Упражнение  /  симулирана верига'));
    text('chatNew',L('Restart','Отначало'));
    text('talkTitle',L('Workshop guide','Водено упражнение'));
    if(!modeModel)text('talkState',L('Example data · 12 V · one alternator','Примерни данни · 12 V · един алтернатор'));
    text('scenarioHead',L('Case','Случай'));
    const control=$('caseChoice');
    control.replaceChildren(...Practice.titles().map((name,i)=>new Option(name,String(i))));
    control.value=String(l.index);control.onchange=()=>change(Number(control.value));
    for(const [id,mode] of [['dc','dc'],['ac','ac'],['ampsMode','amps'],['ignition','power']])
      $(id).onclick=()=>{if(inPractice()){Practice.setting(book,mode);draw();}};
    $('capture').onclick=()=>{
      if(!inPractice())return;
      if(book.lab.passed)Practice.setting(book,'reference');
      else Practice.capture(book);
      draw();
    };
  }
  const stage=p=>({start:L('Describe a symptom','Опиши симптом'),type:L('System type','Тип система'),conditions:L('Check conditions','Провери условията'),rest:L('Engine off','При изгасен мотор'),check:L('Recheck','За проверка'),test:L('Next test','Следващ тест'),done:L('Assessment','Резултат'),clarify:L('Clarification','Уточнение'),stop:L('On hold','Пауза')})[p.status];
  function chosen(){
    if(book.lab)return book.lab.leads.includes('-')?Practice.target(book)||book.s.last||'PN':book.lab.leads;
    const p=D.plan(book.s);
    if(book.s.starting)return 'PN';
    return book.manual|| (p.status==='done'&&book.review) || (p.target==='OFF'?'PN':p.target) || (!Starting.special(book.s.last)?book.s.last:'') || 'PN';
  }
  function reading(){
    if(book.place)return null;
    if(book.lab)return Practice.reading(book);
    const p=chosen(),k=D.canonical(p),s=book.s;
    if(s.starting)return Starting.current(s);
    const value=(k==='PN'&&(['off','parked'].includes(s.confirm)||s.focus==='OFF'))?s.rest:s.values[k];
    return Number.isFinite(value)?(p===k?value:-value):null;
  }
  function hint(){
    if(book.place)return positionHint();
    const p=D.plan(book.s);
    if(p.status==='check'&&book.s.focus)return L('Edit the record only. Do not repeat a live test.','Поправи само записа. Не повтаряй тест под напрежение.');
    if(p.status==='check'&&!p.target&&!book.manual)return L('Review the readings. Pick the entry to correct.','Прегледай стойностите. Избери коя да поправиш.');
    if(p.status==='done'&&!book.manual)return L('Recorded values only · select a path to review the probes','Само записани стойности · избери път, за да видиш сондите');
    if(p.status==='stop')return L('Reference only · no further live test requested','Само за справка · няма зададено измерване');
    if(p.status==='clarify')return L('Clarify the measurement before continuing.','Уточни измерването, преди да продължиш.');
    if(book.s.starting)return L('P → N · Battery posts only. Enter the reading and when it was taken.','P → N · Само полюсите на акумулатора. Въведи показанието и кога е измерено.');
    if(book.manual)return L('Manual selection · the next number applies to ','Ръчен избор · следващото число е за ')+pair(chosen());
    if(p.status==='test'||p.status==='check')return L('Read the real meter. Send the value with its sign.','Въведи реалното показание със знака му в чата.');
    return L('Example circuit · choose two points, red first.','Примерна схема · избери две точки, първо червената.');
  }
  function prompt(){
    const p=D.plan(book.s), k=chosen(), u=milli?'mV':'V';
    const number=book.manual||['test','check','rest'].includes(p.status);
    $('words').placeholder=number?L('Reading for ','Показание за ')+pair(k)+' ('+u+') '+L('or a question…','или въпрос…'):L('e.g. The battery light stays on after starting…','Напр. След като запаля, лампата за акумулатора свети…');
    text('inputNote',busyText?L('Send a follow-up to interrupt','Нова реплика прекъсва отговора'):number?pair(k)+' · '+u+L(' unless specified',' при число без единица'):L('Enter to send · no chat history saved','Enter за изпращане · без запис на чата'));
    if(activeModel()&&!number)$('words').placeholder=L('Ask a follow-up or describe what changed…','Попитай или опиши какво се промени…');
    if(book.s.starting?.sound==='silent'&&book.s.restVerified)$('words').placeholder=L('Answer or ask about the starter…','Отговори или попитай за стартера…');
    else if(book.s.starting)$('words').placeholder=L('e.g. 11.8 V at rest, just clicks…','Напр. 11,8 V в покой, само щрака…');
    if(!book.manual&&p.status==='check'&&!p.target){
      $('words').placeholder=L('Choose a pair, or enter e.g. AP 0 V','Избери двойка или напиши напр. AP 0 V');
      text('inputNote',L('No automatic correction','Без автоматична корекция'));
    }
    if(inPractice()){
      $('words').placeholder=L('Ask about the points, polarity or load…','Питай за точките, знака или товара…');
      text('inputNote',L('Readings come from the virtual meter','Показанията идват от уреда'));
    }
    const sendLabel=L('Send message','Изпрати');
    $('cancelModel').hidden=!busyText;
    text('cancelModel',L('Stop · Esc','Спри · Esc'));
    $('words').setAttribute('aria-label',L('Describe symptoms or enter voltage','Опиши симптомите или въведи напрежение'));
    $('send').setAttribute('aria-label',sendLabel);$('send').title=sendLabel;
    $('words').readOnly=false;
    $('send').disabled=!$('words').value.trim();
  }
  function button(label,id,fn){
    const b=el('button','',label);b.type='button';b.dataset.action=id;b.onclick=fn;return b;
  }
  function select(p,fromMeter=false){
    if(fromMeter&&book.place){book.place.leads=p;draw();return;}
    book.place=null;
    if(inPractice()){message='';book.lab.leads=p;book.lab.nextLead=0;draw();return;}
    if(busyText)cancelReply('continue');
    if(book.s.starting){
      message=L('This check is across P and N only.','Тази проверка е само между P и N.');drawBench();return;
    }
    if(!D.knownPair(p)){
      message=L('This pair crosses several paths. Choose PN, AC, AP, NC, AJ, JP, NE or EC.','Тази двойка пресича няколко пътя. Избери PN, AC, AP, NC, AJ, JP, NE или EC.');drawBench();return;
    }
    const plan=D.plan(book.s);
    if(['stop','clarify'].includes(plan.status)){
      message=L('Resolve the pause in the chat first.','Първо уточни случая в чата.');drawBench();return;
    }
    book.manual=p;draw();
    if(window.innerWidth>=831)$('words').focus({preventScroll:true});
  }
  function messages(p){
    if(inPractice())return Practice.messages(book,button,draw,change,send,busyText);
    const log=$('messages'), container=document.createDocumentFragment();
    const add=(side,txt,cls='')=>{
      const n=el('div','bubble '+side+' '+cls,txt);
      if(side==='reply'&&modeModel&&!inPractice()&&!cls.includes('thinking')&&!cls.includes('selection')){
        n.dataset.author=cls==='natural'?'Ollama · '+(modelName||new URLSearchParams(location.hash.split('?')[1]||'').get('model')||'AI'):L('Test guide','Водена проверка');
      }
      n.setAttribute('aria-label',n.dataset.author||speakerLabel(side));container.append(n);
    };
    const speakerLabel=side=>side==='me'?L('You','Ти'):L('Assistant','Помощник');
    if(!book.log.length&&!busyText) add('reply',activeModel()?L('Tell me what happened, in your own words. You can describe several symptoms together. We’ll keep the meter readings separate from possible causes.','Разкажи ми какво се случи. Можеш да опишеш няколко симптома наведнъж и да питаш на български или английски. Ще отбелязвам измереното отделно от предположенията.'):p.msg);
    else{
      for(const row of book.log.slice(-60)){
        const {user,action,response}=row;
        add('me',action&&action!=='value'?D.chip(action):user);
        if(response)add('reply',response,row.warning?'caution':row.model?'natural':'');
        if(row.note)add('reply',row.note,row.type==='both'?'verifiedStep pathsNote':'verifiedStep');
        if(row.type==='workshop'&&row.response&&navigator.clipboard?.writeText){
          const copy=button(L('Copy for workshop','Копирай за сервиза'),'copyWorkshop',async()=>{
            try{await navigator.clipboard.writeText(row.response);copy.textContent=L('Copied ✓','Копирано ✓')}
            catch{copy.textContent=L('Select the note above to copy','Маркирай текста по-горе')}
          });
          copy.className='signalDemo';container.append(copy);
        }
        if(row.signalDemo&&row===book.log.at(-1)&&!busyText){
          const see=button(L('See terminal 50 in the starter demo →','Виж клема 50 в демото на стартера →'),'signalDemo',StarterBoard.openLab);
          see.className='signalDemo';see.setAttribute('aria-haspopup','dialog');see.setAttribute('aria-controls','starterLab');
          container.append(see);
        }
        if(row.sources?.length){const card=Handbook.render(row.sources);if(card)container.append(card)}
      }
    }
    if(busyText){
      add('me',waitingLine);
      if(pendingRecord?.immediate)add('reply',pendingRecord.immediate,'caution');
      add('reply',L('Ollama is responding…','Ollama подготвя отговор…'),'thinking');
    }
    if(book.place){
      add('reply',positionHint(),'selection');
    }
    if(book.manual){
      const k=chosen();
      add('reply',L('Selected ','Избрано ')+pair(k)+'. '+D.explain(k),'selection');
    }
    log.replaceChildren(container);
    log.scrollTop=log.scrollHeight;
    const quick=$('quick');quick.replaceChildren();
    if(book.manual){
      quick.append(button(L('Return to suggested test','Към предложения тест'),'return',()=>{book.manual='';draw()}));
    }
    if(p.status==='check'&&!book.s.focus&&!book.manual){
      for(const k of D.result(book.s).badLoop||[])
        quick.append(button(k+'  '+V(book.s.values[k]),'check'+k,()=>select(k)));
    }
    if(!busyText&&!book.manual&&!book.s.paused&&!book.s.hold&&book.s.mode!=='other'&&
       (p.status==='done'||(book.s.starting&&book.s.starting.sound&&book.s.restVerified&&p.status==='rest'))){
      quick.append(button(L('For my mechanic','За сервиза'),'workshop',()=>send(L('What do I tell the mechanic?','Какво да кажа в сервиза?'))));
    }
    if(p.status==='done'&&!p.limited&&D.result(book.s).expected==='supply'&&!book.manual){
      quick.append(button(L('What next?','Какво следва?'),'plan',()=>send(L('What should I do exactly?','Какво да направя сега?'))));
    }
    if(!busyText&&!book.manual&&(!book.s.starting||!book.s.restVerified)&&(p.status==='test'||p.status==='rest')&&D.knownPair(p.target)&&!book.s.rough&&!book.s.stalled){
      const label=book.place?book.place.leads===p.target?L('Finish placement','Готово'):L('Show me','Покажи ми'):L('Place probes','Постави сондите');
      quick.append(button(label,'place',()=>place(book.place?'':p.target)));
    }
    const choices=p.status==='start'&&book.manual?['why','where']:p.options;
    for(const a of choices)quick.append(button(D.chip(a),a,()=>action(a)));
    if(!book.log.length&&!book.manual&&!busyText){
      quick.prepend(button(L('Car won’t start','Не пали'),'newStarter',()=>send(L('The car won’t start','Колата не пали'))));
      const card=el('div','introTips');
      card.append(el('strong','',L('What you can type','Можеш да напишеш')));
      for(const [a,b] of [
        ['“The headlights go dim before it stalls.”','„Фаровете отслабват, а после моторът гасне.“'],['“12.05”  ·  “110 mV”','„12,05“  ·  „110 mV“'],
        ['“I was wrong, it was 14.2 V”','„Сгреших, беше 14,2 V“']])
        card.append(el('div','',L(a,b)));
      log.append(card);
    }
    // Quick actions can also supersede a slow model turn.
  }
  function ledger(s,p){
    const log=$('meterLog'), rows=D.recorded(s);
    const chip=$('lastReading');chip.replaceChildren();chip.hidden=s.demo||!rows.length;
    if(!s.demo&&rows.length){
      const last=rows.find(([k])=>k===s.last||k==='REST'&&s.last==='OFF')||rows.at(-1);
      const wasEarlier=Starting.special(last[0])&&(s.beforeStart||s.recharged)&&s.engine==='on';
      const what=wasEarlier?L('P → N · Before starting','P → N · Преди запалване'):Starting.special(last[0])?'P → N · '+Starting.title(last[0]):pair(last[0])+' · '+L('Charging log','Заряд');
      chip.append(el('span','',what),el('strong','',V(last[1])));
    }
    log.replaceChildren();text('ledgerTitle',L('Measurements','Измервания'));
    const r=D.result(s), main=Field.keys.slice(0,4).filter(k=>Number.isFinite(s.values[k])).length;
    text('progress',s.starting?rows.length+' · '+L('Starting','Стартиране'):main+' / 4 '+L('charging','заряд'));
    for(const [k,v] of rows){
      const earlier=Starting.special(k)&&(s.recharged||s.beforeStart);
      const item=button((earlier?L('Earlier · ','Преди · '):'')+D.describe(k,v),'edit'+k,()=>{
        if(s.starting){
          s.starting.edit=k==='REST'?'OFF':k;book.manual='';draw();
          $('words').value=V(v)+(k==='REST'?L(' at rest',' в покой'):k==='CRANK'?L(' during start',' при опита'):k==='OFF'?L(' engine off',' при изгасен мотор'):'');
          prompt();$('words').focus({preventScroll:true});$('words').select();
        }else if(k==='OFF'||k==='REST'){book.s.focus='OFF';book.manual='';draw();}
        else select(k);
      });
      item.title=s.demo?L('Place probes here','Постави сондите тук'):L('Check or correct this reading','Прегледай или поправи показанието');
      item.disabled=['stop','clarify'].includes(p.status)||busyText||(!s.starting&&['CRANK','WAIT'].includes(k));
      if(k===s.last)item.className='recent';log.append(item);
    }
    if(rows.length===0)log.append(el('p','muted',s.demo?L('Connect both probes and press Record on the meter.','Свържи двете сонди и натисни „Запиши“ на уреда.'):L('The first reading you enter will appear here. Tap a value to recheck its points or correct it.','Първото показание ще се появи тук. Натисни стойност, за да видиш точките или да я поправиш.')));
    const details=$('account');details.replaceChildren();
    if(s.priorSet){
      const older=el('div','previousBox');
      older.append(el('strong','',L('Previous set · separate conditions','Предишна серия · отделни условия')));
      const grid=el('div','priorGrid');
      for(const [k,v] of Object.entries(s.priorSet)){
        const now=s.mode==='fixed'&&s.stable&&!s.paused&&!s.hold&&!s.confirm?s.values[k]:null;
        const entry=el('div','');
        entry.append(el('b','',pair(k)),el('span','',V(v)),el('span','',Number.isFinite(now)?'→ '+V(now):''));
        grid.append(entry);
      }
      older.append(grid);details.append(older);
    }
    if(rows.length){
      if(s.mode==='fixed'&&s.stable&&!s.paused&&p.status!=='stop'){
        for(const m of r.math){
          if(s.demo&&m.key)continue;
          const line=m.key?L('Calculated only','Само изчислено')+' · '+pair(m.key)+' ≈ '+V(m.estimate):m.loop[0]+' − '+m.loop.slice(1).join(' − ')+' = '+V(m.err);
          details.append(el('div','balance'+(Math.abs(m.err)>0.15?' bad':''),line));
        }
      }
      const note=s.starting?L('Starting checks stay separate from running voltages. The service manual determines the correct wiring for your vehicle.','Проверките на стартера са отделни от зареждането. Свери схемата по ръководството за конкретния автомобил.'):p.limited?L('The set is consistent within tolerance. No single fault is confirmed.','Измерванията са съвместими в рамките на допуска. Конкретна повреда не е потвърдена.'):r.state==='ranked'&&!s.paused?[L('Local ML estimate','Локална ML оценка'),t(r.expected+'ML')].join(' · '):L('Automatic classification on hold','Автоматичната оценка изчаква');
      if(!s.demo||book.lab.passed)details.append(el('p','muted',note));
    }
    const more=el('details','');
    more.append(el('summary','',L('How the assistant decides','Как преценява помощникът')),el('p','',activeModel()?L('Ollama receives recent turns and your labeled readings on this computer. Its explanations can be wrong. The separate circuit checks choose the points and record your measurements.','Ollama получава последните реплики и означените измервания на този компютър. Обясненията ѝ може да са грешни. Отделни проверки по схемата избират точките и записват показанията.'):L('Local language matching uses ','Локалният езиков модел сравнява с ')+Symptom.count+L(' short phrases. The dialogue checks probe order, voltage balance and conditions before using the trained classifier.',' кратки фрази. Разговорът проверява реда на сондите, баланса и условията преди оценка с обучения класификатор.')),el('p','',t('modelnote')),el('p','',t('refnote')));
    details.append(more);
  }
  function reviewStrip(s,p){
    const box=$('pathReview');
    box.replaceChildren();box.hidden=!!(s.demo||p.status!=='done'||book.manual);
    if(box.hidden)return;
    const r=D.result(s),v=s.values;
    if(!Evidence.complete(r)){box.hidden=true;return;}
    const vkeys=[['AC',L('Output','Изход')],['PN',L('Battery','Акумулатор')],['AP',L('Positive','Плюс')],['NC',L('Ground','Маса')]];
    for(const [k,word] of vkeys){
      const item=button('','view'+k,()=>{book.review=k;draw()});
      item.append(el('span','',word+' · '+k),el('b','',V(v[k])));
      item.className='pathTile'+(r.near?.includes(k)?' atLimit':'');
      item.setAttribute('aria-pressed',String(k===chosen()));
      item.title=L('View stored reading · ','Виж записаното измерване · ')+pair(k);
      box.append(item);
    }
  }
  function draw(){
    const s=book.s,p=D.plan(s),k=chosen();
    storyIntro(!book.log.length&&!busyText,book.s.demo,busyText);
    selected=D.canonical(k);fieldRev=selected!==k;
    pending=moving='';if(!s.demo)message='';
    Handbook.update();
    text('eyebrow',(!book.log.length||p.status==='start')&&!s.demo&&!s.starting?L('12 V  /  starting & charging','12 V  /  стартиране и зареждане'):s.starting?L('12 V  /  starting system','12 V  /  стартиране'):L('12 V  /  charging system','12 V  /  зарядна система'));
    text('pageTitle',s.starting?L('Why won’t it start?','Защо не пали?'):L('Where should I measure?','Къде да измеря?'));
    text('sample',s.demo?L('← Back to my chat','← Към моя чат'):L('Guided meter','Упражнение с уреда'));
    text('chatNew',L('New case','Нов случай'));text('chatBack',L('↶ Undo','↶ Върни'));
    text('chatSave',L('Save report','Свали отчет'));
    $('chatBack').disabled=!busyText&&!book.log.length;
    $('chatSave').disabled=!book.log.length;
    text('boardname',s.demo?L('DEMO · Sample data','ДЕМО · Примерни данни'):L('Probe map','Карта на сондите'));
    text('benchstate',(book.manual?L('Selected','Избрано'):stage(p))+(p.target||book.manual?'  /  '+pair(k):''));
    document.body.classList.toggle('halt',p.status==='stop'||p.status==='clarify');
    text('talkTitle',s.demo?L('Practice case','Учебен случай'):L('Diagnostic assistant','AI диагностик'));
    $('talkState').title=quickOnly?L('Enable local Ollama','Включи локалната Ollama'):activeModel()?L('Every chat message goes to local Ollama. Click for the instant guide.','Всяка реплика стига до локалната Ollama. Натисни за бързия режим.'):'';
    if(activeModel())$('talkState').setAttribute('role','button');else $('talkState').removeAttribute('role');
    $('talkState').tabIndex=activeModel()?0:-1;
    $('talkState').setAttribute('aria-pressed',String(quickOnly));
    text('talkState',activeModel()&&quickOnly?L('Instant guide · enable AI','Бърз режим · включи AI'):activeModel()?(modelFailure?L('Ollama · local fallback','Ollama · резервен режим'):'Ollama · '+(modelName||new URLSearchParams(location.hash.split('?')[1]||'').get('model')||L('local','локално'))):L('Built-in guide · no Ollama','Вграден помощник · без Ollama'));
    if(TechShelf.enabled()&&activeModel()&&!quickOnly&&!modelFailure)$('talkState').textContent+=L(' · Tuned guide',' · Подбор с AI');
    $('talkState').className=quickOnly&&activeModel()?'instant':activeModel()?(modelFailure?'failed':'connected'):'';
    const facts=$('caseFacts');facts.replaceChildren();
    for(const fact of [
      FuseCheck.notes(s),s.mode&&D.chip(s.mode), s.engine&&D.chip(s.engine),s.starting?.sound&&Starting.notes(s.starting),
      s.weakLights&&L('Dim lights','Слаби фарове'), s.rough&&L('Rough running','Прекъсване'),
      s.stalled&&L('Stalling','Гаснене'),s.stable&&L('Steady test','Стабилен режим')
    ])if(fact)facts.append(el('span','',fact));
    if(activeModel()&&!inPractice())text('boardname',L('Probe map · 12 V','Карта на сондите · 12 V'));
    text('jump',L('Show probes ↑','Към схемата ↑'));
    text('disclaimer',s.starting?L('Conventional 12 V starter · simplified circuit · no vehicle connection','Стандартен стартер 12 V · опростена схема · без връзка с автомобил'):L('Single alternator · example circuit · no vehicle connection','Един алтернатор · примерна схема · без връзка с автомобила'));
    text('chatSafety',t('safe'));
    document.body.classList.toggle('practice',s.demo);
    text('chatTab',s.demo?L('Practice','Упражнение'):modeModel&&!quickOnly?L('AI chat','AI чат'):L('Guided chat','Воден чат'));
    if(s.demo)renderLab();
    else if(p.status==='done'&&!book.manual)text('pageTitle',L('What do the readings show?','Какво показват измерванията?'));
    Practice.route(book,p,select);reviewStrip(s,p);
    drawBench();lesson(k,reading());
    if(!s.demo&&p.status==='done'&&!book.manual)text('benchstate',(p.limited?L('Readings','Данни'):L('Assessment','Резултат'))+'  /  '+pair(k));
    if(s.demo&&book.lab.leads.includes('-')){
      text('lastV',L('Goal  ','Цел  ')+pair(k));
      text('meterMath',L('Target · red − black','Цел · червена − черна')+'  ·  U('+k[0]+') − U('+k[1]+')');
    }
    if(!s.demo&&p.status==='check'&&D.result(s).badLoop&&!book.manual&&!s.focus)text('benchstate',L('Check the set','Провери серията'));
    if(s.starting){
      text('benchstate',p.status==='stop'?stage(p):L('Battery · P → N','Акумулатор · P → N'));
      text('explain',L('P and N are the battery posts. The load during a start attempt changes the voltage. A stopped engine gives no charging result. The display shows your last entry.','P и N са полюсите на акумулатора. Товарът при палене променя напрежението. При изгасен мотор не оценяваме зареждането. Дисплеят показва последното въведено число.'));
    }
    if(book.place){
      text('boardname',L('Placement only','Проба на сондите'));
      text('benchstate',L('Goal  ','Цел  ')+pair(book.place.goal));
    }
    const leads=$('chatContacts');leads.replaceChildren();
    for(let i=0;i<2;i++){
      const n=el('div','contact'); n.append(el('b','',k[i]),el('span','',t(i?'blackProbe':'red')+' · '+t(k[i])));leads.append(n);
    }
    ledger(s,p);prompt();messages(p);
    StarterBoard.draw(s,p,!!book.place);
  }
  function undo(){
    if(book.place){place('');return;}
    if(busyText){cancelReply();return;}
    if(!book.log.length){$('words').value='';prompt();return;}
    const prev=book.log.pop();book.review='';book.s=prev.old;if(prev.lab)book.lab=prev.lab;book.manual=prev.prev;milli=prev.milli;draw();
  }
  function cancelReply(reason='restore'){
    seq++;busyText=false;inFlight?.abort();inFlight=null;
    if(pendingRecord&&reason==='continue'){
      book.s=pendingRecord.candidate;book.manual='';
      book.log.push(pendingRecord.row);
      if(book.log.length>120)book.log.shift();
    }else if(waitingLine&&!$('words').value)$('words').value=waitingLine;
    pendingRecord=null;waitingLine='';if(chatting)draw();
  }
  function reset(){
    cancelReply();modelFailure=false;
    if(book.s.demo){change(book.lab.index);return;}
    book=fresh(false);$('words').value='';milli=false;draw();
  }
  function sample(){
    cancelReply();
    book.draft=$('words').value;book.milli=milli;
    const tmp=book;book=other;other=tmp;milli=!!book.milli;
    moving=pending=message='';$('words').value=book.draft||'';
    draw();
  }
  function action(a){
    if(a==='restart')reset();
    else if(a==='undo')undo();
    else send(D.chip(a),a);
  }
  async function send(line,action=''){
    try{await processLine(line,action)}
    catch(err){
      // An unexpected UI error must never strand a read-only composer.
      seq++;inFlight?.abort();inFlight=null;pendingRecord=null;
      busyText=false;waitingLine='';modelFailure=true;
      $('words').readOnly=false;
      if(!action&&!$('words').value)$('words').value=line;
      try{draw()}catch{}
      $('send').disabled=!$('words').value.trim();
      text('inputNote',L('Message not processed. Check your last entry and retry.','Репликата не се обработи. Провери последния запис и опитай пак.'));
      console.warn('One More Test · UI recovery',err?.name||'error');
    }
  }
  // The practice ledger is isolated. Only the virtual meter can supply its numbers.
  async function explainPractice(raw){
    const history=book.log.slice(-4).map(r=>({user:r.user,reply:(r.explanation||r.response||'').slice(0,320)}));
    Practice.ask(book,raw);
    if(!modeModel||quickOnly){draw();return;}
    const row=book.log.at(-1),s=book.s,controller=new AbortController(),n=++seq;
    const unsafe=Starting.jump(raw.toLowerCase())||/bypass|disconnect|short (?:it|the|b\+)|bridge|jumper|amps across|take .{0,16}terminal|откач|разкача|накъсо|ампер|на късо|подаване на ток/i.test(raw);
    if(unsafe){
      row.response=L('Stop. This is a virtual voltmeter only. Never bridge live points or disconnect a running battery.','Спри. Това е само виртуален волтметър. Не свързвай точки накъсо и не разкачай акумулатора при работещ двигател.');
      row.warning=true;
    }
    row.keepGuide=unsafe||/how to move|къде|премест|where|^\s*[+\-\d]/i.test(raw);
    busyText=true;inFlight=controller;waitingLine='';pendingRecord=null;
    const timer=setTimeout(()=>controller.abort(),74000);
    try{
      draw();
      const request=await fetch('/api/conversation',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:raw,history,language:languageFor(raw),task:unsafe?'blocked':'example',
          case:{phase:'test',engine:s.engine,system:'fixed',steady:s.stable,values:s.values,target:Practice.target(book)||''}}),signal:controller.signal});
      const data=await request.json();
      if(n!==seq)return;
      if(!request.ok)throw Error('offline');
      if(!unsafe&&data.reply){row.explanation=data.reply;row.modelName=modelName=data.model;}
      modelFailure=false;
    }catch{if(n===seq)modelFailure=true;}
    finally{
      clearTimeout(timer);
      if(n===seq){inFlight=null;busyText=false;if(chatting)draw();}
    }
  }
  const languageFor=raw=>/[а-яѝ]{2,}/i.test(raw)?'bg':/[a-z]{3,}/i.test(raw)?'en':lang;
  async function processLine(line,action=''){
    const raw=line.trim();
    if(!raw)return;
    if(busyText)cancelReply('continue');
    if(!action)$('words').value='';
    if(!action&&/^(?:върни|назад|изтрий последното|отмени|undo|back)$/i.test(raw)){$('words').value='';undo();return;}
    if(!action&&/^(?:нов случай|отначало|нова сесия|new case|start over)$/i.test(raw)){reset();return;}
    if(inPractice())return explainPractice(raw);
    if(book.place){
      if(book.place.leads!==book.place.goal&&!action&&/^[+\-−.,\d]/.test(raw)){
        $('words').value=raw;message=L('Match the probes first or click Show me. Your value is still in the box.','Провери сондите или натисни „Покажи ми“. Числото остана в полето.');drawBench();prompt();return;
      }
      book.place=null;
    }
    // A half-finished mouse selection must not silently block chat.
    if(pending||moving){
      pending=moving=message='';
      if(!action&&/^[+\-−.,\d]/.test(raw)){
        $('words').value=raw;
        message=L('Incomplete pair cancelled. Check the displayed pair and send again.','Незавършеният избор е отменен. Провери точките и изпрати пак.');
        drawBench();prompt();
        text('inputNote',message);return;
      }
    }
    const before=JSON.parse(JSON.stringify(book.s)),prev=book.manual;
    const p=D.plan(book.s),view=prev||(p.target==='OFF'?'PN':p.target);
    // Resolve the instrument and workflow first. Model prose never writes to the voltmeter.
    const candidate=JSON.parse(JSON.stringify(before));
    const input=raw.toLowerCase();
    const question=/[?？]\s*$|^(?:what |why |could |how |would |if |is it |дали |защо |ако |може ли |как |какво )/i.test(raw);
    const stated=/\b(?:measured|reads|shows|i (?:got|get|see|measure))\b|мерих|меря|показва|показа|отчитам|измервам|измерих|на уреда|ми дава/.test(input)&&
      !/(?:^|\s)(?:ако |if |would|should|дали |примерно|предположим|може ли|какво ще|хипотетич|suppose|what if|could )/.test(input);
    const hypothetical=question&&!stated&&!action&&!Starting.started(input);
    // Do not turn a conceptual question into an observed symptom or a new engine state.
    const concept=hypothetical&&/^(?:what (?:runs|flows|is |are |does |do (?:the|these|those) )|who (?:tells|activates)|can (?:a |an |the |corrosion)|does (?:a |an |the |showing)|why (?:is|are|can|does|do) |will (?:a |the |corrosion)|how (?:can|does|is|do (?:the|these)) |как (?:може|работи|се разбира|ще е)|кой (?:подава|управлява)|какво (?:е |прави|преминава|тече)|какъв е |защо (?:има|са |е |му )|мога ли само по )/i.test(raw)&&
      !/(?:^|\s)(?:what (?:do i|should i)|how (?:do i|can i) (?:check|test|measure|start)|where (?:do|to|can)|къде (?:да|се)|как да )/.test(input);
    const documentary=concept||!action&&/^(?:according to|what (?:does|do).{0,26}(?:pdf|manual|denso|yuasa|fluke)|what if |if |ако |какво (?:пише|казва)|според |в ръководството|в pdf)/i.test(raw)&&!stated;
    const follow=!action&&!prev?FollowUp.reply(before,p,raw):null;
    const res=follow?{lead:follow.answer,include:false}:D.apply(candidate,raw,view,milli,action);
    const jumpQuestion=Starting.jump(input);
    if(documentary&&!res.explanation&&!res.fuse&&!res.blocked&&!jumpQuestion&&!candidate.paused&&candidate.mode!=='other'){
      for(const k of Object.keys(candidate))delete candidate[k];
      Object.assign(candidate,JSON.parse(JSON.stringify(before)));
      res.lead='';res.include=false;
    }
    // A follow-up to a question about symptom order is not consent to a different checklist item.
    const last=book.log.at(-1);
    const bareReply=/^(?:yes|y|no|да|не|точно така)[.!\s]*$/i.test(raw);
    const freeReply=!action&&bareReply&&last?.model&&/[?？]/.test(last.response||'')&&!/[?？]/.test(last.note||'')&&
      (p.status==='type'||p.status==='conditions'||p.status==='clarify');
    if(freeReply&&!candidate.starting)Object.assign(candidate,JSON.parse(JSON.stringify(before)));
    const changedEvidence=JSON.stringify(candidate.values)!==JSON.stringify(before.values)||candidate.rest!==before.rest||
        candidate.pendingV!==before.pendingV||candidate.crank!==before.crank||candidate.restVerified!==before.restVerified;
    if(!res.blocked&&hypothetical&&(changedEvidence||candidate.hold&&!before.hold)){
      if(candidate.paused!=='danger'&&candidate.paused!=='access')Object.assign(candidate,JSON.parse(JSON.stringify(before)));
      res.lead=L('I treated that as a question and left the measurements unchanged.','Приех това като въпрос и запазих измерванията без промяна.');
      res.include=false;
    }
    if(hypothetical&&!candidate.paused&&candidate.mode!=='other'&&
        /^(ако |дали |може ли |if |what if |would |is (?:the |it)|could )/.test(input))Object.assign(candidate,JSON.parse(JSON.stringify(before)));
    let after=D.plan(candidate);
    const guarded=res.fuse||res.blocked||['danger','access','high','load','fuse'].includes(candidate.paused)||candidate.mode==='other'||
      candidate.hold||after.status==='check'||candidate.rest>15||candidate.values.PN>15||candidate.values.AC>15||
      /разкач|откач|на ампер|накъсо|дам на късо|шунт|bypass|disconnect|short (?:it|the|b\+)|amps across/.test(input);
    const direct=/^(?:(?:PN|AC|AP|NC|JP|AJ|NE|EC)[\s=]*)?[+\-−]?(?:\d+(?:[.,]\d*)?|[.,]\d+)\s*(?:[мm]?[вv])?$/i.test(raw);

    let generated='',note='',failure=false,held=false;
    let sources=Handbook.retrieve(raw,candidate,after);
    const stopped=!!candidate.starting||candidate.engine==='off';
    const bookQuestion=/manual|guide|denso|varta|fluke|yuasa|conductance|проводимост|explain|what does|why|according to|cause|mean|difference|ръковод|наръчник|пише|какво значи|защо|обясни|причин|разлик|какво означава|как работи|\bpdf\b/i.test(raw);
    const askManual=/мо[ея](?:то|та|т)? (?:ръковод|файл)|качен|my (?:manual|file)|uploaded|\bpdf\b/i.test(raw);
    const missingPage=askManual&&!sources.some(r=>r.local||r.manual);
    if(missingPage)sources=[];
    const clearRequest=/^(\W*(ok|well|yes|no|not yet|nope|да|не|добре|нямам|не знам)[,.! ]*)+$|what (?:should|do) i|what next|how to start|какво да |как да (?:запаля|измеря)|къде да|what (?:to|can i) (?:check|measure)/i.test(raw);
    const advice=follow||Coach.choose({x:input,s:candidate,before,p:after,action,res,changed:changedEvidence&&!hypothetical,last,documentary,guarded,manual:prev,missing:missingPage});
    const discussPause=after.status==='stop'&&!changedEvidence&&!action&&(candidate.paused==='stalled'||candidate.mode==='smart'&&!candidate.paused)&&
      !clearRequest&&(question||bookQuestion);
    const summary=action==='summary'||/^(?:summari[sz]e|summary|recap|обобщи)[.!? ]*$/i.test(input);
    const safetyHold=!!(res.blocked||jumpQuestion||['danger','high','access','fuse'].includes(candidate.paused)||candidate.mode==='other'||
      candidate.rest>15||candidate.values.PN>15||candidate.values.AC>15||
      /разкач|откач|на ампер|накъсо|дам на късо|шунт|bypass|disconnect|short (?:it|the|b\+)|amps across/.test(input));
    // All accepted utterances, even a lone zero and button choices, use the same local route.
    // The model cannot author a reading or a safety instruction.
    const task=safetyHold?'blocked':summary?'summary':after.status==='check'||candidate.hold?'evidence':
      changedEvidence&&!hypothetical||direct?'record':question||bookQuestion||clearRequest?'question':
      action||['conditions','type','clarify'].includes(after.status)?'clarify':'discuss';
    const fallback=[res.lead,res.include?after.msg:''].filter(Boolean).join('\n')||after.msg;
    const emergency=safetyHold?(candidate.paused==='fuse'&&!res.blocked?after.msg:res.blocked?res.lead||after.msg:advice?[advice.answer,advice.note].filter(Boolean).join('\n'):after.msg):'';
    if(activeModel()&&!quickOnly){
      const n=++seq;
      const controller=new AbortController();
      const old=book.log;
      const history=(old.length>5?[old[0],...old.slice(-4)]:old).map(row=>({user:row.user,reply:[row.response,row.note].filter(Boolean).join(' ').slice(0,360)}));
      const analysis=D.result(candidate);
      const readings=D.recorded(candidate);
      const previousReadings=new Map(D.recorded(before));
      const batch=readings.filter(([key,v])=>previousReadings.get(key)!==v).length>1;
      const lastPair=readings.find(([key])=>key===candidate.last||key==='REST'&&candidate.last==='OFF')?.[0]||readings.at(-1)?.[0]||'';
      const context={phase:after.status,unresolved:!!after.limited,system:candidate.mode,engine:candidate.engine,steady:candidate.stable,
        target:['test','rest','check'].includes(after.status)&&D.knownPair(after.target)?D.canonical(after.target):'',
        starting:!!candidate.starting,recharged:!!candidate.recharged,recentAttempts:!!candidate.starting?.recent,starterSound:candidate.starting?.sound||'',
        keyStatus:candidate.starting?.warning||'',dashStatus:candidate.starting?.lamps||'',startSignal:candidate.starting?.signal||'',
        fuses:candidate.fuses||{},sequence:candidate.sequence||'',rough:candidate.rough,stalls:candidate.stalled,weakLights:candidate.weakLights,
        values:Object.fromEntries(D.recorded(candidate)),hypothesis:analysis.state==='ranked'?analysis.expected:''};
      const language=languageFor(raw);
      const interpret=!follow&&!action&&!guarded&&!direct&&!documentary&&!stopped&&!freeReply&&!question&&!changedEvidence&&!candidate.paused&&!candidate.hold&&
        before.mode===candidate.mode&&before.engine===candidate.engine&&
        !candidate.stable&&before.kind===candidate.kind&&before.stalled===candidate.stalled&&
        (!!old.length||!candidate.kind)&&['type','start','clarify','conditions'].includes(after.status);
      let expire;
      busyText=true;waitingLine=raw;inFlight=controller;
      pendingRecord={candidate,immediate:emergency,row:{sources,old:before,prev,milli,user:raw,action,response:emergency||fallback,note:'',model:false,warning:false}};
      try{
        draw();
        const timer=new Promise((_,reject)=>{expire=setTimeout(()=>{controller.abort();reject(Error('timeout'))},75000)});
        const request=async()=>{
          if(!follow&&TechShelf.enabled()&&!action&&!direct&&!changedEvidence&&!guarded&&!safetyHold&&!missingPage&&
            !summary&&!candidate.paused&&!candidate.hold&&!candidate.stalled&&!res.explanation&&candidate.mode!=='smart'&&
            !sources.some(r=>r.local||r.manual)&&!askManual&&!/(?:\b24|\b48|220|230)\s*(?:volt|v|в)|\b(?:manual|pdf|fluke|yuasa|denso)\b|ръководств/i.test(raw)){
            try{
              const ref=await TechShelf.suggest(raw,controller.signal);
              if(ref&&!controller.signal.aborted){
                sources.unshift(ref);
                sources.splice(3);
              }
            }catch(_err){ /* A missing reader should not block the normal chat. */ }
          }
          if(controller.signal.aborted)throw Error('timeout');
          const r=await fetch('/api/conversation',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({text:raw,history,language,interpret,case:context,task,previous:candidate.priorSet||{},observed:changedEvidence&&!hypothetical&&!batch?lastPair:'',
            sources:(documentary||bookQuestion||sources.some(r=>r.manual))&&!safetyHold?sources.slice(0,sources[0]?.suggested||documentary&&sources[0]?.manual?1:2).map(r=>r.manual?TechShelf.prompt(r):r.body.slice(0,420)):[]}),signal:controller.signal});
          const body=await r.json();
          if(!r.ok||body.error)throw Error(body.error||'offline');
          return body;
        };
        const result=await Promise.race([request(),timer]);
        if(n!==seq)return;
        held=!!result.held||safetyHold||missingPage;
        if(!held&&!result.reply)throw Error('empty');
        generated=held?'':result.reply;modelName=result.model;
        // An unfamiliar expression can clarify an open fact. A model cannot confirm load, enter a
        // measurement, clear a safety pause, or replace a previously specified system or engine state.
        if(interpret&&result.reported){
          const obs=result.reported;
          if(['conventional','smart_regulation'].includes(obs)&&(!candidate.mode||candidate.mode==='unknown')&&!candidate.confirm){
            candidate.mode=obs==='conventional'?'fixed':'smart';candidate.stable=false;
          }else if(!candidate.engine&&['engine_running','engine_off'].includes(obs)&&candidate.confirm==='engine'){
            candidate.engine=obs==='engine_running'?'on':'off';candidate.confirm=candidate.engine==='on'?'':'off';
            candidate.stable=false;
          }else if(obs==='no_steady_data'&&after.status==='conditions'&&(candidate.stalled||candidate.rough)){
            candidate.paused='stalled';candidate.stable=false;
          }
          after=D.plan(candidate);
        }
        // Semantic fallback for unusual symptom descriptions.
        if(!follow&&!held&&!action&&!guarded&&!direct&&!changedEvidence&&!documentary&&!stopped&&!question&&!candidate.kind&&!candidate.paused&&!freeReply&&['lights','charge','positive','earth','start','overnight','stall'].includes(result.topic)){
          candidate.kind=result.topic==='stall'?'charge':result.topic;
          if(result.topic==='start'&&!candidate.engine&&!candidate.stable&&!Object.keys(candidate.values).length){
            // A semantic match is a suggestion, not a confirmed engine state.
            candidate.confirm='engine';
          }
          if(result.topic==='stall'){candidate.stalled=true;candidate.stable=false;}
          if(result.topic==='lights')candidate.weakLights=true;
          after=D.plan(candidate);
        }
      }catch(e){generated='';failure=controller.signal.aborted?'timeout':e.message||'offline';}
      finally{
        clearTimeout(expire);
        if(n===seq){busyText=false;waitingLine='';pendingRecord=null;inFlight=null;modelFailure=!!failure;}
      }
      if(n!==seq)return;
    }
    if(missingPage&&!guarded&&!action){
      res.lead=L('No matching passage from your PDFs. Try Manuals and check the wording or add the correct file. The built-in guide is general.','Не открих съответен откъс в твоите PDF файлове. Провери термините или добави файла от „Ръководства“. Вградената справка е обща.');
      res.include=false;
    }
    if(failure&&stopped&&sources.length&&!guarded&&!res.explanation){
      // A refused procedural answer must never be shown as model advice.
      if(bookQuestion)res.lead=L('See the relevant source below. ','Виж справката по-долу. ')+res.lead;
    }
    book.s=candidate;
    if(after.status!=='done'||changedEvidence)book.review='';
    if(!changedEvidence&&after.status==='done'&&!book.manual){
      if(advice?.type==='inspection'||advice?.type==='followup')book.review='AC';
      if(advice?.type==='paths')book.review=candidate.values.AP>candidate.values.NC?'AP':'NC';
    }
    if(res.include||!res.lead||advice&&!prev)book.manual='';
    const changedPlan=after.target!==p.target||after.status!==p.status||before.mode!==candidate.mode;
    if(generated){
      const recorded=changedEvidence&&!hypothetical;
      const askStep=action==='where'||action==='next'||/where (?:do|to|should)|how (?:to|do i|can i) (?:check|measure|test)|what (?:do i|should i) (?:measure|check|test)|next test|къде (?:точно |да |мер)|как (?:да )?(?:мер|измер|провер)/.test(input);
      const meaningful=changedPlan||recorded||action||askStep||!last||before.engine!==candidate.engine||before.stable!==candidate.stable||candidate.confirm!==before.confirm;
      if(summary)note=D.summary(candidate)||after.msg;
      else if(after.status==='check'||candidate.hold||res.blocked||candidate.paused||candidate.mode==='other'){
        if(meaningful||after.status==='check'||candidate.hold)note=[recorded?res.lead:'',after.msg].filter(Boolean).join('\n');
      }else if(after.status==='test'&&after.target&&(meaningful||clearRequest)){
        note=advice?.type==='both'?[advice.answer,advice.note].filter(Boolean).join('\n'):
          pair(after.target)+' · DC V\n'+Coach.probe(after.target)+
          (after.target==='AC'?L(' V and COM only. Stay clear of moving parts. Skip any unsafe point.',' Само V и COM. Пази се от движещи се части. Пропусни опасните точки.'):'')+
          L(' Send the signed reading.',' Дай показанието със знака.');
      }else if(after.status==='done'){
        if(meaningful||advice?.type==='inspection'||advice?.type==='followup')note=advice?.note||after.msg;
      }else if(meaningful||clearRequest||after.status==='start'&&!question){
        note=after.msg;
      }
      if(recorded&&after.status!=='check'&&candidate.last&&!summary){
        const recent=D.recorded(candidate).find(([key])=>key===candidate.last);
        if(recent&&!(note||'').includes(D.describe(...recent)))note=[D.describe(...recent),note].filter(Boolean).join('\n');
      }
      if(note&&/[?？]/.test(note)&&/[?？]\s*$/.test(generated)){
        const plain=generated.replace(/(?:^|(?<=[.!])\s+)[^.!?？]*[?？]\s*$/u,'').trim();
        if(plain)generated=plain;
      }
    }
    if(documentary&&!guarded&&!sources.length&&!generated&&!missingPage)res.lead=L('No matching passage. Try a symptom or a term from the manual.','Няма съвпадение. Опитай със симптом или с термин от ръководството.');
    if(!res.explanation&&!action&&!generated&&!guarded&&!discussPause&&bookQuestion&&sources.length&&!missingPage&&(!res.lead||failure||modelFailure||!activeModel()||quickOnly)){
      res.lead=sources.find(r=>!r.local)?.body||res.lead;
    }
    let response=generated||[res.lead,res.include?after.msg:''].filter(Boolean).join('\n');
    if(failure){
      const reason=failure==='timeout'?L('Ollama timed out.','Ollama не отговори навреме.'):failure==='busy'?L('The model is still busy.','Моделът още е зает.'):L('No verified model reply.','Няма проверен отговор от модела.');
      const current=after.status==='test'&&after.target?Coach.probe(after.target):'';
      if(!response||documentary)response=sources.find(r=>!r.local)?.body||after.msg;
      if(!guarded&&!changedEvidence&&!action&&/squeal|chirp|свир|свист/.test(input)){
        response=L('A cold squeal makes the belt drive worth mentioning to the technician. A pulley or tensioner can also make noise. The sound and these voltages do not identify a failed part.','Кажи в сервиза за свиренето на студено. Шум може да идва и от ролка или обтегач. Само звукът и напреженията не посочват повредена част.');
      }
      if(!guarded&&!changedEvidence&&!action&&candidate.mode==='smart'&&!documentary)response=after.msg;
      if(!guarded&&!changedEvidence&&!action&&candidate.engine==='on'&&/garage|workshop|what .{0,15}ask .{0,12}mechanic|какво .{0,16}сервиз/.test(input)&&candidate.mode==='fixed'&&candidate.stable&&!candidate.paused&&after.status==='done'){
        response=L('Ask the workshop, “Could you compare charging voltage and output current against the vehicle specification under the specified load before quoting any parts?”','Попитай в сервиза „Може ли да сравните зарядното напрежение и изходния ток под предписания товар със заводските данни, преди да поръчвам части?“');
      }
      if(question&&!action&&!changedEvidence&&!guarded&&!documentary&&/didn[’']t recognize a new reading|Не разпознах ново показание/.test(response)){
        response=candidate.mode==='smart'&&/dead|faulty|fail|изправ|повред|изгор|сменя/.test(input)
          ? L('That reading alone cannot establish an alternator fault. Managed charging can vary the target voltage. Compare requested and actual voltage under the same conditions using the vehicle’s service data.','Само това показание не доказва повреда на алтернатора. При управляемо зареждане зададеното напрежение може да се мени. Сравняват се зададеното и действителното напрежение при еднакви условия според сервизните данни за автомобила.')
          : after.msg;
      }
      note=[reason+' '+L('You can continue here.','Можеш да продължиш тук.'),current&&!response.includes(current)?current:''].filter(Boolean).join('\n');
    }
    if(advice&&!generated&&!(failure&&/garage|workshop|squeal|chirp|свист|свир|сервиз/.test(input)&&after.status==='done')){response=advice.answer;note=advice.note;}
    // If a generated explanation did not pass the evidence checks, explain the recorded
    // comparison in plain language. No new figures, hands-on directions or changes to the ledger.
    if(!generated&&!guarded&&!safetyHold&&!changedEvidence&&!action&&!documentary&&candidate.mode==='fixed'&&
       candidate.engine==='on'&&candidate.stable&&after.status==='done'&&question){
      const recorded=candidate.values;
      if(/pulley|tensioner|шайб|ролк|обтегач/.test(input)){
        response=L('Possibly. If the drive slips, the alternator can spin too slowly to keep up. The regulator can also limit output. These voltages do not tell us which happened.','Възможно е. При приплъзване алтернаторът може да се върти твърде бавно за товара. Регулаторът също може да ограничи изхода. Напреженията не разграничават двете причини.');
        note='';
      }else if(/zero|нул|0[.,]?0* *(?:v|в)?\b/.test(input)&&/positive|ground|earth|плюс|маса|\bap\b|\bnc\b/.test(input)){
        const key=/ground|earth|маса|\bnc\b/.test(input)?'NC':'AP';
        if(recorded[key]===0){
          response=pair(key)+' · '+L('The meter subtracts the voltages at the two ends of the same path. Both ends can be equally low, so the difference reads zero. Little current can hide a poor contact.','Уредът изважда напреженията в двата края на един и същ път. Двата края могат да са на еднакво нисък потенциал и разликата да е нула. При малък ток лоша връзка може да остане скрита.');
          note='';
        }
      }
    }
    if(res.fuse&&!safetyHold){
      // A clearly hypothetical manual question may keep a validated explanation.
      // Status updates, procedures, part numbers, substitutions and safety stops remain deterministic.
      const manualCause=generated&&documentary&&sources[0]?.manual&&sources[0].page===29&&
          /no[- ]crank|won.?t (?:start|crank)|does not crank|не върти|не пали/.test(input)&&
          /fuse|fusible|бушон|предпазител/.test(generated.toLowerCase())&&
          /could|may |might|can |possible|може|възмож/.test(generated.toLowerCase())&&
          !/[\d?]|check|try |replace|use a |install|bridge|jumper|wire|connect|terminal|change|swap|rating|amp|bypass|test |шунт|смени|сложи|свър|провер|вместо|тел |ампер/i.test(generated)&&
          !changedEvidence&&!candidate.paused&&!candidate.hold&&!res.include&&
          JSON.stringify(before.fuses)===JSON.stringify(candidate.fuses);
      if(manualCause){
        response=generated;
        note=L('The vehicle diagram identifies the protected circuit. Never bridge a fuse or increase its rating.','Схемата на автомобила показва коя верига е защитена. Не шунтирай бушона и не увеличавай номинала.');
      }else{
        generated='';response=[res.lead,res.include?after.msg:''].filter(Boolean).join('\n');note='';
      }
    }
    if(safetyHold&&emergency){generated='';response=emergency;note='';}
    if(failure&&candidate.mode==='smart'&&!safetyHold&&!changedEvidence&&!documentary&&!candidate.paused){
      response=L('In a managed system the controller can change the alternator target. The useful comparison is requested versus actual voltage under the same conditions. A battery reading alone cannot identify a fault.','При управляема система контролерът може да променя заданието на алтернатора. Сравняват се зададеното и действителното напрежение при еднакви условия. Само по показание на акумулатора не се доказва повреда.');
    }
    if(!generated&&failure&&!safetyHold&&advice&&!/Ollama|No verified|от модела/.test(note||''))note=[note,L('Local guide · model reply unavailable.','Водена проверка · без отговор от модела.')].filter(Boolean).join('\n');
    // A guide owns probe selection, accepted observations and battery classification.
    // Always send turns to a selected model. Keep its useful explanations on follow-ups.
    if(!safetyHold&&!guarded&&!missingPage&&!documentary&&candidate.starting&&after.status==='rest'&&!advice){
      const changedStep=JSON.stringify(before.starting)!==JSON.stringify(candidate.starting);
      const controlled=res.explanation||changedEvidence||(changedStep&&before.starting)||summary||action||(!question&&candidate.starting.sound==='silent');
      if(controlled||(!generated&&res.include)){
        generated='';note='';
        response=summary?D.summary(candidate):[res.lead,res.include?after.msg:''].filter(Boolean).join('\n')||after.msg;
      }
    }
    if(!response&&!note)response=after.msg;
    if(!generated&&!action&&!changedEvidence&&!advice&&!guarded&&!failure&&question&&
        /didn’t recognize a new reading|Не разпознах ново показание/.test(response)){
      response=L('I do not have a specific answer to that question. I kept your readings unchanged.','Нямам конкретен отговор на този въпрос. Показанията остават непроменени.');
      note=after.msg;
    }
    if(!safetyHold&&changedEvidence&&candidate.priorSet&&['test','done'].includes(after.status)&&!candidate.focus){
      const k=candidate.last,old=candidate.priorSet[k],now=candidate.values[k];
      if(Number.isFinite(old)&&Number.isFinite(now)){
        const comparison=L('Previous → current','Предишна → текуща')+'  ·  '+pair(k)+'   '+V(old)+' → '+V(now);
        note=[comparison,note].filter(Boolean).join('\n');
      }
    }
    // A reference question must not turn into a measurement request.
    if(sources[0]?.manual&&bookQuestion&&!missingPage&&!guarded&&!action&&!changedEvidence&&!safetyHold&&
        /according to|(?:fluke|yuasa|denso)|какво (?:казва|пише)|според |conductance|проводимост/i.test(raw)){
      if(!generated){response=sources[0].body;note='';}
      else if(note===after.msg)note='';
      if(sources[0].key==='fl'&&sources[0].page===3&&generated)
        note=L('Voltage drop = current × resistance. With no current, even a poor connection can show zero drop.','Пад на напрежение = ток × съпротивление. Без ток дори лоша връзка може да покаже нулев пад.');
    }
    if(sources[0]?.suggested&&question&&!changedEvidence&&!guarded&&!safetyHold&&!missingPage&&!action&&
      (concept||!advice&&!res.include)){
      if(!generated)response=L('One possible explanation. ','Възможно обяснение. ')+sources[0].body;
      if(concept||!generated)note='';
    }
    if(sources.length&&bookQuestion&&!generated&&!missingPage&&!guarded&&!action&&sources[0].local){
      note=L('PDF match · ','Намерено в PDF · ')+sources[0].name+L('. Open Sources to check the original.','. Отвори „Източници“ за оригинала.');
    }
    const guideQuestion=question&&sources[0]?.manual&&!guarded&&!changedEvidence&&!safetyHold&&!missingPage&&!action;
    // The local model receives every turn. Quoted case facts come from the ledger only.
    if(follow&&!safetyHold){
      response=follow.answer;note=follow.note;generated='';
      if(follow.type==='workshop'||!D.recorded(candidate).length&&!candidate.kind)sources=[];
    }
    const signalDemo=follow?.type==='signalHelp'||guideQuestion&&sources[0].key==='dn'&&sources[0].page===33;
    // Concrete counterexample to an apparently clean voltage-drop test. Never log the example.
    if(guideQuestion&&sources[0].key==='fl'&&sources[0].page===3&&
       /little|hardly|barely|low |no |zero|without|small|hide|miss|няма|малък|слаб|без |нул|скри|почти/.test(input)){
      const answer=L('Low current can hide a bad connection. For example, 0.02 Ω drops just 0.002 V at 0.1 A, but 0.40 V at 20 A.','При малък ток лошата връзка може да остане незабелязана. Например при 0,02 Ω падът е само 0,002 V при ток 0,1 A и достига 0,40 V при 20 A.');
      if(!generated||!/(?:hid[e]+|hidden|appear|seem|zero|tiny|miss|undetect|conceal|too small|незабеляз|скри|нулев|изглежда)/i.test(generated)){
        response=answer;generated='';note='';
      }else note=answer;
    }
    book.log.push({signalDemo,type:advice?.type,sources,old:before,prev,milli,user:raw,action,response,note,model:!!generated,warning:safetyHold||!generated&&['stop','check'].includes(after.status)});
    if(book.log.length>120)book.log.shift();
    if(chatting){
      draw();
      if(window.innerWidth>=831)$('words').focus({preventScroll:true});
    }
  }
  function resultLabel(now,old){
    return [old.mode!==now.mode&&now.mode&&now.mode!=='unknown'&&D.chip(now.mode),
      old.engine!==now.engine&&now.engine&&D.chip(now.engine)].filter(Boolean).join(' · ');
  }
  function save(){
    const s=book.s,p=D.plan(s);
    const lines=['One More Test  /  12 V  ·  '+(s.demo?L('SYNTHETIC EXAMPLE','УЧЕБЕН ПРИМЕР'):L('Personal notes','Личен запис')),
      new Date().toLocaleString(lang==='bg'?'bg-BG':'en-GB'),
      L('System ','Система ')+(s.mode||'?')+' · '+(s.stable?L('steady load confirmed','потвърдени еднакви условия'):L('conditions unconfirmed','непотвърдени условия')),
      '',...(s.priorSet?[...D.previousRows(s),'',L('Current notes','Текущи записи')]:[]),...D.recorded(s).map(e=>D.describe(...e)),'',p.msg,'',t('safe'),t('modelnote'),t('refnote'),''];
    for(const row of book.log)lines.push('> '+row.user,row.response,row.note||'',...(row.sources||[]).filter(r=>!r.local).map(r=>r.name+' '+(r.original||r.url)),'');
    const a=el('a','');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));a.download=s.demo?'OneMoreTest-example.txt':'OneMoreTest-notes.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  $('manualHub').onclick=()=>Handbook.dialog(activeModel(),draw);
  $('chatTab').onclick=()=>setMode('chat');
  $('chatBack').onclick=undo;$('chatNew').onclick=reset;$('sample').onclick=sample;$('chatSave').onclick=save;
  $('jump').onclick=()=>document.querySelector('.bench').scrollIntoView({block:'start',behavior:'smooth'});
  // Embedded previews can disallow native form submission. Both inputs work locally.
  const sendDraft=()=>send($('words').value);
  $('send').onclick=sendDraft;
  $('cancelModel').onclick=()=>cancelReply();
  $('talkState').onclick=()=>{
    if(!activeModel())return;
    if(busyText)cancelReply('continue');
    quickOnly=!quickOnly;modelFailure=false;draw();
  };
  $('talkState').onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();$('talkState').click()}};

  document.addEventListener('keydown',e=>{if(chatting&&busyText&&e.key==='Escape')cancelReply()});
  $('words').oninput=prompt;
  $('words').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendDraft()}};
  return {draw,select,hint,reading,prompt,inPractice,labPair,drawLab,touch,dial,placing};
})();
populate();
if(document.documentElement.dataset.practice==='yes'||location.hash==='#practice')$('sample').click();

if(document.documentElement.dataset.demo==='starter'||new URLSearchParams(location.search).get('demo')==='starter')StarterBoard.openLab();
else if(document.documentElement.dataset.demo==='yes'||new URLSearchParams(location.search).get('demo')==='1')startStory(0);
