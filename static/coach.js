'use strict';
// This is the only layer allowed to supply a probe pair in a conversational answer.
// Input is the resolved snapshot, never a guess about a number made by the model.
const Coach=(()=>{
  const L=local;
  const how=x=>/\b(?:where|which (?:points?|probe|lead)|how (?:to |do |can |should |exactly )?(?:i |we )?(?:measure|check|test|find|do|probe|connect|verify)|what (?:should|can|do) (?:i|we) (?:check|test|measure|do)|what next|show me|both paths|those paths|probe points?|how exactly|next test)\b|как (?:точно |да |ги |го |мога да |се |да ги |да го )*(?:мер|измер|провер|върж|свърж|направ)|къде|кои точки|покажи|двете вериги|двата пътя|какво (?:следва|да (?:мер|измер|провер|прав))/.test(x);
  const replace=x=>/\b(?:replac\w*|buy|swap out|new alternator|change (?:my |the |this |an |a )?(?:alternator|battery)|bad alternator|alternator (?:bad|dead|gone|broken|faulty))\b|сменя|сменям|смяна|повреден ли|нов алтернатор|алтернаторът ли|купя|за боклука/.test(x);
  const wires=x=>/path|cable|wiring|voltage drop|ground|earth|both|по плюса|по маса|двата|пад|пътя|вериги|кабел/.test(x);
  const summary=x=>/summary|summari|recap|обобщ|дотук/.test(x);
  const info=(answer,note='',type='guide')=>({answer,note,type});
  function jump(s,last){
    if(s.engine==='on')return info(L('You said the engine is running. Do not connect jump leads. Is the engine now off?','Каза, че двигателят работи. Не свързвай кабели за подаване на ток. Изгасна ли двигателят?'),'','jump');
    const lead=last==='jump'?
      L('Yes, ask your neighbour for help. Leave the clamps off until you have checked both manuals.','Да, помоли съседа да помогне. Оставете щипките разкачени, докато проверите и двете ръководства.'):
      L('Yes, ask for help. A jump is an option only if both manuals allow it, both systems are compatible 12 V and you know the designated jump points.','Да, помоли го за помощ. Подаване на ток е вариант, ако и двете ръководства го позволяват, системите са съвместими 12 V и знаете предвидените точки.');
    return info(lead+' '+L('Use suitable, intact jump leads. Never jump a damaged, leaking or frozen battery. If unsure, call roadside assistance.','Кабелите трябва да са подходящи и здрави. Не подавайте ток при повреден, течащ или замръзнал акумулатор. При съмнение потърси пътна помощ.'),
      L('Which two cars are involved (model and year)? The map is for a voltmeter, not jump leads.','Кои са двата автомобила и от коя година са? Схемата показва сонди за измерване. Не я ползвай за свързване на кабелите.'),'jump');
  }
  function probe(k){
    const details={
      PN:L('Red on P, the positive battery post. Black on N, the negative post.','Червена на P, плюсовия полюс на акумулатора. Черна на N, минусовия полюс.'),
      AC:L('Red on A, the alternator B+ stud. Black on C, the bare alternator housing. A → C names the points. Stay in DC volts.','Червена на A, извода B+ на алтернатора. Черна на C, металния корпус на алтернатора. A → C са букви на точки. Остани на DC V.'),
      AP:L('Red on A, the alternator B+ stud. Black on P, the battery positive post. Both tips are on positive points.','Червена на A, извода B+ на алтернатора. Черна на P, плюсовия полюс на акумулатора. И двете сонди са на плюс.'),
      NC:L('Red on N, the negative battery post. Black on C, the bare metal housing of the alternator.','Червена на N, минусовия полюс на акумулатора. Черна на C, чист метал на корпуса на алтернатора.')
    };
    return details[k]||L('Red on ','Червена на ')+k[0]+' · '+t(k[0])+L(', black on ','. Черна на ')+k[1]+' · '+t(k[1])+'.';
  }
  const protect=()=>L('V and COM only. Keep clear of belts and fans. Skip if access risks a short or contact with moving parts.','Само входове V и COM. Пази се от ремъци и вентилатори. При риск от късо или допир до движещи се части пропусни теста.');
  const step=k=>pair(k)+' · DC V\n'+probe(k)+' '+L('Send the signed value under the same load.','Дай показанието със знака при същия товар.');
  const gapMsg=(s)=>{
    const a=s.values.AC,b=s.values.PN,g=Number((a-b).toFixed(3));
    const delta=V(a)+' − '+V(b)+' = '+V(g)+'. ';
    if(Math.abs(g)<=0.05)return delta+L('No appreciable difference between the two readings. With little current, a poor contact can still be hidden.','Не се вижда съществена разлика между двете показания. При малък ток лош контакт може да остане скрит.');
    if(g<0)return delta+L('The battery reads higher. Verify polarity, time and load before comparing paths.','На акумулатора е по-високо. Провери поляритета, момента и товара преди сравнение.');
    return delta+L('This is the combined difference. We still need individual drops to locate a loss.','Това е общата разлика. Трябват отделни падове, за да локализираме загубата.');
  };
  function paths(s,k,two){
    const other=k==='AP'?'NC':'AP';
    const explanation=k==='AP'?L('Measure directly along the positive cable. Keep the two tips on opposite ends of that cable.','Мери по дължината на плюсовия кабел. Сондите са в двата края на един и същ проводящ път.'):
      L('Now check the ground return. The meter compares the two ends of the return path.','Сега проверяваме масата. Уредът сравнява двата края на обратния път.');
    if(two)return info(L('Same engine speed and load, meter on DC volts. ','При същите обороти и товар, на постоянно напрежение. ')+protect(),
      '1. '+pair(k)+' · '+probe(k)+'\n2. '+pair(other)+' · '+probe(other)+'\n'+L('First send only ','Първо дай само ')+pair(k)+'.','both');
    return info(explanation+' '+protect(),step(k),'where');
  }
  function choose(args){
    const {x,s,before,p,action,res,changed,last,documentary,guarded,manual,missing}=args;
    if(!guarded&&!missing&&s.paused==='stalled'&&!action&&!changed){
      if(/what (?:should|do|can) i|what next|what now|какво (?:да|сега|следва)|в сервиз|как да/.test(x)){
        const order=s.sequence==='lights'?L('The lights dim first, then the revs fall.','Първо отслабват фаровете, после падат оборотите.'):s.sequence==='rpm'?L('RPM drops first, then the lights dim.','Първо падат оборотите, после отслабват фаровете.'):'';
        return info(L('Tell the workshop the engine keeps cutting out. ','Кажи в сервиза, че моторът гасне сам. ')+order,L('Ask them to check the stalling and electrical supply together. No new running test here.','Поискай проверка на гасненето и захранването заедно. Тук не правим нов тест при работещ двигател.'),'stalled');
      }
    }
    if(guarded||missing||s.paused||s.mode==='other'||s.demo)return null;
    if(manual&&changed)return null;
    const k=manual||p.target;
    if(Starting.jump(x)&&!(s.engine==='on'&&Starting.started(x)))return jump(s,last?.type);
    if(documentary||summary(x)||action==='summary'||/ръковод|manual|\bpdf\b|denso|varta/.test(x))return null;
    if(!changed&&!action&&['type','clarify','conditions'].includes(p.status)&&/какво (?:искаш|трябва|ти трябва)|кое (?:искаш|ти трябва)|откъде (?:започ|да поч)|какво да ти кажа|what (?:do you|would you|should i) (?:need|want|tell)|where (?:do i|to|should i) start/.test(x))
      return info(p.msg,'','confirm');
    if(s.starting&&Number.isFinite(s.crank)&&!changed&&/lower|по-ниско|пада|защо.{0,30}(?:спад|напрежение|по-малко)|why.{0,24}(?:drop|voltage|fall)/.test(x))
      return info(L('The starter draws substantial current while cranking, so terminal voltage can fall. ','При въртене стартерът консумира голям ток и напрежението на клемите може да спадне. ')+V(s.crank)+L(' was recorded during the attempt. It cannot be judged as a resting voltage.',' е при опита за палене. Оценява се отделно от напрежението в покой.'),p.msg,'crank');
    if(s.starting&&s.starting.sound==='normal'&&!changed&&/starter|стартер/.test(x)&&/\?|fault|bad|повред/.test(x))
      return info(L('No starter fault is proven. You reported that it cranks but does not fire. This test cannot determine why it fails to fire.','Нямаме доказана повреда на стартера. Каза, че върти, но не пали. Тази проверка не установява защо двигателят не запалва.'),p.msg,'crank');
    if(!action&&!changed&&s.engine==='on'&&Number.isFinite(s.values.PN)&&s.mode==='fixed'&&!Number.isFinite(s.values.AC)&&
       /доказва ли|това не доказва|значи (?:ли|че)|сигурно ли|достатъчно ли|изправен ли|enough to know|does(?:n't| not)? (?:this|that) (?:mean|prove|show)|proof of/.test(x)){
      return info('P → N '+V(s.values.PN)+L(' is battery terminal voltage at that moment. It does not show how much current is reaching the battery or rule out an intermittent fault.',' е напрежението на клемите в този момент. По него не знаем какъв ток стига до акумулатора или дали зареждането прекъсва.'),p.status==='test'?L('The next comparison is at the alternator under the same conditions.','Следва сравнение с алтернатора при същите условия.'):p.msg,'evidence');
    }
    if(s.starting){
      if(s.starting.recent&&Starting.recent(x))return info(res.lead,p.msg,'attempts');
      if(s.recharged)return info(L('Got it. The battery has been charged.','Разбрах, акумулаторът е зареден.'),p.msg,'charged');
      return null;
    }
    const running=s.engine==='on';
    const started=running&&(before.starting||before.engine!=='on'&&Starting.started(x));
    if(started&&p.status!=='done'&&!(Number.isFinite(s.values.AC)&&Number.isFinite(s.values.PN)&&s.stable&&p.status==='test')){
      const what=before.starting?L('It started. I’ve kept the earlier reading separate.','Запали. Предишното показание остава отделно.'):L('The engine is running.','Двигателят работи.');
      const flick=s.weakLights?L(' We’ll check the flicker at idle, keeping load and speed steady.',' Ще проверим премигването на празен ход при постоянни обороти и товар.'):'';
      const next=p.status==='type'&&!Number.isFinite(s.values.PN)?L('First we need voltage across P and N with the engine running. ','Първо ни трябва напрежението между P и N при работещ двигател. '):'';
      return info(what+flick+(changed&&res.lead?' '+res.lead:''),next+p.msg,'started');
    }
    if(!running)return null;
    if((s.stalled||s.rough)&&!s.stable&&how(x))return info(p.msg,'','existing');
    if(p.status==='type'||p.status==='conditions'){
      const already=p.status==='type'&&last?.type&&['started','where','acknowledge','record'].includes(last.type);
      const ask=already?L('Select the system type below when you know it.','Избери вида система от бутоните, когато го знаеш.'):p.msg;
      if(how(x)||action==='where'){
        if(!Number.isFinite(s.values.PN))return info('P → N · DC V\n'+probe('PN')+' '+L('Engine running, only if safe. Keep clear of belts and fans.','При работещ двигател, само при безопасен достъп. Пази се от ремъци и вентилатори.'),already?'':ask,'where');
        return info(L('I have the battery reading. Let’s confirm the test conditions first.','Имам стойността на акумулатора. Първо да уточним условията.'),p.msg,'where');
      }
      if(changed||res.lead&&/\d/.test(x)&&Number.isFinite(s.values.PN)){
        const repeat=!changed?L('Already recorded. ','Вече е записано. '):'';
        if(!changed&&last?.type==='record')return info(repeat+'P → N · '+V(s.values.PN),L('Use the buttons below. Choose Unsure if you don’t know the system type.','Използвай бутоните отдолу. Ако не знаеш вида на системата, избери „Не знам“.'),'record');
        return info(repeat+(res.lead||'P → N · '+V(s.values.PN)),p.msg,'record');
      }
      if(Starting.charged(x)||/i told you|вече ти казах|вече работи|зареден е/.test(x))
        return info(L('Understood. We are checking the running engine now.','Разбрах. Вече проверяваме при работещ двигател.'),Number.isFinite(s.values.PN)?ask:probe('PN'),'acknowledge');
      if(replace(x))return info(L('Do not buy an alternator based on that alone. The regulator strategy and test conditions matter.','Изчакай с покупката. Трябва да знаем вида на регулатора и условията на теста.'),p.msg,'purchase');
      if(before.mode!==s.mode||/^(?:yes|no|да|не|y)[.!\s]*$/.test(x))return info(p.msg,'','confirm');
      return null;
    }
    if(!s.stable||s.mode!=='fixed'||!['test','done'].includes(p.status))return null;
    const v=s.values, both=Number.isFinite(v.PN)&&Number.isFinite(v.AC);
    const r=Diagnosis.result(s);
    if(!changed&&!action&&both&&r.state==='ranked'&&['plus','earth','both'].includes(r.expected)&&
         /(?:алтернатор|генератор).{0,14}(?:изправен|наред|повреден|добре|ок ли)|(?:наред|изправен|повреден).{0,14}(?:генератор|алтернатор)|alternator.{0,14}(?:good|ok|healthy|working|bad|fine)/.test(x)){
      const drops=['AP','NC'].filter(k=>v[k]>r.limit).map(k=>pair(k)+' '+V(v[k])).join(' / ');
      const facts='A → C '+V(v.AC)+'   ·   P → N '+V(v.PN);
      const note=drops+L(' exceeds the demonstration reference. The recorded drop points to the connection path. It does not certify the alternator under every load.',' е над примерната граница. Измереният пад насочва към връзките по този път. Това не доказва изправност на алтернатора при всеки товар.');
      return info(facts+'\n'+note,p.status==='test'?p.msg:'','paths');
    }
    if(p.status==='done'&&both&&!changed&&Evidence.complete(r)){
      const focused=Evidence.explain(r,x,action);
      if(focused)return focused;
    }
    if(p.status==='test'&&!changed&&Evidence.removal(x)){
      return info(L('I’d leave the alternator installed. A fault inside it hasn’t been established.','Засега остави алтернатора на място. Не сме доказали вътрешна повреда.'),p.msg,'inspection');
    }
    if(p.status==='done'&&both&&r.state==='ranked'&&r.expected==='supply'&&!changed){
      const facts='P → N '+V(v.PN)+'   ·   A → C '+V(v.AC)+'\nA → P '+V(v.AP)+'   ·   N → C '+V(v.NC);
      const output=L('The voltage at the alternator is low for the charging conditions you confirmed.','Напрежението на самия алтернатор е ниско за потвърдените условия на зареждане.');
      const next=L('With the engine off and secured against starting, visually check the belt. Have the drive, charging fuse and excitation or regulator command checked against the wiring diagram. Then compare output voltage and DC clamp current with the service specification at its stated speed and load. Never put a meter in current mode across the posts.', 'При изгасен и обезопасен срещу запалване двигател огледай ремъка. По схемата трябва да се проверят задвижването, предпазителят и възбуждането или управлението на регулатора. След това в сервиз сравнете изходното напрежение и тока с DC клещи при предписаните обороти и товар. Не свързвай мултицет в режим за ток между полюсите.');
      if(/stable|steady|constant|стабил|устойчив|постоянн|равно ли/.test(x))return info(output+' '+L('We confirmed steady speed and load. Two points in one set cannot tell us whether voltage stays steady over time.','Потвърдени са постоянни обороти и товар. Сравняваме две места в една серия. От това не знаем дали напрежението се мени във времето.'),facts,'snapshot');
      if(replace(x)||/chang(?:e|ed) (?:it|the (?:unit|generator|alternator))|смен|подмен|wires?|lines?|cables?|пад|кабел|drop/.test(x))
        return info(L('I wouldn’t replace the alternator yet. ','Още не бих сменял алтернатора. ')+output+' '+L('Neither path shows a large drop in this test. Low current can hide resistance.','В тази серия няма значителен измерен пад по нито един път. При малък ток може да остане скрито съпротивление.'),facts,'purchase');
      if(how(x)||action==='next'||/what (?:now|next)|next step|^(?:ok )?what .{0,14}exactly|what to do|then what|какво (?:сега|следва|да (?:правя|направя))|как да (?:провер|меря)|нататък|следваща стъпка/.test(x))return info(output,next,'followup');
    }
    const checking=k==='NC'||k==='AP';
    if(both&&replace(x)){
      const low=v.AC<13&&v.PN<13&&Math.abs(v.AC-v.PN)<0.15;
      const why=low?L('Both voltages are low for the stated charging conditions. Loss in the positive cable alone would not explain the low reading right at the alternator.','И двете напрежения са ниски за посочения режим на зареждане. Загуба само по плюсовия кабел не обяснява ниското напрежение на самия алтернатор.'):gapMsg(s);
      return info(L('I wouldn’t replace it yet. ','Още не бих го сменял. ')+why+' '+L('Check the drive, fuses and regulator command against the vehicle manual before buying parts.','Преди покупка провери по ръководството задвижването, предпазителите и управлението на регулатора.'),checking?step(k):p.msg,'purchase');
    }
    if(p.status!=='test'||!k)return null;
    if(how(x)||action==='where'||action==='points'){
      if(checking){
        if(/where|къде/.test(x)&&last?.type==='where'){
          const exact=k==='AP'?L('A is on the alternator on the right, P is the + post on the battery on the left. Keep the red probe on A. Move the black probe from the housing to P.','A е на алтернатора вдясно, P е плюсът на акумулатора вляво. Остави червената сонда на A. Премести черната от корпуса на P.'):
            L('N is the − post of the battery on the left. C is on the alternator housing on the right.','N е минусът на акумулатора вляво. C е на корпуса на алтернатора вдясно.');
          return info(exact,pair(k)+' · DC V · '+L('Use the highlighted points only if safely accessible.','Използвай отбелязаните точки само при безопасен достъп.'),'where');
        }
        return paths(s,k,wires(x)||last?.type==='where'&&last?.user!==x&&!/where|къде/.test(x));
      }
      return info(step(k),protect(),'where');
    }
    if(both&&checking&&(changed||/^(?:same|same here|same again|also|същото|пак толкова)[!. ]*$/.test(x))){
      if(!Number.isFinite(v.AP)&&!Number.isFinite(v.NC)){
        const low=v.AC<13&&v.PN<13?L(' Both readings are low for expected charging.',' И двете стойности са ниски, ако се очаква заряд.'):'';
        return info(gapMsg(s)+low,step(k),'gap');
      }
      if(changed)return info((res.lead||'')+' '+L('Use a direct measurement for the remaining path.','Остава да измерим директно другия път.'),step(k),'record');
    }
    if(both&&checking&&/why|how come|difference|защо|разлика|откъде/.test(x))
      return info(gapMsg(s),L('A cable can drop voltage when current flows. Each test compares two points on one path.','При протичане на ток по кабела може да има пад. Всяка проверка сравнява две точки по един път.')+' '+step(k),'why');
    if(k==='AC'&&Number.isFinite(v.PN)&&(changed||!before.stable))return info(L('Battery','Акумулатор')+' · '+V(v.PN)+'. '+L('Compare this with DC voltage right at the alternator, without changing speed or load.','Сравни с постоянното напрежение на самия алтернатор при същите обороти и товар.'),step(k)+' '+protect(),'output');
    return null;
  }
  return {choose,probe,how,replace};
})();


// Resolve short questions against the current case without consuming a yes/no
// answer, adding a reading or changing the requested probes.
const FollowUp=(()=>{
  const L=local;
  const line=(answer,note='',type='follow')=>({answer,note,type});
  const name=k=>({
    PN:L('Battery posts','Полюси на акумулатора'),AC:L('Alternator output','Изход на алтернатора'),
    AP:L('Positive cable drop','Пад по плюса'),NC:L('Ground path drop','Пад по масата')
  })[k]||pair(k);
  function recorded(s){
    const labels={WAIT:L('Battery, timing unknown','Акумулатор, неизвестен момент'),OFF:L('Engine off','Двигателят е изгасен'),REST:L('At rest','В покой'),CRANK:L('During start','При опит за старт')};
    const rows=Diagnosis.recorded(s);
    const notes=Starting.notes(s.starting||s.startHistory);
    const title=s.engine==='on'&&s.stable&&s.mode==='fixed'?L('Running, steady speed and load','Запален двигател, еднакви обороти и товар'):
      s.engine==='on'?L('Running, conditions unverified','Двигателят работи, условията не са потвърдени'):L('Recorded','Запис');
    const before=rows.filter(([k])=>labels[k]).map(([k,v])=>labels[k]+(s.engine==='on'?L(' (earlier)',' (по-рано)'):'')+' '+V(v));
    const active=rows.filter(([k])=>!labels[k]).map(([k,v])=>name(k)+' '+V(v));
    return [notes,FuseCheck.notes(s),before.join(' · '),active.length?title+'\n'+active.join(' · '):''].filter(Boolean).join('\n');
  }
  function workshop(s,p){
    const data=recorded(s),r=Diagnosis.result(s);
    let next=L('Please check the battery under load and compare the charging output with the vehicle specification before quoting parts.','Моля, проверете акумулатора под товар и сравнете заряда със заводските данни преди оферта за части.');
    if(r.state==='conflict'||p.status==='check'||s.hold)
      next=L('These readings need verification. Please check the probe positions, polarity and load before comparing them.','Показанията трябва да се потвърдят. Моля, проверете точките, поляритета и товара преди сравнение.');
    else if(s.starting){
      if(s.starting.sound==='normal')next=L('It cranks without firing. Please diagnose the no-start before quoting a starter.','Двигателят върти, но не пали. Моля, проверете причината, преди да се сменя стартер.');
      else next=L('Please load-test the battery and check the starter supply, ground and start command at terminal 50 against the wiring diagram.','Моля, проверете акумулатора под товар, захранването и масата на стартера и командата към клема 50 според схемата.');
    }else if(s.mode==='smart')next=L('Please compare requested and actual charging voltage using the vehicle service data.','Сравнете зададеното и реалното зарядно напрежение със заводските данни.');
    else if(s.stalled||s.rough)next=L('The engine runs unevenly or stalls. Please diagnose this before any running tests.','Моторът работи неравномерно или гасне. Моля, проверете причината преди тестове на запален двигател.');
    else if(s.kind==='overnight')next=L('Please check battery capacity and parked current draw after the vehicle goes to sleep.','Проверете капацитета на акумулатора и тока в покой след заспиване на модулите.');
    else if(s.mode==='fixed'&&s.stable&&s.engine==='on'&&['ranked','uncertain','mixed','partial'].includes(r.state)){
      const drops=['AP','NC'].filter(k=>s.values[k]>r.limit);
      const what=drops.map(k=>k==='AP'?L('the positive cable','плюсовия кабел'):L('the ground path','масовия път')).join(L(' and ',' и '));
      if(what)next=L('Please check ','Моля, проверете ')+what+L(' under load and retest charging before replacing parts.',' под товар и повторете проверката на заряда преди смяна на части.');
      else if(s.values.AC<13)next=L('Please check the belt drive, charging fuse and regulator control, then compare output voltage and current with the service specification.','Проверете ремъчното задвижване, предпазителя на зареждането и управлението на регулатора. Сравнете напрежението и тока със заводските данни.');
    }
    return line([data,next].filter(Boolean).join('\n'),'','workshop');
  }
  function reply(s,p,text){
    const x=text.trim().toLowerCase().replace(/[’']/g,'').replace(/[?!.,…]+$/g,'').replace(/\s+/g,' ').replace(/^(?:ok|okay|добре)[, ]+/, '').trim();
    if(s.demo||s.paused||s.mode==='other'||s.rest>15||s.values.PN>15||s.values.AC>15)return null;
    const v=s.values, b=s.starting, D=Diagnosis, rows=D.recorded(s),r=D.result(s);
    const why=/^(?:why|why is that|how come|what (?:does|would) (?:it|that|this|that reading|this reading|the reading) (?:mean|tell (?:us|me))|what does it mean then|is (?:that|it|this) (?:good|bad|normal|low|enough|ok|okay)|what about that|explain(?: (?:it|that|this|the result))?|защо|какво (?:значи|означава)(?: това)?|(?:това )?нормално ли е|обясни(?: ми)?)$/.test(x);
    const next=/^(?:what (?:now|next|should i do(?: (?:next|now|exactly))?|do i do(?: (?:now|next))?|to do(?: now)?)|and now|then what|now what|whats next|what do you need|какво (?:следва|сега|да (?:правя|направя)(?: сега)?)|а сега|и сега)$/.test(x);
    const shop=/^(?:what (?:should|do|can|shall) i (?:tell|ask|show) (?:my |a |the )?(?:mechanic|garage|shop|workshop|technician)(?: to (?:do|check))?|for (?:the )?(?:workshop|mechanic)|workshop (?:summary|note)|какво да (?:кажа|дам|покажа|поискам) (?:в сервиза|на (?:майстора|механика))|за сервиза)$/.test(x);
    if(shop&&(rows.length||s.kind||b))return workshop(s,p);
    if(s.hold||p.status==='check'||s.focus)return why||next?line(p.msg):null;
    const code=x.match(/^(?:what (?:does|is|are)|explain|какво (?:значи|означава|е))\s*(pn|ac|ap|nc|p → n|a → c|a → p|n → c)(?: (?:stand for|mean|here))?$/i);
    if(code){
      const k=code[1].replace(/ → /g,'').toUpperCase();
      return line(pair(k)+' · '+name(k)+(Number.isFinite(v[k])?' · '+V(v[k]):'')+'\n'+D.explain(k),k==='AC'?L('A and C are point labels. The meter stays on DC volts.','A и C са означения на точки. Уредът остава на постоянно напрежение.'):'');
    }
    if(/^(?:thanks|thank you|ok thanks|мерси|благодаря)(?: a lot| много)?$/.test(x))
      return line(rows.length?L('You’re welcome. Save report keeps a copy of these readings on your device.','Моля! С „Свали отчет“ можеш да запазиш показанията на устройството си.'):L('You’re welcome.','Моля!'));
    if(/^(?:what is wrong with my car|whats wrong(?: with (?:it|my car))?|where do i start|help|какво ѝ е на колата|откъде да започна)$/.test(x)&&p.status==='start')
      return line(L('When you turn the key, does the engine stay silent, click, turn over without starting, or start with a warning light?','Когато завъртиш ключа, има ли тишина, щракване, въртене без запалване или двигателят пали със светеща лампа?'));
    if(/^(?:can i (?:still )?drive(?: it| home)?|is it safe to drive(?: it)?|мога ли да (?:я )?карам|безопасно ли е да карам)$/.test(x))
      return line(L('These readings cannot establish that the car is safe to drive. If it is stalling, the charging warning stays on or the lights are fading, stop somewhere safe and call roadside assistance.','От тези данни не мога да потвърдя, че е безопасно да караш. Ако двигателят гасне, лампата за зареждане остава включена или светлините отслабват, спри на безопасно място и потърси пътна помощ.'));
    if(s.kind==='overnight'&&!b&&s.engine!=='on'&&(next||why||/^(?:how (?:do|can|should) i (?:test|check) (?:that|it)|как (?:да )?(?:го )?проверя)$/.test(x)))
      return line(L('A battery can lose charge while parked or have too little usable capacity. One voltage reading cannot separate the two. A workshop can test battery capacity and current draw after the car goes to sleep. Never put a meter in current mode across the battery.','Възможни са утечка в покой и намален капацитет. Едно напрежение не ги различава. В сервиз могат да измерят капацитета и консумацията след заспиване на модулите. Никога не включвай амперметър напречно на акумулатора.'));
    if(!why&&!next)return null;
    if(b&&p.options.includes('untested'))
      return line(L('A charged battery can still leave the starter silent if the solenoid never gets a start signal. If a workshop hasn’t checked terminal 50, choose “Not tested”. You can compare the signal and fuse in the starter demo without touching the car.','И при зареден акумулатор стартерът може да мълчи, ако няма команда към шалтера. Ако клема 50 не е проверявана в сервиз, избери „Не е тествано“. В демото можеш да сравниш командата и предпазителя.'),'','signalHelp');
    if((s.stalled||s.rough)&&!s.stable)
      return line(L('Don’t keep it running for this test. Tell the workshop whether the lights dimmed before or after the revs fell. That timing helps separate a loss of charging from a result of the stall.','Не поддържай мотора запален за теста. Кажи на сервиза дали светлините отслабват преди или след спада на оборотите. Това помага да се различи загуба на заряд от следствие на изгасването.'));
    if(!why)return null;
    if(b&&Number.isFinite(s.rest)&&s.restVerified)
      return line(L('At rest the battery showed ','В покой акумулаторът показа ')+V(s.rest)+L('. The starter needs current under load. Resting voltage alone cannot confirm that.','. Стартерът изисква ток под товар. Само напрежението в покой не го доказва.'),p.msg);
    if(s.mode!=='fixed'||s.engine!=='on'||!s.stable||!Number.isFinite(v.PN))return rows.length?line(recorded(s),p.msg):null;
    if(!['partial','ranked','uncertain','mixed'].includes(r.state))return line(p.msg);
    if(!Number.isFinite(v.AC))return line(L('The battery sees ','При акумулатора има ')+V(v.PN)+(v.PN<13?L('. That’s low for this example with charging expected.','. Това е ниско за примера при очакван заряд.'):'.')+L(' We need the alternator voltage to tell whether the difference is in the wiring or at the source.',' Напрежението на алтернатора ще покаже дали има разлика по пътя до акумулатора.'),p.msg);
    const gap=V(Number((v.AC-v.PN).toFixed(3)));
    const full=['AP','NC'].every(k=>Number.isFinite(v[k]));
    const lines=[L('Alternator ','Алтернатор ')+V(v.AC)+L(', battery ',', акумулатор ')+V(v.PN)+L('. Difference ','. Разлика ')+gap+'.'];
    if(v.AC<13)lines.push(L('Voltage is already low at the source for this example. The drive or control circuit could also be responsible.','Напрежението е ниско още при източника за този пример. Възможна е причина в задвижването или управлението.'));
    if(full){
      lines.push(L('Positive path ','Плюсов път ')+V(v.AP)+L(', ground ',', маса ')+V(v.NC)+'.');
      if(v.AP>r.limit||v.NC>r.limit)lines.push(v.AP>r.limit&&v.NC>r.limit?L('Both paths exceed the example limit.','Двата пътя надвишават примерната граница.'):v.AP>r.limit?L('The positive cable is the first path to verify under load.','Първо провери плюсовия път под товар в сервиз.'):L('The ground path is the first one to verify under load.','Първо провери масата под товар в сервиз.'));
      else lines.push(L('Neither drop exceeds the example limit. Low current can hide resistance.','Нито един пад не надвишава примерната граница. Малък ток може да прикрие съпротивление.'));
      if(r.near?.length)lines.push(L('Near the limit, use the vehicle specification.','Около границата провери данните за автомобила.'));
    }else lines.push(L('The gap combines both paths. Individual drops tell us where the loss is.','Разликата е сбор от двата пътя. Отделните падове показват къде е загубата.'));
    return line(lines.join(' '),p.status==='test'?p.msg:'');
  }
  return {reply};
})();

