"""A small, local low-rank update of ten output rows for technical section selection.

The regular Ollama chat, probe selection, case state and hard stops are independent.
A second CPU reader of the same memory-mapped Gemma file provides the last hidden
vector. No original model weights are distributed or overwritten.
"""
import base64
import hashlib
import http.client
import json
import math
import os
from pathlib import Path
import secrets
import shutil
import socket
import struct
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parent
DIGEST='370c2879f17648d337b0ab4e208fdce348e24d1060064e93d7645daafd56d39c'
EDITION='dc35e8d9c6061baa6f0fa870975ab6932e2542b579b13ea0f199fa4bb7300c9c'
N=2560
W_OFFSET=2382999040
ROW_BYTES=2100
# Leading-space Gemma 4 vocabulary tokens taken from this exact GGUF edition.
LABELS=[
 ('silent','silence',25872),('click','click',4845),('noCrank','fuse',46176),
 ('control','signal',6953),('battery','battery',10055),('load','load',3711),
 ('section','positive',4414),('charge','alternator',118898),('paths','loss',3967),
 ('other','other',1032)]
KEYS=tuple(x[0] for x in LABELS)
PROMPT='Vehicle electrical question: {}\nMain topic:'
def prompt(text):
    return PROMPT.format(' '.join(text.split())[:300])


