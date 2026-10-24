import { ROTATION, SCREENS, hasVotes, runoffMap, type Screen } from '../../src/lib/electionBroadcast';
import type { ElectionMapArea, ElectionMapSnapshot } from '../../src/services/electionService';
import type { ElectionResult } from '../../src/lib/elections';

export interface RotationState {
  current: Screen; remaining: number; resume?: { current: Screen; remaining: number };
  lastInterrupt: number; paused: boolean; signatures: Record<string, string>;
  pending: Record<string, ElectionMapArea>; updates: ElectionMapArea[];
  cursors: Record<string, number>;
}
export function initialRotation(): RotationState {
  return { current: 'atualizacoes', remaining: 30_000, lastInterrupt: 0, paused: false, signatures: {}, pending: {}, updates: [], cursors: {} };
}
export class Rotation {
  state: RotationState;
  private previousTime: number | undefined;
  private baseline = false;
  constructor(saved?: RotationState) { this.state = { ...initialRotation(), ...saved }; }
  ingest(map?: ElectionMapSnapshot) {
    const valid = runoffMap(map);
    if (!valid) return;
    const fresh = valid.areas.filter(a => a.available && !a.stale && a.updatedAt && a.candidates.some(c => c.votes > 0));
    for (const area of fresh) {
      const signature = JSON.stringify([area.updatedAt, area.sectionsCounted, area.sectionsTotal, area.state, area.candidates.map(c => [c.number, c.votes, c.percentage, c.elected])]);
      if (this.baseline && this.state.signatures[area.code] !== signature) this.state.pending[area.code] = area;
      this.state.signatures[area.code] = signature;
    }
    this.baseline = true;
  }
  selectIndex(key: string, length: number) {
    const value = this.state.cursors[key] || 0;
    this.state.cursors[key] = value + 1;
    return length ? value % length : 0;
  }
  tick(now: number, national: ElectionResult | undefined, eligible: Screen[] = ROTATION, rehearsal = false) {
    const state = this.state;
    const elapsed = this.previousTime === undefined ? 0 : Math.max(0, Math.min(5000, now - this.previousTime));
    this.previousTime = now;
    if (state.paused) return false;
    if (!hasVotes(national) && !rehearsal) {
      const changed = state.current !== 'atualizacoes';
      state.current = 'atualizacoes'; state.resume = undefined; state.remaining = 30_000; state.updates = [];
      return changed;
    }
    if (!rehearsal && state.current === 'atualizacoes' && !state.resume) {
      state.current = eligible[0] || 'placar'; state.remaining = 30_000;
      return true;
    }
    state.remaining -= elapsed;
    if (state.current === 'atualizacoes' && state.resume) {
      if (state.remaining > 0) return false;
      const resume = state.resume;
      state.current = resume.current; state.remaining = resume.remaining; state.resume = undefined;
      return true;
    }
    if (!rehearsal && Object.keys(state.pending).length && now - state.lastInterrupt >= 60_000) {
      const updates = Object.values(state.pending).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).slice(0, 6);
      state.updates = updates;
      // The batch shows the latest six areas; don't build an unbounded backlog.
      state.pending = {};
      state.resume = { current: state.current, remaining: Math.max(0, state.remaining) };
      state.current = 'atualizacoes'; state.remaining = 20_000; state.lastInterrupt = now;
      return true;
    }
    if (state.remaining > 0) return false;
    const sequence = rehearsal ? Object.keys(SCREENS) as Screen[] : ROTATION;
    const index = sequence.indexOf(state.current);
    for (let offset = 1; offset <= sequence.length; offset++) {
      const next = sequence[(index + offset) % sequence.length];
      if (eligible.includes(next)) { state.current = next; state.remaining = 30_000; return true; }
    }
    return false;
  }
}
