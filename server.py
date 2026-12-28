"""Run with python3 server.py. No API keys, dependencies, databases or cookies."""
import json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from agent import simulate
from memory import Fieldbook, ROOT
BOOK=Fieldbook()
STATIC={'/field.js':('field.js','text/javascript; charset=utf-8'),'/forest.js':('forest.js','text/javascript; charset=utf-8'),'/teach.js':('teach.js','text/javascript; charset=utf-8'),'/work.js':('work.js','text/javascript; charset=utf-8'),'/v2.css':('v2.css','text/css; charset=utf-8'),'/v2':('index.html','text/html; charset=utf-8'),'/':('index.html','text/html; charset=utf-8'),'/style.css':('style.css','text/css; charset=utf-8'),
        '/app.js':('app.js','text/javascript; charset=utf-8'),'/bench.svg':('bench.svg','image/svg+xml')}
STATIC['/crank.svg']=('crank.svg','image/svg+xml')
for asset in ['ignition.js','language.js','starter.js','evidence.js','diagnose.js','handbook.js','coach.js','practice.js','chat.js','chat.css']:
    STATIC['/'+asset]=(asset,'text/'+('css' if asset.endswith('css') else 'javascript')+'; charset=utf-8')
STATIC['/v13']=STATIC['/v12']=STATIC['/v11']=STATIC['/v10']=STATIC['/v9']=STATIC['/v8']=STATIC['/v7']=STATIC['/v6']=STATIC['/v5']=STATIC['/v4']=STATIC['/v3']=STATIC['/']
class Handler(BaseHTTPRequestHandler):
    server_version='OMT'
    sys_version=''
    def log_message(self,*args): pass
    def send(self,data,token='application/json; charset=utf-8',code=200):
        if not isinstance(data,bytes): data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type',token)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'")
        self.end_headers()
        if self.command!='HEAD': self.wfile.write(data)
    def do_GET(self):
        path=urlsplit(self.path).path
        if path in STATIC:
            fname,ctype=STATIC[path]
            return self.send((ROOT/'static'/fname).read_bytes(),ctype)
        if path=='/healthz':
            return self.send({'app':'One More Test','ok':True,'version':13})
        if path=='/api/status':
            return self.send(BOOK.get()[1])
        self.send({'error':'not found'},code=404)
    do_HEAD=do_GET
    def do_POST(self):
        if self.path!='/api/trace': return self.send({},code=404)
        if self.headers.get_content_type()!='application/json': return self.send({},code=415)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=1500: raise ValueError()
            payload=json.loads(self.rfile.read(n))
            book,source=BOOK.get()
            state=simulate(payload,book)
            state['book']=source
            return self.send(state)
        except (ValueError,TypeError,RecursionError):
            return self.send({'error':'Invalid bench request'},code=400)
if __name__=='__main__':
    port=int(os.environ.get('PORT','8080'))
    host=os.environ.get('HOST','127.0.0.1')
    print(f'One More Test  http://{host}:{port}',flush=True)
    ThreadingHTTPServer((host,port),Handler).serve_forever()
