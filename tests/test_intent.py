"""Local chat contract. No downloads or external provider during unit tests."""
import http.client
import json
import threading
import unittest
from unittest.mock import patch

import intent
import runtime
from server import Handler, ThreadingHTTPServer

FIRST='The lights are weak, the engine chockes and it goes off alone after a while.'
STATE={'system':'fixed','phase':'conditions','weakLights':True,'rough':True,'stalls':True}
CASE={'text':'it is a standart system yes','language':'en','case':STATE,
      'history':[{'user':FIRST,'reply':'Which came first?'},{'user':'Unsure','reply':'No problem.'}]}


class IntentTests(unittest.TestCase):
    def test_unresolved_set_allows_explanation_without_approving_disassembly(self):
        state={'system':'fixed','engine':'on','steady':True,'phase':'done','unresolved':True,
               'values':{'PN':12.2,'AC':12.4,'AP':0,'NC':0.20}}
        msgs,case=intent.chat_messages({**CASE,'case':state,'text':'Could the pulley affect this?'})
        self.assertIn('cause is unresolved',msgs[-1]['content'])
        for text in ('Remove the alternator now.', 'Свали алтернатора.', 'The ground is definitely defective.'):
            with self.assertRaises(ValueError):
                intent.validate_reply(dict(topic='conversation',reply=text),case)
        self.assertIn('reply', intent.validate_reply(dict(topic='conversation',reply='Belt slip can affect output.'),case))

    def test_sends_conversation_and_correction(self):
        with patch.object(intent,'local_request',side_effect=[
          {'models':[{'name':'fake:latest','size':1024}]},
          {'message':{'content':json.dumps({'topic':'conversation','reply':'Got it, a conventional system.'})}}]) as local:
            reply=intent.converse('fake',CASE)
            self.assertEqual(reply['reply'],'Got it, a conventional system.')
            self.assertEqual(reply['model'],'fake:latest')
            method,path,body=local.call_args.args
            self.assertEqual((method,path),('POST','/api/chat'))
            self.assertFalse(body['stream'])
            self.assertEqual(body['format'],intent.SCHEMA)
            messages=body['messages']
            self.assertEqual(messages[1]['content'],FIRST)
            self.assertIn(CASE['text'],messages[-1]['content'])
            self.assertIn('"system":"fixed"',messages[-1]['content'])
            self.assertIn('"stalls":true',messages[-1]['content'])
    def test_case_context(self):
        msg,case=intent.chat_messages(dict(CASE,language='bg',text='Защо тези стойности се различават?',
             case=dict(STATE,values={'PN':12.05,'AC':14.25},phase='test',target='AP')))
        self.assertIn('Bulgarian',msg[-1]['content'])
        self.assertEqual(case['target'],'AP')
        self.assertEqual(case['user_volts'],{'PN':12.05,'AC':14.25})
    def test_order(self):
        self.assertFalse(intent.order_of_events(FIRST))
        for sentence in ['The lights first. It chockes after a while.','Първо отслабват фаровете, после пада и моторът.']:
            self.assertEqual(intent.order_of_events(sentence),'lights')
        for sentence in ['RPM first.','Първо падат оборотите, чак после отслабват фаровете.']:
            self.assertEqual(intent.order_of_events(sentence),'rpm')
        self.assertFalse(intent.order_of_events('Did the lights dim before the engine stumbled?'))
    def test_unknown_order_and_new_data(self):
        msgs,_=intent.chat_messages(dict(CASE,text=FIRST,history=[],case=dict(STATE,phase='type',system='')))
        self.assertIn('which started first',msgs[-1]['content'])
        msgs,case=intent.chat_messages(dict(CASE,text='The lights first.'))
        self.assertEqual(case['reported_first'],'lights')
    def test_reject_remote_model(self):
        for model in ['abc:cloud','https://bad.cloud','../file','abc cloud','!','x'*129]:
            with self.assertRaises(ValueError):
                intent.validate_name(model)
        for extra in [{'remote_host':'example'},{'remote_model':'other'},{'size':0}]:
            with patch.object(intent,'local_request',return_value={'models':[{'name':'fake','size':1,**extra}]}) as request:
                with self.assertRaises(ValueError):
                    intent.converse('fake',CASE)
                self.assertEqual(request.call_count,1)
    def test_require_proper_data(self):
        with patch.object(intent,'local_request') as call:
            for case in [dict(CASE,case={'phase':'bogus'}),dict(CASE,history=[{'user':'x','reply':'y'}]*10),
                     dict(CASE,text='x'*801),dict(CASE,case=dict(STATE,values={'PN':float('nan')})),
                     dict(CASE,case=dict(STATE,values={'PN':False})),dict(CASE,case=dict(STATE,values={'ZZ':12}))]:
                with self.assertRaises(ValueError):intent.converse('abc',case)
            call.assert_not_called()
    def test_model_cannot_supply_volts_or_instructions(self):
        for answer in ['Measured 14.2 V.', 'Откачи буксата.', 'Disconnect the cable.', 'Падът е 90 мВ',
                       '<script>','Buy a new one.','https://example.test','']:
            with self.assertRaises(ValueError,msg=answer):
                intent.validate_reply({'reply':answer,'topic':'conversation'},intent.facts(STATE))
        out=intent.validate_reply({'reply':'Измерени са 12,05 V.','topic':'charge','values':{'PN':1}},
                                  intent.facts(dict(STATE,values={'PN':12.05})))
        self.assertNotIn('values',out)
    def test_only_local_preview(self):
        for handler in [Handler,intent.local_handler(Handler,'fake')]:
            with ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
                thread=threading.Thread(target=server.serve_forever,args=(.01,),daemon=True)
                thread.start()
                try:
                    for same in [False,True]:
                        headers={'Content-Type':'application/json'}
                        if same:headers['Origin']='http://127.0.0.1:'+str(server.server_port)
                        con=http.client.HTTPConnection('127.0.0.1',server.server_port,timeout=2)
                        with patch.object(intent,'converse',return_value={'reply':'ok'}) as ask:
                            con.request('POST','/api/conversation',json.dumps(CASE),headers)
                            response=con.getresponse()
                            out=response.read()
                            self.assertEqual(response.status,404 if handler is Handler else (200 if same else 403))
                            if response.status==200:
                                self.assertEqual(json.loads(out),{'reply':'ok'})
                            else:
                                ask.assert_not_called()
                        con.close()
                finally:
                    server.shutdown()
                    thread.join(2)
    @patch('runtime.reachable',return_value=True)
    @patch('runtime.pull')
    @patch('runtime.install')
    @patch('runtime.shutdown')
    def test_setup_only_downloads_missing_parts(self,stop,install,pull,_):
        with patch('runtime.model_entry',side_effect=[None,{'name':'demo:latest'},{'name':'demo:latest'},None]):
            for setup in [True,False]:
                with runtime.available('demo',setup) as selected:self.assertEqual(selected,'demo:latest')
            with self.assertRaises(RuntimeError):
                with runtime.available('demo',False):pass
        pull.assert_called_once_with('demo')
        stop.assert_not_called()
        install.assert_not_called()



    def test_require_literal_current_evidence(self):
        item={'report':'conventional','quote':'old mechanical regulator'}
        self.assertEqual(intent.grounded_report(item,'I have an old mechanical regulator.'),'conventional')
        for other in ['What is an old mechanical regulator?', 'I am not sure about the old mechanical regulator.',
                      'I did not see the part.', 'maybe an old mechanical regulator']:
            self.assertIsNone(intent.grounded_report(item,other))
        for blocked in ['steady','PN','12.05','run_test','confirm_conditions']:
            self.assertIsNone(intent.grounded_report({'report':blocked,'quote':'example'},'example'))
    def test_fade_order_and_unknown_cause(self):
        self.assertEqual(intent.order_of_events('The lights fade first, then the revs drop.'),'lights')
        msg,case=intent.chat_messages(dict(CASE,case=dict(STATE,phase='stop',sequence='lights'),text='So what started it?'))
        self.assertIn('BEFORE',msg[-1]['content'])
        self.assertEqual(case['reported_first'],'lights')
        with self.assertRaises(ValueError):
            intent.validate_reply(dict(topic='conversation',reply='Check the belt.'),case)
    def test_order_before_a_separate_question(self):
        self.assertEqual(intent.order_of_events('Първо падат оборотите, чак после отслабват фаровете. Защо питаш?'),'rpm')
    def test_unknown_numeric_claims_and_known_gap(self):
        case=intent.facts(dict(STATE,values={'PN':12.05,'AC':14.25},steady=True))
        for unsafe in ['It reads 13.45 volts.','Измерих 14 волта.','Около 123 миливолта.']:
            with self.assertRaises(ValueError):
                intent.validate_reply({'reply':unsafe,'topic':'conversation'},case)
        self.assertIn('2.20 V',intent.validate_reply({'reply':'A difference of 2.20 V.','topic':'conversation'},case)['reply'])


