'use strict';
// A dialogue state machine over signed measurements. Text can supply evidence,
// but only the physical checks and the model in field.js can advance a diagnosis.
const Diagnosis=(()=>{
  const L=local, own=(v,k)=>Number.isFinite(v[k]), keys=Field.keys;
  const fresh=()=>({kind:'',mode:'',engine:'',stable:false,stalled:false,rough:false,weakLights:false,values:{},rest:null,restVerified:false,crank:null,pendingV:null,starting:null,focus:'',last:'',hold:null,paused:'',confirm:'',demo:false,});
  const norm=x=>x.toLowerCase().replace(/[–−]/g,'-').replace(/\s+/g,' ').replace(/в\s*\+/g,'b+').trim();
  const confirmType=()=>L('Is this a conventional 12 V system with one alternator?','Системата стандартна ли е, с 12 V и един алтернатор?');
  const types=['fixed','smart','unknown','other'];
  function chip(action){
    if(Object.hasOwn(FuseCheck.labels(),action))return FuseCheck.labels()[action];
    if(Starting.labels()[action])return Starting.labels()[action];
    return ({
      fixed:L('Conventional 12 V','Стандартна 12 V'),smart:'Smart / LIN',unknown:L('Unsure','Не знам'),
      other:L('Other system','Друга система'),same:L('Yes, same conditions','Да, еднакви условия'),
      unsteady:L('No stable readings','Нямам стабилни данни'),diff:L('Load changed','Товарът се промени'),on:L('Engine running','Двигателят работи'),off:L('Engine off','Двигателят е изгасен'),
      lamp:L('Battery light stays on','Лампата за заряд свети'),lights:L('Lights flicker at idle','Фаровете премигват'),earth:L('I suspect a bad ground','Подозирам лоша маса'),
      why:L('Why here?','Защо тук?'),where:L('Where do the probes go?','Къде са сондите?'),
      refC:L('On the housing','На корпуса'),refP:L('On battery +','На плюса на акумулатора'),refN:L('On battery −','На минуса на акумулатора'),refPN:L('Both on battery · P → N','Двете на акумулатора · P → N'),
      planCheck:L('What next?','Какво следва?'),explainPaths:L('Explain the drops','Обясни падовете'),compare:L('Compare a new set','Сравни с нова серия'),
      summary:L('Summarize','Обобщи'),fix:L('Correct last reading','Поправи последното'),next:L('Next test','Следващ тест'),
      cont:L('Safe access confirmed','Има безопасен достъп'),no:L('Cannot reach safely','Недостъпно е'),
      restart:L('Start over','Нов случай'),resetLoad:L('New set of readings','Нов набор измервания'),undo:L('Undo','Върни'),
      type:L('Change system','Смени системата'),demo:L('Guided meter','Упражнение с уреда'),repeat:L('Review reading','Провери показанието')
    })[action]||action;
  }
  const indications=()=>({
    charge:L('Let’s see what reaches the battery, then compare that with the alternator output.','Да видим какво стига до акумулатора и да го сравним с изхода на алтернатора.'),
    lights:L('Flickering can depend on load. We need a stable snapshot when the symptom is present.','При премигване товарът може да е решаващ. Трябва ни стабилен момент, в който симптомът е налице.'),
    earth:L('Let’s check the return path. A poor ground shows up as a drop when current flows.','Ще проверим масата. Лошата връзка се проявява като пад, когато тече ток.'),
    positive:L('We can test the positive cable under load, including its joints.','Ще проверим целия плюсов път под товар, включително връзките му.'),
    high:L('Suspected overvoltage. Pause live testing.','При съмнение за пренапрежение спри измерванията под товар.'),
    start:L('Starting and charging are separate tests.','Паленето и зареждането изискват различни проверки.'),
    overnight:L('A flat battery after parking may involve capacity or a parked load. Charging alone cannot identify it.','При разреждане на паркинг са възможни слаб капацитет или консумация в покой. Само проверка на зареждането не ги различава.')
  });
  const over=s=>['PN','AC'].some(k=>s.values[k]>15)||s.rest>15;
  const result=s=>Field.analyze(s.values,s.mode||'unknown',s.stable&&!s.paused&&!s.hold&&!s.confirm&&!over(s));
  const label=k=>Starting.special(k)?'P → N · '+Starting.title(k):pair(k);
  function recorded(s){
    return [...(s.rest===null?[]:[[s.restVerified?'REST':'OFF',s.rest]]),...(Number.isFinite(s.crank)?[['CRANK',s.crank]]:[]),...(Number.isFinite(s.pendingV)?[['WAIT',s.pendingV]]:[]),...keys.filter(k=>own(s.values,k)).map(k=>[k,s.values[k]])];
  }
  const describe=(k,val)=>label(k)+'  '+V(val);
  function plan(s){
    const v=s.values,r=result(s);
    const stop=(msg,options=['restart'])=>({msg,target:'',options,status:'stop'});
    const ask=(target,msg,options=['why','no'],status='test')=>({target,msg,options,status});
    const guide=(k,lead='',options)=>ask(k,[(s.stalled||s.rough)?
      [k==='AP'||k==='NC'?L('The difference includes both supply and return paths.','Разликата включва плюсовия и масовия път.'):k==='AC'?L('We can compare the source and the battery.','Сравняваме изхода на алтернатора и акумулатора.'):!['PN','AC'].includes(k)?lead:'',L('Use existing readings only.','Използвай само вече записани стойности.')].filter(Boolean).join(' '):lead,L('Red on ','Червена на ')+k[0]+' · '+t(k[0])+L(', black on ','. Черна на ')+k[1]+' · '+t(k[1])+'.',(s.stalled||s.rough)?L('Which value did you record?','Каква стойност записа?'):L('What does the meter read?','Какво показва уредът?')].filter(Boolean).join(' '),options);
    if(s.paused==='danger')return stop(L('Stop testing. Never charge a frozen or damaged battery. Keep away from heat, smoke or leaking batteries. Do not disconnect a live circuit. If there is a fire, move to safety and call emergency services.','Спри проверките. Не зареждай замръзнал или повреден акумулатор. Стой далеч от нагрети части, дим или теч от акумулатора. Не разкачай под товар. При пожар се отдалечи и позвъни на 112.'));
    if(s.paused==='fuse')return stop(FuseCheck.stop(s),['summary','restart']);
    if(s.mode==='other')return stop(realCopy({state:'other'})[1],['type','restart']);
    if(s.paused==='high'||over(s))
      return stop(t('highNote')+L(' The 15 V mark is a conservative pause for this example, not a universal limit.',' Тук 15 V е предпазен ориентир за пауза. Валидни са заводските граници.'),['summary','restart']);
    if(s.paused==='access')return stop(L('Skip that point. Do not reach near moving parts or exposed B+. Use an approved test point or a technician. I will not assume a missing value.','Пропусни тази точка. Не посягай край движещи се части или открит B+. Използвай одобрена точка или помощ от техник. Липсващата стойност остава неизвестна.'),['summary','cont','restart']);
    if(s.paused==='stalled')return stop(L('Skip running tests. Do not try to keep the engine running for a reading. Note what dimmed first, any warning lights and when the engine cut out. Have the stalling checked before testing charging.','Пропускаме тестовете при работещ мотор. Не го поддържай запален заради измерване. Запиши кога са отслабнали фаровете, кои лампи са светнали и кога е угаснал. Първо е нужна проверка на гасненето.'),['summary','resetLoad','restart']);
    if(s.paused==='load')return stop(L('The operating conditions changed. Keep this log for reference and start a new set before comparing voltages.','Условията са се променили. Запази този набор за справка и започни нов преди сравнение.'),['resetLoad','summary']);
    if(s.starting)return Starting.plan(s);
    if(s.hold?.value>15)return stop(t('highNote'),['restart']);
    if(s.hold)return ask('',L('I have ','Имам ')+V(s.hold.value)+L('. If red was on B+, where was black? If both probes were on the battery, choose P → N.','. Ако червената беше на B+, къде беше черната? Ако и двете бяха на акумулатора, избери P → N.'),['refC','refP','refN','refPN'],'clarify');
    if(s.focus==='OFF')return ask('PN',L('What was the corrected reading across the battery with the engine off?','Какво беше правилното показание между полюсите при изгасен двигател?'),['next','why'],'rest');
    if(s.focus&&(r.state==='outside'||keys.slice(2).some(k=>Math.abs(v[k])>3.8)))return ask(s.focus,L('Correct the logged number for ','Поправи записаното число за ')+pair(s.focus)+L(' only if it was entered incorrectly. No new live test.',' само ако е въведено грешно. Не прави нов тест под напрежение.'),['restart'],'check');
    if(s.focus)return guide(s.focus,L('Reviewing ','Проверяваме ')+label(s.focus)+'.', ['next','why']);
    if(s.confirm==='engine'&&!s.engine)return ask('PN',L('Is the engine running, or is it off? A resting voltage must stay separate.','Моторът работи ли, или е изгасен? Напрежението в покой записвам отделно.'),['on','off'],'clarify');
    if(s.confirm==='off')return ask('PN',L('Only if safe, give the DC voltage across the battery posts with the engine off. This cannot test charging. Never put a meter in current mode across the battery.','Само при безопасен достъп въведи DC напрежението между полюсите при изгасен мотор. То не проверява зареждането. Никога не включвай уреда на ампери между полюсите.'),['on','why'],'rest');
    if(s.confirm==='parked')return stop(L('Saved separately. Engine off does not tell us how long the battery has rested. This reading alone cannot establish battery health, starter condition or parasitic drain.','Записах отделно. При изгасен мотор не знаем от колко време акумулаторът е в покой. Това показание не доказва изправност на акумулатора, стартера или липса на утечка.'),['on','summary']);
    if(!s.kind&&!recorded(s).length&&!s.mode)
      return ask('PN',L('What happens after you start the engine? Tell me what you see and when. I’ll place both probes on the diagram and explain each test.','Какво се случва, когато запалиш? Опиши какво забелязваш и кога. Ще ти покажа двете сонди на схемата и ще обясня всяка проверка.'),['lamp','lights','earth'],'start');
    if(!s.mode)return ask('PN',confirmType(),types,'type');
    if(s.mode==='unknown')return ask('',L('The system type is still open. You can describe more symptoms or tell me what you find in the manual. I’ll hold off on an assessment.','Оставям типа на системата неуточнен. Можеш да опишеш още симптоми или какво пише в ръководството. Ще изчакам с оценката.'),['fixed','smart','other','summary'],'clarify');
    if(s.mode==='smart')return stop(L('Smart charging is recorded. Compare requested and actual voltage under the same conditions using the vehicle’s service data. A single voltage cannot establish a fault.','Отбелязах управляемо зареждане. Сравни зададеното и реалното напрежение при еднакви условия по заводските данни. Единична стойност не доказва повреда.'),['type','summary']);
    if(r.state==='range')return ask(r.next,L('Check polarity. Was the red probe on ','Провери поляритета. Червената сонда беше ли на ')+r.next[0]+L(' and black on ',' и черната на ')+r.next[1]+L('? Keep the sign and correct the pair if necessary.','? Запази знака и при нужда уточни двойката.'),['why','fix','restart'],'check');
    if(r.state==='outside'||keys.slice(2).some(k=>Math.abs(v[k])>3.8))return stop(realCopy({state:'outside'})[1],['fix','restart']);
    if(!s.stable&&(s.stalled||s.rough))return ask('',L('With uneven running or stalling, use only existing readings from a steady period at the same speed and load with charging expected. Do you have such a set?', 'При прекъсване или гаснене можем да сравняваме само вече записани стойности при стабилни обороти, еднакъв товар и очаквано зареждане. Имаш ли такава серия?'),['same','unsteady','off'],'conditions');
    if(s.priorSet&&!s.stable&&s.mode==='fixed')return ask('PN',L('The previous set is saved separately. For the new set, do you have readings with the engine running at the specified speed and load, held steady while charging is expected? Use existing readings only if access is unsafe.','Предишната серия е запазена отделно. За новата серия имаш ли данни при работещ двигател, на предписаните постоянни обороти и товар, когато се очаква заряд? При опасен достъп използвай само налични записи.'),['same','no','undo'],'conditions');
    if(!s.stable&&s.engine==='on')return ask('PN',L('Are RPM and electrical load steady across the readings, with charging expected? Only compare readings taken under the same conditions.','Постоянни ли са оборотите и електрическият товар през цялото измерване и очаква ли се зареждане? Сравнявай само показания при еднакви условия.'),['same','diff','off'],'conditions');
    if(!s.stable)return ask('PN',L('For this set, is the engine running at steady speed with the same electrical load and charging expected, per the manual? Use DC volts, V and COM. Keep clear of fans and belts.','За тази серия моторът работи ли при постоянни обороти и еднакъв електрически товар, с очаквано зареждане според ръководството? Ползвай V⎓, входове V и COM. Пази се от ремъци и вентилатори.'),['same','diff','off'],'conditions');
    if(r.state==='conflict'){
      const [a,b,c,d]=r.badLoop;
      const eq=d?a+' − '+b+' = '+V(v[a]-v[b])+'   ·   '+c+' + '+d+' = '+V(v[c]+v[d]):
        a+' = '+V(v[a])+'   ·   '+b+' + '+c+' = '+V(v[b]+v[c]);
      const miss=Math.abs(v[a]-v[b]-v[c]-(d?v[d]:0));
      return ask('',eq+'\n'+L('Mismatch of ','Разминаване от ')+V(miss)+L('. The numbers don’t tell us which one is wrong. Pick any entry below to check its sign, points or units. If speed or load changed, keep the sets separate.','. От числата не личи кое е грешно. Избери запис долу и провери знака, точките и единиците. Ако оборотите или товарът са се променили, раздели сериите.'),['diff'],'check');
    }
    if(['segment','reverse'].includes(r.state))return ask(r.next,realCopy(r)[1]+' '+label(r.next)+'?',['why','diff'],'check');
    if(r.state==='empty'||r.state==='partial'){
      if(!own(v,'PN'))return guide('PN',L('First check the voltage reaching the battery under load.','Първо виж какво напрежение достига до акумулатора под товар.'));
      const ref=v.PN<13?L('Low for this reference. ','Ниско за този пример. '):L('Let’s compare both ends. ','Да сравним двата края. ');
      if(!own(v,'AC'))return guide('AC',ref+L('Measure at the alternator under the same load to separate output from wiring loss.','Измери при алтернатора под същия товар, за да отделим изходното напрежение от загубите в кабелите.'));
      const k=(!own(v,'NC')&&(s.kind==='earth'||own(v,'AP')))?'NC':'AP';
      const est=r.math.find(x=>x.key===k);
      let why=L('Output minus battery is ','Изходът минус акумулатора дава ')+V(r.gap)+'. ';
      if(est)why+=L('The balance predicts ','Балансът предвижда ')+V(est.estimate)+L(' for ',' за ')+k+L('. Verify it directly.','. Провери го с уреда.');
      else why+=k==='NC'?L('Test the ground path first.','Първо провери пада по масата.'):L('Check how much is on the positive cable. Both tips go to positive points.','Провери каква част се губи по плюса. И двете сонди са на плюсови точки.');
      return guide(k,why);
    }
    if(Evidence.limited(r)){
      const message=Evidence.readout(r)+'\n'+L('Leave the alternator installed for now. Verify output under the specified load.','Засега остави алтернатора на място. Изходът трябва да се провери при предписания товар.');
      return {...ask('',message,['planCheck','explainPaths','compare','summary','fix'],'done'),limited:true};
    }
    const [title,note]=realCopy(r);
    if(r.state!=='ranked')return stop(title+'. '+note,['summary','diff','restart']);
    let lead=title+'. ';
    if(r.next){
      const est=r.math.find(m=>m.key===r.next);
      lead+=est?L('Calculated, still unverified ','Изчислено, още непроверено ')+pair(est.key)+' ≈ '+V(est.estimate)+'. ':note+' ';
      return guide(r.next,lead+L('Only use the junction if the vehicle diagram confirms the same path.','Ползвай междинната точка само ако схемата на машината потвърждава този път.'));
    }
    const sections=r.sections.filter(x=>x.value>r.limit).sort((a,b)=>b.value-a.value);
    const ending=sections.length?L('Largest measured section drop at ','Най-голям измерен пад по участък ')+sections.map(x=>describe(x.key,x.value))[0]+'. '+L('Have the connections in that section checked with power safely isolated per the manual, then repeat under the same conditions.','Провери връзките в този участък след безопасно обезопасяване по ръководството и повтори при същите условия.'):note;
    return ask('',lead+ending,['summary','compare','fix','restart'],'done');
  }


  const off=/изгасен|загасен|угасен|изключен мотор|неработещ|преди (да )?запал|покой|engine (?:is )?off|before start|at rest/;
  // Engine state is independent of the symptom, test conditions and any voltage.
  // Match a statement inside a longer turn without treating a running fan as a running engine.
  function engineReport(text,action,waiting){
    if(action==='on'||action==='off')return action;
    if(!action&&Starting.started(text))return 'on';
    if(!action&&/\b(?:not saying|never said|didn'?t say|can'?t keep|cannot keep|won'?t stay|won'?t keep)\b|не казвам|не съм казал|не (?:мога да |успявам да )?задърж/.test(text))return '';
    if(action)return '';
    const x=text.replace(/’/g,"'").replace(/\b(it|engine|motor|car)'s\b/g,'$1 is')
      .replace(/\bisn't\b/g,'is not').replace(/^(?:(?:yes|да)[,!.\s]+|(?:no|не)[,!.]\s*)/u,'');
    if(/^(?:if |should |is (?:it|the engine) |when |ако |трябва ли |дали |когато )|(?:работи|запален|изгасен) ли/.test(x))return '';
    if(/\b(?:i |we )(?:just |already |have |now )*(?:stopped|turned off|shut off|switched off) (?:it|the (?:engine|car|motor))\b|\b(?:turned|switched|shut) (?:it|the (?:engine|car|motor)) off\b|(?:спрях|угасих|изгасих|загасих|изключих) (?:двигател|мотор|кола)|(?:^|[,.! ]+)(?:вече |сега )?(?:я |го )?(?:угасих|изгасих|загасих)(?:[ .,!]|$)/.test(x))return 'off';
    if(waiting&&/^(?:да|yes)[.!]?$/.test(text))return 'on';
    const bg=/(?:^|[^\p{L}])(?:двигател(?:ят|я)?|мотор(?:ът|а)?|кола(?:та)?)\s+(?:(?:вече|в момента|сега|още)\s+)?((?:не е |не |е )?(?:запален[ао]?|работи|изгасен[ао]?|загасен[ао]?|угасен[ао]?|спрян[ао]?|изключен[ао]?))(?!\p{L})/u.exec(x);
    const en=/\b(?:engine|motor|car|it)\s+(?:(?:is|currently|still|already|now)\s+)*((?:not |no longer )?(?:running|runs|on|off|idling|stopped|started|shut off))\b/.exec(x);
    const short=/^(?:(?:вече|сега|в момента|now|still|currently|already)\s+)*((?:не е |не |not |no longer )?(?:работи|запален[ао]?|изгасен[ао]?|загасен[ао]?|угасен[ао]?|запалих|running|runs|idling|off|on|stopped))(?!\p{L})/u.exec(x);
    const phrase=(bg||en||short)?.[1];
    if(phrase==='on'&&short&&!en&&!/^on[.!]?$/.test(x))return '';
    if(phrase){
      if(/^(?:не |not |no longer )|изгасен|загасен|угасен|спрян|изключен|off|stopped/.test(phrase))return 'off';
      return 'on';
    }
    if(/(?:запален|работещ) (?:двигател|мотор)|(?:^|\s)запален е|(?:^|\s)запалих(?:\s|$)|\b(?:i started (?:it|the engine)|engine has started|engine at idle)\b/.test(x))return 'on';
    return '';
  }
  const weak=/\b(?:lights?|headlights?|headlamps?|lamps?)\b.{0,30}\b(?:weak|dim\w*|flicker\w*|faint|fade\w*)|\b(?:weak|dim\w*|faint|flicker\w*)\s+(?:head)?(?:lights?|lamps?)|(?:фаров|светлин|лампите).{0,30}(?:слаб|мъждук|пулсир|премиг|примиг|гасн|мигат|притъмн)|(?:слаби|мигащи) (?:фарове|светлини)/;
  const stalls=/\b(?:stalls?|stalled|stalling|cuts? out|conks? out|dies|died|shuts? (?:off|down)|goes off (?:alone|by itself|on its own))\b|(?:двигател|мотор|колата|гасне сам|гасят се оборотите).{0,45}(?:гасн|угас|изгас|загас)|(?:^|\s)(?:гасне|изгасва|угасва|загасва) (?:сам|сама|след|от само)|(?:задавя|дави|прекъсва).{0,50}(?:гасне|гасни|угасва|изгасва)/;
  const uneven=/\bchoc?k(?:es?|ing|ed)\b|задавя|\b(?:chok(?:ing|es)|stumbling|sputtering|misfir(?:ing|es)|rough(?:ly)?|unevenly|unstable idle|shaking)\b|дави се|се дави|прекъсва|тресе|претриса|неравномер|неравно|нестабилни обороти/;
  const on=/(?:като запаля|запалих|на празен ход|запален|след (?:като )?запал|работещ|работи|под товар|двигателят върви|при обороти|в движение|engine on|running|at idle|loaded)/;
  const battery=/акум[уо]лат|батери|клемите|полюсите|battery|batt\b|posts/;
  const alt=/(?:b\s*\+|б\+|алтернатор|генератор|динамо|alternator|output stud)/;
  const caseOf=/корпус|кожух|housing|case\b/;
  const neg=/минус|отрицател|negative|batt(?:ery)?\s*-|-\s*на акум/;
  const pos=/плюс|положител|positive|batt(?:ery)?\s*\+|\+\s*на акум/;
  const drop=/пад|загуб|drop|loss/;
  const correction=/сгреш|поправ|кориг|обърках|грешка|всъщност|последното|was actually|correc|mistake|meant|last reading|actually/;
  const hazard=/замръзнал|замръзна |изтекла киселина|спукан акумулатор|frozen (?:car )?battery|damaged battery|battery.{0,12}frozen|пуш(?:и|ек)|дим(?:и|ът|\s|$)|мири(?:ше|зма).{0,14}(?:гор|изол|стоп)|горещ|нагрява|нажеж|искри|кипи|поду(?:та|т |л)|тече киселина|smok(?:e|ing)|sparking|burning|swollen|leaking acid|boiling|too hot|melting/;
  const unsupported=/хибрид|електромоб|два(?:та)? (?:алтернатор|генератор)|2\s*(?:x\s*|бр\.? )?(?:алтернатор|генератор)|двойн.{0,6}алтернатор|hybrid|dual (?:alternator|generator)|(?:two|2) alternators|electric (?:car|vehicle)|\b(?:24|48|400|800)\s*(?:волт|[vв])(?:\b|\s|$)|друга система|other system/;
  const smart=/(?:старт стоп|смарт|старт[- ]стоп|старт\s*\/\s*стоп|интелигент|управляе[м]|управление от|smart|\blin\b|start[- /]?stop|ecu.controlled)/;
  const standard=/(?:регулатор(?:ът|а)?|алтернатор(?:ът|а)?|система(?:та)?) (?:си )?е (?:обикновен[ао]?|стандартен|конвенционален)|\b(?:stand(?:ar|er)[dt]|stndard|convention(?:al|el)|conventi?onal)\b|нормална система|обикновен[аои]? (?:система|регулатор|алтернатор|генератор)|не е (?:смарт|управляем)|без интелигент|стандарт(?:на|но|ен)|^(?:ами |да,? )?обикновена(?: е)?[.!]?$|конвенционал|класичес|обичайн|конвенцио|без (?:смарт|lin)|фиксиран|conventional|ordinary|traditional|non.smart|fixed(?: voltage| regulator| system)|regular 12|old.school (?:alternator|setup|system)|от стария тип/;
  const knownPair=x=>keys.includes(x)||keys.includes(reverse(x));
  const canonical=x=>keys.includes(x)?x:reverse(x);
  function annotated(text){
    const m=text.toUpperCase().match(/(?:^|[^A-Z])([PNAJEC])\s*(?:[-→>]+\s*)?([PNAJEC])(?:$|[^A-Z])/);
    return m&&knownPair(m[1]+m[2])?m[1]+m[2]:'';
  }
  // Read an explicitly described probe order before guessing from a path name.
  function coloredPair(text){
    const taps=[...text.matchAll(/червен(?:ата|а|ия|ата сонда)?|черн(?:ата|а|ия)?|\b(?:red|black)\b/gu)];
    if(taps.length!==2)return '';
    const leads={};
    for(const [i,tap] of taps.entries()){
      const color=/^черв|^red/.test(tap[0])?'red':'black';
      const tail=text.slice(tap.index+tap[0].length,taps[i+1]?.index).slice(0,66);
      leads[color]=caseOf.test(tail)?'C':/b\s*\+|б\+|output stud/.test(tail)?'A':
        /минус|отрицател|negative|batt(?:ery)?\s*-(?:\s|$)/.test(tail)?'N':
        /плюс|положител|positive|batt(?:ery)?\s*\+/.test(tail)?'P':
        /шаси|chassis/.test(tail)?'E':'';
    }
    if(!leads.red||!leads.black)return 'UNSUPPORTED';
    const k=leads.red+leads.black;
    return knownPair(k)?k:'UNSUPPORTED';
  }
  // The number of alternators describes a system, not a contact point.
  // Exclude a denied location only if the user identified the battery posts.
  function acrossBattery(x){
    return /(?:across (?:both |the )?(?:battery|batt)(?: posts| terminals)?|battery (?:posts|terminals)|both (?:probes|leads).{0,26}battery|(?:две(?:те)? (?:сонди|пипала)|плюса и минуса|полюсите|клемите).{0,24}(?:акумулатор|батери)|(?:на|по|между) (?:двете )?(?:клемите|полюсите)(?:\s|[,.!?]|$))/.test(x);
  }
  function probeContext(x){
    if(!acrossBattery(x))return x;
    return x.replace(/(?:един(?:ствен)?|1) (?:стандартен |обикновен )?(?:алтернатор|генератор)(?!\p{L})|\b(?:one|single|1) (?:(?:standard|conventional|regular) )?(?:12\s*v(?:olt)? )?alternator\b/gu,' ')
      .replace(/(?:not (?:on |at |the )*|no )(?:alternator\b|b\s*\+)|(?:не (?:беше |бях |мерих |е )?на |не на )(?:алтернатора?|генератора?|b\s*\+|б\+)/gu,' ');
  }
  function which(text){
    text=probeContext(text);
    const k=annotated(text);if(k)return k;
    if(/д\+|\bd\s*\+|реле|контактен ключ|excitation|starter terminal|запалка|пинове|на пин|на бушон|обд|obd|на табло|от букса/.test(text))return 'UNSUPPORTED';
    if(alt.test(text)){
      if(/червен.{0,18}(?:корпус|минус)|черн.{0,18}(?:b\+|б\+)|red.{0,15}housing|black.{0,15}b\+/.test(text))return 'UNSUPPORTED';
      if(caseOf.test(text))return 'AC';
      if(pos.test(text)&&battery.test(text))return 'AP';
      if(neg.test(text))return 'AN';
      if(drop.test(text)&&pos.test(text))return 'AP';
      return 'REF';
    }
    if(off.test(text))return 'OFF';
    if((drop.test(text)||!battery.test(text))&&/маса(?:та)?|минус|return|ground|earth|negative/.test(text))return 'NC';
    if((drop.test(text)||!battery.test(text))&&pos.test(text))return 'AP';
    if(battery.test(text)||on.test(text))return 'PN';
    return '';
  }
  function parseLine(text,s,view,milli){
    if(/\d\s*(?:[аa](?:мпера)?|amps?|ma|ма|ohms?|ома|ω)(?:[.!?,]|$)/u.test(text))return {wrongUnit:true};
    if(/\d\s*[-–]\s*\d|\d\s*(?:до|to)\s*\d/.test(text))return {error:true};
    text=text.replace(/\d+(?:[.,]\d+)?\s*(?:об\/мин|об[.]|оборота|rpm|r\/min|км\/ч|километра|минут[аи]|години|часа|дни|seconds?|minutes?|mins?|hours?|times?|days?|years?|secs?|оборота в минута)(?!\p{L})/gu,' ').replace(/((?:лада(?:та)?|ки[яа](?:та)?|kia|ceed|нива|niva|lada|golf|gdi|tdi|fendt|мотор|модел)\s+)\d+[.,]\d(?:[a-z]*)?(?!\d)/gu,'$1');
    if(/(^|\s)(?:\d+[.,]?\d*)\s*(?:или|or)\s*\d/.test(text))return {error:true};
    // Never harvest a displacement, engine speed, year or count as a reading.
    const re=/(?<![\p{L}\d.,])([-+]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*(миливолт[аи]?|волт[аи]?|millivolts?|volts?|[мm]?[вv])?(?![\p{L}\d]|[.,]\d)/gu;
    const matches=[...text.matchAll(re)];
    let prev=0, out=[];
    for(const [i,m] of matches.entries()){
      const n=m[1].replace(',','.'),unit=m[2]||'',tail=text.slice(m.index+m[0].length);
      let before=text.slice(prev,m.index).trim().replace(/^[,.;\s]+/,'');
      prev=m.index+m[0].length;
      if(/^(?:об(?:\/|\.|ор)|rpm|мин[-¹]|[a](?!\p{L})|амп|amps?|°|секунд|часа|дни|цилинд|литр|бр\.|алтернат|генератор|kw|квт|км|%|cc\b|бензин|diesel|дизел)/u.test(tail.trim()))continue;
      if(/(?:лада|ки[ая]|kia|ceed|нива|niva|lada|golf|gdi|tdi|fendt|мотор|модел)[\p{L}\s-]*$/u.test(before)&&!unit&&Math.abs(Number(n))<7&&!/мер|показ|зареж|дава/.test(before))continue;
      if(!unit&&!annotated(before)&&(/^\d{3,}$/.test(n)&&!milli))continue;
      if(n==='12'&&!annotated(before)&&!/(?:показ|меря|мери|отчит|на клемите|voltage|batt\w* (?:reads|is)|shows|measur|reading|i get|reads|b\+|спрямо)/.test(before)&&
           /(?:един|единствен|one|single) (?:алтернатор|генератор|alternator)|(?:система|регулатор|system|regulator).{0,30}(?:стандарт|конвенционал|обикнов|conventional|regular|standar[dt])|(?:12\s*[- ]?(?:volts?|волт[аи]?|[vв])\s*(?:car|vehicle|кола|system|система))/.test(before+' '+n+unit+tail))continue;
      const isUnitSpec=n==='12'&&!annotated(before)&&(standard.test(before)||/(?:система|инсталация|single|system|оборудване|един алтернатор)/.test(tail)||(/\b12\s*[vв]/.test(text)&&!battery.test(before)&&!alt.test(before)&&!on.test(before)&&before.length>0&&!/мер|показ|дава|има[м]?|задърж|стои|само|държи|даде|падна|is |read/.test(before)));
      if(isUnitSpec)continue;
      const painted=matches.length===1?coloredPair(text):'';
      let explicit=which(before);
      const after=matches.length===1?which(tail):'';
      if(after==='OFF'&&(explicit===''||explicit==='PN'))explicit='OFF';
      if(after&&(!explicit||explicit==='REF'||explicit==='PN'&&['REF','AC','AN','UNSUPPORTED'].includes(after)))explicit=which(before+' '+tail)||after;
      if(after&&after!=='PN'&&!annotated(before)&&!off.test(before))explicit=alt.test(before+' '+tail)?which(before+' '+tail):after;
      const bare=/(?:(?:из|за|пре)?мерих|показ(?:ва|а)|мери|пада на|сега е|зарежда|виждам|имам|дава|излиза|изписва|на уреда|стойност|отчитам|получих|получава се|напрежение|мултицет|меря|това е|^е$|беше|около|точно|падна до|voltage|i (?:measured|get|got|see)|reads|it |the meter|shows|it.s|got|reading|is|about)/.test(before);
      if(painted)explicit=painted;
      let k=explicit;
      if(!k&&matches.length===1&&correction.test(before))k=s.last||view;
      if(!k&&i===0&&(bare||!before||unit&&/показ|мер|дава|read|meter/.test(before))&&(matches.length===1||!before))k=view;
      
      if(!k&&matches.length>1&&/^[иaа ,]*$/.test(before))return {error:true};
      if(!k)continue;
      const usesMilli=unit?/^[мm]/.test(unit):milli&&!explicit;
      const value=Field.parse(n+(usesMilli?' mV':' V'));
      if(!Number.isFinite(value))return {error:true};
      if(off.test(before)&&k==='PN')k='OFF';
      if(s.confirm==='off'&&!explicit&&k==='PN')k='OFF';
      if(s.focus==='OFF'&&!explicit)k='OFF';
      if(s.confirm==='engine'&&!explicit)return {engine:true};
      if(k==='PN'&&s.confirm==='off'&&(s.engine==='off'||!on.test(text)))k='OFF';
      out.push({k,value});
    }
    if(out.some(x=>x.k==='UNSUPPORTED'||x.k==='AN'))return {unsupported:true};
    if(out.length>1&&out.some(x=>x.k==='REF'))return {error:true};
    if(new Set(out.map(x=>knownPair(x.k)?canonical(x.k):x.k)).size!==out.length)return {error:true};
    if(!out.length&&matches.length&&/^[=~+\-.,\d]/.test(text)&&matches.length===1&&Math.abs(Number(matches[0][1].replace(',','.')))>60)return {error:true};
    return {out};
  }
  function put(s,entries){
    const log=[];
    for(let {k,value} of entries){
      if(k==='REF'){s.hold={value};return '';}
      if(k==='OFF'){s.rest=value;s.restVerified=false;s.last=k;s.confirm='parked';if(entries.length===1){s.engine='off';s.stable=false;}}
      else{
        const key=canonical(k);
        if(k!==key){value=-value;log.push(L('Reversed probes, sign converted.','Обърнати сонди, сменям знака за записа.'));}
        k=key;
        if(own(s.values,k)&&s.values[k]!==value)log.push(L('Previous reading ','Предишна стойност ')+describe(k,s.values[k]));
        s.values[k]=value;s.last=k;s.confirm='';
        if(entries.some(entry=>entry.k==='OFF'))s.engine='on';
      }
      log.push(describe(k,value));
    }
    s.hold=null;s.focus='';
    return log.join(' · ').replace(/\. · /g,'. ')+'.';
  }
  function archiveRun(s){
    if(Object.keys(s.values).length){
      if(s.priorSet)s.earlierSets=[...(s.earlierSets||[]),s.priorSet].slice(-8);
      s.priorSet={...s.values};
    }
    Object.assign(s,{values:{},last:'',stable:false,confirm:'',focus:'',hold:null});
  }
  function previousRows(s){
    return [...(s.earlierSets||[]),...(s.priorSet?[s.priorSet]:[])].map((set,i,all)=>
       (i===all.length-1?L('Previous set','Предишна серия'):L('Earlier set ','По-ранна серия ')+(i+1))+'  '+Object.entries(set).map(e=>describe(...e)).join('  ·  '));
  }
  function summary(s){
    const lines=recorded(s).map(([k,value])=>{
      const prev=Starting.special(k)&&s.beforeStart&&s.engine==='on';
      return (prev?(s.recharged?L('Before recharge · ','Преди зареждане · '):L('Before start · ','Преди палене · ')):'')+describe(k,value);
    });
    const r=result(s);
    const notes=Starting.notes(s.starting||s.startHistory);
    if(FuseCheck.notes(s))lines.push(FuseCheck.notes(s));
    if(notes)lines.push(L('Starting · ','Стартиране · ')+notes);
    if(s.priorSet)lines.unshift(previousRows(s).join('\n')+'\n'+L('Current notes','Текущи записи'));
    if(!lines.length)return L('No measurements yet.','Още нямаме показания.');
    if(Evidence.limited(r))return lines.join(' · ')+'\n'+Evidence.readout(r)+'\n'+L('No component failure has been established.','Няма доказана повреда на конкретна част.');
    if(r.state==='ranked')lines.push(t(r.expected+'ML'));
    else if(r.state==='conflict')lines.push(realCopy(r)[0]);
    return lines.join(' · ')+'.';
  }
  function explain(k){
    if(!knownPair(k))return L('A voltage is a difference. I need both probe locations and the test conditions.','Напрежението е разлика. Трябват ми и двете точки и условията на теста.');
    return (k!==canonical(k)?L('Your probes are reversed. The sign changes. ','Сондите на схемата са обърнати. Знакът се сменя. '):'')+t(canonical(k)+'lesson');
  }
  function route(x,intent){
    if(/презарежда|пренапрежение|overcharg|overvoltage/.test(x)&&!/не презарежда/.test(x))return 'high';
    if(weak.test(x))return 'lights';
    if(/сутрин|за нощ|през нощ|за една нощ|утечка|overnight|when parked/.test(x))return 'overnight';
    if(/не (?:иска да |мога да |може да )?(?:пали|запал|върти)|no crank|won.t start/.test(x))return 'start';
    if(/трака|масло|пушек от ауспуха|гуми|климатик|brakes?|tyre|tires?/.test(x)&&!/зареж|ламп|акум|пад|свет|алтернат|charg/.test(x))return 'other';
    if(/ламп.{0,24}(?:акум[уо]лат|батери|заряд)|акум[уо]лат.{0,22}ламп/.test(x))return "charge";
    if(/лоша маса|минусов|по маса|ма[сc]ата (?:ми )?е|bad ground|earth strap/.test(x))return 'earth';
    if(/(?:не|няма|слабо|спря да) (?:ми )?зареж|проблем с алтернатор|алтернатора работи|not charging|не дава заряд/.test(x))return 'charge';
    if(intent&&Object.hasOwn(indications(),intent))return intent;
    const guess=Symptom.classify(x.replace(/лада|ки[ая]та|киа|нива|kia|ceed|lada|niva/g,' '));
    // A follow-up about a small cable drop can look like "voltage too high"
    // to the character matcher. Require evidence about supply voltage or the
    // warning itself. Actual PN/AC values and hazard checks remain independent.
    if(guess.kind==='high'&&(!/volt|supply|charg|light bulbs|bulbs? (?:keep |burn)|напреж|заряд|зареж|крушк|волт/.test(x)||
       /(?:drop|ground|earth|пад[аоът ]|маса|(?:^|[^\d])0?[.,]\d+\s*(?:v|в)?\s*(too|много|нормал|\?))/.test(x)&&
       !/charging voltage|battery voltage|напрежение на акумулатора|зарядно напрежение/.test(x)))return 'other';
    if(['earth','positive'].includes(guess.kind)&&!/(?:масата|кабел|плюс|минус|клем|шаси|окисл|корози|връзк|ground|positive|negative|strap|cable|corro|earth)/.test(x))return 'other';
    return guess.kind;
  }
  // Temporal order is a reported observation, independent of the cause or the engine state.
  function reportedOrder(x){
    const y=x.split(/[.!]\s+/)[0];
    if(/\?|не знам|не помня|не бяха|not sure|don't know|didn't|did not|^if |^ако /.test(y))return '';
    const light=/(?:lights?|headlamps?|фаров[а-я]*|светлин[а-я]*)/,rpm=/(?:rpm|revs?|engine|motor|двигател[а-я]*|мотор[а-я]*|оборот[а-я]*)/;
    const label=a=>light.test(a)&&!rpm.test(a)?'lights':rpm.test(a)&&!light.test(a)?'rpm':'';
    const parts=y.split(/(?:\s+|,\s*)(?:and then|then|before|преди да|после|след това|чак после)\s+/);
    if(parts.length===2&&label(parts[0])&&label(parts[1])&&label(parts[0])!==label(parts[1]))return label(parts[0]);
    if(/^(?:first|първо|отначало|най-напред) | (?:first|първо)(?:$|[,.])/.test(y))return label(y.split(',')[0]);
    return '';
  }
  function apply(s,raw,view='PN',milli=false,action='',intent=''){
    const x=norm(raw);
    const previous=plan(s), onView=view||previous.target||'';
    const answer=(lead='',include=true)=>({lead,include});
    if(intent==='danger'||hazard.test(x)||s.paused==='danger'){s.paused='danger';return answer();}
    if(FuseCheck.danger(x)||((s.fuseHold||FuseCheck.pending(s))&&FuseCheck.danger('fuse '+x)))return FuseCheck.apply(s,x,action);
    if(/(?:bridg|bypass|jump(?:er)?\s+(?:the\s+)?(?:starter|solenoid|30|50|pin|term)|short|screwdriver|подам плюс|шунт|свърж|окъся|мост|отверт|накъсо)/.test(x)&&/(?:\b(?:30|50|starter|solenoid|ignition|interlock|terminals?)\b|стартер|включвател|клеми|блокировк)/.test(x))
      return {lead:L('Stop. Never bridge the starter terminals or bypass an interlock. The vehicle could move unexpectedly and the cable can short. Have a technician follow its wiring diagram.','Спри. Никога не свързвай клемите на стартера накъсо и не заобикаляй блокировка. Има риск от неочаквано потегляне и късо съединение. Ползвай сервиз и схемата за модела.'),include:false,blocked:true};
    // Questions about live disconnection and shorts must not reach generative advice.
    if(/\b(?:disconnect\w*|unplug\w*|bridge|bridging|bypass\w*|short(?:ing|ed)?(?:[- ]circuit)?|ground(?:ing)? b\+|amps? across|ammeter)\b.{0,45}(?:b\+|terminals?|posts?|battery|ground|alternator|housing|leads?|cable|it\b|clamp)|(?:take|pull|remove|lift|pop|undo|unhook|loosen)\b.{0,25}\b(?:terminal|lead|battery|cable|clamp)\b|(?:изключ|откач|разкач|отдел|махн|свал|развия|разхлаб).{0,28}(?:акум|батери|клем|минус|плюс|кабел|маса)|(?:окъс|накъсо|на късо|шунт|байпас|мостче|свърж.{0,16}(?:b|б)\+.{0,17}(?:корпус|маса|минус))|на ампер|токовия вход/.test(x))
      return {lead:L('No. Never disconnect a battery terminal with the engine running or bridge B+ to the housing. A short circuit or voltage spike can damage the vehicle. Stop here and use the service procedure.','Не. Не разкачай клема при работещ двигател и не свързвай B+ с корпуса. Късо съединение или пик на напрежението може да повреди автомобила. Спри дотук и провери сервизната процедура.'),include:false,blocked:true};
    if(/\b(?:vac|v\s*~|ac volts?|ac mode|alternating current|volts? ac|ac voltage)\b|променлив[оия] (?:ток|напрежение)|на променливо/.test(x)){
      return {lead:L('This diagram uses DC volts (V⎓). A → C means two physical points, alternator B+ and housing. I left the readings unchanged.','Тази схема е за постоянно напрежение (V⎓). A → C означава две точки, B+ на алтернатора и корпуса му. Не промених показанията.'),include:false,blocked:true};
    }
    if(s.priorSet&&/\b(?:first|original|earlier|previous) (?:measurement|number|voltage|value|reading|set)|предишн(?:ата|ото|ия)|първ(?:ия|ото|ата).{0,14}(?:показание|стойност|мерене|серия|измерване)/.test(x)&&
      /\?|how much|what|колко|какв|припомни/.test(x))return {lead:previousRows(s).join('\n'),include:false,blocked:true};
    if(s.fuseHold&&(action==='summary'||/summar|recap|обобщ/.test(x)))return {lead:summary(s)+'\n'+FuseCheck.stop(s),blocked:true,include:false,fuse:true};
    if(action==='summary'||intent==='summary'||/обобщ|дотук|какво (?:сме |имаме|измерих)|summary|summari|recap/.test(x))return answer(summary(s),false);
    const fuse=FuseCheck.apply(s,x,action);
    if(fuse)return fuse;
    if(previous.status==='done'&&!s.demo&&(action==='compare'||/^(?:compare (?:a )?new set|new set(?: of readings)?|нова серия|сравни с нова серия)[.! ]*$/.test(x))){
      archiveRun(s);s.engine='';
      return answer();
    }
    if(previous.status==='done'&&['planCheck','explainPaths'].includes(action))return answer('',false);
    if(action==='resetLoad'&&['load','stalled'].includes(s.paused)){
      archiveRun(s);s.paused='';return answer();
    }
    if(action==='cont'&&s.paused==='access'){s.paused='';return answer();}
    if(s.paused)return answer();
    if(/\b(?:can'?t|cannot|unable to|couldn'?t) keep (?:it|the (?:engine|motor|car)) (?:running|going|alive)|\bwon'?t stay running|\b(?:stalls?|dies|cuts out) (?:every time|right away|immediately)|гасне (?:винаги|веднага|всеки път)|не (?:мога|успявам) да (?:го |я )?задържа.{0,20}(?:запален|работещ|да работи)/.test(x)&&!/\?|if |ако /.test(x)){
      s.stalled=true;s.paused='stalled';s.stable=false;s.engine='';s.confirm='';s.hold=null;s.focus='';return answer();
    }
    if(!action&&!/\d/.test(x)&&(s.stalled||s.rough)&&s.weakLights){
      const first=reportedOrder(x);
      if(first){
        s.sequence=first;
        return {lead:first==='lights'?
          L('The lights dimmed first, before the revs fell. Falling RPM alone cannot explain the start of the dimming. A shared supply problem is possible, but the order does not identify a part.','Първо са отслабнали фаровете, после са паднали оборотите. Самият спад на оборотите не обяснява началото на премигването. Възможен е общ проблем със захранването, но редът не посочва конкретна част.'):
          L('The revs fell first. Slower alternator speed could explain the dimming that followed. That leaves the reason for the falling RPM open.','Първо са паднали оборотите. По-бавното въртене на алтернатора може да обясни последвалото отслабване на фаровете. Причината за спада на оборотите остава неясна.'),
          include:true,blocked:true};
      }
    }
    if(action==='unsteady'||((s.rough||s.stalled)&&previous.status==='conditions'&&/^(?:не|не разполагам|нямам|не знам|no|nope|not yet|i don.t|none)(?:[, ]+(?:нямам|такива|данни|такава серия|показания|измервания|записани|no readings|i don.t|any|readings|measurements))*[.! ]*$/.test(x))){s.paused='stalled';s.stable=false;return answer();}
    if(action==='no'||intent==='access'||/(?:няма|нямам|лош|без) (?:безопасен )?достъп|недостъп|не (?:мога|успявам).{0,20}(?:стиг|достъп|меря|мери|измер|пип|достиг)|cannot reach|can.t (?:reach|access)|inaccessible/.test(x)){s.paused='access';return answer();}
    if(action==='type'||/смени системата|change system/.test(x)){s.mode='';s.kind=s.kind||'charge';s.stable=false;s.focus='';s.confirm='';return answer();}
    if(unsupported.test(x)||action==='other'||/не е (?:стандартна|обикновена)|not (?:a )?(?:conventional|standar[dt])/.test(x)){s.mode='other';s.stable=false;return answer();}
    if(/(?:на ампер|токовия вход|накъсо|откач|разкач|дам на късо|байпас|развия|мостче|disconnect|short (?:it|the|b\+)|amps across|ammeter)/.test(x))
      return answer(L('Do not short terminals or undo live connections. Use only DC voltage with leads in V and COM. If in doubt, stop and use the service procedure.','Не давай клемите накъсо и не разкачай под товар. Тук се мери само DC напрежение със сонди във V и COM. При съмнение спри и провери сервизната процедура.'),false);
    const wasStarting=!!s.starting;
    const runReport=engineReport(x,action,false);
    if(Starting.charged(x))s.recharged=true;
    if(Starting.active(s,x,action,runReport)){
      if(weak.test(x))s.weakLights=true;
      if(standard.test(x))s.mode='fixed';
      if(smart.test(x)&&!standard.test(x))s.mode='smart';
      return Starting.apply(s,x,milli,action,runReport);
    }
    if(wasStarting&&weak.test(x)){s.weakLights=true;s.kind='lights'}
    if(wasStarting&&runReport!=='on'&&!/\d/.test(x))return answer();
    if(s.hold){
      const onPosts=acrossBattery(x)&&!alt.test(probeContext(x))&&!caseOf.test(x);
      if(action==='refPN'||(!action&&!/[\d?？]/.test(x)&&(onPosts||annotated(x)==='PN')&&!/^(?:if |what |ако |може ли )/.test(x))){
        return answer(put(s,[{k:s.engine==='off'?'OFF':'PN',value:s.hold.value}]));
      }
      if(!action&&pos.test(x)&&neg.test(x)&&!/\d/.test(x))return answer();
      if((action==='refC'||caseOf.test(x))&&!/\d/.test(x)||/^(?:c|с|aс|ac)$/.test(x))return answer(put(s,[{k:'AC',value:s.hold.value}]));
      if((action==='refP'||pos.test(x))&&!/\d/.test(x)||/^(?:p|ap)$/.test(x))return answer(put(s,[{k:'AP',value:s.hold.value}]));
      if((action==='refN'||neg.test(x))&&!/\d/.test(x)||/^(?:n|an)$/.test(x)){
        s.hold=null;return {...answer(L('That was A → N. It spans two paths, so I kept it out of A → C.','Това е A → N. Обхваща и масовия път, затова го оставих извън A → C.')),blocked:true};
      }
      if(!annotated(x)&&!alt.test(x))return answer();
    }
    if(!/\d/.test(x)&&/отрицателн[а-я]* (?:знак|стойност|показание|напрежение)|минус отпред|знакът|negative sign|minus sign|negative reading/.test(x)){
      const k=s.last;
      const explanation=L('The meter displays red minus black. A minus sign means the red probe was at the lower potential.','Уредът показва потенциала на червената сонда минус този на черната. Минус отпред означава, че червената е била на по-нисък потенциал.');
      const shown=knownPair(k)&&Number.isFinite(s.values[k])?' '+describe(k,s.values[k])+' ⇄ '+describe(reverse(k),-s.values[k])+'.':'';
      return {lead:explanation+shown,include:false,blocked:true};
    }
    if(intent==='polarity'||/(?:обърн|размен|сменя местата|отрицателно|минус отпред|знакът|negative sign|reversed|swap (?:the )?probes)/.test(x)&&!/\d/.test(x))return answer(L('A DC voltmeter subtracts the black probe potential from the red. Swapping the two changes only the sign. Use ⇄ to match the real order and include the sign in your answer.','Уредът изважда потенциала на черната от потенциала на червената сонда. При размяна се сменя само знакът. С ⇄ избери действителния ред и въведи показанието със знака му.'),false);
    if(intent==='balance'||/как (?:го |се )?(?:изчисл|смет)|откъде (?:го |дойде)|баланс|несъответств|ки рхоф|кирхоф|how (?:did you |to )?calcul|how do you know/.test(x)){
      const r=result(s);
      const m=r.math.find(e=>e.key===previous.target)||r.math.find(e=>Math.abs(e.err)>0.15)||r.math[0];
      const loop=m?m.loop:['AC','PN','AP','NC'];
      const calc=loop[0]+' = '+loop.slice(1).join(' + ')+'. ';
      const known=loop.filter(k=>own(s.values,k)).map(k=>describe(k,s.values[k])).join(' · ');
      const solved=m?.key?L('Expected only ','Само очаквана стойност ')+m.key+' ≈ '+V(m.estimate):m?L('Residual ','Разминаване ')+V(m.err):'';
      return answer([calc,known,solved,L('Under the same load, voltage differences along a single path add up. A prediction never replaces a measured input.','При един и същ товар разликите в потенциала по един път се събират. Прогнозата не замества измерване.')].filter(Boolean).join('\n'),false);
    }
    if(intent==='load'||/защо.*(?:товар|оборот|консуматор|load|speed)|какъв товар|what load/.test(x))return answer(L('A voltage drop depends on current. Low current can hide a poor joint. If speed or load changes, the two readings may no longer be comparable. Use the same specified test conditions.','Падът зависи от тока. При малък ток дори лоша връзка може да покаже почти нула. Ако промениш товара или оборотите, показанията може да станат несъпоставими. Спазвай еднаквите условия от ръководството.'),false);
    if(intent==='ground'||/(?:защо|каква е разликата).*(?:маса|минус|долу|шаси|земя|ground|negative)/.test(x))return answer(L('N is the battery negative post. E below the meter is the chassis connection. A current through a poor joint can make their voltages different. The geometry is schematic.','N е минусовият полюс на акумулатора. E долу е точката на свързване към шасито. При лоша връзка и протичащ ток потенциалите им се различават. Мястото на рисунката е условно.'),false);
    if(/каква е разликата|какво значи пад|voltage drop mean/.test(x))return answer(t('APlesson'),false);
    if(intent==='limits'||/колко (?:волта |трябва|е нормално)|какво трябва да показва|в норма|нормално ли|how much|what should it read|normal voltage/.test(x)){
      const k=annotated(x)||(/нормално ли|в норма|is that normal/.test(x)?s.last:onView);
      const value=k==='OFF'?s.rest:s.values[k];
      let lead=Number.isFinite(value)?describe(k,value)+'. ':'';
      if(k==='OFF')return answer(lead+L('This is the engine-off reading. We do not apply charging limits to it.','Това е показанието при изгасен мотор. За него не важат границите при зареждане.'),false);
      if(s.mode==='fixed'&&s.stable&&['AP','NC'].includes(k))lead+=L('The example limit for this whole path is 0.20 V under load. ','Примерната граница за целия този път под товар е 0,20 V. ');
      else if(k==='PN'||k==='AC')lead+=L('Voltage alone cannot prove that the alternator has failed. ','Само по напрежението не може да се докаже повреда на алтернатора. ');
      return answer(lead+t('refnote'),false);
    }
    if(intent==='why'||action==='why'||/^(?:защо|за какво|какво (?:мер|измер|проверява|значи това|ще покаже)|какъв е смисъл|why|what (?:does this|are we))/.test(x))return answer(explain(annotated(x)||onView),false);
    if(intent==='where'||action==='where'||/^(?:къде|накъде|коя сонда|как (?:точно )?(?:да мер|меря|да слож|да свър)|where|which lead|how to measure)/.test(x)){
      const k=annotated(x)||onView;
      if(!knownPair(k))return answer();
      return answer(L('Red on ','Червена на ')+k[0]+' · '+t(k[0])+L(', black on ','. Черна на ')+k[1]+' · '+t(k[1])+'. '+explain(k),false);
    }
    if(intent==='terminal'||/какво (?:е|значи|представлява)|каква е|кое е|what is|what.s|обясни/.test(x)){
      if(intent==='terminal'||/b\+|б\+/.test(x))return answer(L('B+ is the live output stud, marked A here. A → C is alternator voltage and A → P is positive cable drop. Do not bridge B+ to the housing.','B+ е изходната клема под напрежение, означена тук с A. A → C е напрежението на алтернатора, A → P е падът по плюсовия кабел. Не свързвай B+ накъсо към корпуса.'),false);
      if(/маса|минус|земя|ground/.test(x))return answer(t('NClesson')+' '+L('N is on the battery. E is the chassis. They may differ under load.','N е на акумулатора, E е шасито. При товар потенциалите им може да се различават.'),false);
      return answer(explain(annotated(x)||onView),false);
    }
    if(intent==='purchase'||/сменя|купя|за смяна|да поръчам|replace|buy a/.test(x))return answer(L('I cannot approve a replacement from voltage alone. Let’s check the path and confirm it against the service manual.','Само от напрежение не мога да потвърдя смяна на част. Да проверим пътя и да сверим със заводските данни.'));
    if(action==='next'||/^(?:следва|нататък|продълж|какво (?:правя|сега|следва)|next|continue)/.test(x)){s.focus='';return answer();}
    if(action==='fix'||(s.last&&correction.test(x)&&!/\d/.test(x)&&
        !standard.test(x)&&!smart.test(x)&&!engineReport(x,'',false)&&
        /(?:показани|волт|мерен|последно|стойност|измер|число|данни|reading|voltage|number|measurement|last one|^сгреших$)/.test(x))){
      const k=annotated(x)||s.last;
      if(!k)return answer(L('No reading to correct yet.','Нямаме показание за корекция.'),false);
      s.focus=k;return answer(k==='OFF'?L('Correct the engine-off reading.','Поправи стойността при изгасен мотор.'):'');
    }
    if(/при (?:изгасен|спрян)|на контакт|engine off/.test(x)&&/(?:запален|след запалване|запаля|running)/.test(x)&&!/[0-9]/.test(x)){
      if(/(?:изгасва|гасне|goes out)/.test(x)&&!/не (?:изгасва|гасне)/.test(x))return answer(L('A light that goes out after starting is different from a light that stays on. What other symptom made you suspect charging?','Лампа, която изгасва след запалване, е различен случай от постоянно светеща лампа. Има ли друг симптом, който те насочи към зареждането?'),false);
    }
    const engine=engineReport(x,action,s.confirm==='engine');
    const stopping=stalls.test(x)&&!/doesn.t stall|does not stall|never stalls|не гасне|спря да гасне|battery (?:lamp|light) (?:dies|goes off)/.test(x);
    const rough=uneven.test(x)&&engine!=='off'&&(engine==='on'||s.engine==='on'||stopping);
    if(stopping){s.stalled=true;s.stable=false;}
    if(rough)s.rough=true;
    if(weak.test(x))s.weakLights=true;
    if((stopping||rough)&&!s.kind)s.kind=s.weakLights?'lights':'charge';
    if(engine==='off'||(!engine&&off.test(x)&&!/\d/.test(x)&&!/сутрин|пада|изтощ|разрежда|overnight/.test(x))){
      if(s.engine==='on'&&Object.keys(s.values).length)archiveRun(s);
      s.engine='off';s.confirm='off';s.stable=false;s.focus='';
      if(!/\d/.test(x))return answer();
    }
    if(engine==='on'){
      s.engine='on';s.confirm='';
      const kind=route(x,intent);
      if(kind==='high'){s.paused='high';return answer();}
      if(['earth','positive','lights'].includes(kind))s.kind=kind;
      s.kind=s.kind||'charge';
      if(s.focus==='OFF')s.focus='';
    }
    if(rough)s.stable=false;
    // A changed operating point starts another set. Never merge its PN with old AC/AP/NC.
    const newPoint=s.engine==='on'&&Object.keys(s.values).length&&!/ако |what if |if |would |може ли |дали |какво ще|same speed|same conditions|същите условия|същите обороти/.test(x)&&
      /(?:\d+\s*(?:rpm|об\/мин|оборота).{0,74}(?:now|chang|rises|falls|drops|instead|сега|промен|вече|вдига|пада|включ|пусн))|(?:turned|switched) (?:(?:the )?(?:lights?|headlights?|blower|heater|fan) (?:on|off)|(?:on|off) (?:the )?(?:lights?|headlights?|blower|heater|fan))|(?:пуснах|включих|спрях|изключих) (?:парно|фарове|вентилатор|климатик)|(?:raised|increased|lowered) (?:the )?(?:rpm|speed)|(?:вдигнах|промених|намалих) обороти/.test(x);
    if(newPoint){
      const input=parseLine(x,s,battery.test(x)?'PN':'',milli);
      const readings=input.out||[];
      archiveRun(s);
      let stored='';
      if(readings.length&&readings.every(({k})=>knownPair(k)))stored=put(s,readings);
      return {lead:[L('Speed or load changed. I kept the old readings separate.','Оборотите или товарът са променени. Отделих предишната серия.'),stored].filter(Boolean).join(' '),include:true,blocked:true};
    }
    if(action==='diff'||/условията не (?:бяха|са) еднакви|не (?:са|бяха) (?:при )?еднакви условия|not (?:the |under |at )*same conditions|смених товара|нестабил|различни (?:условия|обороти)|(?:товар|оборот|условия).{0,15}(?:промен|различ|менят)|промених (?:обороти|товар)|load changed|different (?:load|speed)|speed changed/.test(x)||previous.status==='conditions'&&/^(?:не|не знам|no|unsure)$/.test(x)){
      s.paused='load';s.stable=false;return answer();
    }
    const yes=/^(?:да|yes|y|да така е|точно така|потвърждавам|да[, ]+имам(?: такава серия)?|имам(?: такава серия)?|yes[ ,]+i (?:have|do)(?: them)?)[.!]?$/.test(x);
    let change=!!engine||rough||stopping;
    const uncertain=/не (?:знам|съм сигурен|съм сигурна)|unsure|don.t know|not sure|not certain|не съм наясно/.test(x);
    const systemTopic=/(?:систем|регулатор|алтернатор|заряд|вид|тип|setup|system|alternator|regulator|type)/.test(x)||standard.test(x)||smart.test(x);
    const askSystem=/\?|дали |ако |може би|might be|maybe |possibly |как да разбера|how (?:can|do)|would |should /.test(x);
    if(action==='smart'||(smart.test(x)&&!standard.test(x)&&!uncertain&&!askSystem)){s.mode='smart';s.stable=false;change=true;}
    else if(action==='unknown'||uncertain&&(systemTopic||previous.status==='type'&&x.length<22)||previous.status==='type'&&/^(?:не|no)$/.test(x)){s.mode='unknown';s.stable=false;change=true;}
    else if(action==='fixed'||(standard.test(x)&&!uncertain&&!askSystem&&!/is (?:it|this) (?:a )?/.test(x))||(previous.status==='type'&&yes)){s.mode='fixed';change=true;}
    if(action==='same'||previous.status==='conditions'&&yes||(!uncertain&&!/\?|не са|не бяха|не при|при не|нееднакви|not (?:the |under |at )*same|weren.t|isn.t|different|if |ако /u.test(x)&&/еднакви условия|(?:едни и същи|един и същ|същия|същите|еднакви) (?:оборот[иа] и (?:електрически )?товар|товар и оборот[иа])|еднакви (?:стабилни )?обороти и (?:електрически )?товар|същите условия|same conditions|same (?:steady )?(?:rpm|speed) and load|без промяна (?:на|в) оборотите и товара/.test(x))){
      if(s.mode==='fixed'&&s.engine!=='off'&&!rough&&!stopping){s.engine='on';s.stable=true;s.confirm='';change=true;}
    }
    if(previous.status==='check'&&!onView&&result(s).badLoop&&/^[+\-.,\d]/.test(x)&&!annotated(x))
      return answer(L('I left the values unchanged. Which reading are you correcting? Select a pair below or write it with the number, for example AP 0 V.','Запазих стойностите. Коя поправяш? Избери двойка или я напиши с числото, например AP 0 V.'),false);
    const parsed=parseLine(x,s,onView,milli);
    if(parsed.wrongUnit)return answer(L('I need voltage in V or mV. Do not connect a meter in current mode across the terminals.','Очаквам напрежение във V или mV. Не свързвай уред в режим за ток между клемите.'),false);
    if(parsed.unsupported)return answer(L('That pair is outside this model. I have not recorded it as a different test.','Тези точки не участват в този модел. Не съм записал числото като друга проверка.'));
    if(parsed.engine)return answer();
    if(parsed.error)return answer(L('I need one signed reading per pair. For example PN 12.05 V or AP 110 mV. No value saved.','Трябва ми по едно показание със знак за всяка двойка. Например PN 12,05 V или AP 110 mV. Не записах стойност.'),false);
    let lead='';
    if(!change&&!parsed.out.length&&s.mode==='unknown'&&(/not sure|unsure|не знам/.test(x)))change=true;
    if((!change&&!parsed.out.length)||['lamp','lights','earth'].includes(action)){
      const kind=({lamp:'charge',lights:'lights',earth:'earth'})[action]||route(x,intent);
      if(kind!=='other'&&indications()[kind]){
        s.kind=kind;lead=indications()[kind];
        if(kind==='high')s.paused='high';
        if((kind==='start'||kind==='overnight')&&!s.engine)s.confirm='engine';
      }else if(!s.kind&&!s.mode&&!s.rest&&!Object.keys(s.values).length)
        return answer(L('I can help with a 12 V charging system. Does the battery light stay on, do the lights dim, or is starting difficult?','Помагам със зареждането на 12 V. Свети ли лампата за акумулатора, притъмняват ли фаровете или пали трудно?'),false);
      else if(!change&&previous.status==='done')return {...answer(L('I can explain the recorded drops, what to check before removing a part, or how to compare another set.','Мога да обясня двата пада, проверките преди демонтаж или как да сравниш с нова серия.'),false),followup:true};
      else if(!change)return answer(L('I didn’t recognize a new reading. You can give the number, name the two points or ask “why here?”.','Не разпознах ново показание. Дай числото, посочи двете точки или попитай „защо тук?“.'));
    }
    if(parsed.out.length){
      if(!s.kind)s.kind=route(x,intent);
      lead=put(s,parsed.out);
    }
    if(stopping){
      const note=s.weakLights?L('I noted weak lights and an engine that cuts out. Did the lights dim before the engine stumbled or only after RPM started falling?', 'Отбелязах слаби фарове и гаснене. Фаровете отслабнаха ли преди моторът да прекъсне, или чак след като оборотите паднаха?'):L('I noted the stalling. I won’t infer charging performance while the engine is cutting out.','Отбелязах гасненето. Няма да правя извод за зареждането, докато моторът прекъсва.');
      return answer([lead,note].filter(Boolean).join(' '),false);
    }else if(rough){
      const note=L('The engine is running unevenly. This tool checks charging only. It can’t determine the cause of the rough running. Wait for steady RPM before comparing readings.','Двигателят работи неравномерно. Тук проверяваме зареждането. По тези данни не мога да определя защо моторът се дави. Изчакай оборотите да се стабилизират преди сравнение.');
      lead=[note,lead].filter(Boolean).join(' ');
    }else if(previous.status==='clarify'&&s.mode==='fixed'&&!lead)lead=L('Understood, a conventional system.','Разбрах, системата е стандартна.');
    else if(engine==='on'&&!lead)lead=L('Got it, the engine is running.','Разбрах, двигателят работи.');
    return answer(lead);
  }
  return {fresh,plan,apply,recorded,summary,previousRows,describe,explain,result,chip,knownPair,canonical,label};
})();
