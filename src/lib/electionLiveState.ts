import type { ElectionResult } from './elections';
import type { ElectionHistoryPoint } from '../components/ElectionBroadcastPanels';
import type { ElectionMapSnapshot } from '../services/electionService';

export function stabilizeElectionMap(previous: ElectionMapSnapshot | undefined, incoming: ElectionMapSnapshot): ElectionMapSnapshot {
  if (!previous || previous.uf !== incoming.uf || previous.office !== incoming.office || previous.round !== incoming.round || previous.scope !== incoming.scope) return incoming;
  const oldAreas = new Map(previous.areas.map(area => [`${area.uf}:${area.code}`, area]));
  const areas = incoming.areas.map(area => {
    const key = `${area.uf}:${area.code}`;
    const old = oldAreas.get(key);
    oldAreas.delete(key);
    if (!old?.candidates.some(candidate => candidate.votes > 0)) return area;
    const empty = !area.candidates.some(candidate => candidate.votes > 0);
    const older = Boolean(old.updatedAt && area.updatedAt && Date.parse(area.updatedAt) < Date.parse(old.updatedAt));
    return empty || older ? { ...old, stale: true } : area;
  });
  for (const old of oldAreas.values()) {
    if (old.candidates.some(candidate => candidate.votes > 0)) areas.push({ ...old, stale: true });
  }
  return { ...incoming, total: incoming.total || previous.total, areas };
}

export function stabilizeElectionResult(previous: ElectionResult | undefined, incoming: ElectionResult): ElectionResult {
  const sameScope = previous && previous.uf === incoming.uf && previous.office === incoming.office && previous.round === incoming.round && previous.municipality === incoming.municipality;
  if (!sameScope || !previous.candidates.some(candidate => candidate.votes > 0)) return incoming;
  const empty = incoming.state === 'pending' || incoming.state === 'unavailable' || !incoming.candidates.some(candidate => candidate.votes > 0);
  const older = Boolean(previous.updatedAt && incoming.updatedAt && Date.parse(incoming.updatedAt) < Date.parse(previous.updatedAt));
  return empty || older ? { ...previous, stale: true } : incoming;
}

export function recordElectionHistory(previous: ElectionHistoryPoint[], data?: ElectionResult): ElectionHistoryPoint[] {
  if (!data || data.stale || data.percentageCounted <= 0 || !data.candidates.some(candidate => candidate.votes > 0)) return previous;
  const point: ElectionHistoryPoint = {
    completion: data.percentageCounted,
    candidates: data.candidates.map(candidate => ({ id: candidate.id || candidate.number, number: candidate.number, name: candidate.name, party: candidate.party, percentage: candidate.percentage })),
  };
  const last = previous.at(-1);
  if (last && point.completion < last.completion) return previous;
  if (last && last.completion === point.completion && last.candidates.length === point.candidates.length && point.candidates.every(candidate => last.candidates.some(old => old.id === candidate.id && old.percentage === candidate.percentage))) return previous;
  return [...previous, point].slice(-1440);
}

export function restoreElectionHistory(value: string | null): ElectionHistoryPoint[] {
  try {
    const points = JSON.parse(value || '[]');
    if (!Array.isArray(points)) return [];
    return points.filter(point => Number.isFinite(point?.completion) && point.completion > 0 && point.completion <= 100 && Array.isArray(point.candidates) && point.candidates.length > 0 && point.candidates.every(candidate => typeof candidate.id === 'string' && typeof candidate.name === 'string' && typeof candidate.party === 'string' && typeof candidate.number === 'string' && Number.isFinite(candidate.percentage) && candidate.percentage >= 0 && candidate.percentage <= 100)).slice(-1440);
  } catch { return []; }
}
