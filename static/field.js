'use strict';
// Browser-only model evaluation. No network calls, identifiers, storage or telemetry.
const Field = (() => {
  const keys=['PN','AC','AP','NC','AJ','JP','NE','EC'];
  const loops=[['AC','PN','AP','NC'],['AP','AJ','JP'],['NC','NE','EC']];
  const round = x=>Math.round(x*1000)/1000;
  function parse(raw){
    const s=String(raw??'').trim().replace('−','-').replace(',','.');
    if(!s)return null;
    const m=/^([+-]?(?:\d+(?:\.\d{0,3})?|\.\d{1,3}))\s*(m?v)?$/i.exec(s);
    if(!m)return NaN;
    const v=Number(m[1])/(m[2]?.toLowerCase()==='mv'?1000:1);
    return Math.abs(v)<=60?round(v):NaN;
  }
  function infer(v){
    const {trees,order,classes}=OMT_FOREST;
    const x=order.map(k=>v[k]);
    if(x.some(z=>!Number.isFinite(z)))throw Error('Missing measurements');
    const scores=classes.map(()=>0);
    for(const tree of trees){
      let branch=tree[0];
      while(branch[0]!==-1)branch=tree[x[branch[0]]<=branch[1]?branch[2]:branch[3]];
      scores.forEach((s,i)=>scores[i]+=branch[i+1]);
    }
    const total=scores.reduce((a,b)=>a+b,0);
    return classes.map((key,i)=>({key,weight:scores[i]/total})).sort((a,b)=>b.weight-a.weight);
  }
  function analyze(raw,mode='unknown',stable=false,limitText='0.2'){
    const v=Object.fromEntries(keys.map(k=>[k,parse(raw[k])]));
    const limit=parse(limitText),has=k=>v[k]!==null;
    const result={v,limit,mode,stable,measured:keys.filter(has),math:[],sections:[],rank:[],next:null};
    const stop=(state,next=null,extra={})=>({...result,state,next,...extra});
    const invalid=keys.filter(k=>Number.isNaN(v[k]));
    if(invalid.length)return stop('invalid',invalid[0]);
    if(!(limit>0 && limit<=2))return stop('limit');
    if(mode==='other')return stop('other');
    if(['PN','AC'].some(k=>has(k)&&(v[k]<0||v[k]>17.5)))return stop('range',['PN','AC'].find(k=>has(k)&&(v[k]<0||v[k]>17.5)));
    for(const loop of loops){
      const [whole,...parts]=loop;
      const missing=loop.filter(k=>!has(k));
      if(missing.length>1)continue;
      const err=round((v[whole]??0)-parts.reduce((s,k)=>s+(v[k]??0),0));
      if(!missing.length){
        result.math.push({loop,err});
        if(Math.abs(err)>0.15)return stop('conflict',null,{badLoop:loop,residual:err});
      }else{
        const key=missing[0];
        result.math.push({loop,key,estimate:key===whole?-err:err});
      }
    }
    if(has('PN')&&has('AC'))result.gap=round(v.AC-v.PN);
    const backwards=keys.slice(2).find(k=>has(k)&&v[k]<-0.05);
    if(backwards)return stop('reverse',backwards);
    for(const [main,a,b] of loops.slice(1)){
      if(!has(main))continue;
      for(const sub of [a,b]){
        if(has(sub)&&v[sub]>v[main]+0.15)return stop('segment',sub,{parent:main});
      }
    }
    if(!result.measured.length)return stop('empty','PN');
    if(!stable)return stop('unstable');
    if(mode!=='fixed')return stop('smart');
    if(['PN','AC'].some(k=>has(k)&&v[k]<9)||['AP','NC'].some(k=>has(k)&&v[k]>3.8))return stop('outside');
    const missing=['PN','AC','AP','NC'].filter(k=>!has(k));
    if(missing.length)return stop('partial',missing[0]);
    const priority=['AP','NC'].filter(k=>v[k]>limit).sort((a,b)=>v[b]-v[a]);
    // Model abstention does not invalidate the measured drops or the loop.
    // These bands belong to the demonstration model, not to an OEM specification.
    result.near=['AP','NC'].filter(k=>Math.abs(round(v[k]-limit))<0.025);
    result.lowOutput=v.AC<13;
    if(v.AC<13 && v.PN<13 && priority.length)return stop('mixed');
    if(v.AC>15 && priority.length)return stop('mixed');
    result.rank=infer(v);
    result.expected=priority.length===2?'both':priority[0]==='AP'?'plus':priority[0]==='NC'?'earth':v.AC<13?'supply':v.AC>15?'high':'normal';
    if(result.rank[0].weight<0.7 || result.rank[0].key!==result.expected ||
       result.near.length||
       Math.abs(v.AC-13)<0.06 || Math.abs(v.AC-15)<0.06 ||
       (result.expected==='normal' && (v.PN<13||v.PN>15)))return stop('uncertain');
    for(const path of priority){
      const [a,b]=path==='AP'?['JP','AJ']:['NE','EC'];
      for(const key of [a,b]){
        if(!has(key)){result.next??=key;continue;}
        result.sections.push({key,value:v[key],path});
      }
    }
    return stop('ranked',result.next);
  }
  return {keys,parse,analyze,infer};
})();
