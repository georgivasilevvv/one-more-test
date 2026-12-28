"""One More Test. Finite-horizon planning on a synthetic, single-fault bench."""
from functools import lru_cache
from itertools import combinations
from collections import defaultdict

# Case order is independent of the planner. The planner never gets the case ID.
CASES = ("lead", "strap", "source", "link", "return", "ok")
PAIRS = ("PN","AC","AP","NC","JP","AJ","NE","EC")
POINTS = "PNJACE"
# Centivolts. Series path from the generator stud A to its case C.
# A -> J -> P -> [battery] -> N -> E -> C. N is the zero reference.
def potentials(mode):
    p = 1405 if mode == 'ok' else 1205
    def drop(section):
        return 0 if mode == 'source' else (205 if section == mode else 5)
    j = p + drop('link')
    e = -drop('return')
    return dict(P=p, N=0, J=j, A=j+drop('lead'), E=e, C=e-drop('strap'))

TABLE = {h:potentials(h) for h in CASES}
def meter(h, pair):
    return TABLE[h][pair[0]]-TABLE[h][pair[1]]

def band(v):
    # The simulated instrument is exact. Plan using coarse bands so millivolt
    # differences alone cannot identify a cable fault.
    return (1 if v >= 0 else -1) * sum(abs(v) >= edge for edge in (50, 500, 1300))

def validate(book):
    if not isinstance(book,dict) or book.get('version') != 1:
        raise ValueError('invalid fieldbook version')
    for section, keys, maxval in [('closed_jobs',CASES,100000),('test_seconds',PAIRS,600)]:
        row=book.get(section)
        if not isinstance(row,dict) or set(row)!=set(keys):
            raise ValueError('invalid fieldbook keys')
        if any(type(n) is not int or not 1<=n<=maxval for n in row.values()):
            raise ValueError('invalid fieldbook numbers')
    return {k:dict(book[k]) for k in ('closed_jobs','test_seconds')}

def normalize(pair):
    return ''.join(sorted(pair))

def plan(possible,weights,costs,ranking=None):
    """Minimize expected total time to a unique model state, not just next-test cost."""
    @lru_cache(None)
    def solve(states):
        if len(states)<2: return (0.0,None,[])
        total=sum(weights[s] for s in states)
        best=(float('inf'),None,[])
        for pair in PAIRS:
            buckets=defaultdict(list)
            for s in states:
                buckets[band(meter(s,pair))].append(s)
            if len(buckets)<2: continue
            cost=float(costs[pair])
            branches=[]
            for key, group in sorted(buckets.items()):
                mass=sum(weights[s] for s in group)
                future=solve(tuple(group))[0]
                cost+=mass*future/total
                branches.append({'band':key,'count':len(group),'weight':mass})
            if ranking is not None and len(states)==len(possible):
                ranking.append({'pair':pair,'total':round(cost,1),'start':costs[pair]})
            if cost<best[0]-1e-8: best=(cost,pair,branches)
        if not best[1]: raise ValueError('indistinguishable states')
        return best
    return solve(tuple(possible))

def diagnosis(observations,book):
    weights=book['closed_jobs']
    candidates=[h for h in CASES if all(band(meter(h,p))==band(v) for p,v in observations)]
    if not candidates: return {'conflict':True,'candidates':[],'next':None}
    ranking=[]
    seconds,pair,branches=plan(candidates,weights,book['test_seconds'],ranking)
    return {'candidates':sorted(candidates,key=lambda s:-weights[s]),'next':pair,
            'ranking':sorted(ranking,key=lambda x:x['total']),
            'seconds':round(seconds,1),'outcomes':branches}

def simulate(payload,book):
    if not isinstance(payload,dict): raise ValueError()
    case=payload.get('case',0)
    pairs=payload.get('tests',[])
    if type(case) is not int or not 0<=case<len(CASES) or not isinstance(pairs,list) or len(pairs)>24:
        raise ValueError()
    if any(not isinstance(p,str) or len(p)!=2 or p[0]==p[1] or set(p)-set(POINTS) for p in pairs):
        raise ValueError()
    actual=CASES[case]
    readings=[(p,meter(actual,p)) for p in ['PN']+pairs]
    result=diagnosis(readings,book)
    result['log']=readings
    c=book['test_seconds']
    times={normalize(p):c[p] for p in c}
    result['elapsed']=sum(times.get(normalize(p),35) for p in pairs)
    result['costs']=c
    result['verified']=False
    if payload.get('verify') is True:
        if len(result['candidates'])!=1: raise ValueError('identify the fault first')
        result['verified']=True
        result['after']=[(p,meter('ok',p)) for p in ('PN','AC','AP','NC')]
    return result
