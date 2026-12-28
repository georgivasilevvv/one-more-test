"""Start or reuse a local Ollama. Only --setup may install anything."""
import hashlib
import http.client
import json
import os
from pathlib import Path
import platform
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from intent import local_request, model_entry, validate_name

VERSION='0.40.26'
ARCHIVE='ollama-linux-amd64.tar.zst'
URL=f'https://github.com/ollama/ollama/releases/download/v{VERSION}/{ARCHIVE}'
SIZE=1757318934
SHA='af4d3fd9162092b20626fcf1c28903d45fffe4b32a58a10343121467122a802d'
ROOT=Path.home()/'.local'/'share'/'one-more-test'
TARGET=ROOT/('ollama-'+VERSION)
BIN=TARGET/'bin'/'ollama'


def say(*args):
    print(*args,flush=True)


def digest(path):
    checksum=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):
            checksum.update(chunk)
    return checksum.hexdigest()


def install():
    if not sys.platform.startswith('linux') or platform.machine() not in ('x86_64','amd64'):
        raise RuntimeError('Automatic installation supports x86-64 Linux. Start a local Ollama server and try again.')
    missing=[tool for tool in ('curl','tar','zstd') if not shutil.which(tool)]
    if missing:
        raise RuntimeError('A tool is missing. On Ubuntu run sudo apt install '+' '.join(missing)+' and try again.')
    ROOT.mkdir(mode=0o700,parents=True,exist_ok=True)
    if TARGET.exists():
        raise RuntimeError('Existing folder has no executable. Check '+str(TARGET))
    archive=ROOT/('ollama-'+VERSION+'.tar.zst.part')
    if not archive.exists() or archive.stat().st_size<SIZE:
        say('Downloading Ollama',VERSION,'for Linux to',ROOT,'(1.76 GB).')
        subprocess.run(['curl','-q','-fL','--proto','=https','--proto-redir','=https',
                        '--retry','3','--connect-timeout','30','--progress-bar',
                        '-C','-','-o',str(archive),URL],check=True)
    say('Verifying the archive checksum…')
    if archive.stat().st_size!=SIZE or digest(archive)!=SHA:
        archive.unlink()
        raise RuntimeError('Archive verification failed. Installation stopped. Try again.')
    say('Extracting Ollama…')
    with tempfile.TemporaryDirectory(dir=ROOT) as folder:
        subprocess.run(['tar','--zstd','--no-same-owner','-xf',str(archive),'-C',folder],check=True)
        if not (Path(folder)/'bin'/'ollama').is_file():raise RuntimeError('Incomplete package.')
        Path(folder).rename(TARGET)
    archive.unlink()
    return str(BIN)


def reachable():
    try:
        return bool(local_request('GET','/api/version',timeout=2).get('version'))
    except (OSError,ValueError,AttributeError,http.client.HTTPException):
        return False


def pull(model):
    validate_name(model)
    say('Downloading', model,'through local Ollama. The first download may take a few minutes.')
    con=http.client.HTTPConnection('127.0.0.1',11434,timeout=600)
    try:
        con.request('POST','/api/pull',json.dumps({'model':model,'stream':True}),{'Content-Type':'application/json'})
        r=con.getresponse()
        if r.status!=200:raise RuntimeError('Model download failed. HTTP '+str(r.status))
        last=''
        while True:
            line=r.readline(65536)
            if not line:break
            data=json.loads(line)
            if data.get('error'):raise RuntimeError(str(data['error'])[:280])
            total=data.get('total') or 0
            status=data.get('status','')
            if status=='success':
                say('Model ready.')
                return
            if total and total>1_000_000:
                completed=data.get('completed',0) or 0
                percent=100*completed//total
                status=f'{model}  {percent}%  of {total/1e9:.2f} GB'
            if status!=last and status:
                say(status)
                last=status
        raise RuntimeError('Interrupted download. Try again with --setup.')
    finally:
        con.close()


def shutdown(proc):
    if proc.poll() is not None:return
    try:
        if os.name=='posix':os.killpg(proc.pid,signal.SIGTERM)
        else:proc.terminate()
        proc.wait(timeout=10)
    except ProcessLookupError:
        pass
    except subprocess.TimeoutExpired:
        if os.name=='posix':os.killpg(proc.pid,signal.SIGKILL)
        else:proc.kill()
        proc.wait()


@contextmanager
def available(model,setup):
    validate_name(model)
    proc=None
    try:
        if not reachable():
            binary=shutil.which('ollama') or (str(BIN) if BIN.is_file() else None)
            if not binary:
                if not setup:raise RuntimeError('Local Ollama unavailable. Run with --setup to install.')
                binary=install()
            say('Starting local Ollama on 127.0.0.1…')
            env=dict(os.environ,OLLAMA_HOST='127.0.0.1:11434',OLLAMA_NO_CLOUD='1',
                     OLLAMA_NUM_PARALLEL='1',OLLAMA_CONTEXT_LENGTH='4096')
            proc=subprocess.Popen([binary,'serve'],env=env,stdout=subprocess.DEVNULL,
                                  stderr=subprocess.DEVNULL,start_new_session=True)
            for _ in range(120):
                if reachable():break
                if proc.poll() is not None:raise RuntimeError('Ollama could not start. Try '+binary+' serve')
                time.sleep(.25)
            else:raise RuntimeError('No reply from Ollama on 127.0.0.1:11434.')
        else:
            say('Using the running local Ollama service.')
        entry=model_entry(model)
        if not entry and setup:
            pull(model)
            entry=model_entry(model)
        if not entry:raise RuntimeError('Model '+model+' is missing. Run again with --setup.')
        yield entry['name']
    finally:
        if proc is not None:shutdown(proc)

