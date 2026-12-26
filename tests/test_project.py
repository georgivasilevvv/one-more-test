import base64
import copy
import itertools
import json
import os
import unittest
from unittest.mock import patch

import agent
import memory


class BenchTests(unittest.TestCase):
    def test_signed_voltages_and_closed_loops(self):
        for state in agent.CASES:
            for a,b,c in itertools.permutations(agent.POINTS,3):
                self.assertEqual(agent.meter(state,a+b),-agent.meter(state,b+a))
                self.assertEqual(agent.meter(state,a+b)+agent.meter(state,b+c),agent.meter(state,a+c))

    def test_initial_observations_cannot_reveal_hidden_fault(self):
        a=agent.simulate({},memory.SAMPLE)
        self.assertEqual(a['log'],[('PN',1205)])
        for i in range(1,5):
            self.assertEqual(a,agent.simulate({'case':i},memory.SAMPLE))

    def test_all_scenarios_converge(self):
        for index,state in enumerate(agent.CASES):
            choices=[]
            while True:
                d=agent.simulate({'case':index,'tests':choices},memory.SAMPLE)
                self.assertIn(state,d['candidates'])
                if d['next'] is None:
                    break
                self.assertLess(len(choices),5)
                self.assertNotIn(d['next'],choices)
                choices.append(d['next'])
            self.assertEqual([state],d['candidates'])
            check=agent.simulate({'case':index,'tests':choices,'verify':True},memory.SAMPLE)
            self.assertTrue(check['verified'])
            self.assertEqual(check['after'],[('PN',1405),('AC',1425),('AP',10),('NC',10)])

    def test_default_trace_and_reversal(self):
        d=agent.simulate({'tests':['AP','JP']},memory.SAMPLE)
        self.assertEqual(d['log'],[('PN',1205),('AP',210),('JP',5)])
        self.assertEqual(d['candidates'],['lead'])
        self.assertEqual(d['elapsed'],31)
        e=agent.simulate({'tests':['PA','PJ']},memory.SAMPLE)
        self.assertEqual(e['candidates'],d['candidates'])
        self.assertEqual(e['log'][1][1],-210)

    def test_arbitrary_first_pair(self):
        for i,state in enumerate(agent.CASES):
            for a,b in itertools.permutations(agent.POINTS,2):
                result=agent.simulate({'case':i,'tests':[a+b]},memory.SAMPLE)
                self.assertIn(state,result['candidates'])
                self.assertNotIn(result['next'],[a+b,b+a])

    def test_change_in_fieldbook_changes_plan(self):
        b=copy.deepcopy(memory.SAMPLE)
        self.assertEqual(agent.simulate({},b)['next'],'AP')
        b['closed_jobs']['return']=200
        self.assertEqual(agent.simulate({},b)['next'],'NE')

    def test_inconsistent_measurements(self):
        self.assertTrue(agent.diagnosis([('PN',1205),('NP',1405)],memory.SAMPLE)['conflict'])

    def test_reject_bad_inputs(self):
        for payload in [None,False,[],{'case':False},{'case':6},{'case':-1},{'tests':'PN'},
                        {'tests':['AA']},{'tests':['XY']},{'tests':['PA']*25},{'tests':[3]},{'verify':True}]:
            with self.assertRaises(ValueError):
                agent.simulate(payload,memory.SAMPLE)


class FieldbookTests(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ,{'OMT_BOOK_REPO':'example/one-more-test','OMT_CONNECTOR':'omt-fieldbook'})
        self.env.start()
        self.addCleanup(self.env.stop)

    def test_sample_unconfigured(self):
        with patch.dict(os.environ,{'OMT_BOOK_REPO':''}):
            self.assertEqual(memory.Fieldbook().get()[1]['source'],'sample')

    @patch('memory.urllib.request.build_opener')
    @patch('memory.subprocess.run')
    def test_connector_read_and_cache(self,run,opener):
        run.return_value.stdout=json.dumps({'match':'connected','connector':{'gateway_base_url':'http://sprite.internal/example/'}}).encode()
        raw=json.loads((memory.ROOT/'fieldbook'/'repairs.json').read_text())
        raw['closed_jobs']['return']=200
        payload={'encoding':'base64','sha':'a'*40,'content':base64.b64encode(json.dumps(raw).encode()).decode()}
        opener.return_value.open.return_value.__enter__.return_value.read.return_value=json.dumps(payload).encode()
        b=memory.Fieldbook()
        book,status=b.get()
        self.assertEqual(run.call_args.args[0],['sprite-env','connectors','find','omt-fieldbook'])
        self.assertEqual(status['source'],'live')
        self.assertEqual(status['revision'],'aaaaaaaa')
        self.assertEqual(agent.simulate({},book)['next'],'NE')
        request=opener.return_value.open.call_args.args[0]
        self.assertEqual(request.full_url,'http://sprite.internal/example/repos/example/one-more-test/contents/fieldbook/repairs.json')
        self.assertIsNone(request.get_header('Authorization'))
        b.get()
        self.assertEqual(run.call_count,1)
        b.next=0
        run.side_effect=RuntimeError()
        self.assertEqual(b.get()[1]['source'],'cached')
        self.assertEqual(b.get()[0],book)

    @patch('memory.subprocess.run',side_effect=FileNotFoundError())
    def test_missing_connector(self,run):
        b=memory.Fieldbook()
        self.assertEqual(b.get()[1]['source'],'fallback')
        self.assertEqual(b.get()[0],memory.SAMPLE)

    def test_bad_repo_and_bad_input(self):
        with self.assertRaises(ValueError):memory.fetch_book('a/b/../other')
        data=json.loads((memory.ROOT/'fieldbook'/'repairs.json').read_text())
        for value in (0,-1,'abc',3.2,True,1000000000):
            data['closed_jobs']['lead']=value
            with self.assertRaises(ValueError):agent.validate(data)


if __name__=='__main__':
    unittest.main()
