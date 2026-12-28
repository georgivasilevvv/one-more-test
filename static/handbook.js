'use strict';
// A small bilingual, term-based retriever. PDF text and indices belong to this
// tab only. Source hrefs are either fixed editorial links or local blob URLs.
// Public reading guides are original summaries. In the local edition, verified
// pages can supply a short matching passage to Ollama. User PDFs stay separate.
const TechShelf=(()=>{
  const L=local;
  const titles={
    dn:['DENSO','Starter & Alternator Manual','https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf'],
    fl:['Fluke','Diagnosing voltage drop','https://media.fluke.com/d2ea9167-56d8-4bc4-b4cb-b1060066c4e0_original%20file.pdf'],
    bat:['GS Yuasa','Battery Testing & Warranty Handling','https://academy.gs-yuasa.eu/wp-content/uploads/2019/03/Battery-testing-warranty-handling.pdf']
  };
  let pages={},ranker=null;
  const setRanker=fn=>{ranker=fn};
  const enabled=()=>!!ranker;
  // Only an explanatory note can be suggested. The classifier has no access to the case.
  async function suggest(query,signal){
    if(!ranker||query.trim().length<6||query.length>300||
      /(?:\b(?:24|36|48|400|800)\s*(?:v|в|volt)|\b(?:hybrid|ev|airbag|abs|jump|bypass|bridge|injectors?|spark|diesel|fuel|lighter|high.voltage)\b|хибрид|горив|шунт|запалк|свещ|електромобил)/i.test(query))
      return null;
    const match=await ranker(query,signal);
    if(!match||!Object.hasOwn(topics,match))return null;
    const hit=card(match);
    hit.suggested=true;return hit;
  }
  const attach=editions=>{pages=editions};
  const link=k=>pages[k]?'/manuals/'+k+'.pdf':titles[k][2];
  const label=(k,n)=>titles[k][0]+L(' · p. ',' · стр. ')+n;
  // Page numbers refer to the PDF viewer. Anchors only target explanatory
  // material, never physical work instructions or example thresholds.
  const topics={
    noCrank:['dn',29,/Engine does not crank/i,202,
      'A silent starter can have an interrupted supply. The no-crank chart includes a fuse or fusible link, a loose connection, battery condition, relay and start interlocks. Check the vehicle diagram to see which protection exists.',
      'При мълчащ стартер захранването може да е прекъснато. В таблицата фигурират бушон или стопяема връзка, хлабава връзка, акумулатор, реле и блокировки на старта. Коя верига има защита се вижда по схемата на автомобила.'],
    cables:['dn',32,/Excessive resistance could be caused by a damaged/i,155,
      'A damaged cable or a bad connection can limit starter current. The supply and ground paths can lose voltage independently under load.',
      'Повреден кабел или лош контакт може да ограничи пусковия ток. Под товар пад може да има както по плюса, така и по масата.'],
    control:['dn',33,/the problem could be a poor ignition/i,162,
      'The start command has its own circuit. Resistance in the switch or wiring can leave the solenoid with too little voltage even when the main battery feed is present.',
      'Командата за старт има своя верига. Съпротивление в контактния ключ или окабеляването може да остави включвателя с недостатъчно напрежение дори при наличен силов плюс.'],
    click:['dn',37,/If clicking is heard/i,202,
      'A click can mean the solenoid moved only partway. Low voltage in the control circuit is one possibility. The sound alone cannot identify a failed starter.',
      'Щракването може да е от непълен ход на включвателя. Една възможна причина е ниско напрежение в управлението. Само звукът не доказва повреден стартер.'],
    silent:['dn',37,/If magnetic switch does not make/i,193,
      'Silence can come from the solenoid coil or plunger. First distinguish a missing start command from a command that arrives at the starter without a response.',
      'При пълна тишина е възможен и проблем с бобината или плунжера на включвателя. Важно е да се различи липсваща команда от получена команда без реакция.'],
    lamp:['dn',55,/not ON with key switch ON/i,143,
      'If the charge lamp never lights at key-on with the engine stopped, its fuse, lamp, wiring, relay and regulator are possible causes. The vehicle circuit determines which apply.',
      'Ако лампата за зареждане не светва на контакт при спрян двигател, възможните причини включват бушон, лампа, връзки, реле или регулатор според схемата.'],
    charge:['dn',56,/Drive belt/i,102,
      'The drive belt and cable connections matter to alternator output. A low voltage reading alone does not distinguish a belt issue from a wiring or regulation problem.',
      'Ремъкът и кабелните връзки влияят на зареждането. Ниско напрежение само по себе си не различава проблем в ремъка, окабеляването или регулирането.'],
    paths:['dn',57,/Checking the voltage drops/i,139,
      'Separate the positive and return paths. The difference between alternator and battery voltages combines both losses. It cannot identify a particular connection.',
      'Разгледай плюсовата верига и масата поотделно. Разликата между напреженията на алтернатора и акумулатора обединява двата пада. Тя не посочва конкретна връзка.'],
    links:['dn',59,/An open fuse indicates/i,190,
      'An open fuse or fusible link can interrupt the charging circuit or several related circuits. Use the vehicle manual for the exact location and rating.',
      'Прекъснал предпазител или стопяема връзка може да спре зареждането или няколко свързани вериги. Мястото и номиналът се вземат от ръководството на автомобила.'],
    load:['fl',3,/Electrical voltage drop varies/i,167,
      'Voltage drop depends on current. With almost no current even a bad connection can show nearly zero volts across it. A continuity beep alone cannot prove that the cable carries its working load.',
      'Падът зависи от тока. При почти нулев ток дори лош контакт може да покаже почти нулев пад. Звуковият сигнал за непрекъснатост не доказва, че кабелът издържа работния товар.'],
    section:['fl',4,/it directly reads the voltage drop/i,84,
      'A voltmeter compares two points. Across the two ends of the same loaded wire, the display is the loss along that section. That is why two positive points can be useful.',
      'Волтметърът сравнява две точки. Между краищата на един и същ проводник под товар той показва загубата по този участък. Затова понякога и двете сонди са върху положителни точки.'],
    battery:['bat',11,/The conductance value of a battery/i,165,
      'Resting voltage helps estimate charge. Conductance is related to the current a battery can deliver. A good voltage at rest alone cannot establish starting ability.',
      'Напрежението в покой дава ориентир за заряда. Проводимостта е свързана с тока, който акумулаторът може да отдаде. Добро напрежение в покой не доказва достатъчен пусков ток.'],
    cca:['bat',13,/The amount of cold cranking amps/i,146,
      'A suitable battery tester estimates the available cold cranking amps and battery health. A single voltmeter reading cannot give that estimate.',
      'Подходящ тестер оценява наличния ток при студен старт и състоянието на акумулатора. Едно измерване на напрежение не дава тази оценка.']
  };
  function card(id){
    if(!id)return null;
    const [key,page,anchor,span,en,bg]=topics[id],text=pages[key]?.[page-1]||'',start=text.search(anchor);
    const excerpt=start<0?'':text.slice(start,start+span).replace(/[\u0000-\u001f]/g,' ').replace(/\s+\S*$/,'').replace(/ > >/g,'').trim();
    return {manual:true,key,page,name:label(key,page),url:link(key)+'#page='+page,original:titles[key][2]+'#page='+page,body:L(en,bg),excerpt};
  }
  function select(raw,s={},p={}){
    const t=raw.toLowerCase(),alt=/charg(?:ing|e lamp)|alternator|алтернатор|зареждан/.test(t);
    if(/(?:lamp|light|лампа).{0,30}(?:never|doesn|does not|won.t|не свет)/.test(t))return 'lamp';
    if(/\bfuses?\b|fusible|бушон|предпазител|стопяем/.test(t)){
      const starter=/start|crank|стартер|пален|запал/.test(t);
      return !starter&&(alt||s.engine==='on'&&!s.starting)?'links':'noCrank';
    }
    if(/cold crank|\bcca\b|студен старт|пусков ток|state of health/.test(t))return 'cca';
    if(/conductance|проводимост|капацитет|yuasa|capacity|battery health|resting voltage|cranking power/.test(t))return 'battery';
    if(/both (?:tips|positive)|two positive|ends of|две положителни|двата плюса|два плюса/.test(t))return 'section';
    if(/fluke|без товар|no (?:load|current)|continuity|непрекъснатост|без ток|ohmmeter/.test(t))return 'load';
    if(/terminal 50|клема 50|solenoid|starter (?:control|signal)|команда|включвател|control circuit/.test(t))return 'control';
    if(/drop|cable loss|пад на|пад по/.test(t))return /starter|стартер/.test(t)?'cables':alt||/denso/.test(t)?'paths':'load';
    if(/slow crank|cranks slowly|върти бавно|starter cable/.test(t))return 'cables';
    if(/silent|silence|no click|тишина|мълчи|не щрака/.test(t))return 'silent';
    if(/click|щрака/.test(t))return 'click';
    if(/no[- ]crank|won.?t (?:start|crank)|does not crank|не пали|не върти|starter|стартер/.test(t))return 'noCrank';
    if(/belt|ремък/.test(t)||alt)return 'charge';
    if(/^(why|explain|защо|обясни|what does the manual say)[?!. ]*$/.test(t)){
      if(s.starting)return s.starting.sound==='silent'?'silent':s.starting.sound==='click'?'click':'noCrank';
      if(['AP','NC'].includes(p.target))return 'paths';
    }
  }
  function prompt(r){return ((r.suggested?'[Suggested topic · ':'[')+r.name+'] '+r.body+(r.excerpt?' | PDF: '+r.excerpt:'')).slice(0,535)}
  function panel(d){
    const count=Object.values(pages).reduce((n,x)=>n+x.length,0);
    const shelf=el('section','techShelf');
    shelf.append(el('h3','',L('Technical library','Техническа библиотека')),
      el('p','finePrint',count?count+L(' pages indexed locally. Search in English or try a Bulgarian topic.',' страници с локално търсене. Търси на английски или по тема на български.'):
        L('Reading guides and publisher links. Start the local ZIP with --manuals to index the original PDFs.','Кратки справки и връзки към издателите. Пусни локалния ZIP с --manuals за търсене в оригиналните PDF файлове.')));
    for(const [k,[name,title]] of Object.entries(titles)){
      const a=el('a','techBook');
      a.href=link(k);a.target='_blank';a.rel='noopener noreferrer';
      a.append(el('b','',name),el('span','',title),el('small','',pages[k]?pages[k].length+L(' pp.',' стр.'):'PDF'));
      shelf.append(a);
    }
    const input=el('input','manualQuery'),out=el('div','techHits');
    input.type='search';input.id='techQuery';input.maxLength=100;
    input.placeholder=L('Try “fusible link”, “conductance” or “voltage drop”','Пробвай „бушон“, „проводимост“ или „voltage drop“');
    input.setAttribute('aria-label',L('Search technical library','Търси в техническата библиотека'));
    out.setAttribute('aria-live','polite');shelf.append(input);
    if(enabled()){
      const btn=el('button','testGuide',L('Find a related topic','Потърси близка тема'));
      btn.type='button';btn.id='matchGuide';btn.disabled=true;
      const status=el('div','topicPreview');status.setAttribute('aria-live','polite');
      const label=el('p','finePrint',L('Tuned guide · Try a symptom in your own words. The suggested page stays outside your case.',
        'Дообучен подбор · Пробвай със свои думи. Предложената страница не променя случая ти.'));
      shelf.append(btn,label,status);
      input.addEventListener('input',()=>{btn.disabled=input.value.trim().length<6;status.replaceChildren()});
      input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();btn.click()}});
      btn.onclick=async()=>{
        const q=input.value.trim();btn.disabled=true;
        status.textContent=L('Searching locally…','Търся локално…');
        try{
          const suggestion=await suggest(q);
          if(q!==input.value.trim()||!d.open)return;
          if(suggestion)status.replaceChildren(Handbook.render([suggestion],true));
          else status.textContent=L('No clear match. Try a more specific symptom.','Липсва еднозначно съвпадение. Опитай с по-конкретен симптом.');
        }catch(e){if(q===input.value.trim())status.textContent=L('The local selector is unavailable. Text search still works.','Подборът е временно недостъпен. Търсенето по думи работи.')}
        finally{btn.disabled=input.value.trim().length<6}
      };
    }
    shelf.append(out);
    input.oninput=()=>{
      out.replaceChildren();
      const phrase=input.value.trim().toLowerCase();
      if(phrase.length<2)return;
      const best=card(select(phrase));
      if(best)out.append(Handbook.render([best],true));
      const words=[...new Set(phrase.match(/[\p{L}\d]+/gu)||[])].filter(x=>x.length>1);
      const hits=[];
      if(words.length)for(const [k,pp] of Object.entries(pages))pp.forEach((v,j)=>{
        if(best&&best.key===k&&best.page===j+1)return;
        const text=v.toLowerCase();
        if(!words.every(w=>text.includes(w)))return;
        const score=(text.includes(phrase)?20:0)+words.reduce((n,w)=>n+Math.min(10,text.split(w).length-1),0);
        hits.push({k,n:j+1,score});
      });
      for(const {k,n} of hits.sort((a,b)=>b.score-a.score).slice(0,6)){
        const a=el('a','techHit',label(k,n));a.href=link(k)+'#page='+n;a.target='_blank';a.rel='noopener noreferrer';out.append(a);
      }
      if(!out.children.length)out.append(el('p','finePrint',L('No match. Try a shorter English term.','Няма съвпадение. Опитай кратък термин на английски.')));
    };
    d.append(shelf);
  }
  return {attach,card,select,prompt,panel,setRanker,suggest,enabled};
})();

