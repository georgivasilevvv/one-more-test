"""Opt-in manufacturer references for the loopback edition. No training or remote queries."""
from hashlib import sha256
from pathlib import Path
import http.client
import json
import os
import re
import shutil
import subprocess
import tempfile
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

BOOKS = {
    'dn': ('DENSO', 64, 'https://assets.denso-am.eu/production/attachments/Starter-Alternator-Manual-English.pdf',
           'fb1fca26e8c4d4197a95de5db598f4fee3389ec706ef9a52d884104e7ae5fe53'),
    'fl': ('Fluke', 4, 'https://media.fluke.com/d2ea9167-56d8-4bc4-b4cb-b1060066c4e0_original%20file.pdf',
           '921c2af283691fb3c917090a35d61d885fc424a183b959cd30097c66b7ae3348'),
    'bat': ('GS Yuasa', 13, 'https://academy.gs-yuasa.eu/wp-content/uploads/2019/03/Battery-testing-warranty-handling.pdf',
            '8fa1fb3209b93008b9c8587dbeaa3d6f5b23eb488476ef23dced08822bfe5397'),
}
LIMIT = 40 * 1024 * 1024


def verified(data, digest):
    if not data.startswith(b'%PDF-') or len(data)>LIMIT or sha256(data).hexdigest()!=digest:
        raise ValueError('Unrecognized PDF edition. Using the built-in notes.')
    return data


def fetch(url, digest):
    with urlopen(Request(url, headers={'User-Agent':'OneMoreTest/13 (manual reader)'}), timeout=28) as response:
        if urlsplit(response.geturl()).scheme!='https':
            raise ValueError('Only HTTPS downloads are supported.')
        return verified(response.read(LIMIT+1),digest)


def extract(raw, count):
    if not shutil.which('pdftotext'):
        raise ValueError('Install poppler-utils on Ubuntu for full-text search.')
    cmd=['pdftotext','-raw','-enc','UTF-8','-','-']
    proc=subprocess.run(cmd,input=raw,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=25,check=True)
    pages=proc.stdout.decode('utf-8','replace').removesuffix('\f').split('\f')
    if len(pages)!=count:
        raise ValueError('Unexpected page count.')
    return [' '.join(re.sub(r'([A-Za-z])-\s*\n([a-z])',r'\1\2',page.replace('\x00',' ')).split()) for page in pages]


def prepare(download=False, folder=None, say=print):
    """Use only the three pinned editions. Nothing is read from private upload directories."""
    cache=folder if folder is not None else Path.home()/'.cache'/'one-more-test'/'manuals'
    books={}
    for key,(title,count,url,digest) in BOOKS.items():
        dest=cache/(key+'-'+digest[:12]+'.pdf')
        try:
            if dest.is_file():
                with dest.open('rb') as f:
                    data=verified(f.read(LIMIT+1),digest)
            elif download:
                say('Downloading',title,'…')
                data=fetch(url,digest)
                cache.mkdir(parents=True,exist_ok=True)
                name=None
                try:
                    with tempfile.NamedTemporaryFile(dir=cache,delete=False) as tmp:
                        name=tmp.name
                        tmp.write(data)
                    os.link(name,dest)
                finally:
                    if name: Path(name).unlink(missing_ok=True)
            else:continue
            pages=extract(data,count)
            books[key]=(data,pages)
            say(title,'·',len(pages),'pages ready')
        except (http.client.HTTPException, OSError, ValueError, subprocess.SubprocessError) as err:
            say(title,'· built-in notes only ·',str(err) if isinstance(err,ValueError) else type(err).__name__)
    if download and len(books)!=len(BOOKS):
        say('You can retry with --manuals. Links and short guides remain available.')
    return books


def handler(base,books):
    if not books:return base
    script=(Path(__file__).parent/'static/handbook.js').read_bytes()
    text=json.dumps({key:pages for key,(_,pages) in books.items()},ensure_ascii=True).replace('<',r'\u003c')
    script+=b'\nTechShelf.attach('+text.encode('ascii')+b');\n'
    assets={'/manuals/'+key+'.pdf':raw for key,(raw,_) in books.items()}
    class LocalReferences(base):
        def do_GET(self):
            path=urlsplit(self.path).path
            if path=='/handbook.js':return self.send(script,'text/javascript; charset=utf-8')
            if path in assets:return self.send(assets[path],'application/pdf')
            return super().do_GET()
        do_HEAD=do_GET
    return LocalReferences
