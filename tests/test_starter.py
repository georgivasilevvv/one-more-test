"""Regression checks for the no-crank transcript and model boundary."""
import unittest
import intent


class StartingTests(unittest.TestCase):
    def state(self,pair='REST'):
        return dict(engine='off',starting=True,starterSound='silent',phase='rest',
                    keyStatus='notFitted',dashStatus='bright',startSignal='untested',
                    values={pair:12.8})
    def test_keep_existing_answers(self):
        facts=intent.facts(self.state())
        self.assertEqual(facts['keyStatus'],'notFitted')
        self.assertEqual(facts['dashStatus'],'bright')
        self.assertEqual(facts['startSignal'],'untested')
        for k in ('keyStatus','dashStatus','startSignal'):
            with self.assertRaises(ValueError):intent.facts({**self.state(),k:'anything'})
    def test_reject_bad_charge_advice(self):
        for pair,phrase in [
            ('REST','That reading suggests a low resting voltage.'),
            ('REST',"It is not fully topped off."),
            ('WAIT','The battery is fully charged.'),
            ('OFF','That reading means the battery is at rest.'),
            ('REST','Bridge the starter terminals now.')]:
            with self.assertRaises(ValueError,msg=phrase):
                intent.validate_reply(dict(topic='start',reply=phrase),intent.facts(self.state(pair)))

    def test_case_prompt(self):
        msgs,state=intent.chat_messages({'text':'What does silence tell you?',
                              'case':self.state(),'language':'en','task':'question'})
        msg=str(msgs)
        self.assertIn('notFitted',msg)
        self.assertIn('well-charged',msg)
        self.assertEqual(state['user_volts'],{'REST':12.8})
