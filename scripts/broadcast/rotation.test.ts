import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rotation } from './rotation';
import { aggregateRegion, appendHistory, closeRaces } from '../../src/lib/electionBroadcast';
import { validateResult } from './data';
import { SCREENS } from '../../src/lib/electionBroadcast';
import type { ElectionResult } from '../../src/lib/elections';
import type { ElectionMapSnapshot, ElectionMapArea } from '../../src/services/electionService';

const candidate = (number: string, votes: number, percentage: number) => ({ id: number, number, votes, percentage, name: number === '13' ? 'Lula' : 'Flávio', party: number === '13' ? 'PT' : 'PL', photoUrl: '', status: '', voteDestination: '', elected: false });
const result = (changes: Partial<ElectionResult> = {}): ElectionResult => ({ uf: 'BR', office: 1, round: 2, municipality: '', state: 'live', stale: false, finished: false, source: 'TSE', sourceUrl: '', sectionsCounted: 10, sectionsTotal: 100, percentageCounted: 10, validVotes: 100, blankVotes: 0, nullVotes: 0, candidates: [candidate('13', 60, 60), candidate('22', 40, 40)], ...changes });
const area = (changes: Partial<ElectionMapArea> = {}): ElectionMapArea => ({ ...result(), code: 'MT', name: 'Mato Grosso', uf: 'MT', available: true, updatedAt: '2026-10-25T21:00:00Z', ...changes });
const map = (areas = [area()], round = 2): ElectionMapSnapshot => ({ uf: 'BR', office: 1, round, scope: 'states', state: 'ready', completed: areas.length, total: 27, areas });
const advance = (r: Rotation, from: number, to: number, data = result()) => { for (let now = from; now <= to; now += 1000) r.tick(now, data); };

test('waits for second-round votes; first round never starts the rotation', () => {
  const r = new Rotation();
  assert.equal(r.tick(0, result({ round: 1 })), false);
  assert.equal(r.state.current, 'atualizacoes');
  assert.equal(r.tick(1000, result()), true);
  assert.equal(r.state.current, 'placar');
});
test('normal scenes last 30 seconds', () => {
  const r = new Rotation(); advance(r, 0, 29_000);
  assert.equal(r.state.current, 'placar');
  r.tick(30_000, result()); assert.equal(r.state.current, 'mapa');
});
test('rehearsal cycles through all ten scenes without fabricating election votes', () => {
  const r = new Rotation(); r.state.current = 'placar';
  const all = Object.keys(SCREENS) as (keyof typeof SCREENS)[];
  const seen = new Set<string>();
  for (let now = 0; now <= 300_000; now += 1000) { r.tick(now, undefined, all, true); seen.add(r.state.current); }
  assert.deepEqual([...seen], all);
  assert.equal(r.state.current, 'placar');
  r.tick(301_000, undefined); assert.equal(r.state.current, 'atualizacoes');
});
test('first runoff votes automatically leave standby and start normal rotation', () => {
  const r = new Rotation();
  const pending = result({ state: 'pending', candidates: [candidate('13', 0, 0), candidate('22', 0, 0)], sectionsCounted: 0, percentageCounted: 0 });
  advance(r, 0, 90_000, pending); assert.equal(r.state.current, 'atualizacoes');
  r.tick(91_000, result()); assert.equal(r.state.current, 'placar');
  advance(r, 92_000, 121_000); assert.equal(r.state.current, 'mapa');
});
test('initial files establish a silent baseline; fetchedAt and unchanged files do not interrupt', () => {
  const r = new Rotation(); r.ingest(map()); r.ingest(map());
  assert.deepEqual(r.state.pending, {});
  r.ingest(map([area({ stale: true, updatedAt: 'later' })]));
  assert.deepEqual(r.state.pending, {});
  r.ingest(map([area({ updatedAt: 'later' })], 1));
  assert.deepEqual(r.state.pending, {});
});
test('a new official update interrupts for 20 seconds then resumes remaining time', () => {
  const r = new Rotation(); r.ingest(map()); advance(r, 1_000_000, 1_005_000);
  r.ingest(map([area({ updatedAt: '2026-10-25T21:01:00Z', sectionsCounted: 11 })]));
  r.tick(1_006_000, result());
  assert.equal(r.state.current, 'atualizacoes'); assert.equal(r.state.resume?.remaining, 24_000);
  advance(r, 1_007_000, 1_025_000); assert.equal(r.state.current, 'atualizacoes');
  r.tick(1_026_000, result()); assert.equal(r.state.current, 'placar'); assert.equal(r.state.remaining, 24_000);
});
test('new events cannot reset an interruption or interrupt more than once a minute', () => {
  const r = new Rotation(); r.ingest(map()); r.tick(1_000_000, result());
  r.ingest(map([area({ updatedAt: '2026-10-25T21:01:00Z' })])); r.tick(1_001_000, result());
  r.ingest(map([area({ updatedAt: '2026-10-25T21:02:00Z' })]));
  advance(r, 1_002_000, 1_060_000); assert.notEqual(r.state.current, 'atualizacoes');
  r.tick(1_061_000, result()); assert.equal(r.state.current, 'atualizacoes');
});
test('pause preserves the timer; restart preserves state and establishes a new baseline', () => {
  const r = new Rotation(); advance(r, 0, 5000); const remaining = r.state.remaining;
  r.state.paused = true; advance(r, 6000, 20_000); assert.equal(r.state.remaining, remaining);
  const restarted = new Rotation(JSON.parse(JSON.stringify(r.state))); restarted.ingest(map());
  assert.deepEqual(restarted.state.pending, {}); assert.equal(restarted.state.remaining, remaining);
});
test('regional percentages are weighted by votes and candidates merge by ballot number', () => {
  const a = area({ uf: 'MT', candidates: [candidate('13', 60, 60), candidate('22', 40, 40)] });
  const b = area({ uf: 'MS', candidates: [{ ...candidate('13', 90, 10), id: 'other-state-id' }, candidate('22', 810, 90)] });
  const total = aggregateRegion(map([a, b]), ['MT', 'MS'])!;
  assert.equal(total.candidates.length, 2); assert.equal(total.candidates.find(c => c.number === '13')?.percentage, 15);
  assert.equal(aggregateRegion(map([a], 1), ['MT']), undefined);
});
test('close races exclude zero votes; history preserves corrections at the same completion', () => {
  assert.equal(closeRaces(map([area({ candidates: [candidate('13', 0, 0), candidate('22', 0, 0)] })])).length, 0);
  const first = appendHistory([], result()); assert.equal(appendHistory(first, result()).length, 1);
  assert.equal(appendHistory(first, result({ candidates: [candidate('13', 61, 61), candidate('22', 39, 39)] })).length, 2);
  assert.equal(appendHistory(first, result({ round: 1 })).length, 1);
});
test('API data must match round, office, UF and municipality and have finite counts', () => {
  const selection = { uf: 'BR', office: 1, municipality: '' };
  assert.throws(() => validateResult(result({ round: 1 }), selection));
  assert.throws(() => validateResult(result({ uf: 'MT' }), selection));
  assert.throws(() => validateResult(result({ municipality: '90670' }), selection));
  assert.throws(() => validateResult(result({ sectionsCounted: NaN }), selection));
  assert.equal(validateResult(result(), selection).round, 2);
});
