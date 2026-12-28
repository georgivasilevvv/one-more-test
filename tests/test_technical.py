from hashlib import sha256
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
import tempfile
import technical

class TechnicalReferences(TestCase):
    def setUp(self):
        cache=tempfile.TemporaryDirectory()
        self.addCleanup(cache.cleanup)
        self.folder=Path(cache.name)

    def test_opt_in_and_cache(self):
        data=b'%PDF-1.6 test'
        spec=('Tester',1,'https://example.net/example.pdf',sha256(data).hexdigest())
        with patch.object(technical,'BOOKS',{'test':spec}), patch.object(technical,'fetch',return_value=data) as get, patch.object(technical,'extract',return_value=['starter']):
            def load(mode):
                return technical.prepare(mode,folder=self.folder,say=lambda *a:None)
            self.assertEqual(load(False),{})
            get.assert_not_called()
            self.assertEqual(load(True),{'test':(data,['starter'])})
            self.assertEqual(load(False),load(True))
            get.assert_called_once()
            dest=next(self.folder.iterdir())
            dest.write_bytes(b'%PDF-other')
            self.assertEqual(load(False),{})
            self.assertEqual(load(True),{})
            self.assertEqual(dest.read_bytes(),b'%PDF-other')
            get.assert_called_once()

    def test_pin(self):
        for data,digest in ((b'not a PDF',sha256(b'not a PDF').hexdigest()),(b'%PDF-other','0'*64)):
            with self.assertRaises(ValueError):
                technical.verified(data,digest)
        self.assertEqual(sum(row[1] for row in technical.BOOKS.values()),81)

    def test_reference_routes_restrict_access(self):
        class Fake:
            def send(self,value,token):return value
            def do_GET(self):return None
        h=technical.handler(Fake,{'dn':(b'test',['A <tag> and "quoted" words'])})()
        h.path='/handbook.js'
        self.assertIn(b'TechShelf.attach(',h.do_GET())
        self.assertIn(b'\\u003ctag>',h.do_GET())
        h.path='/manuals/dn.pdf'
        self.assertEqual(h.do_GET(),b'test')
        for path in ['/manuals/bat.pdf','/manuals/../../technical.py','/manuals/other.pdf']:
            h.path=path
            self.assertIsNone(h.do_GET())

