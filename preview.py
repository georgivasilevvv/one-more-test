"""One More Test 13. Local-only review server."""
import argparse
from contextlib import nullcontext, ExitStack
from pathlib import Path
import http.client
import os
import technical
import signal
import subprocess
import threading
from urllib.parse import quote
import webbrowser
os.environ.pop('OMT_BOOK_REPO',None)
from server import Handler, ThreadingHTTPServer
from intent import DEFAULT_MODEL,local_handler,validate_name
from runtime import available,say


def lab_handler(base):
    """Expose the scripted cases only in an explicitly selected local test session."""
    root=Path(__file__).parent
    class TestRun(base):
        def do_GET(self):
            if self.path=='/':
                index=(root/'static/index.html').read_text(encoding='utf-8')
                index=index.replace('</head>','<script defer src="/replay.js"></script></head>')
                return self.send(index.encode(),'text/html; charset=utf-8')
            if self.path=='/replay.js':
                return self.send((root/'tests/replay.js').read_bytes(),'text/javascript; charset=utf-8')
            if self.path=='/cases.json':
                return self.send((root/'tests/live_cases.json').read_bytes())
            return super().do_GET()
    return TestRun


def main():
    parser=argparse.ArgumentParser(description='One More Test 13 · local diagnostic assistant')
    parser.add_argument('--setup',action='store_true',help='Install missing Ollama and pull the selected local model')
    parser.add_argument('--ollama',metavar='MODEL',help='Use another local model (default '+DEFAULT_MODEL+')')
    parser.add_argument('--offline',action='store_true',help='Use just the built-in guide and circuits')
    parser.add_argument('--tuned',action='store_true',help='Use the trained manual selector on the pinned local gemma4:e4b edition (optional CPU helper).')
    parser.add_argument('--manuals',action='store_true',help='Get the three manufacturer PDFs once (31 MB). Reuse verified copies on subsequent launches.')
    parser.add_argument('--no-browser',action='store_true',help='Only print the local URL')
    parser.add_argument('--live-test',action='store_true',help='Run the scripted local browser conversations with the selected model')
    args=parser.parse_args()
    if args.tuned and args.offline:parser.error('The tuned guide needs local Gemma. Remove --offline.')
    if args.live_test and args.offline:parser.error('The conversation test requires a local model.')
    if args.offline and (args.ollama or args.setup):parser.error('Use --offline alone')
    if hasattr(signal,'SIGTERM'):
        def stopping(*_):
            raise KeyboardInterrupt
        signal.signal(signal.SIGTERM,stopping)
    try:
        model=validate_name(args.ollama or DEFAULT_MODEL)
        books=technical.prepare(args.manuals,say=say)
        with ExitStack() as resources:
            selected=None if args.offline else resources.enter_context(available(model,args.setup))
            if selected:
                say('Ollama ·',selected,'· The first answer may take longer.')
            else:say('Built-in guide · offline.')
            ranker=None
            if args.tuned and selected:
                import guide
                try:
                    from intent import model_entry
                    if model_entry(selected).get('digest','').removeprefix('sha256:')!=guide.EDITION:
                        raise ValueError('Different model edition')
                    say('Starting the trained section selector on CPU…')
                    exe,weights=guide.location()
                    head=guide.Head(weights)
                    reader=resources.enter_context(guide.Reader(exe,weights))
                    ranker=lambda question:head.choose(reader.hidden(question))
                    say('Tuned guide ready · Gemma 4 E4B · rank',len(head.a))
                except (OSError,ValueError,RuntimeError,KeyError,subprocess.SubprocessError) as err:
                    say('Tuned guide unavailable ·',str(err)[:160],'. Using regular manual search.')
            handler=local_handler(Handler,selected,ranker) if selected else Handler
            handler=technical.handler(handler,books)
            if args.live_test:
                handler=lab_handler(handler)
                say('Test mode · Open the URL in one tab only. Eight conversations will run automatically.')
            with ThreadingHTTPServer(('127.0.0.1',0),handler) as app:
                url='http://127.0.0.1:'+str(app.server_port)+'/#en'
                if selected:url+='-ollama?model='+quote(selected,safe='')
                if ranker:url+='&guide=tuned'
                say('One More Test   '+url+'   ·   Ctrl+C to stop')
                if not args.no_browser:
                    t=threading.Timer(.25,webbrowser.open,args=[url])
                    t.daemon=True
                    t.start()
                app.serve_forever()
    except KeyboardInterrupt:
        say('Stopped.')
    except (RuntimeError,ValueError,OSError,subprocess.CalledProcessError,http.client.HTTPException) as err:
        say('Could not start.',err)
        say('Run with --offline for the built-in guide.')
        return 1
    return 0


if __name__=='__main__':
    raise SystemExit(main())
