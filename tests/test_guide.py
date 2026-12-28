from pathlib import Path
import http.client
import json
import hashlib
import threading
import unittest
from unittest.mock import patch
import guide
import server
import intent


class AdapterTests(unittest.TestCase):
    def test_examples_are_distinct(self):
        seen=set()
        for split,n in [('train',172),('validation',33),('test',66)]:
            examples=(guide.ROOT/('guide-'+split+'.tsv')).read_text('utf-8').splitlines()
            self.assertEqual(len(examples),n)
            keys=[]
            for row in examples:
                k,text=row.split('\t')
                self.assertIn(k,guide.KEYS)
                keys.append(k)
                key=''.join(c for c in text.casefold() if c.isalnum())
                self.assertNotIn(key,seen)
                seen.add(key)
            self.assertEqual(set(keys),set(guide.KEYS))

    def test_adapter_and_test_totals(self):
        summary=json.loads((guide.ROOT/'guide-evaluation.json').read_text('utf-8'))
        weights=guide.ROOT/'guide-adapter.json'
        self.assertEqual(hashlib.sha256(weights.read_bytes()).hexdigest(),summary['adapter_sha256'])
        samples=summary['test_cases']
        self.assertEqual(sum(r['base']==r['expected'] for r in samples),summary['base_test']['correct'])
        self.assertEqual(sum(r['adapted']==r['expected'] for r in samples),summary['adapted_test']['correct'])
        self.assertEqual(sum(r['offered']==r['expected'] for r in samples),summary['correct_offers'])
        self.assertEqual(sum(bool(r['offered']) for r in samples),summary['offered'])
        self.assertEqual(summary['parameter_count'],summary['rank']*(guide.N+len(guide.KEYS)))
        with patch.object(guide,'base_rows',return_value=[[0]*guide.N for k in guide.KEYS]):
            m=guide.Head(None)
            self.assertEqual(m.choose([0]*guide.N),'')
            for bad in ([1],[float('nan')]*guide.N):
                with self.assertRaises(ValueError):m.scores(bad)
            with patch.object(m,'scores',return_value=[-10]*9+[20]):self.assertEqual(m.choose([]),'')
            with patch.object(m,'scores',return_value=[10]+[0]*9):self.assertEqual(m.choose([]),'silent')

    def test_signed_block_and_bad_row(self):
        with self.assertRaises(ValueError):guide.row(b'')
        block=bytearray(210);block[208:]=b'\x00\x3c';block[192:208]=bytes([1]*16)
        block[0]=0x57;block[128]=0x43
        r=guide.row(block*10)
        self.assertEqual(len(r),2560)
        self.assertEqual([r[0],r[32],r[64],r[96]],[23,-32,-27,-16])

    def test_reader_contract(self):
        for ranker in [None,lambda s:'control',lambda s:(_ for _ in ()).throw(TimeoutError())]:
            with server.ThreadingHTTPServer(('127.0.0.1',0),intent.local_handler(server.Handler,'test',ranker)) as service:
                threading.Thread(target=service.serve_forever,daemon=True).start()
                try:
                    host='127.0.0.1:'+str(service.server_port)
                    def post(value,origin='http://'+host):
                        c=http.client.HTTPConnection(host,timeout=4)
                        c.request('POST','/api/section',json.dumps({'query':value}),{'Content-Type':'application/json','Origin':origin})
                        r=c.getresponse();data=json.loads(r.read());c.close()
                        return r.status,data
                    if not ranker:self.assertEqual(post('test guide')[0],404)
                    else:
                        self.assertEqual(post('test guide','http://example.org')[0],403)
                        self.assertEqual(post('0'),(200,{'topic':''}))
                        self.assertEqual(post('x'*301)[0],400)
                        code,result=post('What does the wire do?')
                        if code==200:self.assertEqual(result,{'topic':'control'})
                        else:self.assertEqual((code,result),(503,{'error':'reader_unavailable'}))
                finally:service.shutdown()

