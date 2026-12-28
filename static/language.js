'use strict';
// A small bilingual text model: TF-IDF character features and distance-weighted
// nearest neighbours. Fit once, on-device, from these hand-written examples.
// It only routes descriptions. It cannot provide measurements or approve a repair.
const Symptom=(()=>{
  const corpus={
    charge:[
      'не зарежда','няма заряд акумулатора пада докато карам','на таблото ми свети лампата на акумулатора след запалване','светна червената батерия','след като запаля индикатора за заряд не изгасва','на работещ двигател стои на дванайсет волта','свети ми акумолатора','от време на време светва лампичката за зареждане','динамо не дава ток','алтернаторът не пълни акумулатора','на ниски обороти светва лампата като подам газ гасне','карам и напрежението пада','не зарежда добре','колата не зарежда акумулатора','слаб заряд','пада ми напрежението при пуснати консуматори','генератора зарежда слабо','остава светнала лампата за батерията',
      'battery light stays on after starting','red battery icon on the dashboard','not charging','voltage drops with engine running','weak alternator output','battery dies while driving','charging system warning','the alternator is not charging my battery','no charge on idle','the battery symbol lights up'
    ],
    lights:[
      'фаровете светят слабо когато пусна парното','премигват ми светлините','фаровете трепкат на празен ход','при газ лампите светват по-силно','присветва таблото','под товар ми притъмняват фаровете','мигат ми фаровете като карам','менят се оборотите и пулсира светлината','на празен ход едва светят късите','затъмняват се светлините','колебае се напрежението','зарежда на моменти после спира','ту зарежда ту не','зарежда само на високи обороти',
      'headlights flicker at idle','my lights dim when I turn the heater on','headlamps pulse','dashboard flickers','intermittent charging','voltage fluctuates under load','lights brighter with revs'
    ],
    earth:[
      'имам проблем с масата','подозирам лоша маса','минусовата клема е окислена','хлабав минусов кабел','кабелът от минуса към купето','връзката към шасито е под съмнение','масата на двигателя','проблем по минуса','проблем с минусовия проводник','лош контакт на корпуса с шасито',
      'bad engine ground','corroded negative terminal','chassis earth strap','loose battery negative cable','ground wire has corrosion','return cable problem'
    ],
    positive:[
      'кабела на плюса е окислен','подозирам плюсовия кабел','лоша връзка между плюсовата клема и алтернатора','окис на клема б плюс','плюса на генератора има лош контакт','лоша плюсова връзка','проблем по плюса','по плюсовия проводник има загуба',
      'bad connection on the positive terminal','positive cable corroded','suspect B plus cable','battery plus has a loose connection','large positive side drop'
    ],
    overnight:[
      'пада за една нощ','сутрин акумулатора е паднал','след два дни престой не пали','батерията се разрежда на паркинга','след престой акумулаторът е празен','разрежда се за една вечер','има някаква утечка','вечер е добре сутрин е паднал','след седмица без каране','колата дърпа ток като е изгасена',
      'battery flat overnight','battery is dead in the morning','parasitic drain','battery drains when parked','flat after a few days standing'
    ],
    start:[
      'не мога да запаля','двигателят не пали','върти но не пали','стартера едва върти','стартера само цъка','не може да запали','колата не върти изобщо','отказва да запали','трудно пали','бавно върти стартера','давам на контакт но не стартира','само щрака на старт',
      'engine will not start','only clicks no crank','slow cranking','won t start','no start','struggles to crank','starter turns slowly','cranks but will not fire'
    ],
    high:[
      'презарежда','високо напрежение от алтернатора','твърде висок заряд','регулатора държи много високо напрежение','прекалено много волтове','изгарят крушките постоянно','алтернатора зарежда прекалено силно',
      'alternator is overcharging','voltage too high','overvoltage warning','charging voltage high','blowing light bulbs'
    ],
    other:[
      'здравей','добър вечер','как работиш','колата ми има проблем','помогни ми','проверка','какво да направя','как да го проверя','киа сийд бензин','лада нива','как се сменя масло','имам въпрос','питам за друго','смяна на гуми','няма проблем','не знам','добре','мерих','батерия','алтернатор','всичко е наред','проверявам зареждане',
      'hello','I have a problem','check my car','car oil','help','something else','battery','alternator','charging check','it works','thank you'
    ]
  };
  const clean=s=>s.toLowerCase().normalize('NFKC').replace(/[^a-zа-яѝ]+/gu,' ').trim();
  const features=s=>{
    const f=new Map();
    for(const word of clean(s).split(' ')){
      if(word.length<2)continue;
      const w=' '+word+' ';
      for(let n=3;n<=5;n++)for(let i=0;i<=w.length-n;i++){
        const gram=w.slice(i,i+n);f.set(gram,1+(f.get(gram)||0));
      }
    }
    return f;
  };
  const rows=Object.entries(corpus).flatMap(([kind,texts])=>texts.map(s=>({kind,f:features(s)})));
  const df=new Map();
  for(const row of rows)for(const k of row.f.keys())df.set(k,1+(df.get(k)||0));
  function norm(f){
    let sq=0;
    for(const [k,v] of f){
      const x=(1+Math.log(v))*(1+Math.log((1+rows.length)/(1+(df.get(k)||0))));
      f.set(k,x);sq+=x*x;
    }
    for(const [k,v] of f)f.set(k,v/Math.sqrt(sq||1));
    return f;
  }
  rows.forEach(r=>norm(r.f));
  function classify(text){
    const query=norm(features(text)), best=rows.map(({kind,f})=>{
      let value=0;
      for(const [k,x] of f)value+=x*(query.get(k)||0);
      return {kind,value};
    }).sort((a,b)=>b.value-a.value).slice(0,5);
    const votes={};
    for(const {kind,value} of best)votes[kind]=(votes[kind]||0)+value**3;
    const winner=Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0];
    const share=votes[winner]/(Object.values(votes).reduce((a,b)=>a+b,0)||1);
    return {kind:best[0].value>=0.19&&share>=0.44?winner:'other',support:share,similarity:best[0].value};
  }
  return {classify,count:rows.length};
})();
