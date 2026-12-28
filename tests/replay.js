'use strict';
// This script is served exclusively by the opt-in loopback test session.
(async function audit(){
  const el=id=>document.getElementById(id);
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const banner=document.createElement('section');
  banner.style.cssText='position:sticky;z-index:500;top:0;background:#133337;color:white;padding:13px 4%;display:flex;align-items:center;gap:12px;flex-wrap:wrap;font:15px/1.45 system-ui';
  const display=document.createElement('div'),end=document.createElement('button'),save=document.createElement('button');
  display.setAttribute('role','status');
  display.style.cssText='flex:1;min-width:210px;color:white';
  const progress=document.createElement('progress');
  progress.style.cssText='display:block;width:100%;margin-top:5px;height:7px;accent-color:#f7b347';
  end.textContent='Stop';save.textContent='Save results';save.disabled=true;
  banner.append(display,end,save,progress);document.body.prepend(banner);
  // Only test data from the script is accepted. No saved garage jobs, chat text or local paths are read.
  for(const name of ['keydown','click','beforeinput','paste','drop','pointerdown']){
    document.addEventListener(name,e=>{
      if(e.isTrusted&&!banner.contains(e.target)){e.stopImmediatePropagation();e.preventDefault();}
    },true);
  }
  const lab={app:11,model:new URLSearchParams(location.hash.split('?')[1]||'').get('model'),complete:false,results:[]};
  let cancelled=false,calls=0,fallback=0,modelReplies=0;
  end.onclick=()=>{cancelled=true;end.disabled=true;if(document.querySelector('.thinking'))el('cancelModel').click()};
  save.onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(lab,null,2)],{type:'application/json'}));
    a.download='OneMoreTest13-results.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500);
  };
  const fetchReal=window.fetch.bind(window);
  let current;
  window.fetch=async(...args)=>{
    if(args[0]!=='/api/conversation')return fetchReal(...args);
    const row=current;row.call=true;calls++;
    try{
      const response=await fetchReal(...args);
      row.http=response.status;
      if(response.ok){const payload=await response.clone().json();row.held=!!payload.held;row.retried=!!payload.retried;}else{try{row.error=(await response.clone().json()).error}catch{row.error='http'}}
      return response;
    } catch(e){row.error='connection';throw e}
  };
  try{
    if(location.hostname!=='127.0.0.1'||!location.hash.startsWith('#en-ollama'))throw Error('Use the local Ollama edition for this test.');
    const scenarios=Object.entries(await (await fetch('/cases.json')).json());
    progress.max=scenarios.reduce((t,[,s])=>t+s.length,0);progress.value=0;
    for(const [name,lines] of scenarios){
      if(cancelled)break;
      el('chatNew').click(); el(name.slice(-2)).click();
      if(document.querySelector('#messages .me'))throw Error('Unexpected chat history');
      for(const [i,input] of lines.entries()){
        if(cancelled)break;
        current={scenario:name,turn:i+1,input,call:false};
        display.textContent='Testing · '+name+' · '+(progress.value+1)+' / '+progress.max+' · '+calls+' local requests';
        const start=performance.now();
        if(input.startsWith('$')){
          const button=document.querySelector('[data-action="'+input.slice(1)+'"]');
          if(!button)throw Error('Missing button '+input+' in '+name);
          button.click();
        }else{
          const field=el('words');field.value=input;field.dispatchEvent(new Event('input',{bubbles:true}));
          if(i%2)field.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
          else el('send').click();
        }
        while(!cancelled&&document.querySelector('.thinking')){
          if(performance.now()-start>95000)throw Error('Reply timed out');
          await pause(125);
        }
        if(cancelled)break;
        const messages=document.querySelectorAll('#messages .me');
        if(messages.length!==i+1)throw Error('Turn rejected in '+name);
        const replies=[];
        for(let e=messages[messages.length-1].nextElementSibling;e;e=e.nextElementSibling){
          if(e.classList.contains('reply'))replies.push({source:e.classList.contains('natural')?'ollama':'guide',text:e.textContent});
        }
        if(!replies.length)throw Error('Missing reply in '+name);
        if(replies.some(q=>q.source==='ollama'))modelReplies++;
        else if(current.call)fallback++;
        Object.assign(current,{replies,ms:Math.round(performance.now()-start),notes:el('meterLog').innerText,previous:document.querySelector('.previousBox')?.innerText||'',facts:el('caseFacts').innerText,stage:el('benchstate').innerText});
        lab.results.push(current);progress.value=lab.results.length;
        await pause(85);
      }
    }
    lab.complete=!cancelled;
  }catch(e){lab.issue=e.message.slice(0,125)}
  finally{
    window.fetch=fetchReal;save.disabled=false;end.hidden=true;
    Object.assign(lab,{calls,modelReplies,fallback});
    const result=lab.issue|| (lab.complete?'Complete':'Stopped');
    display.textContent=result+' · '+lab.results.length+' turns · '+calls+' local requests · '+modelReplies+' model replies · '+fallback+' guide-only answers. Saved results stay on this device.';
    banner.dataset.finished=lab.complete?'yes':'no';
  }
})();

