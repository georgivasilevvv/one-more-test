"""Read the text layer of a user-selected PDF locally. Never accept a path or a URL."""
from pathlib import Path
import shutil
import subprocess
import tempfile

LIMIT = 48 * 1024 * 1024
MAX_TEXT = 8 * 1024 * 1024
MAX_PAGES = 1500


def extract_pdf(raw):
    if not raw.startswith(b'%PDF-') or len(raw)>LIMIT:
        return {'error':'invalid'}
    binary=shutil.which('pdftotext')
    if not binary:return {'error':'missing'}
    with tempfile.TemporaryDirectory(prefix='omt-manual-') as name:
        output=Path(name)/'text.txt'
        # Restrict work and output. Fixed arguments only, no shell, scripts or links.
        runner=['/usr/bin/prlimit','--as=1073741824','--fsize='+str(MAX_TEXT+1),'--cpu=30','--'] if Path('/usr/bin/prlimit').is_file() else []
        try:
            op=subprocess.run([*runner,binary,'-enc','UTF-8','-layout','-l',str(MAX_PAGES+1),'-',str(output)],
                  input=raw,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,cwd=name,timeout=35)
        except subprocess.TimeoutExpired:return {'error':'limit'}
        if output.exists() and output.stat().st_size>=MAX_TEXT:return {'error':'limit'}
        if op.returncode!=0 or not output.exists():return {'error':'invalid'}
        source=output.read_text(encoding='utf-8',errors='replace').removesuffix('\f').split('\f')
    if len(source)>MAX_PAGES:return {'error':'limit'}
    pages=[]
    for page,text in enumerate(source,1):
        content=' '.join(text.split())
        if len(content)>5:pages.append({'page':page,'text':content})
    if sum(len(p['text']) for p in pages)<35:return {'error':'ocr'}
    return {'pages':pages, 'total':len(source)}