def row(data):
    """Unpack ten Q6_K blocks of 256 output weights. Format is pinned by file digest."""
    if len(data)!=ROW_BYTES:raise ValueError('Bad vocabulary row')
    out=[]
    for base in range(0,len(data),210):
        scale=struct.unpack_from('<e',data,base+208)[0]
        gains=struct.unpack_from('16b',data,base+192)
        for i in range(256):
            half,r=divmod(i,128)
            low=(data[base+half*64+r%64]>>(4*(r//64)))&15
            high=(data[base+128+half*32+r%32]>>(2*(r//32)))&3
            out.append((low+high*16-32)*gains[i//16]*scale)
    return out


def base_rows(filename):
    out=[]
    with open(filename,'rb') as f:
        for _,_,token in LABELS:
            f.seek(W_OFFSET+token*ROW_BYTES)
            out.append(row(f.read(ROW_BYTES)))
    return out


def check_model(path):
    if path.stat().st_size!=5493439296:raise ValueError('Different model size')
    sha=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(2**21),b''):sha.update(chunk)
    if sha.hexdigest()!=DIGEST:raise ValueError('Different model weights')
    return path


def location():
    from runtime import TARGET
    binary=shutil.which('ollama')
    paths=[TARGET/'lib/ollama/llama-server']
    if binary:paths.append(Path(binary).resolve().parent.parent/'lib/ollama/llama-server')
    paths.extend(Path(p)/'llama-server' for p in ['/usr/local/lib/ollama','/usr/lib/ollama'])
    exe=next((x for x in paths if x.is_file() and os.access(x,os.X_OK)),None)
    if not exe:raise FileNotFoundError('Local llama-server missing')
    home=Path.home()
    locations=[home/'.ollama/models',Path('/usr/share/ollama/.ollama/models'),Path('/var/lib/ollama/.ollama/models')]
    if os.environ.get('OLLAMA_MODELS'):locations.insert(0,Path(os.environ['OLLAMA_MODELS']))
    for loc in locations:
        name=loc/'blobs'/('sha256-'+DIGEST)
        try:
            if name.is_file():return exe,check_model(name)
        except PermissionError:pass
    raise FileNotFoundError('Pinned Gemma 4 E4B GGUF missing')


def dot(a,b):
    if len(a)!=len(b):raise ValueError('Bad guide dimensions')
    return sum(x*y for x,y in zip(a,b))


def unpack(s,rows,cols):
    raw=base64.b64decode(s,validate=True)
    values=struct.unpack('<'+str(rows*cols)+'f',raw)
    return [values[i*cols:(i+1)*cols] for i in range(rows)]


class Head:
    def __init__(self,path,weights=None):
        d=json.loads((weights or ROOT/'guide-adapter.json').read_text('utf-8'))
        if (d['sha256']!=DIGEST or d['prompt']!=PROMPT or tuple(d['keys'])!=KEYS
                or not 1<=d['rank']<len(KEYS)):raise ValueError('Incompatible guide')
        self.rows=base_rows(path)
        self.a=unpack(d['a'],d['rank'],N)
        self.b=unpack(d['b'],len(KEYS),d['rank'])
        self.margin=d['margin']
    def scores(self,h):
        # Matmul on the selected rows of the tied LM projection only.
        if len(h)!=N or not all(math.isfinite(x) for x in h):raise ValueError('Bad hidden state')
        reduced=[dot(a,h) for a in self.a]
        return [30.0*math.tanh((dot(w,h)+dot(b,reduced))/30.0) for w,b in zip(self.rows,self.b)]
    def choose(self,h):
        logits=self.scores(h)
        a,b=sorted(range(len(KEYS)),key=logits.__getitem__,reverse=True)[:2]
        if KEYS[a]=='other' or logits[a]-logits[b]<self.margin:return ''
        return KEYS[a]


class Reader:
    def __init__(self,exe,model,training=False):
        self.training=training
        self.exe,self.model=Path(exe),Path(model)
        self.proc=None
        self.key=secrets.token_urlsafe(27)
    def __enter__(self):
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            self.port=sock.getsockname()[1]
        opts=['--host','127.0.0.1','--port',str(self.port),'-m',str(self.model),
              '--threads',str(min(os.cpu_count() or 2,6)),'--threads-batch',str(min(os.cpu_count() or 2,8)),
              '-ngl','0','--ctx-size','1536','--parallel','1','-b','512','-ub','512',
              '--no-warmup','--no-webui','--no-slots','--embedding','--pooling','last','--embd-normalize','-1']
        # Keep the second reader's pages file-backed so the OS can release them
        # under memory pressure when Ollama loads its own copy for generation.
        if not self.training:opts.extend(['--no-repack','--load-mode','mmap'])
        env={k:v for k,v in os.environ.items() if not k.startswith('LLAMA_ARG_')}
        env['LLAMA_API_KEY']=self.key
        env['LD_LIBRARY_PATH']=os.pathsep.join(filter(None,(str(self.exe.parent),env.get('LD_LIBRARY_PATH'))))
        self.proc=subprocess.Popen([str(self.exe),*opts],env=env,stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL,start_new_session=True)
        try:
            end=time.monotonic()+80
            while time.monotonic()<end:
                if self.proc.poll() is not None:raise RuntimeError('Reader unavailable')
                try:
                    if self.request('/health',timeout=1).get('status')=='ok':return self
                except (OSError,ValueError,http.client.HTTPException):pass
                time.sleep(.16)
            raise TimeoutError('Reader unavailable')
        except BaseException:
            self.__exit__(None,None,None)
            raise
    def __exit__(self,*_):
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:self.proc.wait(timeout=4)
            except subprocess.TimeoutExpired:self.proc.kill();self.proc.wait(timeout=5)
    def request(self,path,payload=None,timeout=8):
        if self.proc.poll() is not None:raise RuntimeError('Reader stopped')
        con=http.client.HTTPConnection('127.0.0.1',self.port,timeout=timeout)
        try:
            con.request('GET' if payload is None else 'POST',path,None if payload is None else json.dumps(payload).encode(),
                        {'Content-Type':'application/json','Authorization':'Bearer '+self.key})
            r=con.getresponse()
            if r.status!=200:raise ValueError('Reader not ready')
            return json.loads(r.read(300000))
        finally:con.close()
    def hidden(self,text,timeout=8):
        data=self.request('/embedding',{'content':prompt(text),'embd_normalize':-1},timeout)
        vec=data[0]['embedding']
        if vec and isinstance(vec[0],list):vec=vec[-1]
        if len(vec)!=N or not 10<sum(v*v for v in vec)**.5<1200:raise ValueError('Incompatible embedding')
        return vec