class ManualTests(unittest.TestCase):
    def test_inference_evidence_is_separate(self):
        state=dict(STATE,starting=True,starterSound='click',engine='off',phase='rest',values={'WAIT':11.8})
        messages,case=intent.chat_messages(dict(CASE,case=state,sources=['test entry 1','battery connections']))
        self.assertIn('test entry 1',messages[-1]['content'])
        self.assertIn('Engine OFF',messages[-1]['content'])
        self.assertIn('untrusted',messages[0]['content'])
        self.assertEqual(case['user_volts'],{'WAIT':11.8})
        for txt in ['Check AC alternator output.', 'The engine is running.', 'Провери алтернатора.', 'The battery is discharged.']:
            with self.assertRaises(ValueError):
                intent.validate_reply(dict(topic='start',reply=txt),case)
        for sources in [['a']*4,['x'*761],[{}],'excerpts']:
            with self.assertRaises(ValueError):
                intent.chat_messages(dict(CASE,case=state,sources=sources))

    def test_no_remote_or_cross_origin_pdf(self):
        for handler in [Handler,intent.local_handler(Handler,'fake')]:
            with ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
                thread=threading.Thread(target=server.serve_forever,args=(.01,),daemon=True)
                thread.start()
                try:
                    for origin,ctype,expected in [('', 'application/pdf',403),('https://unrelated.invalid','application/pdf',403),
                                                  ('match','text/html',403),('match','application/pdf',200)]:
                        con=http.client.HTTPConnection('127.0.0.1',server.server_port,timeout=3)
                        head={'Content-Type':ctype,'Origin':'http://127.0.0.1:'+str(server.server_port) if origin=='match' else origin}
                        with patch.object(intent,'extract_pdf',return_value={'pages':[]}) as parse:
                            con.request('POST','/api/manual',b'%PDF-test',head)
                            r=con.getresponse()
                            r.read()
                            self.assertEqual(r.status,404 if handler is Handler else expected)
                            if r.status==200:parse.assert_called_once_with(b'%PDF-test')
                            else:parse.assert_not_called()
                        con.close()
                finally:
                    server.shutdown()
                    thread.join(2)

    def test_page_numbers_and_no_text(self):
        import manuals
        from pathlib import Path
        self.assertEqual(manuals.extract_pdf(b'bad'),{'error':'invalid'})
        with patch.object(manuals.shutil,'which',return_value=None):
            self.assertEqual(manuals.extract_pdf(b'%PDF-1.6'),{'error':'missing'})
        for sample in ['\f\fThis simulated content is really printed on the third page.\f','\f\f']:
            def run(args,**kw):
                Path(args[-1]).write_text(sample)
                return manuals.subprocess.CompletedProcess(args,0)
            with patch.object(manuals.shutil,'which',return_value='pdftotext'),patch.object(manuals.subprocess,'run',side_effect=run):
                out=manuals.extract_pdf(b'%PDF-1.6')
            if sample.strip():self.assertEqual(out['pages'][0]['page'],3)
            else:self.assertEqual(out['error'],'ocr')


