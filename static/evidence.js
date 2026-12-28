'use strict';
// A completed set can support observations even if the classifier abstains.
// This layer does not change readings, clear a pause or request a live probe.
const Evidence=(()=>{
  const L=local;
  const limited=r=>r.state==='uncertain'||r.state==='mixed';
  const complete=r=>limited(r)||r.state==='ranked';
  const removal=x=>/\b(?:take (?:it |the alternator |the generator )?out|pull (?:it|the alternator|the unit)|take (?:it|the alternator) (?:off|apart)|remov(?:e|ing|al)|dismantl\w*|disassembl\w*|bench[- ]test|rebuild|open (?:it|the alternator) up|strip (?:it|the alternator)|unbolt|tear (?:it |the alternator )?down)\b|сваля|свалям|свалим|сваляне|смъкн|демонти|демонтаж|разглоб|да го отвор|на стенд|махна ли|да махна|свал[иѝ] ли/.test(x);
  const component=x=>/\b(?:replac\w*|buy|swap out|new (?:alternator|generator)|chang(?:e|ed|ing)|condemn|inspect (?:it|the alternator)|is (?:it|the alternator) (?:bad|dead|busted|faulty))\b|см[ея]н|купя|нов алтернатор|алтернатор[аът ]* ли|повреден ли|за ремонт/.test(x);
  const wantsNext=x=>/\b(?:what (?:to |should (?:i|we) |do (?:i|we) |can (?:i|we) )?(?:do|check|measure|test|now|next)|now what|next (?:step|check|test)|how (?:to|do i|can i|should i) (?:check|proceed|test|continue)|where (?:to|do i)|then what|so now|continue|and now)\b|какво (?:сега|следва|друго|да |правя)|как (?:точно )?да (?:провер|продълж|постъп)|как продълж|какво правим|накъде|следващ|оттук нататък|ами сега|^и сега/.test(x);
  const pathQuestion=x=>/\b(?:ground|earth|drop|return|wire|wiring|cable|leads?|limit|loss|borderline|threshold|too (?:much|high)|within spec|normal|acceptable|is (?:that|this|it) (?:ok|fine|bad)|balance|negative side|positive side)\b|маса|масата|минус|плюс|пад[аоът ]|кабел|загуб|границ|нормал|допустим|много ли|баланс|окей|съпротивлен|(?:0?[.,]2(?:0+)?\s*(?:v|в)?|200\s*(?:mv|мв))\s*\?/.test(x);
  function source(r){
    const value=V(r.v.AC);
    if(r.lowOutput)return L('Voltage is already low at the alternator (','Още на алтернатора напрежението е ниско (')+value+L(') for the stated charging conditions.',') за посочения режим на зареждане.');
    if(r.v.AC>15)return L('Above the example range at A → C. Verify the specification before further testing.','Над примерния диапазон при A → C. Уточни спецификацията преди други проверки.');
    return 'A → C '+value+L(' is one reading. Check the vehicle’s regulated voltage specification.',' е единично показание. Сравни със заводската норма за регулирано напрежение.');
  }
  function paths(r){
    const v=r.v;
    const label='A → P '+V(v.AP)+'   ·   N → C '+V(v.NC);
    let where='';
    if(Math.abs(r.gap-(v.AP+v.NC))>=.0005){
      where=L('Residual ','Разминаване ')+V(Math.abs(r.gap-(v.AP+v.NC)))+L('. Small differences can reflect rounding or a change in load.','. Малка разлика е възможна от закръгляне или от промяна на товара.');
    }else if(v.AP===0&&v.NC>0){
      where=L('All of the measured difference is on the ground path. No drop was resolved on the positive side.','Цялата измерена разлика е по масата. По плюса уредът не отчита пад.');
    }else if(v.NC===0&&v.AP>0){
      where=L('All of the measured difference is on the positive path. No drop was resolved on the ground side.','Цялата измерена разлика е по плюса. По масата уредът не отчита пад.');
    }else if(v.AP===0&&v.NC===0){
      where=L('Neither path shows a measurable drop in this set. Low current can hide resistance.','В тази серия няма измерим пад по двата пътя. Малък ток може да прикрие съпротивление.');
    }else where=L('The two measured drops account for the difference between the two ends.','Сборът на двата измерени пада обяснява разликата между двата края.');
    return label+'\n'+where;
  }
  function boundary(r){
    const near=r.near||[];
    if(near.length){
      const what=near.map(k=>pair(k)+' '+V(r.v[k])).join(' / ');
      const equal=near.every(k=>r.v[k]===r.limit);
      return what+(equal?L(' equals the comparison limit. It does not exceed it.',' е точно на границата за сравнение. Няма превишение.'):
        L(' is close to the comparison limit of ',' е близо до границата за сравнение от ')+V(r.limit)+'.')+
        L(' Check the vehicle limit and the current during the test before blaming a connection.',' За оценка на връзката трябват заводската граница и токът при теста.');
    }
    const above=['AP','NC'].filter(k=>r.v[k]>r.limit);
    if(above.length)return above.map(k=>pair(k)+' '+V(r.v[k])).join(' / ')+L(' above the comparison limit of ',' над границата за сравнение от ')+V(r.limit)+L('. Verify the connections on that path against the manual.','. Провери връзките по съответния път по ръководството.');
    return L('No single fault is established. Compare voltage and output current with the service specification.','Не е установена конкретна повреда. Сравни напрежението и изходния ток със заводската спецификация.');
  }
  function readout(r){
    const v=r.v, gap=V(v.AC)+' − '+V(v.PN)+' = '+V(r.gap);
    let place='';
    if(v.AP===0&&v.NC>0&&r.gap===v.NC)place=L(' on the ground path (N → C)',' по масата (N → C)');
    if(v.NC===0&&v.AP>0&&r.gap===v.AP)place=L(' on the positive path (A → P)',' по плюса (A → P)');
    return [gap+place+'.',source(r),boundary(r)].join('\n');
  }
  const prep=()=>L('With the engine off and secured against starting, visually check the belt, battery connections and engine ground strap.','При изгасен и обезопасен срещу запалване двигател огледай ремъка, клемите и масовата връзка между двигателя и шасито.');
  const test=()=>L('Have the battery tested. Then compare regulated voltage and output current with the vehicle specification at the prescribed RPM and load. A workshop can do this with a DC current clamp.','Провери състоянието на акумулатора с тестер. После в сервиз сравнете регулираното напрежение и изходния ток със заводските стойности при предписаните обороти и товар. За тока се ползват DC клещи.');
  const further=()=>L('If output is still low, check the drive, fuse links and excitation or regulator control against the wiring diagram before considering a bench test.','Ако изходът остава нисък, преди стендов тест провери задвижването, силовите предпазители и възбуждането или управлението на регулатора по схемата.');
  function explain(r,x,action){
    const no=L('I’d leave the alternator installed for now.','Засега бих оставил алтернатора на място.');
    const answer=(answer,note='',type='evidence')=>({answer,note,type});
    const low=r.lowOutput;
    if(removal(x)||component(x)&&limited(r)){
      const reason=low?L('Voltage is already low at the alternator itself (','Напрежението е ниско още на самия алтернатор (')+V(r.v.AC)+L('). A single set does not establish an internal failure.','). Една серия не доказва вътрешна повреда.'):
        L('This set cannot identify an internal alternator fault.','Тази серия не доказва вътрешна повреда на алтернатора.');
      return answer(no+' '+reason,'1. '+prep()+'\n2. '+test(),'inspection');
    }
    if(action==='explainPaths'||pathQuestion(x)&&limited(r))return answer(paths(r),boundary(r),'paths');
    if(action==='planCheck'||wantsNext(x)&&limited(r))return answer(prep(),test()+'\n'+further(),'followup');
    if(limited(r)&&/idle|flicker|fluctuat|stable|rpm|празен ход|мигат|премиг|стабил|оборот/.test(x))
      return answer(L('A steady speed and load make these readings comparable. One set of DC values cannot show how voltage changes while the lights flicker.','Еднаквите обороти и товар позволяват сравнение. Една серия постояннотокови измервания не показва как се изменя напрежението, докато фаровете премигват.'),L('A low reading just at idle can depend on load. Compare a separate set at the manufacturer’s test conditions.','Ниското напрежение само на празен ход може да зависи от товара. Сравни с отделна серия при предписаните от производителя условия.'),'flicker');
    if(limited(r)&&/^(?:why|so|what does (?:that|this|it) mean|explain|and|защо|и|обясни|какво значи това|какво означава това)[?!. ]*$/.test(x))
      return answer(paths(r),source(r)+' '+boundary(r));
    return null;
  }
  return {limited,complete,readout,prep,test,removal,explain};
})();
