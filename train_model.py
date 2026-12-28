"""Reproduce the tiny browser model. Offline build tool, never imported at runtime.
Python 3.12, numpy 2.3.5, scikit-learn 1.8.0. All signals are synthetic.
"""
from pathlib import Path
import json
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix

LABELS=['normal','plus','earth','supply','both','high']
ROOT=Path(__file__).parent

def dataset(n,seed,stress=False):
    """Latent state -> generation voltage and two series resistances -> meter readings.
    No vehicle, customer, service history or manufacturer training data."""
    r=np.random.default_rng(seed)
    y=r.integers(0,len(LABELS),n)
    current=r.uniform(12 if stress else 20,70 if stress else 55,n)
    # Resistance in milliohms. Overlapping ranges reflect imperfect observability.
    R=r.uniform(0.35,4.2,(n,2))
    for k,target in enumerate((1,2)):
        broken=np.isin(y,[target,4])
        R[broken,k]=r.uniform(5 if stress else 7,53,broken.sum())
    source=r.uniform(13.18 if stress else 13.35,14.95,n)
    source[y==3]=r.uniform(10.9,13.18,(y==3).sum())
    source[y==5]=r.uniform(14.86,16.9,(y==5).sum())
    current[y==3]*=r.uniform(0.0,0.42,(y==3).sum())
    pos,neg=(R*current[:,None]/1000).T
    X=np.column_stack([source-pos-neg,source,pos,neg])
    X=np.round(X+r.normal(0,0.047 if stress else 0.014,X.shape),2)
    return X,y

def main():
    X,y=dataset(36000,2217)
    model=RandomForestClassifier(n_estimators=31,max_depth=7,min_samples_leaf=24,
                                 max_features=3,random_state=102, n_jobs=1).fit(X,y)
    forest=[]
    for estimator in model.estimators_:
        tree=estimator.tree_
        # A terminal node stores class distribution per thousand.
        forest.append([[int(tree.feature[j]),round(float(tree.threshold[j]),7),
                        int(tree.children_left[j]),int(tree.children_right[j])]
                       if tree.children_left[j]>=0 else
                       [-1]+np.rint(tree.value[j][0]*1000).astype(int).tolist()
                       for j in range(tree.node_count)])
    out={'classes':LABELS,'order':['PN','AC','AP','NC'],'trees':forest,'examples':len(y)}
    (ROOT/'static'/'forest.js').write_text('const OMT_FOREST='+json.dumps(out,separators=(',',':'))+';\n')
    results={}
    for stress in [False,True]:
        xt,yt=dataset(6000,484+int(stress),stress)
        pred=model.predict(xt)
        results['stress' if stress else 'held_out']={'synthetic':True,'n':len(yt),
          'accuracy':round(float(np.mean(pred==yt)),4),'matrix_true_by_pred':confusion_matrix(yt,pred).tolist()}
    print(json.dumps(results,indent=2))
    (ROOT/'model-evaluation.json').write_text(json.dumps({'labels':LABELS,**results},indent=2)+'\n')

if __name__=='__main__':main()
