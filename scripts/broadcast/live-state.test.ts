import test from 'node:test';
import assert from 'node:assert/strict';
import type { ElectionResult } from '../../src/lib/elections';
import { recordElectionHistory, restoreElectionHistory, stabilizeElectionResult } from '../../src/lib/electionLiveState';

const result = (overrides: Partial<ElectionResult> = {}): ElectionResult => ({
  state: 'live', uf: 'BR', office: 1, round: 2, municipality: '', source: 'TSE', sourceUrl: '', stale: false, finished: false,
  updatedAt: '2026-10-25T20:00:00Z', sectionsTotal: 10000, sectionsCounted: 100, percentageCounted: 1, validVotes: 1000, blankVotes: 0, nullVotes: 0,
  candidates: [{ id: '13', number: '13', name: 'Lula', party: 'PT', percentage: 51.12, votes: 511, photoUrl: '', status: '', voteDestination: '', elected: false }, { id: '22', number: '22', name: 'Flávio', party: 'PL', percentage: 48.88, votes: 489, photoUrl: '', status: '', voteDestination: '', elected: false }], ...overrides,
});

test('temporary empty responses retain the last counted result and mark it stale', () => {
  const previous = result();
  for (const state of ['pending', 'unavailable'] as const) {
    const kept = stabilizeElectionResult(previous, result({ state, candidates: [], percentageCounted: 0 }));
    assert.equal(kept.candidates[0].votes, 511);
    assert.equal(kept.stale, true);
  }
  const fresh = result({ updatedAt: '2026-10-25T20:01:00Z', percentageCounted: 2 });
  assert.equal(stabilizeElectionResult({ ...previous, stale: true }, fresh), fresh);
});
test('older files do not overwrite newer results; corrections in newer files are accepted', () => {
  assert.equal(stabilizeElectionResult(result(), result({ updatedAt: '2026-10-25T19:00:00Z' })).stale, true);
  const correction = result({ updatedAt: '2026-10-25T20:01:00Z', sectionsCounted: 99 });
  assert.equal(stabilizeElectionResult(result(), correction), correction);
});
test('results never cross state, office, round or municipality scopes', () => {
  for (const scope of [{ uf: 'MT' }, { office: 3 }, { round: 1 }, { municipality: '90018' }]) {
    const incoming = result({ ...scope, state: 'pending', candidates: [] });
    assert.equal(stabilizeElectionResult(result(), incoming), incoming);
  }
});
test('first cached result is recorded immediately and sub-0.01 progress creates another point', () => {
  const first = recordElectionHistory([], result());
  assert.equal(first.length, 1);
  const next = recordElectionHistory(first, result({ percentageCounted: 1.001 }));
  assert.equal(next.length, 2);
  assert.equal(recordElectionHistory(next, result({ percentageCounted: 1.001 })), next);
  assert.equal(recordElectionHistory(next, result({ stale: true, percentageCounted: 2 })), next);
});
test('saved history survives reload and appends new results', () => {
  const first = recordElectionHistory([], result());
  const restored = restoreElectionHistory(JSON.stringify(first));
  assert.deepEqual(restored, first);
  assert.equal(recordElectionHistory(restored, result({ percentageCounted: 2 })).length, 2);
  assert.deepEqual(restoreElectionHistory('invalid'), []);
  assert.deepEqual(restoreElectionHistory('[{"completion":null,"candidates":[]}]'), []);
});
