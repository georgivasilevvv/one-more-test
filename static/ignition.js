'use strict';
// A display-only overlay for a conventional pre-engaged starter. Simulated
// voltages live inside the dialog closure and never enter the case object.
const StarterBoard=(()=>{
  const L=local;
  const nodes={F:[174,24],'30':[534,116],'50':[654,115],G:[685,262]};
  const paths={
    F:'M83 133V43Q83 24 102 24H120 M229 24H260',
    IN:'M83 133V43Q83 24 102 24H120',OUT:'M83 133V43Q83 24 102 24H120 M229 24H260',
    '50':'M83 133V43Q83 24 102 24H120 M229 24H260 M480 24H636Q654 24 654 42V115',
    '30':'M83 133V80Q83 61 102 61H516Q534 61 534 79V116',
    G:'M177 133H210Q230 133 230 153V331Q230 353 252 353H665Q685 353 685 333V262'
  };
  function captions(group){
    group.replaceChildren();
    for(const [x,y,label,size,color] of [
      [400,30,L('START / RELAY','СТАРТ / РЕЛЕ'),16,'#ffcf7e'],
      [58,102,'BATT +',15],[177,102,'BATT −',15],[599,150,L('SOLENOID','ВКЛЮЧВ.'),14],
      [588,310,L('STARTER','СТАРТЕР'),16],[491,383,L('ENGINE GROUND','МАСА ДВИГАТЕЛ'),15],
      [571,98,'B+',14,'#ffab98'],[690,98,'S',15,'#ffce79']]){
      const tag=svg('text',{x,y,fill:color||'#dce9ec','font-size':size,'text-anchor':'middle','font-family':'monospace','font-weight':'bold'});
      tag.textContent=label;group.append(tag);
    }
  }
  function dot(id,x,y,fn,label){
    const n=el('button','node startDot',id);
    n.type='button';n.style.left=x/7.4+'%';n.style.top=y/3.96+'%';
    n.title=label;n.setAttribute('aria-label',label);
    n.onclick=fn;return n;
  }
  function highlight(g,id){
    g.replaceChildren();
    if(paths[id])g.append(svg('path',{d:paths[id],stroke:'#fae58c','stroke-dasharray':'11 10','stroke-width':4,'stroke-linecap':'round',fill:'none'}));
  }
  function details(){
    return {
      F:L('F · Example start control fuse. If it opens, the relay may lose power. The thick cable to 30 is separate. Its protection depends on the vehicle.','F · Примерен бушон на управлението. Ако изгори, релето може да остане без захранване. Дебелият кабел на 30 е отделен. Защитата му зависи от модела.'),
      IN:L('Fuse input','Вход на предпазителя'),OUT:L('Fuse output','Изход на предпазителя'),
      '50':L('50 · The small start signal activates the solenoid. It moves the pinion and closes the main contacts.','50 · Малкият управляващ извод задейства включвателя. Той придвижва зъбното колело и затваря силовите контакти.'),
      '30':L('30 · The thick positive cable supplies the motor through the solenoid contacts. It can be live with the key out. Check the vehicle diagram for a main fuse or link.','30 · Дебелият плюс захранва мотора през силовите контакти на включвателя. Може да има напрежение и без ключ. Виж в схемата дали има силов предпазител.'),
      G:L('G · The starter housing returns current through the engine and ground strap to battery negative N.','G · Токът се връща през корпуса на стартера, двигателя и масовата връзка към минуса N.'),
      PN:L('Select F, 30, 50 or G to trace a path. Only the battery posts P and N are used for your readings.','Избери F, 30, 50 или G за пътя по схемата. Твоите измервания тук са само между полюсите P и N.')
    };
  }
  function draw(s,p,placing){
    const active=!!s.starting&&!s.demo;
    document.body.classList.toggle('cranking',active);
    if(!active)return;
    captions($('starterMarks'));
    const b=s.starting,info=details(),holders=$('starterNodes');
    holders.replaceChildren();
    const held=p.status==='stop'||placing;
    const auto=held?'PN':FuseCheck.pending(s)?'F':b.signal==='signalYes'&&b.sound==='silent'?'30':b.sound==='silent'&&b.rested&&s.rest>=12.4?'50':b.sound==='slow'||b.sound==='click'?'30':'PN';
    function show(key){
      highlight($('starterGlow'),key);
      text('startDetail',info[key]);
      for(const n of holders.children)n.setAttribute('aria-pressed',String(n.textContent===key));
    }
    for(const [k,[x,y]] of Object.entries(nodes)){
      const n=dot(k,x,y,()=>show(n.getAttribute('aria-pressed')==='true'?'PN':k),info[k]);
      n.id='motor'+k;n.disabled=held;holders.append(n);
    }
    show(auto);
    $('motorF').classList.toggle('opened',!!s.fuses?.control&&['fuseBlown','fuseRepeat'].includes(s.fuses.control));
    text('boardname',L('Starter circuit','Верига на стартера'));
    if(!held){
      text('hint',L('Diagram only · Never bridge terminals or probe a live starter.','Учебна схема · Без мостове и измерване на стартер под напрежение.'));
      text('explain',L('The meter stays on the battery. A voltage reading without a heavy load can look good even if a cable, connection or the battery limits current. The small wire at 50 carries the request to start. The large terminal 30 feeds the motor.','Уредът остава на акумулатора. Без голям товар напрежението може да изглежда нормално дори ако връзка, кабел или акумулаторът ограничава тока. Тънкият проводник на 50 подава командата, а 30 захранва мотора.'));
    }
    const lab=$('compareStart');lab.disabled=held;
    text('compareStart',L('Compare 3 cars','Сравни 3 коли'));
    lab.onclick=openLab;
    if(held)text('startDetail',placing?info.PN:s.fuseHold?FuseCheck.notes(s)+' · '+L('Testing paused','Тестовете са спрени'):p.msg);
  }
  function openLab(){
    const d=$('starterLab'),tags=$('labCaption'),links=$('labWires'),pins=$('labNodes');
    const info=details();
    captions(tags);pins.replaceChildren();
    text('labKicker',L('SIMULATION  /  FICTIONAL READINGS','СИМУЛАЦИЯ  /  ПРИМЕРНИ ДАННИ'));
    text('labHeading',L('Three cars. No click.','Три коли. Нито едно щракване.'));
    text('labPrompt',L('All three batteries read 12.80 V at rest. During START, cars A and C both show zero at 50. Select Fuse out and switch between them to find the difference.','И трите акумулатора са с 12,80 V в покой. При START на 50 и при A, и при C има нула. Избери „F изход“ и смени колите, за да видиш разликата.'));
    text('closeStarter',L('Back to chat','Към чата'));
    text('labA',L('Car A','Кола A'));text('labB',L('Car B','Кола B'));text('labC',L('Car C','Кола C'));
    text('labDisclaimer',L('Simulation only. Nothing here enters your case. Never bridge the terminals.','Само учебен пример. Стойностите остават извън твоя случай. Не свързвай клемите накъсо.'));
    let car=0,point='50';
    const values=[{P:12.62,'30':12.61,'50':0,IN:12.62,OUT:12.62},
      {P:12.62,'30':12.61,'50':12.56,IN:12.62,OUT:12.62},
      {P:12.62,'30':12.61,'50':0,IN:12.62,OUT:0}];
    const pos={P:[83,133],IN:[125,24],OUT:[225,24],'30':nodes['30'],'50':nodes['50']};
    const select=k=>{point=k;update()};
    for(const [k,[x,y]] of Object.entries(pos)){
      const n=dot(k,x,y,()=>select(k),k==='P'?L('Battery positive','Плюс на акумулатора'):info[k]);
      n.dataset.point=k;pins.append(n);
    }
    const n=dot('N',177,133,()=>{},L('Fixed reference','Постоянна отправна точка'));n.classList.add('black');n.disabled=true;pins.append(n);
    for(const k of Object.keys(pos)){
      const b=$('labPick'+k);text(b.id,{IN:L('Fuse in','F вход'),OUT:L('Fuse out','F изход'),P:L('P · Battery','P · Акумулатор'),'30':L('30 · Supply','30 · Плюс'),'50':L('50 · Signal','50 · Команда')}[k]);
      b.onclick=()=>select(k);
    }
    $('labA').onclick=()=>{car=0;update()};$('labB').onclick=()=>{car=1;update()};
    $('labC').onclick=()=>{car=2;update()};
    $('closeStarter').onclick=()=>d.close();
    function update(){
      for(const [i,k] of ['labA','labB','labC'].entries())$(k).setAttribute('aria-pressed',String(i===car));
      for(const n of pins.children)n.classList.toggle('red',point===n.dataset.point);
      for(const k of Object.keys(pos))$('labPick'+k).setAttribute('aria-pressed',String(k===point));
      const [x,y]=pos[point],val=values[car][point];
      text('labDigits',V(val).split(' ')[0]);text('labPair',point+' → N  ·  '+V(val));
      const trace=$('labTrace');
      highlight(trace,point);
      if(point==='50'&&car===0)trace.firstChild.setAttribute('d',paths.F);
      if(car===2){
        if(point==='50'||point==='OUT')trace.firstChild.setAttribute('d',paths.IN);
        trace.append(svg('rect',{x:146,y:9,width:56,height:16,fill:'#213740'}));
        trace.append(svg('path',{d:'M146 24H156L164 13 M184 13L191 24H202',fill:'none',stroke:'#ffa387','stroke-width':3}));
        trace.append(svg('path',{d:'M170 11L179 20M179 11L170 20',stroke:'#ff7d60','stroke-width':3}));
      }
      if(car===1||car===2){
        trace.append(svg('rect',{x:270,y:10,width:51,height:24,rx:4,fill:'#223742'}));
        trace.append(svg('path',{d:'M274 26H317',stroke:'#ffcf7e','stroke-width':4,'stroke-linecap':'round'}));
      }
      links.replaceChildren();
      for(const [path,col] of [
        ['M442 272 C442 368 247 345 247 272 Q247 151 177 133','#091218'],
        [point==='IN'||point==='OUT'?'M298 272C298 365 233 349 233 276L233 87Q233 50 '+x+' '+y:point==='P'?'M298 272C298 365 222 349 222 276Q222 161 83 133':'M298 272 C298 366 491 345 491 270 Q491 149 '+x+' '+y,'#fa5c46']]){
        for(const [stroke,width] of [['#09121988',11],[col,7],[col==='#091218'?'#41515b':'#ffa48a',1.8]])
          links.append(svg('path',{d:path,stroke,'stroke-width':width,'stroke-linecap':'round',fill:'none'}));
      }
      const result=point==='IN'?L('The feed reaches the fuse in every car. Select Fuse out to see whether it gets through.','Захранването стига до входа на предпазителя при всички коли. Избери „F изход“, за да видиш дали преминава.'):
        point==='OUT'?car===2?
          L('Car C has 12.62 V at the input and 0 V at the output. The simulated fuse is open. Find the cause before restoring power. Never bypass it.','При C има 12,62 V на входа и 0 V на изхода. В този пример бушонът е прекъснал. Първо се търси причината. Не го шунтирай.'):
          car===0?L('The fuse passes voltage. At 50 the meter still reads zero. In Car A the request stops at the relay. Compare with Car C.','Напрежението минава през бушона. На 50 остава нула. В пример A командата спира при релето. Сравни с C.'):
          L('The fuse passes voltage. In Car B it also reaches 50. A silent starter can have more than one cause.','Напрежението минава през бушона и при B стига до 50. Тишината има различни възможни причини.'):
        point==='P'?L('The battery voltage is the same in all three cars. Compare the signal at 50 to see where their stories diverge.','Напрежението е еднакво и при трите коли. Сравни сигнала на 50, за да видиш разликата.'):
        point==='30'?L('Power is available at the feed in all three examples. With no cranking current, this says little about cable resistance. Compare 50.','И в трите примера има захранване на 30. Без пусков ток това казва малко за съпротивлението на кабела. Сравни 50.'):
        car!==1?L('No command at 50. This alone cannot tell an open fuse from a relay problem. Compare Fuse in and Fuse out on A and C.','На 50 няма команда. Само това не различава изгорял бушон от проблем с релето. Сравни „F вход“ и „F изход“ при A и C.'):
        L('The command arrived. The next checks are the supply, ground and solenoid under load. This reading alone cannot identify a faulty starter.','Командата е дошла. Следват проверки на захранването, масата и включвателя под товар. Само това показание не доказва дефект в стартера.');
      text('labResult',result);
    }
    update();d.showModal();d.scrollTop=0;
  }
  return {draw,openLab};
})();
