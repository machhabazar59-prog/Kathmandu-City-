import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, resolveDecisionAnswers } from './missions';

test('mission catalog includes solo and co-op Kathmandu valley missions', () => {
  assert.ok(MISSIONS.some((m) => m.mode === 'solo'));
  assert.ok(MISSIONS.some((m) => m.mode === 'coop'));
});

test('resolveDecisionAnswers maps calibrated gemini-decision-1 outputs accurately', () => {
  const outcome = resolveDecisionAnswers({
    risk_escalation: {
      type: 'noul',
      noul: 0.82,
      confidence: 0.82,
    },
    story_branch: {
      type: 'choice',
      choice: 'turf_war',
      confidence: 0.76,
      probabilities: {
        bribe_accepted: 0.1,
        turf_war: 0.76,
        secret_alliance: 0.08,
        clean_escape: 0.06,
      },
    },
    syndicate_respect: {
      type: 'score',
      score: 2.4,
      confidence: 0.7,
      probabilities: { '0': 0.05, '1': 0.1, '2': 0.25, '3': 0.6 },
      legend: {
        '0': 'Amateur Blunder',
        '1': 'Risky Improvisation',
        '2': 'Calculated Street Move',
        '3': 'Master Syndicate Play',
      },
    },
  });

  assert.equal(outcome.riskEscalation.triggered, true);
  assert.equal(outcome.spawnPoliceCount, 2);
  assert.equal(outcome.spawnGangAmbush, true);
  assert.equal(outcome.storyBranch.branch, 'turf_war');
  assert.equal(outcome.syndicateRespect.topLabel, 'Master Syndicate Play');
  assert.ok(outcome.payoutMultiplier > 1.5);
});

test('resolveDecisionAnswers rejects incomplete payload instead of faking fallback', () => {
  assert.throws(() => resolveDecisionAnswers({}), /Incomplete calibrated decision payload/);
});
