"""Verify the service, the first case and optionally a real connector response."""
import argparse
import json
import time
import urllib.request
from urllib.parse import urlsplit


def check(base, live=False):
    parsed=urlsplit(base)
    if not ((parsed.scheme=='http' and parsed.hostname=='127.0.0.1') or
            (parsed.scheme=='https' and (parsed.hostname or '').endswith('.sprites.app'))):
        raise SystemExit('Expected localhost or a Fly Sprite URL.')
    def get(path,payload=None):
        data=None if payload is None else json.dumps(payload).encode()
        request=urllib.request.Request(base.rstrip('/')+path,data=data,headers={'Content-Type':'application/json'})
        with urllib.request.urlopen(request,timeout=22) as response:
            return response.read()
    for attempt in range(10):
        try:
            status=json.loads(get('/healthz'))
            if status.get('app')=='One More Test' and status.get('version')==13:
                break
        except (OSError,ValueError):
            pass
        time.sleep(1)
    else:
        raise SystemExit('Service unavailable or sign-in required.')
    if b'One More Test' not in get('/') or b'function render()' not in get('/work.js'):
        raise SystemExit('The UI is missing.')
    for path,marker in [('/app.js',b'function evidence('),('/forest.js',b'OMT_FOREST'),
                        ('/field.js',b'function infer('),('/v2.css',b'.tabs'),
                        ('/chat.js',b'const Chat'),('/starter.js',b'const Starting'),('/handbook.js',b'const TechShelf'),('/practice.js',b'const Practice'),('/coach.js',b'const Coach'),('/language.js',b'const Symptom'),
                        ('/evidence.js',b'const Evidence'),('/diagnose.js',b'const Diagnosis'),('/chat.css',b'#conversation'),
                        ('/teach.js',b'normalML'),('/bench.svg',b'<svg'),('/crank.svg',b'<svg'),('/ignition.js',b'const StarterBoard')]:
        if marker not in get(path): raise SystemExit('Missing asset '+path)
    book=json.loads(get('/api/status'))
    print('Fieldbook:',json.dumps(book),flush=True)
    for case in range(6):
        tests=[]
        while len(tests)<=6:
            state=json.loads(get('/api/trace',{'case':case,'tests':tests}))
            if not state['next']:
                d=json.loads(get('/api/trace',{'case':case,'tests':tests,'verify':True}))
                if not d['verified'] or d['after'][0]!=['PN',1405]:
                    raise SystemExit('Control reading did not match.')
                break
            tests.append(state['next'])
        else:
            raise SystemExit('Plan failed to converge.')
    print('One More Test v13, chat scripts, circuit model, UI assets and all 6 cases OK.',flush=True)
    if live and (book.get('source')!='live' or not book.get('revision')):
        raise SystemExit('No verified connector read. Keep private. Check connector permissions, name and repository.')


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--live',action='store_true')
    args.add_argument('--url',default='http://127.0.0.1:8080')
    options=args.parse_args()
    check(options.url,options.live)
