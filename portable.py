"""Create a single-file, English-first offline version using the bundled fieldbook."""
import base64
import json
import re
from pathlib import Path
from itertools import combinations
from agent import CASES, TABLE, plan
from memory import SAMPLE,ROOT


def planner():
    weights=SAMPLE['closed_jobs']
    costs=SAMPLE['test_seconds']
    solved={}
    for size in range(1,len(CASES)+1):
        for subset in combinations(CASES,size):
            choices=[]
            seconds,pair,outcomes=plan(subset,weights,costs,choices)
            solved['/'.join(subset)]={'candidates':sorted(subset,key=lambda s:-weights[s]),'next':pair,
                                       'ranking':sorted(choices,key=lambda a:a['total']),
                                       'seconds':round(seconds,1),'outcomes':outcomes}
    data={'states':CASES,'nodes':TABLE,'plans':solved,'costs':costs,'jobs':sum(weights.values())}
    return "const portableData="+json.dumps(data,separators=(',',':'))+";\n"+r"""
function localTrace(index,tests,verify){
  const {states,nodes,plans,costs,jobs}=portableData;
  const measure=(s,k)=>nodes[s][k[0]]-nodes[s][k[1]];
  const band=n=>Math.sign(n)*[50,500,1300].filter(c=>Math.abs(n)>=c).length;
  const log=['PN',...tests].map(k=>[k,measure(states[index],k)]);
  const subset=states.filter(s=>log.every(([k,v])=>band(measure(s,k))===band(v)));
  const elapsed=tests.reduce((t,k)=>t+(costs[k]||costs[reverse(k)]||35),0);
  const state={...plans[subset.join('/')],log,costs,elapsed,verified:!!verify,book:{source:'sample',revision:'',jobs}};
  if(verify){
    if(subset.length!==1)throw Error('Missing evidence');
    state.after=['PN','AC','AP','NC'].map(k=>[k,measure('ok',k)]);
  }
  return state;
}
"""


def page():
    folder=ROOT/'static'
    doc=(folder/'index.html').read_text(encoding='utf-8')
    doc=doc.replace('<html lang="en">','<html lang="en" data-demo="home">').replace('<head>',"""<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">""")
    doc=re.sub(r'<link rel="stylesheet" href="/([a-z0-9.]+)">',
        lambda m:'<style>\n'+(folder/m[1]).read_text()+'\n</style>',doc)
    svg=base64.b64encode((folder/'bench.svg').read_bytes()).decode()
    doc=doc.replace('src="/bench.svg"','src="data:image/svg+xml;base64,'+svg+'"')
    motor=base64.b64encode((folder/'crank.svg').read_bytes()).decode()
    doc=doc.replace('src="/crank.svg"','src="data:image/svg+xml;base64,'+motor+'"')
    codes=[]
    for script in re.findall(r'<script defer src="/([a-z0-9.]+)"></script>',doc):
        raw=(folder/script).read_text()
        if script=='work.js':
            start=raw.index('    const response=await fetch(')
            end=raw.index('current=d;',start)
            raw=raw[:start]+'    const d=localTrace(nextCase,nextTests,verify);'+raw[end:]
        if script=='handbook.js':
            a=raw.index('  async function loadPDF')
            b=raw.index('  function dialog',a)
            raw=raw[:a]+'  const loadPDF=null;\n'+raw[b:]
        if script=='chat.js':
            start=raw.index('  let modeModel=')
            end=raw.index('  let modelName=',start)
            raw=raw[:start]+'  const modeModel=false;\n'+raw[end:]
            start=raw.index('  async function explainPractice(')
            end=raw.index('  async function processLine(',start)
            raw=raw[:start]+'  async function explainPractice(raw){Practice.ask(book,raw);draw();}\n'+raw[end:]
            start=raw.index('    if(activeModel()&&!quickOnly){')
            end=raw.index('    if(missingPage&&!guarded&&!action)',start)
            raw=raw[:start]+raw[end:]
        assert 'fetch(' not in raw and '</script' not in raw
        codes.append(raw)
    doc=re.sub(r'<script defer src="[^"]+"></script>','',doc)
    return doc.replace('</body>','<script>\n'+planner()+'\n'+'\n'.join(codes)+'\n</script></body>')


if __name__=='__main__':
    import sys
    Path(sys.argv[1] if len(sys.argv)>1 else 'OneMoreTest13-demo.html').write_text(page(),encoding='utf-8')
