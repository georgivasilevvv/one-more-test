"""One fixed GitHub read via the Fly Sprites 2 connector. No user-provided URLs."""
import base64, json, os, re, subprocess, threading, time, urllib.request, urllib.parse, urllib.error
from http.client import HTTPException
from pathlib import Path
from agent import validate

ROOT=Path(__file__).resolve().parent
SAMPLE=validate(json.loads((ROOT/'fieldbook'/'repairs.json').read_text()))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a): return None

def fetch_book(repo):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9][A-Za-z0-9._-]{0,99}',repo):
        raise ValueError('invalid repository')
    connector=os.environ.get('OMT_CONNECTOR','omt-fieldbook')
    if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_.-]{0,62}',connector):
        raise ValueError('invalid connector name')
    found=json.loads(subprocess.run(['sprite-env','connectors','find',connector],timeout=5,
                     stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout)
    if found.get('match')!='connected': raise RuntimeError('connector not connected')
    gateway=found['connector']['gateway_base_url'].rstrip('/')
    base=urllib.parse.urlsplit(gateway)
    if base.scheme not in ('http','https') or not base.hostname or base.query or base.fragment or base.username:
        raise ValueError('invalid gateway')
    url=gateway+'/repos/'+repo+'/contents/fieldbook/repairs.json'
    req=urllib.request.Request(url,headers={'Accept':'application/vnd.github+json','User-Agent':'OneMoreTest/1.0'})
    with urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect).open(req,timeout=5) as res:
        data=json.loads(res.read(32000))
    if data['encoding']!='base64' or not re.fullmatch('[a-f0-9]{40,64}',data['sha']):
        raise ValueError('response format')
    book=validate(json.loads(base64.b64decode(data['content'])))
    return book,data['sha'][:8]

class Fieldbook:
    def __init__(self):
        self.repo=os.environ.get('OMT_BOOK_REPO','')
        self.lock=threading.Lock()
        self.book=SAMPLE
        self.mode='sample'
        self.sha=''
        self.reason=''
        self.next=0
    def get(self):
        with self.lock:
            if self.repo and time.monotonic()>=self.next:
                try:
                    self.book,self.sha=fetch_book(self.repo)
                    self.mode='live'
                    self.reason=''
                    self.next=time.monotonic()+300
                except (OSError,ValueError,TypeError,KeyError,AttributeError,RuntimeError,subprocess.SubprocessError,RecursionError,HTTPException) as exc:
                    self.mode='cached' if self.sha else 'fallback'
                    if isinstance(exc,urllib.error.HTTPError):
                        self.reason='http_'+str(exc.code)
                    elif isinstance(exc,(RuntimeError,subprocess.SubprocessError,FileNotFoundError)):
                        self.reason='connector_discovery'
                    elif isinstance(exc,(OSError,HTTPException)):
                        self.reason='network'
                    else:
                        self.reason='format'
                    self.next=time.monotonic()+45
            status={'source':self.mode,'revision':self.sha,'jobs':sum(self.book['closed_jobs'].values())}
            if self.reason: status['reason']=self.reason
            return self.book,status
