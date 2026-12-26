"""Open a local demo without configuring any connector or uploading anything."""
import os
import threading
import webbrowser
os.environ.pop('OMT_BOOK_REPO',None)
from server import Handler, ThreadingHTTPServer

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as app:
        url='http://127.0.0.1:'+str(app.server_port)+'/'
        print('One More Test   '+url+'   ·   Ctrl+C за спиране',flush=True)
        threading.Timer(0.35,webbrowser.open,args=[url]).start()
        try:
            app.serve_forever()
        except KeyboardInterrupt:
            pass
