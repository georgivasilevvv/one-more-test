"""Reproduce the low-rank section selector from synthetic examples. Requires NumPy.
Usage from extracted source: python3 fit_guide.py --output /path/to/experiment
"""
from pathlib import Path
import argparse,base64,hashlib,json
import numpy as np
from guide import Reader,Head,KEYS,N,base_rows,location,DIGEST,PROMPT,ROOT

def rows(split):
    data=[]
    for line in (ROOT/('guide-'+split+'.tsv')).read_text('utf-8').splitlines():
        key,text=line.split('\t',1)
        data.append((KEYS.index(key),text))
    return data

def samples(split,features):
    lines=rows(split)
    y=np.array([i for i,_ in lines])
    x=np.asarray(features,dtype='float64')
    assert x.shape==(len(lines),N) and np.all(np.isfinite(x))
    return x,y

def scores(x,w,a,b):
    return 30*np.tanh((x@w+(x@a)@b)/30)
def metrics(logits,y):
    i=np.arange(len(y))
    z=logits-logits.max(axis=1,keepdims=True)
    preds=logits.argmax(1)
    right=int((preds==y).sum())
    return {'correct':right,'count':int(len(y)),'accuracy':round(right/len(y),4),
            'loss':round(float((np.log(np.exp(z).sum(1))-z[i,y]).mean()),5)}

def fit(train,validation,w,rank,rate,seed=12,epochs=340):
    # Diagonal preconditioning is folded into A for inference.
    x,y=train;dev,dy=validation
    rng=np.random.default_rng(seed)
    scale=np.sqrt(np.mean(x*x,axis=0)+0.05)
    z=x/scale
    base=x@w
    a=rng.normal(size=(N,rank))*0.012
    b=np.zeros((rank,len(KEYS)))
    m=[np.zeros_like(a),np.zeros_like(b)]
    v=[np.zeros_like(a),np.zeros_like(b)]
    best=None
    for step in range(1,epochs+1):
        output=z@a
        h=np.tanh((base+output@b)/30)
        logits=30*h
        e=np.exp(logits-logits.max(1,keepdims=True))
        err=e/e.sum(1,keepdims=True)
        err[np.arange(len(y)),y]-=1
        err*=(1-h*h)/len(y)
        grad=[z.T@(err@b.T),output.T@err]
        for i,param in enumerate([a,b]):
            m[i]=0.9*m[i]+0.1*grad[i]
            v[i]=0.999*v[i]+0.001*grad[i]**2
            param-=rate*((m[i]/(1-0.9**step))/(np.sqrt(v[i]/(1-.999**step))+1.e-8)+.002*param)
        if step%5==0:
            adj=a/scale[:,None]
            stats=metrics(scores(dev,w,adj,b),dy)
            order=(stats['correct'],-stats['loss'])
            if best is None or order>best[0]:
                best=(order,adj.copy(),b.copy(),step,stats)
    return best

def pack(x):
    return base64.b64encode(x.T.astype('<f4').tobytes()).decode()

def choose(w,train,dev,output):
    choices=[]
    for rank in [4,6,8]:
        for rate in [.003,.01,.025]:
            item=fit(train,dev,w,rank,rate)
            print('validation',rank,rate,'epoch',item[3],item[4],flush=True)
            choices.append((item[0],rank,rate,item))
    _,rank,rate,(_,a,b,epoch,stats)=max(choices,key=lambda r:r[0])
    # Select a minimum logit gap using only validation. Count incorrect suggestions
    # twice against correct suggestions. Uncertain queries retain the existing guide.
    logits=scores(dev[0],w,a,b)
    top=np.sort(logits,axis=1)
    margin=top[:,-1]-top[:,-2]
    pred=logits.argmax(1)
    def cost(t):
        eligible=(pred!=KEYS.index('other'))&(margin>=t)
        ok=int((eligible&(pred==dev[1])).sum())
        bad=int(eligible.sum())-ok
        return ok-2*bad,ok,-t
    threshold=max([1.,2.,3.,4.,5.,6.,8.],key=cost)
    model={'format':1,'sha256':DIGEST,'prompt':PROMPT,'keys':KEYS,'rank':rank,
           'margin':threshold,'a':pack(a),'b':pack(b)}
    out=output/'guide-adapter.json'
    out.write_text(json.dumps(model,separators=(',',':'))+'\n',encoding='utf-8')
    return {'rank':rank,'learning_rate':rate,'epochs':epoch,'validation':stats,
            'margin':threshold,'train':metrics(scores(train[0],w,a,b),train[1]),
            'parameter_count':int(a.size+b.size),'adapter_sha256':hashlib.sha256(out.read_bytes()).hexdigest()}

def evaluate(weights_path,model_path,test,meta,output):
    head=Head(model_path,weights_path)
    x,y=test
    logits=np.array([head.scores(h) for h in x])
    before=30*np.tanh((x@np.array(head.rows).T)/30)
    picked=[head.choose(h) for h in x]
    lines=rows('test')
    assert len(picked)==len(lines)
    results=[{'text':q,'expected':KEYS[idx],'base':KEYS[before[i].argmax()],
              'adapted':KEYS[logits[i].argmax()],'offered':picked[i] or None}
              for i,(idx,q) in enumerate(lines)]
    meta.update({'base_test':metrics(before,y),'adapted_test':metrics(logits,y),
      'offered':sum(bool(x) for x in picked),
      'correct_offers':sum(s==KEYS[idx] for s,idx in zip(picked,y)),
      'in_scope':int((y!=KEYS.index('other')).sum()),'test_cases':results})
    print({k:v for k,v in meta.items() if k!='test_cases'})
    (output/'guide-evaluation.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    opts=parser.parse_args()
    opts.output.mkdir(exist_ok=False,parents=True)
    binary,model=location()
    with Reader(binary,model,training=True) as reader:
        def data(split):
            print('Encoding',split,flush=True)
            return samples(split,[reader.hidden(q,timeout=45) for _,q in rows(split)])
        train,dev=data('train'),data('validation')
        info=choose(np.array(base_rows(model)).T,train,dev,opts.output)
        evaluate(opts.output/'guide-adapter.json',model,data('test'),info,opts.output)
        info['training_reader_check']={k:info[k] for k in ('base_test','adapted_test','offered','correct_offers')}
    # Re-encode under exactly the memory settings used by the app. No refitting.
    with Reader(binary,model) as reader:
        print('Checking the production reader',flush=True)
        evaluate(opts.output/'guide-adapter.json',model,data('test'),info,opts.output)
if __name__=='__main__':main()
