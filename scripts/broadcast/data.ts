import { CAPITALS, REGIONS, hasVotes, normalizePlace, resultKey, type BroadcastSelection, type Screen } from '../../src/lib/electionBroadcast';
import type { ElectionResult } from '../../src/lib/elections';
import type { ElectionMapSnapshot, ElectionMunicipality } from '../../src/services/electionService';
import type { Rotation } from './rotation';

export function validateResult(data: ElectionResult, selection: BroadcastSelection) {
  if (!data || data.round !== 2 || data.office !== selection.office || data.uf !== selection.uf || data.municipality !== selection.municipality || !Array.isArray(data.candidates)) throw new Error('Resposta eleitoral incompatível com a seleção do segundo turno');
  if (![data.sectionsCounted, data.sectionsTotal, data.percentageCounted, ...data.candidates.flatMap(c => [c.votes, c.percentage])].every(n => Number.isFinite(n) && n >= 0)) throw new Error('Valores eleitorais inválidos');
  return data;
}
export class ElectionData {
  national?: ElectionResult;
  map?: ElectionMapSnapshot;
  governors?: ElectionMapSnapshot;
  results: Record<string, ElectionResult> = {};
  private due = new Map<string, number>();
  private failures = new Map<string, number>();
  private errors = new Set<string>();
  private towns = new Map<string, ElectionMunicipality[]>();
  selections: Partial<Record<Screen, BroadcastSelection>> = {};
  collectedAt?: string;
  constructor(private api: string) {}
  get error() { return this.errors.size ? 'Algumas consultas oficiais estão indisponíveis. Mantendo os últimos dados válidos.' : undefined; }
  private async json(path: string, params: Record<string, string | number>) {
    const query = new URLSearchParams(Object.entries({ round: 2, ...params }).map(([k, v]) => [k, String(v)]));
    const response = await fetch(`${this.api}/elections/${path}?${query}`, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Consulta TSE indisponível (${response.status})`);
    return response.json();
  }
  private async poll(key: string, interval: number, request: () => Promise<void>, stale: () => void) {
    if ((this.due.get(key) || 0) > Date.now()) return;
    this.due.set(key, Date.now() + interval);
    try { await request(); this.errors.delete(key); this.failures.delete(key); this.collectedAt = new Date().toISOString(); }
    catch { this.errors.add(key); stale(); const failures = (this.failures.get(key) || 0) + 1; this.failures.set(key, failures); this.due.set(key, Date.now() + Math.min(120_000, interval * 2 ** (failures - 1))); }
  }
  async result(selection: BroadcastSelection) {
    const key = resultKey(selection);
    await this.poll(key, 30_000, async () => {
      this.results[key] = validateResult(await this.json('results', selection as unknown as Record<string, string>), selection);
    }, () => { if (this.results[key]) this.results[key] = { ...this.results[key], stale: true }; });
    return this.results[key];
  }
  async refresh() {
    await Promise.all([
      this.result({ uf: 'BR', office: 1, municipality: '' }).then(data => { this.national = data; }),
      ...[1, 3].map(office => this.poll(`map:${office}`, 60_000, async () => {
        const data: ElectionMapSnapshot = await this.json('map', { uf: 'BR', office });
        if (data.round !== 2 || data.office !== office || data.uf !== 'BR' || !Array.isArray(data.areas) || data.areas.some(a => !Array.isArray(a.candidates))) throw new Error('Mapa de turno/cargo incompatível');
        if (office === 1) this.map = data; else this.governors = data;
      }, () => {
        if (office === 1 && this.map) this.map = { ...this.map, areas: this.map.areas.map(a => ({ ...a, stale: true })) };
        if (office === 3 && this.governors) this.governors = { ...this.governors, areas: this.governors.areas.map(a => ({ ...a, stale: true })) };
      })),
    ]);
  }
  private async municipality(uf: string, name: string): Promise<BroadcastSelection | undefined> {
    if (!this.towns.has(uf)) {
      const response = await this.json('municipalities', { uf, office: 1 });
      if (!Array.isArray(response.data) || !response.data.length) return;
      this.towns.set(uf, response.data);
    }
    const town = this.towns.get(uf)?.find(t => normalizePlace(t.name) === normalizePlace(name));
    if (town && /^\d{5}$/.test(town.code)) return { uf, office: 1, municipality: town.code, municipalityName: town.name };
  }
  async select(screen: Screen, rotation: Rotation, allowPending = false) {
    let selection: BroadcastSelection = { uf: 'BR', office: 1, municipality: '' };
    if (screen === 'estados') {
      const areas = (this.map?.areas || []).filter(a => a.available && (allowPending || a.candidates.some(c => c.votes > 0))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      if (!areas.length) return false;
      selection.uf = areas[rotation.selectIndex(screen, areas.length)].uf;
    } else if (screen === 'capitais') {
      const [uf, name] = CAPITALS[rotation.selectIndex(screen, CAPITALS.length)];
      const town = await this.municipality(uf, name);
      if (!town) return false;
      selection = town;
    } else if (screen === 'mato-grosso') {
      const places = ['', 'Cuiabá', 'Várzea Grande', 'Rondonópolis', 'Sinop'];
      const name = places[rotation.selectIndex(screen, places.length)];
      if (name) { const town = await this.municipality('MT', name); if (!town) return false; selection = town; }
      else selection.uf = 'MT';
    } else if (screen === 'regioes') selection.region = REGIONS[rotation.selectIndex(screen, REGIONS.length)].name;
    else if (screen === 'governadores') {
      const areas = (this.governors?.areas || []).filter(a => a.available && a.candidates.length >= 2).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      if (!areas.length) return false;
      selection = { uf: areas[rotation.selectIndex(screen, areas.length)].uf, office: 3, municipality: '' };
    }
    if (['estados', 'capitais', 'mato-grosso', 'governadores'].includes(screen)) {
      const data = await this.result(selection);
      if (!data || (!allowPending && !hasVotes(data))) return false;
    }
    this.selections[screen] = selection;
    return true;
  }
}