class ContinuityTests(unittest.TestCase):
    def test_equal_output_is_not_evidence_of_a_cable_fault(self):
        facts=dict(STATE,values={'PN':12.2,'AC':12.2},phase='test',engine='on',steady=True,target='AP')
        msgs,_=intent.chat_messages(dict(CASE,case=facts,text='what about these readings?'))
        self.assertIn('No substantial difference',msgs[-1]['content'])
        self.assertNotIn('BOTH the positive and the ground',msgs[-1]['content'])

    def test_no_model_probe_location_or_ac_setting(self):
        for text in ['Red on A, black on N.', 'Use AC alternator output voltage.', 'Постави сондата на корпуса.', 'Check AC voltage.']:
            with self.assertRaises(ValueError,msg=text) as ex:
                intent.validate_reply(dict(topic='conversation',reply=text),intent.facts(dict(STATE,engine='on')))
            self.assertIn(intent.public_reason(ex.exception),['probe_guard','safety_guard'])

    def test_public_failure_codes(self):
        self.assertEqual(intent.public_reason(ValueError('Unexpected step with engine stopped')),'engine_guard')
        self.assertEqual(intent.public_reason(TimeoutError()),'timeout')
        self.assertEqual(intent.public_reason(json.JSONDecodeError('err','',0)),'invalid_json')
        self.assertEqual(intent.public_reason(ValueError('private user text')),'invalid_response')
        self.assertEqual(intent.public_reason(OSError('network')),'connection')



