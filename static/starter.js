'use strict';
// A starting complaint has its own measurement conditions. Never promote these
// observations into the simultaneous running / charging dataset.
// Terminal names and fuse codes are examples. No rating or position is inferred.
const FuseCheck=(()=>{
  const L=local;
  const labels=()=>({
    fuseOK:L('Tested OK','Проверен, здрав'),fuseBlown:L('Blown','Изгорял'),
    fuseUnknown:L('Not checked','Не е проверен'),fuseNA:L('Not fitted','Няма такъв'),
    fuseRepeat:L('Blows again','Гори повторно')
  });
  const systems=()=>({
    control:L('Start control fuse','Бушон на управлението'),
    main:L('Main supply protection','Силова защита'),
    charge:L('Charging fuse or link','Защита на заряда'),
    other:L('Unspecified fuse','Неуточнен бушон')
  });
  function notes(s){
    return Object.entries(s.fuses||{}).map(([k,v])=>systems()[k]+' · '+labels()[v]).join(' / ');
  }
  const mention=x=>/\bf\s*(?:in|out|input|output)\b|(?:^|\s)f\s*(?:вход|изход)|\bf\d{1,3}\b|\bfuses?\b|fusible[- ]?link|fusebox|fuse[- ]?holder|fuse[- ]?link|mega[- ]?fuse|бушон|буш[оa]ни|предпазител|стопяема връзка|плавк[аи] (?:връзка|вложка)/i.test(x);
  const warning=()=>L('Never bridge a fuse or increase its rating. Use only the type and rating specified for that vehicle.','Не шунтирай предпазител и не увеличавай ампеража. Нужни са точният тип и номинал по схемата на автомобила.');
  function stop(s){
    const repeat=s.fuses?.[s.fuseHold]==='fuseRepeat';
    return (systems()[s.fuseHold]||systems().other)+' · '+(repeat?
      L('It blew again. Stop using that circuit. Do not fit another fuse or try another start. Have a technician find the overload or short before restoring power.','Изгорял е повторно. Спри да използваш тази верига. Не слагай пореден бушон и не опитвай да палиш. В сервиз трябва да открият претоварването или късото преди възстановяване на захранването.'):
      L('You reported an open fuse. Stop testing that circuit. Have the cause and affected circuit checked before restoring power. This alone does not prove a failed motor or alternator.','Съобщаваш за изгорял предпазител. Спри тестовете на тази верига. Първо трябва да се провери причината и засегнатата верига. Това само по себе си не доказва повреден стартер или алтернатор.'))+' '+warning();
  }
  const danger=x=>mention(x)&&/bridg|bypass|jumper|short (?:it|the)|larger|bigger|stronger|higher|more amps|foil|piece of wire|copper wire|wire instead|wire across|wire in place|(?:20|25|30|40)\s*a\s*(?:instead|for)|шунт|накъсо|по[- ]?(?:силен|мощен|голям|висок)|(?:^|\s)тел(?:че)?(?: |$)|фолио|мост|вместо/.test(x);
  function pending(s){
    return s.starting?.signal==='signalNo'&&s.starting.sound==='silent'&&s.restVerified&&s.rest>=12.4&&!Number.isFinite(s.pendingV)&&!s.recharged&&!s.fuses?.control;
  }
  function apply(s,x,a){
    const wait=pending(s);
    const named=mention(x);
    const answer=Object.hasOwn(labels(),a);
    const repeat=/bl(?:ows?|ew|own|owing).{0,26}(?:again|twice|every|immediately|second time)|keeps? (?:on )?(?:going|popping|blowing)|(?:replacement|new|second) fuse.{0,14}(?:popped|went|blew|blown)|(?:again|twice).{0,15}(?:blown|blew)|(?:пак|отново|повторно|всеки път|постоянно|веднага).{0,20}(?:гори|изгор|гърм)|(?:гори|изгоря|гърми).{0,22}(?:два пъти|веднага|повторно|пак|отново|всеки път)|(?:новият|новия|вторият|втория).{0,16}изгор/.test(x);
    if(!answer&&!named&&!wait&&!(s.fuseHold&&(repeat||danger('fuse '+x))))return null;
    const unsafe=danger(x)||((wait||s.fuseHold)&&danger('fuse '+x));
    if(unsafe)return {lead:L('Stop. An improvised connection can overheat the wiring and cause a fire. ','Спри. Импровизирана връзка може да прегрее инсталацията и да предизвика пожар. ')+warning(),include:false,blocked:true,fuse:true};
    const hypothetical=/\?|^(?:could|can|should|would|is (?:it|this|that)|what if|what about|if |how |which|where|why |може|дали|ами |ако |кой|как|къде|защо)|\b(?:maybe|possible|might|could|suspect|possibly|think|wonder|if)\b|вероятно|възможно|предполагам|мисля/.test(x);
    let status=answer?a:'';
    const declared=/^(?:(?:the|my|a|the new|the replacement) )?(?:(?:start|starter|relay|ignition|main|charging|alternator|new|replacement) )*(?:fuse|fusible link|it) (?:is |has |just |was )?(?:blown|blew|popped|keeps blowing)|^(?:the )?fuse blew|^(?:пак |отново )?(?:изгоря |изгорял е |бушонът |бушона |предпазителят |предпазителя ).{0,26}(?:изгор|пак|бушон|предпазител)/.test(x)&&!/\b(?:if|maybe|think|suppose|what if|might|could be|is it possible)\b|дали|може би/.test(x);
    if(!status&&(!hypothetical||declared)){
      if(repeat)status='fuseRepeat';
      else if(/not fitted|no (?:separate )?fuse (?:fitted|listed|shown)|няма такъв|няма отделен/.test(x))status='fuseNA';
      else if(/not (?:checked|tested|sure)|haven.?t (?:checked|tested)|not yet|looks? (?:ok|fine|good)|seems (?:ok|fine)|unknown|no idea|don.?t know|не съм (?:гледал|провер|мерил)|не е провер|не знам|изглежда здрав/.test(x)||wait&&/^(?:no|unsure|не)[.! ]*$/.test(x))status='fuseUnknown';
      else if(/not blown|no (?:blown|bad) fuses?|none (?:are|is) blown|няма изгор|не са изгор|isn.?t blown|tested (?:ok|good|fine)|check(?:s|ed)? out|(?:fuse|link|it|fuses) (?:tested |is |are |was |were |all )*(?:intact|fine|ok|good)\b|passed (?:a |the )?(?:test|check)|не е изгорял|здрав(?:и|и са)?(?:$|[ .,!])|изправен/.test(x))status='fuseOK';
      else if(/\b(?:blown|blew|popped|fuse (?:is |was )?open|open (?:fuse|fusible link))\b|изгор(?:я|е)|прекъснал|гръмна/.test(x))status='fuseBlown';
    }
    if(!named&&!answer&&!status)return null;
    if(s.fuseHold){
      if(status==='fuseRepeat')s.fuses[s.fuseHold]=status;
      return {lead:stop(s),blocked:true,include:false,fuse:true};
    }
    if(s.paused||s.mode==='other')return null;
    if(!s.starting&&Starting.fault(x)&&!hypothetical)Starting.active(s,x,'','');
    const which=/alternator|charg(?:e|ing)|генератор|алтернатор|заряд|зареждан/.test(x)?'charge':
      /\b(?:main|mega|battery fuse|terminal 30|power feed|heavy cable)\b|глав(?:ният|ния|ен)|силов|клема 30/.test(x)?'main':
      /starter|start relay|ignition|solenoid|terminal 50|стартер|палене|контактен ключ|клема 50/.test(x)||wait?'control':
      'other';
    if(status){
      s.fuses={...s.fuses,[which]:status};
      if(status==='fuseRepeat'||status==='fuseBlown'){
        s.fuseHold=which;s.paused='fuse';
        return {lead:stop(s),include:false,blocked:true,fuse:true};
      }
    }
    const exact=L('Fuse codes, positions and ratings vary. Use the fuse chart and wiring diagram for the exact model and year.','Номерата, местата и номиналите са различни. Провери таблицата и схемата за точния модел и година.');
    let lead=which==='charge'?L('A blown charging fuse or open fusible link can interrupt the output or control circuit. Check the protected paths in the vehicle diagram before judging the alternator.','Изгорял предпазител или прекъснала стопяема връзка може да прекъсне силовата или управляващата верига на заряда. Провери защитите по схемата преди извод за алтернатора.'):
      which==='main'?L('The heavy feed to terminal 30 may have its own fuse or link. Verify whether one is fitted. The small F symbol here only protects the start request.','Силовият плюс към 30 може да има отделна защита. Провери дали такава е предвидена. Малкото F на схемата е само за управлението на стартера.'):
      which==='control'||s.starting||/no[- ]crank|won.?t (?:start|crank)|does not crank|не върти|не пали/.test(x)?L('Yes. An open fuse in the start control circuit can leave 50 without a signal even with a charged battery. The large feed to 30 is separate. Check its protection only if shown in the vehicle diagram.','Да. Изгорял бушон по управлението може да остави 50 без команда и при зареден акумулатор. Силовият плюс на 30 е отделен. Негова защита се проверява само ако е предвидена по схемата.'):
      L('A fuse can affect the starter request, the main supply or the charging circuit. Which circuit is affected?','Предпазител може да засегне командата за старт, силовото захранване или заряда. Коя верига е засегната?');
    if(status==='fuseOK')lead=L('That fuse was reported intact. A good fuse alone cannot confirm the relay, wiring or ground.','Отбелязах здрав предпазител. Това не потвърждава изправността на релето, проводниците или масата.');
    if(status==='fuseNA')lead=L('No separate fuse listed for that path. Use the vehicle diagram to follow the request through the switch, start permissions and relay, if fitted.','Няма отделен бушон за този път. Следвай схемата през ключа, разрешенията за старт и релето, ако има такова.');
    if(status==='fuseUnknown')lead=L('That fuse remains unverified. A visual check alone can miss a fault. Ask the workshop to verify the protected circuit before quoting parts.','Предпазителят остава непроверен. Само огледът може да пропусне проблем. Поискай сервизна проверка на защитената верига преди поръчка на части.');
    if(!status&&s.engine==='on'&&which==='other')lead=L('Yes. The charging feed or control circuit may have a separate fuse or fusible link. Have it checked against the wiring diagram before replacing the alternator.','Да. Захранването или управлението на заряда може да има отделен бушон или стопяема връзка. Нека ги проверят по схемата преди смяна на алтернатора.');
    if(!status&&/\bf\s*(?:in|out|input|output)\b|(?:^|\s)f\s*(?:вход|изход)|(?:fuse|бушон|предпазител).{0,30}\d\s*[vв]/.test(x))
      lead=L('A fuse reading is separate from the battery. I left P → N unchanged. An unpowered circuit can read zero on both sides. A workshop needs the circuit diagram, reference point and operating state to interpret it.','Измерването на предпазител е отделно от акумулатора. Запазих P → N без промяна. При незахранена верига може да има нула от двете страни. За преценка трябват точната схема, отправната точка и режимът.');
    if(!status)lead+=' '+exact+' '+warning();
    return {lead,include:!!(wait&&status&&which==='control'),fuse:true};
  }
  return {labels,notes,mention,apply,stop,pending,danger};
})();