const Handbook=(()=>{
  const L=local, docs=[], maxFiles=5;
  const book='https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf';
  const page=n=>L('p. ','стр. ')+n;
  const cards=()=>{
    const denso=(n,body)=>({name:'DENSO · '+page(n),url:book+'#page='+n,body});
    return {
      protect:{name:'HELLA · '+L('Alternator safety','Безопасност'),url:'https://www.hella.com/techworld/en/technical/car-electronics-and-electrics/starting-and-charging-system/checking-the-alternator/',
        body:L('Disconnecting a live circuit or creating a short can cause damaging voltage spikes.','Разкачането под товар или късо съединение може да предизвика опасни пикове на напрежението.')},
      lin:{name:'HELLA · LIN',url:'https://www.hella.com/techworld/sg/technical/car-electronics-and-electrics/starting-and-charging-system/service-work-on-the-charging-system/',
        body:L('In a managed charging system the control unit can request a target voltage from the alternator regulator via LIN. The strategy is vehicle specific.','При управляема система блокът за управление може да подава задание за напрежението към регулатора по LIN. Стратегията зависи от автомобила.')},
      jump:{name:'RAC · '+L('Jump leads','Подаване на ток'),url:'https://www.rac.co.uk/drive/advice/car-maintenance/how-to-jump-start-a-car/',
        body:L('Confirm the manufacturer’s precautions and jump points for each vehicle. Check that the leads are suitable and in good condition. Get qualified help when unsure.',
        'Провери ограниченията и предвидените точки в ръководствата и на двете коли. Кабелите трябва да са подходящи и здрави. При съмнение потърси специалист.')},
      battery:{name:'VARTA · '+L('Battery test','Тест на акумулатора'),url:'https://www.varta-automotive.com/en/knowledge/articles/article-details/testing-the-battery---step-by-step',
        body:L('For a conventional lead-acid starter battery at open circuit, below 12.4 V calls for recharging. A reading under starter load cannot be compared to this reference. One voltage alone cannot establish battery health.',
        'За стандартен оловно-киселинен стартерен акумулатор при отворена верига стойност под 12,4 V е основание за зареждане. Този ориентир не важи при въртене на стартера. Само напрежението не показва общото състояние на акумулатора.')},
      protection:{name:'Kia · '+L('Fuse safety','Защита'),url:'https://ownersmanual.kia.com/full_webhelp/NQ5SH/2026/en_GB/topics/chapter9_15.html',
        body:L('Use the specified rating. Stop using a circuit where the replacement fails. Never substitute wire or foil. This reference does not identify a fuse in your car.','Спазвай предписания номинал. При повторно изгаряне спри да използваш веригата. Не слагай тел или фолио. Това ръководство не определя номера на бушона в твоя автомобил.')},
      chargeLink:{name:'DENSO · '+L('Fuse links','Стопяеми връзки'),url:'https://www.densoautoparts.com/reference-charging-system-troubleshooting/',
        body:L('A blown fuse or open fusible link can interrupt the charging circuit.','Изгорял предпазител или прекъснала стопяема връзка може да прекъсне зарядната верига.')},
      startLink:{name:'Ford · '+L('Example fuse chart','Примерна таблица'),url:'https://www.fordservicecontent.com/Ford_Content/vdirsnet/OwnerManual/Home/Content?ProcUid=G1574465&Uid=G1574464&buildType=web&countryCode=USA&div=f&languageCode=EN&userMarket=THA&vCode=&vFilteringEnabled=False&variantid=3927',
        body:L('One example of a starter relay fuse. Locations and ratings apply only to the vehicle in that manual.','Пример за предпазител на стартово реле. Номерът и стойността се отнасят само до автомобила в това ръководство.')},
      magnet:{name:'HELLA · '+L('Starter circuit','Стартер'),url:'https://www.hella.com/techworld/us/technical/car-electronics-and-electrics/starting-and-charging-system/checking-the-starter/',
        body:L('In this conventional example terminal 30 supplies battery power and terminal 50 carries the signal to the solenoid. This app does not support bypass tests.','В тази примерна схема на 30 е силовият плюс, а на 50 идва командата за включвателя. Приложението не поддържа тестове с мостове.')},
      motor:{name:'DENSO · '+L('No crank','Не завърта'),url:'https://www.denso-am.eu/news/starter-troubleshooting',
        body:L('A silent starter can have a control circuit problem. Check the battery, main connections and return path before replacing parts.','При тишина има вероятност за проблем по управлението. Проверяват се също акумулаторът, силовият плюс и масата.')},
      start:denso(37,L('A slow starter calls for separate checks of battery charge, cables, terminals and ground contacts. A click without cranking can also occur if the solenoid receives too little voltage.',
        'Когато стартерът върти бавно, зарядът на акумулатора, кабелите, клемите и масите се проверяват поотделно. Щракване без завъртане е възможно и при недостатъчно напрежение към включвателя на стартера.')),
      symptom:{name:'The AA · '+L('No start','Не пали'),url:'https://www.theaa.com/breakdown-cover/advice/starting-a-car',body:L('How the engine turns and what you hear help narrow the search. An engine that cranks at normal speed without firing needs a different investigation from one that just clicks.',
        'Звукът и скоростта на въртене насочват проверката. Нормално въртене без запалване и щракване без завъртане изискват различни проверки.')},
      checks:{name:'DENSO · '+L('Output & drops','Изход и падове'),url:'https://www.denso-am.eu/news/alternator-troubleshooting',
        body:L('DENSO flags drops above 0.2 V on either path. Regulated voltage and current need the vehicle’s specified test conditions. Load at idle can exceed available output.','DENSO насочва към проверка при пад над 0,2 V по съответния път. За напрежението и тока са нужни предписаните условия. Товарът на празен ход може да надвиши възможностите на алтернатора.')},
      charge:denso(56,L('Charging diagnosis begins with the battery, belt, wiring and connectors. Use the specified conditions for the vehicle before interpreting the output.',
        'Преди оценка на зареждането се вземат предвид акумулаторът, ремъкът, кабелите и връзките. Изходното напрежение се тълкува при зададените от производителя условия.')),
      drop:denso(57,L('With charging current flowing, separate voltage-drop checks on the supply and ground paths can reveal resistance in a cable or connection. The readings must be comparable.',
        'При протичане на заряден ток отделните падове по плюса и масата могат да откроят съпротивление в кабел или връзка. За сравнение са нужни еднакви условия.'))
    };
  };
  // Match concepts in either language even when the question and PDF differ.
  const concepts=[
    ['starter',/стартер|starting motor|starter\b|starting system|start circuit|включвател/],
    ['nostart',/не пали|незапал|не запал|няма въртене|не върти|завърта ли|wont start|won.t start|fails? to (?:crank|start)|does not (?:turn|crank|start)|no crank/],
    ['click',/щрак|цък|чатка|click/],
    ['switch',/magnetic switch|solenoid|включвател|шалтер/],
    ['slow',/бавн|мудно|slow(?:er|ly)?\b|sluggish|едва върти/],
    ['battery',/акум|батери|batter|batt\b/],
    ['rest',/resting|at rest|open.circuit|no load|без товар|в покой|отворена верига|покой/],
    ['crank',/завърт|върти|въртен|при опит|crank|turn the engine|turn over/],
    ['voltage',/волт|напрежен|voltage|volt\b/],
    ['drop',/voltage drop|пад[аоът ]|загуб|loss/],
    ['charge',/алтернатор|генератор|зарежд|заряд|alternator|charging|regulator|регулатор/],
    ['terminal',/контакт|връзк|клем|съединен|контактор|терминал|terminal|contact|connect(?:ion|or)/],
    ['earth',/масат|маса\b|на маса|минус|negative|ground|earth|шаси/],
    ['cable',/кабел|проводник|cable|wiring|wire/],
    ['indicator',/ламп|свети|мигат|flicker|warning|lamp|indicator/],
    ['trouble',/диагно|отстраняване|проблеми|troubleshooting|diagnos|fault|повред/]
  ];
  function terms(text){
    const x=text.toLowerCase();
    const set=new Set(concepts.filter(([,re])=>re.test(x)).map(([k])=>'@'+k));
    for(const word of x.match(/[\p{L}\d]+/gu)||[]){
      if(word.length>=4&&!/^(this|about|that|only|vehicle|what|here|should|have|when|does|with|where|there|from|while|your|engine|manual|would|which|read|please|thing|been|какво|каква|като|това|само|защо|може|къде|ръководството|колата|двигателят|според|кажа|направя|мога|тези|имам|сега|тогава|тази|точно|пише)$/.test(word))set.add(word.slice(0,22));
    }
    return set;
  }
  function passages(text){
    // Isolate Q&A sections before overlapping windows. Adjacent faults can
    // have completely different causes, even when printed on one page.
    const starts=Array.from(text.matchAll(/(?:^|(?<=[.!?])\s+|\s+(?=(?:Does |Do |What |When |Is |Are |Why |Как |Защо |Кога |Има ли )))(?=(?:Does |Do |What |When |Is |Are |Why |Как |Защо |Кога |Има ли )[^.?!]{6,160}\?)/gu),m=>m.index);
    if(starts.length<2)return [text];
    if(starts[0]>180)starts.unshift(0);
    return starts.map((a,i)=>text.slice(a,starts[i+1]).trim()).filter(Boolean);
  }
  function index(doc,pages){
    doc.chunks=[];
    const df=new Map();
    for(const {text:whole,page} of pages)for(const text of passages(whole)){
      for(let pos=0;pos<text.length;){
        let end=Math.min(text.length,pos+600);
        if(end<text.length)end=Math.max(text.lastIndexOf(' ',end),pos+500);
        const body=text.slice(pos,end).trim(),bag=terms(body);
        for(const k of bag)df.set(k,1+(df.get(k)||0));
        doc.chunks.push({page,body,bag});
        if(end===text.length)break;
        pos=end-105;
        const cut=text.indexOf(' ',pos);
        if(cut>0&&cut<pos+30)pos=cut+1;
      }
    }
    doc.df=df;
    return doc;
  }
  function search(query,state={},limit=3,pool=docs){
    const q=terms(query), hint=new Set();
    if(state.starting){
      hint.add('@starter');
      if(['slow','click'].includes(state.starting.sound))hint.add('@'+state.starting.sound);
      if(Number.isFinite(state.rest??state.pendingV))hint.add('@battery');
    }
    if(state.engine==='on')hint.add('@charge');
    const ranked=[];
    for(const doc of pool){
      for(const row of doc.chunks){
        let score=0,distinct=0;
        for(const t of q)if(row.bag.has(t)){
          const idf=Math.log(1+(doc.chunks.length+1)/(doc.df.get(t)+1));
          score+=Math.min(5,idf)*(t.startsWith('@')?1.5:1);
          if(t==='@slow'||t==='@click'||t==='@drop')score+=4;
          distinct++;
        }
        if(!distinct&&q.size)continue;
        if(distinct>=2&&/\?|troubleshoot|diagnostic chart|причина|неизправност/i.test(row.body))score+=1.2;
        if(q.has('@slow')&&/turn.{1,24}too slow|върти бавно/i.test(row.body))score+=3;
        if(q.has('@drop')&&/voltage drops?|пад на напрежение/i.test(row.body))score+=2;
        for(const t of hint)if(row.bag.has(t))score+=1.2;
        if(!distinct&&!hint.size||score<1.6&&!distinct)continue;
        if(distinct===1&&q.size>=3&&score<4)continue;
        ranked.push({score,doc,row});
      }
    }
    ranked.sort((a,b)=>b.score-a.score);
    const out=[],seen=new Set();
    for(const {doc,row} of ranked){
      const id=doc.url+':'+row.page;
      if(seen.has(id))continue;
      seen.add(id);
      out.push({name:doc.name+' · '+page(row.page),url:doc.url+'#page='+row.page,body:row.body,local:true,doc:doc.url,page:row.page});
      if(out.length>=limit)break;
    }
    return out;
  }
  function basic(raw,s,p){
    if(!s.demo&&(!s.paused||s.paused==='fuse')&&s.mode!=='other'&&(s.fuseHold||FuseCheck.mention(raw)||FuseCheck.pending(s)||/^(?:test(ed)? ok|not checked|blown|изгорял|проверен, здрав|не е проверен)$/i.test(raw))){
      const c=cards();return [c.protection,s.starting||/starter|стартер/i.test(raw)?c.startLink:c.chargeLink];
    }
    if(s.demo||s.paused||s.mode==='other')return [];
    const c=cards(), q=terms(raw), out=[];
    if(/disconnect|bridge|bridging|short[- ]circuit|изключ[а-я]*.{0,18}акум|разкач|откач|късо|окъся/i.test(raw))return [c.protect];
    if(Starting.jump(raw.toLowerCase()))return [c.jump];
    if(s.mode==='smart')out.push(c.lin);
    const add=k=>{if(!out.includes(c[k]))out.push(c[k])};
    const battery=Number.isFinite(s.pendingV??s.rest??s.crank)||q.has('@rest')||q.has('@battery');
    if(s.starting||s.engine==='off'||q.has('@starter')||q.has('@nostart')||q.has('@click')){
      if(s.starting&&(/(?:\b30\b|\b50\b|signal|solenoid|клема|команда)/i.test(raw)||s.starting.lamps))add('magnet');
      if(s.starting?.sound==='silent')add('motor');
      if(q.has('@click')||q.has('@slow')||q.has('@starter')||s.starting?.sound==='click'||s.starting?.sound==='slow')add('start');
      if(battery)add('battery');
      if(s.starting)add(s.starting.sound==='normal'||s.starting.sound==='silent'?'symptom':'start');
    }else if(p.status==='test'||s.engine==='on'||s.kind||q.has('@drop')||q.has('@charge')){
      if(p.limited||p.status==='done'&&Evidence.removal(raw.toLowerCase()))add('checks');
      add(q.has('@drop')||q.has('@earth')||['AP','NC','AJ','JP','NE','EC'].includes(p.target)?'drop':'charge');
    }else if(battery)add('battery');
    let query=raw;
    // Resolve only a short, context-only follow-up. Unrelated manual
    // questions must not acquire matches just because a case is open.
    const follow=/^(?:защо|защо така|обясни(?: ми)?(?: повече)?|какво (?:пише|казва) (?:за това )?(?:в )?(?:това |моето )?(?:ръководство(?:то)?|pdf(?:-а)?)(?: за това)?|what does (?:the |my )?(?:manual|pdf) say(?: about (?:that|this))?|explain(?: this)?|why|tell me more)[?! .]*$/i.test(raw.trim());
    if(follow&&s.starting&&!['@starter','@click','@crank','@slow','@battery','@rest'].some(t=>q.has(t))&&
      /това|така|според|ръковод|повече|обясни|manual|more|explain|why|\bthat\b|^защо|pdf/i.test(raw)){
      query+=' '+({click:'starter clicking',slow:'starter turns slowly',normal:'cranks',silent:'starter does not crank'}[s.starting.sound]||'battery voltage');
    }
    const local=terms(query).size?search(query,s,1):[];
    if(!local.length&&/\bpdf\b|(?:моето |каченото )ръководство|my manual/i.test(raw)&&!follow)return [];
    return [...local,...out].slice(0,3);
  }
  function retrieve(raw,s,p){
    const refs=basic(raw,s,p);
    if(s.demo||s.paused&&s.paused!=='fuse'||s.mode==='other'||Starting.jump(raw.toLowerCase())||
       /disconnect|bridge|bridging|bypass|short[- ]circuit|разкач|откач|шунт|късо|окъся|мо[ея](?:то|та|т)? (?:ръковод|файл|pdf)|качен|my (?:manual|file|pdf)|uploaded/i.test(raw))return refs;
    const guide=TechShelf.card(TechShelf.select(raw,s,p));
    if(!guide)return refs;
    const priority=refs.filter(r=>r.local), rest=refs.filter(r=>!r.local&&r.name!==guide.name&&r.url!==guide.original);
    return [...priority,guide,...rest].slice(0,3);
  }
  function render(refs,expanded=false){
    const box=el('details','reference');
    const visible=refs.filter(r=>!r.local||docs.some(d=>d.url===r.doc));
    if(!visible.length)return null;
    const label=visible.map(r=>r.local?'PDF · '+page(r.page):r.manual?r.name:r.name.split(' · ')[0]+(r.name.startsWith('DENSO')?' '+r.name.split(' · ')[1]:'')).join('  ·  ');
    box.append(el('summary','',(visible[0].suggested?L('Suggested reading','Предложена справка'):L('Sources','Източници'))+'  ·  '+label));
    for(const r of visible){
      const a=el('a','',r.name);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
      box.append(a,el('p','',r.body));
      if(r.suggested)box.append(el('small','techCredit',L('Tuned guide · possible topic only. Check it against your symptoms.','Дообучен подбор · провери дали темата отговаря на симптомите.')));
      if(r.manual)box.append(el('small','techCredit',r.excerpt?L('Verified PDF available locally · summary','Проверен локален PDF · обобщение'):L('Reading guide · original at publisher','Кратка справка · оригинал при издателя')));
    }
    box.open=expanded;
    return box;
  }
  function update(){
    text('manualHub',L('Manuals','Ръководства')+(docs.length?' · '+docs.length:''));
  }
  async function loadPDF(file){
    if(file.size>48*1024*1024||docs.length>=maxFiles)throw Error('limit');
    const r=await fetch('/api/manual',{method:'POST',headers:{'Content-Type':'application/pdf'},body:file});
    const result=await r.json();
    if(!r.ok||result.error||!result.pages)throw Error(result.error||'invalid');
    if(docs.length>=maxFiles)throw Error('limit');
    const key=URL.createObjectURL(file);
    const doc=index({url:key,name:file.name,total:result.total,pages:result.pages.length},result.pages);
    docs.push(doc);return doc;
  }
  function dialog(localMode,redraw){
    const d=el('dialog','manualWindow');d.id='manualPanel';document.body.append(d);
    const head=el('div','row'),heading=el('h2','',L('Workshop manuals','Сервизни ръководства'));
    heading.id='manualTitle';d.setAttribute('aria-labelledby',heading.id);
    const close=el('button','outline','×');close.id='closeManual';close.setAttribute('aria-label',L('Close','Затвори'));
    close.onclick=()=>d.close();d.onclose=()=>{d.remove();redraw()};
    head.append(heading,close);d.append(head);
    d.append(el('p','',L('Use manuals for your exact engine, year and electrical system. Check the original page. A close match can describe another vehicle.',
      'Избирай ръководства за конкретния двигател, година и електрическа система. Провери оригиналната страница. Подобен симптом може да е описан за друг автомобил.')));
    TechShelf.panel(d);
    if(localMode&&loadPDF){
      d.append(el('h3','',L('Your vehicle manuals','Ръководства за твоя автомобил')));
      const input=el('input','');input.type='file';input.multiple=true;input.accept='application/pdf,.pdf';input.id='manualFile';
      const importBtn=el('label','pickFile',L('+ Add PDF','+ Добави PDF'));importBtn.htmlFor=input.id;
      const status=el('p','loadStatus');status.setAttribute('role','status');
      const list=el('div','docs');
      const q=el('input','manualQuery');q.type='search';q.placeholder=L('Search your PDFs, e.g. starter clicks','Търси в PDF, напр. стартерът щрака');q.setAttribute('aria-label',q.placeholder);
      const results=el('div','results');
      function find(){
        results.replaceChildren();
        if(!q.value.trim())return;
        const hits=search(q.value,{},4);
        for(const hit of hits)results.append(render([hit],true));
        if(!hits.length)results.append(el('p','',L('No matching passage. Try terms from the manual.','Не намерих съвпадение. Пробвай с термин от ръководството.')));
      }
      function refresh(){
        list.replaceChildren();update();
        for(const doc of docs){
          const row=el('div','row');
          const remove=el('button','outline',L('Remove','Премахни'));
          remove.onclick=()=>{
            docs.splice(docs.indexOf(doc),1);URL.revokeObjectURL(doc.url);
            status.textContent='';redraw();refresh();
          };
          row.append(el('span','',doc.name+' · '+doc.pages+'/'+doc.total+' '+L('pages with text','стр. с текст')),remove);list.append(row);
        }
        q.hidden=!docs.length;find();
      }
      q.oninput=find;
      input.onchange=async()=>{
        const files=Array.from(input.files);input.value='';input.disabled=true;
        const info=[];
        for(const file of files){
          status.textContent=L('Reading ','Чета ')+file.name+'…';
          try{
            const doc=await loadPDF(file);
            info.push(L('Search is ready.','Готово за търсене.'));
          }catch(e){
            const hint={
              missing:L('Install poppler-utils on Ubuntu.','Инсталирай poppler-utils на Ubuntu.'),
              ocr:L('No readable text. Run OCR on a copy first.','Няма четим текст. Разпознай текста с OCR върху копие.'),
              limit:L('Limit of 5 PDFs, each up to 48 MB, 1500 pages and 8 MB of text. Split large manuals by chapter.','До 5 PDF файла, всеки до 48 MB, 1500 стр. и 8 MB текст. Раздели големите ръководства по глави.')
            };
            info.push(file.name+' · '+(hint[e.message]||L('Cannot read this PDF. Check that it opens without a password.','PDF файлът не се чете. Провери дали се отваря без парола.')));
          }
          refresh();
        }
        status.textContent=info.join(' ');input.disabled=false;
      };
      d.append(input,importBtn,el('p','finePrint',L('Up to five text PDFs, 48 MB each. This tab only. Reload to clear. Matching passages may go to local Ollama. External links open only on click.',
        'До пет PDF файла с текст, по 48 MB. Остават в този раздел до презареждане. Подбрани откъси се подават на локалния модел. Външните връзки се отварят само при натискане.')),status,list,q,results);
      refresh();
    }else d.append(el('p','',L('Add your PDFs from the local Ollama edition, in your own case.','Можеш да добавиш PDF в локалния режим с Ollama от личния си случай.')));
    d.append(el('h3','',L('Built-in notes','Вградени справки')));
    for(const card of Object.values(cards()))d.append(render([card]));
    d.showModal();
  }
  return {dialog,update,retrieve,render,index,search,cards};
})();
