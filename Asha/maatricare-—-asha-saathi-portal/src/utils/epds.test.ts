import test from 'node:test';
import assert from 'node:assert/strict';
import { EPDS_QUESTIONS, evaluateEpdsResponses } from './epds';

test('EPDS contains exactly 10 authorized questions with 4 options each', () => {
  assert.equal(EPDS_QUESTIONS.length, 10);
  for (const q of EPDS_QUESTIONS) {
    assert.equal(q.options.length, 4);
  }
  assert.equal(EPDS_QUESTIONS[9].isSafetyQuestion, true);
});

test('EPDS scoring handles forward-scored (Q1, Q2, Q4) and reverse-scored (Q3, Q5-Q10) items accurately', () => {
  // All best/lowest distress answers:
  // Q1(opt 0=0), Q2(opt 0=0), Q3(opt 3=0), Q4(opt 0=0), Q5(opt 3=0),
  // Q6(opt 3=0), Q7(opt 3=0), Q8(opt 3=0), Q9(opt 3=0), Q10(opt 3=0)
  const zeroIndices = [0, 0, 3, 0, 3, 3, 3, 3, 3, 3];
  const zeroResult = evaluateEpdsResponses(zeroIndices);
  assert.equal(zeroResult.totalScore, 0);
  assert.equal(zeroResult.safetyAlertTriggered, false);
  assert.equal(zeroResult.riskTier, 'low');

  // All highest distress answers:
  // Q1(opt 3=3), Q2(opt 3=3), Q3(opt 0=3), Q4(opt 3=3), Q5(opt 0=3),
  // Q6(opt 0=3), Q7(opt 0=3), Q8(opt 0=3), Q9(opt 0=3), Q10(opt 0=3)
  const maxIndices = [3, 3, 0, 3, 0, 0, 0, 0, 0, 0];
  const maxResult = evaluateEpdsResponses(maxIndices);
  assert.equal(maxResult.totalScore, 30);
  assert.equal(maxResult.q10Score, 3);
  assert.equal(maxResult.safetyAlertTriggered, true);
  assert.equal(maxResult.riskTier, 'safety_alert');
});

test('EPDS Question 10 non-zero response triggers immediate safety alert even if total score is low', () => {
  // Total score = 1 (only Q10 = Hardly ever -> option index 2 -> score 1)
  const lowWithQ10 = [0, 0, 3, 0, 3, 3, 3, 3, 3, 2];
  const res = evaluateEpdsResponses(lowWithQ10);
  assert.equal(res.totalScore, 1);
  assert.equal(res.q10Score, 1);
  assert.equal(res.safetyAlertTriggered, true);
  assert.equal(res.riskTier, 'safety_alert');
  assert.equal(res.recommendReferral, true);
});

test('EPDS elevated threshold (13+) triggers elevated tier without Q10', () => {
  // Q1=2 (opt 2), Q2=2 (opt 2), Q3=2 (opt 1), Q4=2 (opt 2), Q5=2 (opt 1), Q6=2 (opt 1), Q7=1 (opt 2), Q8..10=0
  const indices = [2, 2, 1, 2, 1, 1, 2, 3, 3, 3];
  const res = evaluateEpdsResponses(indices);
  assert.equal(res.totalScore, 13);
  assert.equal(res.safetyAlertTriggered, false);
  assert.equal(res.riskTier, 'elevated');
  assert.equal(res.recommendReferral, true);
});