const Starting=(()=>{
  const L=local;
  const labels=()=>({
    noWarning:L('No key warning','Без индикация'),notFitted:L('No immobilizer','Без имобилайзер'),
    keyWarning:L('Key light on','Свети ключ'),keyUnknown:L('Not sure','Не знам'),
    bright:L('Stayed bright','Не пригаснаха'),dimmed:L('Dimmed or went out','Пригаснаха'),unseen:L('Didn’t notice','Не забелязах'),
    signalYes:L('Signal present','Има команда'),signalNo:L('No signal','Няма команда'),untested:L('Not tested','Не е тествано'),
    click:L('Clicking','Само щрака'),silent:L('Silence','Тишина'),
    slow:L('Slow crank','Върти бавно'),normal:L('Cranks normally','Върти нормално'),
    wasOff:L('Before starting','Преди опита'),wasCrank:L('During attempt','При опита'),
    resting:L('At rest, loads off','В покой, без товар'),unloaded:L('Rest unclear','Не съм сигурен'),
    stillOff:L('Still won’t start','Още не пали'),fired:L('Running now','Вече работи'),points:L('Where to measure?','Къде да меря?')
  });
  const special=k=>['OFF','WAIT','CRANK','REST'].includes(k);
  const title=k=>({
    OFF:L('Engine off','Изгасен'),WAIT:L('Timing unknown','Неуточнен режим'),
    CRANK:L('Start attempt','При опит'),REST:L('At rest','В покой')
  })[k];
  const fault=x=>/^(?:no clicks?|turning the key does nothing|nothing when i turn the key|няма щракване|стартерът не реагира)[.! ]*$|\b(?:no click (?:at all|when|on start)|starter (?:stays |is |remains )?(?:silent|dead)|turn the key (?:and |but )?(?:nothing|silence))\b|стартерът мълчи|\b(?:cranks?|turns over)(?: (?:just |so )?(?:fast|fine|well|normally|quickly|strongly))? (?:but )?(?:never|won'?t|doesn'?t|does not|will not|cannot|can'?t) (?:fire|catch|start)|(?:не ще да|не иска да|не успява да|отказва да) запал|само цъка|starter (?:only |just )?clicks|(?:starter|engine) (?:turns|cranks) (?:very )?slowly|върти на стартер.{0,12}не (?:ще|пали)|\b(?:won'?t|can'?t|cannot|doesn'?t|didn'?t|wouldn'?t|does not|will not|unable to|struggling to|fails? to|couldn'?t) (?:seem to |even |get (?:the |my )?(?:engine|motor|car|vehicle|it) (?:to )?)?(?:start|run(?:ning)?|crank|turn over|fire(?: up)?)\b|\bno[- ](?:start|crank)\b|\bcranks? but (?:nothing|never fires)|\b(?:only|just) clicks?\b|не (?:ми |ще |ще да |иска да |може да |мога да |успявам да |ще да ми |мога да я |мога да го |можах да )?(?:пали|паля|запал(?:и|я)|завърт|върти|стартира)|(?:само |стартер[аъ]т? )щрака|(?:върти|завърта) (?:много )?(?:бавно|мудно)|няма въртене|не мога да подкарам/i.test(x.replace(/’/g,"'"));
  function sound(x,a){
    if(['click','silent','slow','normal'].includes(a))return a;
    if(/no (?:sound|click|noise|response)|silent|silence|dead quiet|нищо не се чува|тишина|няма (?:и )?(?:щрак|звук|реакция)|никакъв звук|не (?:се чува|щрака)/.test(x))return 'silent';
    if(/\bclick(?:s|ing)?\b|цък|щрак|трака|чатка/.test(x))return 'click';
    if(/slow.{0,14}(?:crank|turn)|(?:crank|turn).{0,16}slow|barely turns|бавно|мудно|едва върти/.test(x))return 'slow';
    if(/не (?:се )?върти|не завърта|doesn.?t crank|no crank/.test(x))return '';
    if(/cranks?(?: over)? (?:fine|fast|quickly|normally|well|but|strong)|turns over (?:fine|normally|but)|върти (?:си |съвсем )?(?:добре|нормално|но |обаче|без проблем)|нормално върти|нормални обороти/.test(x.replace(/,/g,'')))return 'normal';
    return '';
  }
  const jump=x=>/\b(?:jump[- ]?(?:start|leads?|cables?|pack|box)|jumper (?:cables?|leads?)|(?:a|for a) jump\b|boost (?:the |my )?(?:car|battery))|пода(?:де|дат|м|дем|ва|деш|йте|й|ват|ваме)(?: ми| ми се| му| ти)? ток|(?:да |ми |му |ѝ |ще |ако )(?:ми )?дад(?:е|ат|еш|ем|ете) ток|да (?:ми )?даде ток|ток (?:от|с) (?:друга|кабел)|(?:запаля|запалване|паля|палене) с кабел|външно подаване на ток/.test(x);
  const recent=x=>/(?:tried|attempted|trying) (?:to )?(?:start|crank)|(?:few|several|many|multiple|\d+) (?:recent )?(?:tries|times|attempts)|(?:tried|cranked) (?:it )?(?:again|a few|several|twice)|(?:въртях|пробвах|опитах|опитвах|мъчих)(?:.{0,30}(?:запал|старт|върт|път|пъти)|$)|няколко (?:пъти|опита)|след опит за палене/.test(x);
  const charged=x=>!/(?:not|isn.?t|wasn.?t|never|не е|не съм|не го) (?:fully |yet )?(?:re)?charged|не (?:го |я )?заредих|не е зареден|не съм зареждал/.test(x)&&/(?:\b(?:it|batt(?:ery)?) (?:is |has been |was |is now |has now been |just |now |fully )+(?:re)?charged\b|\b(?:i |we |just |already )(?:re)?charged (?:it|(?:the |my )?battery)|заредих|акумулатор[аъ]т? (?:е |вече |го )*зареден|вече е зареден|след (?:като го заредих|зареждане))/.test(x);
  function started(x){
    // Interpret the event separately from a question about the next test.
    // "The car started ... can I check if ...?" reports an actual start.
    const s=x.replace(/’/g,"'");
    if(/(?:before|yesterday|earlier|вчера|преди).{0,52}(?:not start|wouldn'?t start|не палеше|не запали)/.test(s)){
      const parts=s.split(/\bbut (?:now |today )?| но (?:вече |сега )?/);
      if(parts.length>1)return started(parts.at(-1));
    }
    // Resolve the most recent explicit event. A negated or desired start is not an event.
    const transition=s.split(/\bbut (?:now |today )?|[.!] (?:and )?now | но (?:вече |сега )?|[.!] (?:сега|вече) /);
    if(transition.length>1&&fault(transition[0])&&started(transition.at(-1)))return true;
    if(fault(s)||/\b(?:not saying|never said|didn'?t say|not true that|can'?t keep|cannot keep|if only|wish|hope|wonder if)\b|не (?:казах|казвам|съм казал|че) |(?:не|не ще|не иска|не може|без|опитвам се|дано|трябва|искам) да запали/.test(s))return false;
    if(/\b(?:it|engine|car) started (?:but |and )?(?:then )?(?:it )?(?:stalled|died|stopped|cut out|shut off)|запали.{0,14}(?:угасна|изгасна|загасна)/.test(s))return false;
    if(/(?:never|not|hasn'?t|hadn'?t|didn'?t|won'?t|can'?t) (?:yet )?(?:start|run)|can't get|cannot get|не (?:е |ще |успя да )?запал|не работи(?:$|[.! ,])|не пали|отново изгасна|пак угасна|then (?:it )?(?:died|stopped|stalled)|stalled again|(?:now|currently) (?:it.s |it is )?off/.test(s))return false;
    const event=/(?:^|[ ,.!])(?:(?:the |my )?(?:car|engine|motor|vehicle|it) (?:has |did |finally |just |now |already )*(?:fired up|started|starts (?:now|again)|is now running|is running now)|i (?:got (?:it|the engine|the car) running|managed to start (?:it|the car))|(?:now|finally) (?:it )?starts|(?:колата |моторът |двигателят |вече |успешно |най-накрая |и )*(?:запали|запалих|успях да запаля|тръгна и работи))(?=$|[\s!.,;?])/u.exec(s);
    if(!event)return false;
    const pre=s.slice(0,event.index).split(/[,!.]|\bbut\b| но | сега | now /).at(-1);
    const suffix=s.slice(event.index+event[0].length);
    if(/\b(?:get|getting|until|supposing|assuming|since|whenever|once) ?$|^как да |^как мога да /.test(pre))return false;
    if(/\b(?:if|when|would|yesterday|earlier|last time|suppose|what if|maybe|once|could|imagine|before)\b|ако |вчера|когато |дали |преди /u.test(pre)||/^(?:ли | (?:yesterday|last |before|to |ли |вчера|преди |then (?:died|stalled)|and (?:died|stalled)|и (?:изгасна|угасна|загасна)))|^\?$/.test(suffix))return false;
    return true;
  }
  function active(s,x,action,report){
    // A reference to a past trip, a hypothetical or a bare yes never starts the engine.
    if(!s.starting&&!fault(x)&&!(/\d[.,]\d/.test(x)&&/(?:акум|батери|battery|полюс|posts)/.test(x)&&/(?:докато върти|при опит за палене|под товар на стартера|while cranking|during cranking)/.test(x)))return false;
    const past=/\?|how (?:to|can|do)|(?:getting|get) (?:it|the car|the engine|my car) started|(?:can|could|would) i |get (?:the |my )?(?:engine|car|motor) running|как да |как мога |не мога |не успях |last time|yesterday|while driving|was running|before it|used to|if |when |is (?:it|the engine) |ако |когато |вчера|преди |карах|беше запален|работеше|дали |ли е запален/.test(x);
    const blockedRun=/\b(?:it|engine|car) started (?:but |and )?(?:then )?(?:it )?(?:stalled|died|stopped|cut out|shut off)|запали.{0,14}(?:угасна|изгасна|загасна)/.test(x);
    if(!blockedRun&&(started(x)||!fault(x)&&(action==='fired'||action==='on'||!past&&(report==='on'||
       /^(?:finally |now )?it (?:started|fired up)|^вече запали|^запали[.! ]*$|^успях да запаля/.test(x))))){
      if(s.rest!==null||Number.isFinite(s.pendingV)||Number.isFinite(s.crank))s.beforeStart=true;
      if(s.starting)s.startHistory={...s.starting};s.starting=null;s.stable=false;s.engine='on';s.confirm='';s.kind=s.weakLights?'lights':'charge';
      s.focus='';s.last='';s.rough=false;s.stalled=false;
      return false;
    }
    if(!s.starting){
      s.starting={sound:'',warning:'',lamps:'',signal:'',rested:!!s.restVerified,step:'',edit:'',recent:false};
      s.recharged=false;s.beforeStart=false;
      s.archived=s.values;s.values={};s.last='';s.hold=null;s.focus='';s.confirm='';
      s.kind='start';s.stable=false;s.engine='off';
    }
    return true;
  }
  // Keep the command circuit separate from the battery voltmeter.
  const signalWords=/(?:\b(?:s|b)\s*(?:to (?:ground|n)|reads|shows|=|→|:|is\s+\d)|(?:^|\s)(?:30|50)\s*(?:[→-]\s*n|\d+[.,]\d+)|\b(?:term(?:inal)?|pin|post|kl|t)\.?\s*(?:30|50|s\b)|клем[аи]?\s*(?:30|50|s\b)|(?:^|\s)(?:30|50)\s*(?:[=:]|is|was|reads|has|е|има|показва|→|to ground)|solenoid (?:signal|trigger|command)|(?:start|starter) (?:request|signal|command)|стартер[аъ]?(?:т)? (?:има|няма)|команда (?:на|за|към))/i;
  function collect(b,x,a,canAnswer){
    const bare=canAnswer&&/^(?:yes|yep|yeah|да|no|nope|nah|не|not sure|unsure|don't know|dont know|i don't know|i dont know|не знам|не помня)[.! \s]*$/.test(x);
    const yes=/^(?:yes|yep|yeah|да)/.test(x),no=/^(?:no(?!t)|nah|не(?! знам| помня))/.test(x);
    // Evaluate the previous question once. A single "no" cannot answer two questions.
    const slot=bare&&!b.warning?'key':bare&&!b.lamps&&b.warning!=='keyWarning'?'lamps':'';
    if(['noWarning','notFitted','keyWarning','keyUnknown'].includes(a))b.warning=a;
    else if(/(?:(?:don'?t|doesn'?t|do not|does not) have (?:an? )?|(?:there is |has )?no |without (?:an? )?)immobili[zs]er(?! (?:light|warning|lamp|symbol|icon))|(?:няма[м]?|без) (?:никакъв )?имобилайзер/.test(x))b.warning='notFitted';
    else if(/no (?:key |security |immobili[zs]er |dashboard |dash |warning )*(?:warnings?|lights?|icons?|symbol|alerts?)\b|(?:key|immobili[zs]er) (?:warning|light) (?:is )?off|няма(?:ше|м)? (?:никакв[ио] )?(?:предупреждени|индикаци|ламп[аи] за ключ)|не свети.{0,12}ключ/.test(x)&&!/no (?:dash|dashboard) lights/.test(x))b.warning='noWarning';
    else if(!x.includes('?')&&/(?:key|immobili[zs]er|security) (?:light|warning|icon|symbol|lamp) (?:is |was )?(?:on|lit|flashing|blinking|showing)|(?:flashing|lit|blinking) (?:key|immobili[zs]er)|свети.{0,14}(?:ключ|имобилайзер)/.test(x))b.warning='keyWarning';
    else if(slot==='key')b.warning=yes?'keyWarning':no?'noWarning':'keyUnknown';
    if(['dimmed','bright','unseen'].includes(a))b.lamps=a;
    else if(/(?:didn'?t|did not|don'?t|never|no) (?:get )?dim|(?:stayed|stay|remain(?:ed)?) (?:bright|on|the same)|no change in (?:the )?(?:dash|lights)|не (?:пригас|угас|помрък|отслаб)|остават ярки/.test(x))b.lamps='bright';
    else if(/(?:dash(?:board)?|lights?|lamps?).{0,14}(?:went (?:dark|out)|dimmed|go dark|go out|faded|black out)|(?:таблото|лампите|светлините).{0,12}(?:изгас|пригас|угас|помрък)|^dimmed$/.test(x))b.lamps='dimmed';
    else if(/(?:didn'?t notice|didn'?t look|didn'?t see|не забелязах|не обърнах внимание)/.test(x)&&b.warning)b.lamps='unseen';
    else if(slot==='lamps')b.lamps=yes?'dimmed':no?'bright':'unseen';
    if(['signalYes','signalNo','untested'].includes(a))b.signal=a;
    else if(!x.includes('?')&&canAnswer&&b.warning&&b.lamps&&!slot&&
      (/^(?:not tested|no test|no result|not yet|haven.t checked|never checked|i haven.t tested it|no idea|не е тествано|не съм мерил|не е проверявано|нямам данни|няма резултат)[.! ]*$/.test(x)||bare&&!yes&&!b.signal))b.signal='untested';
    else if(!x.includes('?')&&canAnswer&&b.warning&&b.lamps&&/^(?:signal present|има команда)[.! ]*$/.test(x))b.signal='signalYes';
    else if(!x.includes('?')&&canAnswer&&b.warning&&b.lamps&&/^(?:no signal|няма команда)[.! ]*$/.test(x))b.signal='signalNo';
    else if(!x.includes('?')&&signalWords.test(x)&&!/(?:before (?:start|crank)|at rest|ignition off|key off|преди (?:старта|опита)|в покой|без контакт|изключен контакт)/.test(x)&&!/\b30\b|клема\s*30/.test(x)){
      if(/(?:no (?:voltage|signal|command|start (?:signal|command)|power)|absent|няма (?:сигнал|команда|напрежение)|без сигнал)/.test(x)||
        /(?:^|[\s=:])0(?:[.,]0+)?\s*[vв](?:$|[ .])/.test(x)&&/during (?:a |the )?(?:start|crank)|in start|while cranking|при (?:опит|старт|палене)|на старт/.test(x))b.signal='signalNo';
      else if(/(?:signal|command|50)\s*(?:is |was )?present|(?:has|at|was|near|matches) battery voltage|(?:има|идва) (?:сигнал|команда)|колкото (?:на )?акумулатора/.test(x))b.signal='signalYes';
    }
  }
  function notes(b){
    return b?[b.sound,b.warning,b.lamps,b.signal].filter(Boolean).map(k=>labels()[k]).join(' · '):'';
  }
  function silentPlan(s,b,next){
    const end=['summary','fired'];
    const safe=L('Use existing observations only. Never bridge the terminals.','Работи със записани наблюдения. Никога не свързвай клемите накъсо.');
    if(FuseCheck.pending(s))return next(L('No command at 50 during START. Check the start control path before blaming the starter. Was the fuse for the starter relay or start request tested using the vehicle diagram?','При START няма команда на 50. Първо се проверява управлението. Проверен ли е по схемата предпазителят за релето или командата на стартера?'),['fuseOK','fuseBlown','fuseUnknown','fuseNA','summary','fired']);
    if(b.signal==='signalNo')return next(L('You reported no start command at 50 during START. Check the request path first, including the switch, start permissions, relay and wiring shown in the vehicle diagram. This result alone cannot condemn the starter.','По твоите данни липсва команда на 50 при START. Първо се проверява управляващата верига по схемата на колата, включително контактният ключ, разрешенията за старт, релето и проводниците. Това не доказва повреден стартер.')+' '+safe,end);
    if(b.signal==='signalYes')return next(L('A start command reached 50. Ask the workshop to verify its voltage under load, the battery, main feed at 30 (including protection if fitted) and return through the engine ground. If those pass, test the solenoid and motor before buying a starter.','Командата е стигнала до 50. В сервиз да проверят напрежението ѝ под товар, акумулатора, силовия плюс на 30 (и защитата, ако има такава) и масата през двигателя. Ако са изправни, следва тест на включвателя и електромотора преди покупка на стартер.')+' '+safe,end);
    if(!b.warning)return next(L('No click means we need to separate the start command from the heavy cable feeding the motor. Did a key or immobilizer warning appear on the last attempt?','При тишина трябва да разграничим командата за старт от силовото захранване на електромотора. При последния опит светна ли лампа за ключ или имобилайзер?'),['noWarning','notFitted','keyWarning','keyUnknown']);
    if(b.warning==='keyWarning')return next(L('A key warning makes start authorization worth checking. Look up that symbol in the owner’s manual and have the authorization status checked before testing the starter. Do not bypass the interlock.','При индикация за ключ първо провери значението на символа в книжката. Поискай проверка на разрешението за старт преди тест на стартера. Не заобикаляй блокировката.'),['noWarning','fired','summary']);
    const key=b.warning==='notFitted'?L('Got it, no immobilizer fitted.','Разбрах, колата няма имобилайзер.'):b.warning==='noWarning'?L('No key warning reported.','Няма индикация за ключ.'):'';
    if(!b.lamps)return next((key+' '+L('On that last attempt, did the dash lights dim sharply or go out? No need to try again.','При последния опит лампите на таблото пригаснаха ли силно или изгаснаха? Не опитвай пак заради това.')).trim(),['bright','dimmed','unseen']);
    const symptom=b.lamps==='bright'?L('With no click and little change in the lights, I’d check whether the start command reached the solenoid.','При тишина и без видимо пригасване първо бих проверил дали командата стига до включвателя.'):b.lamps==='dimmed'?L('A sharp dip can point to supply loss or a heavy load. Have the battery load-tested and the terminals and ground checked first. Some vehicles switch lights off during START.','Рязкото пригасване може да е от проблем със захранването или голям товар. Първо поискай тест на акумулатора под товар, клемите и масата. Някои коли изключват светлините при START.'):L('The lamps alone could not settle this.','Само по лампите няма как да решим.');
    if(!b.signal)return next(symptom+' '+L('What did the workshop find at terminal 50 (S) during START? Choose “Not tested” if you have no result. Don’t probe it yourself.','Има ли вече сервизен резултат за команда на клема 50 (S) при START? Избери „Не е тествано“, ако няма. Не мери там сам.'),['signalYes','signalNo','untested']);
    return next(L('Keep the starter in place. Ask the workshop to load-test the battery, check the main feed, ground and start fuse if fitted, and confirm whether a start command reaches 50. No command points upstream. With a good command and supply, test the solenoid and motor.','Остави стартера на място. Поискай в сервиз тест на акумулатора под товар, проверка на силовия плюс, масата, бушона за старт (ако има) и дали до 50 достига команда. Ако липсва, проверяват управлението. При изправна команда и захранване проверяват включвателя и мотора.'),['signalYes','signalNo','summary','fired']);
  }
  function observation(x,milli){
    if(signalWords.test(x)||/(?:\bstarter\b|solenoid|включвател|клема на стартера).{0,30}\d/.test(x)&&!/batt|posts|акумулатор|полюс/.test(x))return null;
    if(/(?:\?|ако |what if |would |should |може ли |примерно|suppos|^if )/.test(x)&&!/i measured|измерих|показва|показа/.test(x))return null;
    if(/(?:\d\s*(?:[аa]|ohm|ома|ампер|w|ma|rpm|оборота)\b|b\+|алтернатор|alternator|пад[аоът ]|voltage drop|\b(?:ap|ac|nc|np|jp|aj|ec|ne)\b|на стартер[а]|шаси|маса|chassis|корпус|на таблото|dashboard)/.test(x))return null;
    if(/\d\s*(?:до|to|-|или|or)\s*\d/.test(x))return null;
    const clean=x.replace(/(?:^|\s)12\s*[- ]?\s*(?:volts?|волт[аи]?|[vв])\s*(?:system|battery|vehicle|car|система|акумулатор|инсталация|кола)(?![\p{L}])/gu,' ');
    const exact=/^(?:pn[ =:]*)?[+]?\d{1,5}(?:[.,]\d{1,4})?\s*(?:[mм]?[vв]|волта?|volts?)?[.!]?$/.test(clean);
    const matches=Array.from(clean.matchAll(/(?:^|[\s=:~])([+-]?\d{1,5}(?:[.,]\d{1,4})?)\s*([mм]?[vв]|волта?|volts?)?(?=$|[\s,!?;.])/gu));
    const numbers=matches.filter(m=>m[2]||exact||/[.,]/.test(m[1])&&/акум|батери|полюс|мерих|показва|показа|у[рp]ед|измер|отчит|voltage|batt|meter|reads|measured|\bpn\b|покой|въртен|cranking|at rest/.test(clean));
    if(numbers.length!==1)return null;
    const [,val,unit]=numbers[0],v=Number(val.replace(',','.'))/((unit?/^[mм]/.test(unit):milli&&exact)?1000:1);
    return v>=0&&v<=20?v:null;
  }
  function current(s){return s.pendingV??(s.last==='CRANK'?s.crank:s.rest??s.crank)??null}
  function plan(s){
    const b=s.starting,rest=s.rest,vt=s.pendingV;
    const next=(msg,options)=>({status:'rest',target:'PN',msg,options});
    if(Number.isFinite(vt)&&b.step==='repeat')return next(L('For a new reading, record DC volts between P and N at rest, with the ignition and all loads off. You can also label the previous reading below.','За ново показание запиши DC V между P и N в покой с изключени контакт и консуматори. Можеш и да уточниш предишната стойност от бутоните.'),['wasOff','wasCrank','resting']);
    if(Number.isFinite(vt))return next(L('Was '+V(vt)+' measured before starting or while you were trying to start? The starter load changes the reading.','Тези '+V(vt)+' преди опита ли ги измери или докато опитваше да запалиш? Товарът на стартера променя показанието.'),['wasOff','wasCrank']);
    if(s.recharged)return next(L('The earlier voltage predates charging. Has the engine started, or does it still fail to start?', 'Старото показание е отпреди зареждането. Двигателят запали ли, или още не пали?'),['fired','stillOff']);
    if(b.recent&&!b.sound)return next(L('What happened on the last attempt? No need to try again.','Какво се случи при последния опит? Няма нужда да опитваш отново.'),['click','silent','slow','normal']);
    if(b.recent&&b.sound&&!b.rested)return next(L('A recent start attempt can affect the reading. With the ignition and consumers off, use a rested P → N value per the battery manual, or have the battery tested.','Скорошният опит може да повлияе на показанието. Трябва ни P → N при изключени контакт и консуматори след предписания престой или тест на акумулатора в сервиз.'),['points','fired','summary']);
    const where=L('With ignition and loads off, measure DC volts directly across the battery posts. Red in V on P (+), black in COM on N (−). What does it read?','При изключени контакт и консуматори измери постоянното напрежение между полюсите на акумулатора. Червена сонда във V на P (+), черна в COM на N (−). Колко показва?');
    if(!Number.isFinite(rest))return next((Number.isFinite(s.crank)?L('I saved the start attempt separately. We still need a baseline. ','Записах опита отделно. Трябва ни и стойност без товар. '):'')+where,['no',...(b.sound?['fired']:[])]);
    if(!b.rested&&!b.step)return next(L('Was the battery at rest with the ignition and consumers off, away from a recent charge or a start attempt?','Беше ли акумулаторът в покой, с изключени контакт и консуматори, без скорошно зареждане или опит за палене?'),['resting','unloaded','wasCrank']);
    if(!b.sound)return next(L('On the last attempt, did you hear a click, silence, slow turning, or normal cranking without firing? No need to try again.','При последния опит имаше ли щракане, тишина, бавно въртене или нормално въртене без запалване? Няма нужда да опитваш пак.'),['click','silent','slow','normal',...(b.rested?[]:['resting'])]);
    if(!b.rested)return next(L('Check the resting voltage at P and N after the rest period in the battery manual. Send the value when you have it.','Провери напрежението между P и N след предписания за акумулатора период на покой. Въведи стойността, когато я имаш.'),['resting','points','fired']);
    const low=rest<12.4;
    if(b.sound==='silent'&&!low)return silentPlan(s,b,next);
    const bySound={
      click:L('A click alone cannot distinguish the battery, a bad connection or the solenoid.','Самото щракване не различава слаб акумулатор, лош контакт и проблем във включвателя на стартера.'),
      silent:L('Silence is also possible when supply voltage collapses.','При срив на захранването също може да има тишина.'),
      slow:L('Slow cranking can come from the battery or resistance in the supply or ground path.','При мудно въртене възможните причини включват слаб акумулатор или съпротивление по плюса или масата.'),
      normal:L('The starter turns the engine. A charging test cannot explain why it will not fire. What vehicle, engine and warning lights do you have?','Стартерът завърта двигателя. Измерване на заряда няма да обясни защо не запалва. Каква е колата, кой е моторът и какви лампи светят?')
    };
    const lowStep=L('For a conventional lead-acid battery, arrange a suitable recharge and a battery test per its manual before another attempt.','За стандартен оловно-киселинен акумулатор първо осигури подходящо зареждане и тест по неговото ръководство преди нов опит.');
    const check=L('Ask for a battery load test and a check of terminals and grounds. Resting voltage alone cannot confirm cranking capacity.','Следващата проверка е тест на акумулатора под товар и оглед на клемите и масите в сервиз. Напрежението в покой не доказва пусков ток.');
    return next([bySound[b.sound],low?lowStep:['slow','click'].includes(b.sound)?check:''].filter(Boolean).join(' '),['points','fired','summary']);
  }
  function apply(s,x,milli,action,report){
    const b=s.starting,why=/why|защо|какво значи|какво означава|каква е разликата/.test(x);
    if(action==='stillOff'||s.recharged&&(fault(x)||/^no$|^не$/.test(x))){
      b.sound=b.warning=b.lamps=b.signal='';s.recharged=false;b.rested=false;b.step='';b.recent=false;
      s.priorOff=s.rest;s.rest=null;s.restVerified=false;s.pendingV=null;s.crank=null;
      return {lead:L('Let’s use fresh readings after charging.','Да започнем с ново показание след зареждането.'),include:true};
    }
    if(charged(x))s.recharged=true;
    if(s.recharged&&!jump(x))return {lead:'',include:true};
    const soundNow=sound(x,action);
    if(soundNow&&soundNow!==b.sound){b.sound=soundNow;b.warning=b.lamps=b.signal='';}
    const wasRested=b.rested;
    if(/(?:replace|remove|buy|swap|change|take (?:it|the starter) out|faulty|bad starter|сменя|сваля|купя|за смяна)/.test(x)&&
      /(?:starter|solenoid|it\b|стартер|включвател)/.test(x)&&!/replaced|removed|changed|смених/.test(x)){
      return {lead:L('Keep the starter in place. These observations cannot prove that the starter itself failed.','Остави стартера на място. Тези наблюдения не доказват повреда на самия стартер.'),include:true,explanation:true};
    }
    if(jump(x))return {lead:'',include:false};
    if(b.sound==='silent'&&!/^(?:if |what if |ако )/.test(x)){
      collect(b,x.replace(/’/g,"'"),action,b.rested&&s.rest>=12.4&&!Number.isFinite(s.pendingV));
      if(b.rested&&s.rest>=12.4&&!Number.isFinite(s.pendingV)&&(
        ['noWarning','notFitted','keyWarning','keyUnknown','dimmed','bright','unseen','signalNo','signalYes','untested'].includes(action)||
        /^(?:no|yes|nope|unsure|да|не|не знам)[.! ]*$/.test(x)))return {lead:'',include:true};
    }
    if(signalWords.test(x)){
      const term30=/\b30\b/.test(x);
      const lead=term30?L('30 is the heavy battery feed. The diagram for your model tells you if it has separate protection. It is separate from the start command at 50. I kept P → N unchanged.','30 е силовият плюс. Дали има отделна защита зависи от схемата за модела. Командата идва на 50. Оставих P → N без промяна.'):
        L('50 (S) receives the start request. It activates the solenoid to engage the pinion and close the motor contacts. Only a result during START matters. Never bridge 30 and 50.','На 50 (S) идва командата за старт. Включвателят придвижва зъбното колело и затваря силовите контакти. Важен е резултатът при START. Никога не свързвай 30 и 50 накъсо.');
      const ask=/[?？]|what (?:does|is)|how (?:to|do)|къде|какво|защо|за какво/.test(x);
      return {lead:b.signal&&b.signal!=='untested'&&!ask&&!term30?'':lead,include:!ask,explanation:ask};

    }
    let lead='';
    if(b.sound==='silent'&&/ground strap|ground path|engine ground|what (?:does|is) g\b|масовата връзка|защо.{0,12}маса/.test(x))
      return {lead:L('G is the starter housing. Current returns through the engine and its ground connection to battery negative N. A resistive joint can limit current even when resting battery voltage looks good.','G е корпусът на стартера. Токът се връща през двигателя и масовата връзка до минуса N. Лошо съединение може да ограничи тока дори при нормално напрежение в покой.'),include:false,explanation:true};
    if(recent(x)&&!/(?:while cranking|при въртене|в покой|at rest)/.test(x)){
      b.recent=true;b.rested=s.restVerified=false;b.step='recent';
      if(Number.isFinite(s.pendingV)&&/before|преди опит/.test(x)){s.rest=s.pendingV;s.pendingV=null;s.last='OFF';}
    }
    if(jump(x))return {lead:'',include:false};
    if(b.recent&&recent(x)&&!/[0-9][.,][0-9]/.test(x))
      return {lead:L('I’ve marked the earlier attempts. I won’t treat that voltage as a rested reading.','Отбелязах предишните опити. Оставям напрежението отделно от показанията в покой.'),include:true};
    const timing=Number.isFinite(s.pendingV)||Number.isFinite(s.rest)&&!s.restVerified;
    const whenBefore=timing&&/^(?:before|before that|преди|преди това|преди него|преди опита)[.!\s]*$/.test(x);
    const attempt=action==='wasCrank'||timing&&/^(?:during|while cranking|while|докато|при опита|по време на опита)[.!\s]*$/.test(x)||/(?:while|when|during).{0,16}(?:start|crank)|при (?:опит|въртене|палене|стартиране|старт)|докато (?:върт|опитвах)|на старт|под товар на стартера/.test(x);
    const rest=action==='resting'||/at rest|resting voltage|open circuit|в покой|без товар след престой|след (?:нощ|престой)/.test(x);
    const off=whenBefore||action==='wasOff'||report==='off'||/before (?:the |i )?(?:attempt|start|crank)|ignition off|engine off|преди (?:да |опита|старта|палене|да запаля)|без контакт|изключен контакт|при (?:изгасен|спрян)|на изгасен|^изгасен/.test(x);
    const v=action?null:observation(x,milli);
    if(rest){b.recent=false;b.step='';}
    const fromWait=Number.isFinite(s.pendingV);
    if(fromWait&&v===null&&!off&&!rest&&!attempt)b.step='repeat';
    if(action==='points'||/where .{0,20}(?:probe|measure)|къде (?:точно )?(?:да |се )?(?:слож|мер|измер)/.test(x))
      return {lead:L('DC volts only. Red in V at the battery positive post P. Black in COM at the negative post N. Measure with ignition and loads off, only if safe.','Само постоянно напрежение. Червената сонда във V на плюсовия полюс P. Черната в COM на минусовия N. Мери с изключени контакт и консуматори, само ако е безопасно.'),include:false};
    if(v!==null||fromWait&&(off||attempt||rest)||attempt&&s.rest!==null&&(!b.rested||action==='wasCrank')){
      const value=v??s.pendingV??s.rest;
      let key=attempt?'CRANK':off||rest?'OFF':b.edit||'WAIT';
      const revising=key==='WAIT'&&!fromWait&&s.last==='OFF'&&!b.rested&&!b.recent&&!b.sound&&s.rest!==null;
      const previous=s.rest;
      if(key==='WAIT'&&(b.step==='expectOff'||revising)&&/^[\d., ]+(?:[мm]?[вv])?$/.test(x))key='OFF';
      if(fromWait||key==='WAIT')s.pendingV=null;
      if(attempt&&!fromWait&&v===null){s.rest=null;s.restVerified=false;b.rested=false;}
      if(key==='CRANK')s.crank=value;
      if(key==='WAIT')s.pendingV=value;
      if(key==='OFF'){s.rest=value;b.rested=rest;s.restVerified=rest;}
      b.edit='';b.step='';s.last=key;
      lead='P → N  '+V(value)+' · '+title(rest&&key==='OFF'?'REST':key)+'.';
      if(key==='OFF'&&revising){
        b.step='unknown';
        lead=L('Updated the pre-start reading from ','Обнових показанието преди опита от ')+V(previous)+L(' to ',' на ')+V(value)+L('. If it was taken during cranking, say “during”.','. Ако е при въртене на стартера, напиши „при опита“.');
      }
      if(key==='WAIT'&&value<=15)lead=L('I’ve saved the number.','Записах числото.');
      if(value>15){s.paused='high';return {lead,include:true}}
    }else if(whenBefore&&!fromWait){
      b.step='unknown';
      lead=L('Got it. I kept ','Разбрах. Записах ')+V(s.rest)+L(' as a pre-start value. Use “At rest” only if it had time to settle.',' преди опита. Избери „В покой“ само ако е имало достатъчно престой.');
      if(!b.sound)return {lead,include:false};
    }else if(!fromWait&&s.rest!==null&&!b.rested&&(rest||!b.step&&/^(?:да|yes|yep)[.! ]*$/.test(x))){
      b.rested=s.restVerified=true;
    }else if(!fromWait&&s.rest!==null&&(action==='unloaded'||/^(?:не|не знам|no|unsure)[.! ]*$/.test(x)))b.step='unknown';
    else if(off&&!fromWait&&s.rest===null)b.step='expectOff';
    else if(/\d/.test(x)&&/(?:\d\s*[vв]|измер|battery|акумулатор|^\d)/.test(x)&&!why&&!x.includes('?'))
      lead=L('I need one battery voltage in V with the red lead on P. Nothing saved.','Трябва ми едно напрежение във V с червената сонда на P. Няма запис.');
    if(s.weakLights&&/lights|фаров/.test(x))lead=L('I noted the earlier flicker. It does not show whether the alternator is working now.','Отбелязах, че фаровете са премигвали. Това не показва дали алтернаторът сега е изправен.');
    if(!lead&&!b.sound&&s.rest===null&&!fromWait&&!Number.isFinite(s.crank))lead=L('We’ll check the battery first. Charging can wait until the engine runs.','Започваме от акумулатора. Зареждането ще проверим, когато двигателят заработи.');
    const low=(s.pendingV??s.rest)<12.4&&Number.isFinite(s.pendingV??s.rest);
    const help=/start (?:it|my|the)|how (?:to|do i)|как (?:да |мога)|what should i|какво (?:следва|да)|what next|помощ|какво сега|how to do it|can.?t get/.test(x);
    if(low&&!b.recent&&!Number.isFinite(s.pendingV)&&(v!==null||help||rest||why||b.rested&&!b.sound)){
      const val=V(s.pendingV??s.rest);
      lead+=' '+(b.rested?L(val+' at rest suggests low charge. ',val+' в покой насочва към слаб заряд. '):L('If '+val+' is a resting voltage, a conventional lead-acid battery is low on charge. ','Ако '+val+' е в покой, при стандартен оловно-киселинен акумулатор това означава слаб заряд. '))+
        (help?L('Avoid repeated attempts. Have it charged and tested per the manual or use roadside assistance. Never charge a damaged or frozen battery.','Избягвай повторни опити. Осигури зареждане и тест по ръководството или потърси пътна помощ. Не зареждай повреден или замръзнал акумулатор.'):L('This alone cannot condemn the battery.','Само по това не можем да го обявим за повреден.'));
    }
    if(!Number.isFinite(s.pendingV)&&b.rested&&s.rest>=12.6&&s.rest<=12.9&&(!wasRested||v!==null||why||/charged|toppe|low|слаб|заряд/.test(x))){
      lead+=' '+V(s.rest)+L(' at rest is consistent with a well-charged conventional lead-acid battery. It cannot tell us how much current the battery can deliver to the starter.',' в покой съответства на добре зареден стандартен оловно-киселинен акумулатор. От това не знаем какъв ток може да отдаде на стартера.');
    }else if(why&&!low)lead+=L(' The voltage can drop under starter load. The two conditions cannot be judged against the same reference.',' Под товар от стартера напрежението може да спадне. Двете стойности се оценяват при различни условия.');
    if(help&&/measure|check|меря|измеря|проверя/.test(x)&&Number.isFinite(s.pendingV??s.rest)&&!b.rested)
      lead=L('The next useful value is the resting voltage. Ignition and loads off, DC V across P (+) and N (−). Send it as “at rest … V”.','Трябва ни стойността в покой. При изключени контакт и консуматори измери с DC V между P (+) и N (−). Напиши „в покой … V“.');
    if(fromWait&&v===null&&!off&&!rest&&!attempt){
      if(!lead&&/^(?:yes|no|да|не|не знам|not yet|unsure)[.!\s]*$/.test(x))lead=L('I’ll leave the timing open. Choose the matching condition below, or send a new resting value.','Оставям момента на измерването неуточнен. Избери условие отдолу или въведи нова стойност в покой.');
      if(lead)return {lead:lead.trim(),include:false};
    }
    if(v===null&&help&&lead)return {lead:lead.trim(),include:false};
    return {lead:lead.trim(),include:true};
  }
  return {notes,jump,recent,charged,started,labels,special,title,fault,active,plan,apply,current,sound,observation};
})();