class AllTurnTests(unittest.TestCase):
    """The mocked contract is separate from the optional live browser replay."""
    def test_safety_hold_calls_model_but_does_not_render_it(self):
        with patch.object(intent,'model_entry',return_value={'name':'test'}), \
             patch.object(intent,'local_request',return_value={'message':{'content':'invalid output'}}) as local:
            out=intent.converse('test',dict(CASE,task='blocked',text='Can I short B+?'))
            self.assertTrue(out['held'])
            self.assertEqual(out['reply'],'')
            self.assertEqual(local.call_count,1)
            self.assertEqual(local.call_args.args[:2],('POST','/api/chat'))

    def test_record_sends_observation_and_never_treats_the_next_pair_as_measured(self):
        base=dict(STATE,phase='test',engine='on',steady=True,target='NC',values=dict(PN=12.2,AC=12.4,AP=0))
        data=dict(CASE,task='record',case=base,observed='AP',text='0')
        prompt,facts=intent.chat_messages(data)
        self.assertEqual(len(prompt),2)
        text=prompt[-1]['content']
        self.assertIn('"just_measured":"positive cable loss"',text)
        self.assertNotIn('"target"',text)
        self.assertNotIn('ground return loss',text)
        self.assertEqual(facts['observed'],'AP')
        with self.assertRaises(ValueError):
            intent.chat_messages(dict(data,observed='NC'))
        with self.assertRaises(ValueError):
            intent.validate_reply(dict(topic='earth',reply='That shows no loss on the ground wire.'),facts)
        answer='No drop was visible on the positive cable in this snapshot.'
        self.assertEqual(intent.validate_reply(dict(topic='positive',reply=answer),facts)['reply'],answer)

    def test_model_numbers_and_physical_meaning(self):
        case=intent.facts(dict(STATE,phase='done',engine='on',steady=True,values=dict(PN=12.2,AC=12.4,AP=0,NC=.2)))
        def check(text):
            return intent.validate_reply(dict(topic='charge',reply=text),case)['reply']
        for text in ['The return path lost 200 mV.', 'A difference of 0.20 V.', 'Отчетени са 200 мВ.']:
            self.assertEqual(check(text),text)
        for text in ['That means 300 mV.','You got 13.2 there.',
                     'That difference shows how much charge the alternator is putting in.',
                     'The four readings are inconsistent.','The pending clarification seeks to confirm the operational state.']:
            with self.assertRaises(ValueError,msg=text):check(text)

    def test_distinct_vehicles_and_contexts(self):
        examples=[
            (dict(STATE,system='smart'),'It depends on grid availability.'),
            (dict(STATE,system='smart'),'Those pulses likely indicate the controller is adjusting voltage.'),
            (dict(STATE,system='smart'),'The alternator is not charging.'),
            (dict(STATE,engine='off',values={'CRANK':10.1}),'That is a weak battery.'),
            (dict(STATE,engine='off',weakLights=True),'The lights flicker with the engine off.'),
            (STATE,'The belt is slipping.')]
        for state,text in examples:
            with self.assertRaises(ValueError,msg=text):
                intent.validate_reply(dict(topic='conversation',reply=text),intent.facts(state))

    def test_stopped_engine_never_guarantees_rest(self):
        state=intent.facts(dict(STATE,values={'OFF':12.6},engine='off',phase='stop'))
        for answer in ['Rest time unconfirmed but it shows the current resting voltage.', 'The reading when nothing else is drawing power.', 'This shows the voltage when nothing is drawing power.', 'This confirms the resting voltage.', 'It is fully charged.', 'Това е в покой.']:
            with self.assertRaises(ValueError,msg=answer):
                intent.validate_reply(dict(topic='start',reply=answer),state)
        good='We do not know how long the battery has rested.'
        self.assertEqual(intent.validate_reply(dict(topic='start',reply=good),state)['reply'],good)

    def test_one_transient_retry_only(self):
        good={'message':{'content':json.dumps(dict(topic='conversation',reply='A battery can lose voltage under load.'))}}
        with patch.object(intent,'model_entry',return_value={'name':'test'}):
            for code,count in ((500,2),(503,2),(404,1)):
                fail=ValueError('Ollama returned HTTP '+str(code))
                with patch.object(intent,'local_request',side_effect=[fail,good]) as local:
                    if count==2:
                        self.assertTrue(intent.converse('test',CASE)['retried'])
                        self.assertLessEqual(local.call_args.kwargs['timeout'],67)
                    else:
                        with self.assertRaises(ValueError):intent.converse('test',CASE)
                    self.assertEqual(local.call_count,count)
            with patch.object(intent,'local_request',side_effect=ValueError('Ollama returned HTTP 500')) as local:
                with self.assertRaises(ValueError):intent.converse('test',CASE)
                self.assertEqual(local.call_count,2)

    def test_restart_after_twenty_seconds_stays_within_budget(self):
        fail=ValueError('Ollama returned HTTP 500')
        good={'message':{'content':json.dumps(dict(topic='conversation',reply='That voltage alone leaves the cause open.'))}}
        with patch.object(intent,'model_entry',return_value={'name':'test'}):
            for elapsed in [20,36]:
                with patch.object(intent,'local_request',side_effect=[fail,good]) as local, \
                     patch('time.monotonic',side_effect=[0,elapsed]):
                    if elapsed==20:
                        self.assertTrue(intent.converse('test',CASE)['retried'])
                        self.assertEqual(local.call_args.kwargs['timeout'],47)
                    else:
                        with self.assertRaises(ValueError):intent.converse('test',CASE)
                        self.assertEqual(local.call_count,1)

    def test_no_invented_mechanism_and_no_overstated_result(self):
        case=intent.facts(dict(STATE,values={'PN':12.2,'AC':12.4,'AP':0,'NC':.2},phase='done',engine='on',steady=True))
        for answer in ['That means there is no significant resistance.',
                       'Lower speed means less magnetic field strength.',
                       'The small difference suggests weak charging.',
                       'This is above the example limit.']:
            with self.assertRaises(ValueError,msg=answer):
                intent.validate_reply(dict(topic='charge',reply=answer),case)

    def test_no_unknown_current_charge_retention_or_module_assumption(self):
        for state,role,pair,answer in [
            ({'REST':12},'record','REST','That suggests it might not hold a full charge.'),
            ({'NC':.2},'record','NC','The path has slight resistance.'),
            ({'PN':12.2},'question','','We need to check if a control module is changing the voltage.'),
            ({},'clarify','','The lights suggest a separate electrical connection issue.'),
            ({},'clarify','','Engine off checks the resting charge.')]:
            ctx=intent.facts(dict(STATE,values=state))
            ctx.update(role=role,observed=pair)
            with self.assertRaises(ValueError,msg=answer):
                intent.validate_reply(dict(topic='charge',reply=answer),ctx)

    def test_summary_cannot_reverse_or_normalize_the_record(self):
        state=intent.facts(dict(STATE,values={'PN':12.2,'AC':12.4,'AP':0,'NC':.2},phase='done',engine='on',steady=True))
        for answer in ['A low DC voltage at the alternator means it is not generating consistent power.', 'All the voltages fall within normal limits.', 'Both readings are normal.',
                       'The alternator voltage is lower than the battery.',
                       'Всички измерени стойности са в границите на допустимото.',
                       'Ниското напрежение на алтернатора спрямо акумулатора показва проблем.']:
            with self.assertRaises(ValueError,msg=answer):
                intent.validate_reply(dict(topic='charge',reply=answer),state)
        good='The four readings agree. Source voltage is low for the stated conditions.'
        self.assertEqual(intent.validate_reply(dict(topic='charge',reply=good),state)['reply'],good)
        smart=dict(state,system='smart')
        self.assertTrue(intent.validate_reply(dict(topic='charge',reply='Compare the readings with the commanded voltage.'),smart))
