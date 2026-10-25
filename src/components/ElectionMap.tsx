import { useEffect, useMemo, useRef, useState, WheelEvent } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { stabilizeElectionMap } from '../lib/electionLiveState';
import { municipalityMapKey } from '../lib/electionMapKeys';
import { ArrowLeft, LoaderCircle, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Flag as BrazilianStateFlag } from 'br-state-flags';
import ElectionSelectionMenu from './ElectionSelectionMenu';
import { ELECTION_STATES, ElectionCandidate, ElectionResult, electionCandidateColor } from '../lib/elections';
import { ElectionMapSnapshot, ElectionMunicipality, ExteriorPlace, fetchElectionMap, fetchExteriorPlaces } from '../services/electionService';

interface GeometryFeature { id: string; uf: string; name: string; d: string }
interface GeometryFile { width: number; height: number; features: GeometryFeature[]; stateBoundaries?: { id: string; uf: string; d: string }[] }
interface WorldFeature { id: string; name: string; code: string; geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] } }
interface WorldGeometryFile { features: WorldFeature[] }
type Bounds = { left: number; top: number; right: number; bottom: number };
type MunicipalityLabel = { id: string; uf: string; code: string; name: string; x: number; y: number; area: number };
type MapMode = 'margin' | 'counted' | 'candidate';

const SMALL_STATE_LABELS = new Set(['AL', 'SE', 'PB', 'RN', 'ES', 'RJ', 'PE', 'DF']);
const SMALL_STATE_CALLOUTS: Record<string, { x: number; y: number; anchorX: number; anchorY: number }> = {
  RN: { x: 1064, y: 232, anchorX: 934, anchorY: 252 },
  PB: { x: 1064, y: 267, anchorX: 936, anchorY: 278 },
  PE: { x: 1064, y: 302, anchorX: 934, anchorY: 306 },
  AL: { x: 1064, y: 337, anchorX: 930, anchorY: 337 },
  SE: { x: 1064, y: 372, anchorX: 916, anchorY: 365 },
  DF: { x: 1064, y: 500, anchorX: 630, anchorY: 510 },
  ES: { x: 1064, y: 610, anchorX: 822, anchorY: 610 },
  RJ: { x: 1064, y: 654, anchorX: 787, anchorY: 664 },
};
const MAP_MODES: { id: MapMode; label: string }[] = [
  { id: 'margin', label: 'Vantagem' }, { id: 'counted', label: 'Apurado' }, { id: 'candidate', label: 'Candidato' },
];
const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const emptyMap = '#242422';
const hasReportedVotes = (area?: Pick<ElectionMapSnapshot['areas'][number], 'candidates'>) =>
  Boolean(area?.candidates.some(candidate => candidate.votes > 0));
const mix = (base: string, color: string, amount: number) => {
  const t = Math.max(0, Math.min(1, amount));
  const channel = (index: number) => Math.round(parseInt(base.slice(index, index + 2), 16) * (1 - t) + parseInt(color.slice(index, index + 2), 16) * t).toString(16).padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
};

function stateMarkerCandidates(area: ElectionMapSnapshot['areas'][number] | undefined, office: number, round: number) {
  if (!area) return [] as ElectionCandidate[];
  if (office === 1 && round === 2) return area.candidates.slice().sort((a, b) => b.votes - a.votes).slice(0, 2);
  if (office === 1) return area.candidates.slice().sort((a, b) => b.votes - a.votes).slice(0, 1);
  if (office === 3 && round === 2) return area.candidates.slice().sort((a, b) => b.votes - a.votes).slice(0, 2);
  if (office === 3) return area.candidates.find(candidate => candidate.elected) ? [area.candidates.find(candidate => candidate.elected)!] : [];
  if (office === 5) return area.candidates.filter(candidate => candidate.elected).sort((a, b) => b.votes - a.votes).slice(0, 2);
  return [];
}

function useGeometry() {
  return useQuery({
    queryKey: ['election-map-geometry'],
    queryFn: async ({ signal }) => {
      const response = await fetch('/maps/brazil-municipalities.json', { signal });
      if (!response.ok) throw new Error('Não foi possível carregar a malha municipal do IBGE.');
      return response.json() as Promise<GeometryFile>;
    },
    staleTime: Infinity, retry: 1,
  });
}

function useWorldGeometry(enabled: boolean) {
  return useQuery({
    queryKey: ['election-world-geometry'],
    queryFn: async ({ signal }) => {
      const response = await fetch('/maps/world-countries.geojson', { signal });
      if (!response.ok) throw new Error('Não foi possível carregar o mapa-múndi.');
      return response.json() as Promise<WorldGeometryFile>;
    },
    enabled, staleTime: Infinity, retry: 1,
  });
}

function useExteriorPlaces(enabled: boolean) {
  return useQuery({ queryKey: ['election-exterior-places'], queryFn: ({ signal }) => fetchExteriorPlaces(signal), enabled, staleTime: Infinity, retry: 1 });
}

function worldPath(feature: WorldFeature) {
  const polygons = feature.geometry.type === 'Polygon'
    ? [feature.geometry.coordinates as number[][][]]
    : feature.geometry.coordinates as number[][][][];
  return polygons.flatMap(polygon => polygon.map(ring => ring.map(([longitude, latitude], index) =>
    `${index ? 'L' : 'M'}${(longitude + 180).toFixed(2)} ${(90 - latitude).toFixed(2)}`,
  ).join(' ') + ' Z')).join(' ');
}

function paddedViewBox(bounds: Bounds, paddingFactor = 0.12) {
  const width = Math.max(1, bounds.right - bounds.left);
  const height = Math.max(1, bounds.bottom - bounds.top);
  const padding = Math.max(width, height) * paddingFactor;
  return `${bounds.left - padding} ${bounds.top - padding} ${width + padding * 2} ${height + padding * 2}`;
}

function zoomBox(viewBox: string, factor: number, anchorX?: number, anchorY?: number) {
  const [x, y, width, height] = viewBox.split(/\s+/).map(Number);
  const nextWidth = width * factor;
  const nextHeight = height * factor;
  const centerX = anchorX ?? x + width / 2;
  const centerY = anchorY ?? y + height / 2;
  const ratioX = (centerX - x) / width;
  const ratioY = (centerY - y) / height;
  return `${centerX - nextWidth * ratioX} ${centerY - nextHeight * ratioY} ${nextWidth} ${nextHeight}`;
}

function boundedZoom(viewBox: string, baseline: string, factor: number, anchorX?: number, anchorY?: number) {
  const [currentX, currentY, currentWidth, currentHeight] = viewBox.split(/\s+/).map(Number);
  const [baselineX, baselineY, baselineWidth, baselineHeight] = baseline.split(/\s+/).map(Number);
  if (currentWidth * factor >= baselineWidth || currentHeight * factor >= baselineHeight) return baseline;
  const minimum = baselineWidth / 12;
  const next = zoomBox(viewBox, currentWidth * factor < minimum ? minimum / currentWidth : factor, anchorX, anchorY);
  if (factor <= 1) return next;
  const [nextX, nextY, nextWidth, nextHeight] = next.split(/\s+/).map(Number);
  const currentCenterX = currentX + currentWidth / 2;
  const currentCenterY = currentY + currentHeight / 2;
  const targetCenterX = baselineX + baselineWidth / 2;
  const targetCenterY = baselineY + baselineHeight / 2;
  const centering = Math.min(0.45, (factor - 1) * 2);
  const centerX = currentCenterX + (targetCenterX - currentCenterX) * centering;
  const centerY = currentCenterY + (targetCenterY - currentCenterY) * centering;
  return `${centerX - nextWidth / 2} ${centerY - nextHeight / 2} ${nextWidth} ${nextHeight}`;
}

export async function createElectionMapShareImage() {
  const source = document.querySelector<SVGSVGElement>('svg[aria-label^="Mapa do Brasil"], svg[aria-label^="Mapa dos municípios"]');
  if (!source) return null;
  const clone = source.cloneNode(true) as SVGSVGElement;
  const sourceNodes = [source, ...Array.from(source.querySelectorAll<SVGElement>('*'))];
  const cloneNodes = [clone, ...Array.from(clone.querySelectorAll<SVGElement>('*'))];
  const properties = ['fill', 'stroke', 'stroke-width', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'paint-order', 'opacity', 'vector-effect'];
  sourceNodes.forEach((node, index) => {
    const computed = window.getComputedStyle(node);
    const target = cloneNodes[index];
    properties.forEach(property => target.style.setProperty(property, computed.getPropertyValue(property)));
    target.removeAttribute('class');
  });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '1200');
  clone.setAttribute('height', '900');
  const svgBlob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(svgBlob);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 900;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = '#10100f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    return blob ? new File([blob], 'apuracao-eleicoes-2026.png', { type: 'image/png' }) : null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function ElectionMap({
  broadcast = false, uf, office, round, allowedStateUFs, selectedMunicipality, selectedMunicipalityId, selectedMunicipalityName, municipalityResult, result, towns, onSelectUF, onSelectMunicipality,
}: {
  broadcast?: boolean; uf: string; office: number; round: number; allowedStateUFs?: readonly string[]; selectedMunicipality: string; selectedMunicipalityId: string; selectedMunicipalityName?: string;
  municipalityResult?: ElectionResult; result?: ElectionMapSnapshot; towns: ElectionMunicipality[];
  onSelectUF: (uf: string) => void; onSelectMunicipality: (code: string, mapId?: string, name?: string) => void;
}) {
  const exterior = uf === 'EX';
  const geometry = useGeometry();
  const worldGeometry = useWorldGeometry(exterior);
  const exteriorPlaces = useExteriorPlaces(exterior);
  const [mode, setMode] = useState<MapMode>('margin');
  const [activeExteriorCountry, setActiveExteriorCountry] = useState('');
  const [candidateKey, setCandidateKey] = useState('');
  const [stateCenters, setStateCenters] = useState<Record<string, { x: number; y: number }>>({});
  const [municipalityLabels, setMunicipalityLabels] = useState<MunicipalityLabel[]>([]);
  const [canZoom, setCanZoom] = useState(false);
  const [baseViewBox, setBaseViewBox] = useState('0 0 1160 938');
  const [viewBox, setViewBox] = useState('0 0 1160 938');
  const viewBoxRef = useRef(viewBox);
  const initializedViewBox = useRef(false);
  const zoomAnimation = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const stateNames = new Map<string, string>(ELECTION_STATES);
  const hasStateFilter = uf === 'BR' && office === 3 && round === 2 && Boolean(allowedStateUFs?.length);
  const allowedStates = useMemo(() => new Set(allowedStateUFs || []), [allowedStateUFs]);
  const hideMunicipalLines = uf === 'BR' && !canZoom;
  const queryClient = useQueryClient();
  const nationalMunicipalityMaps = useQueries({ queries: ELECTION_STATES.filter(([code]) => code !== 'BR' && (!hasStateFilter || allowedStates.has(code))).map(([stateUF]) => ({
    queryKey: ['election-map', stateUF, office, round],
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const incoming = await fetchElectionMap({ uf: stateUF, office, round }, signal);
      return stabilizeElectionMap(queryClient.getQueryData<ElectionMapSnapshot>(['election-map', stateUF, office, round]), incoming);
    },
    // The national state snapshot is quick and provides immediate colors;
    // hold back the 5,570-town fan-out until that baseline is ready.
    enabled: canZoom && uf === 'BR' && result?.state === 'ready',
    staleTime: 10_000,
    refetchInterval: (query: { state: { data?: ElectionMapSnapshot } }) => query.state.data?.state === 'loading' ? 5_000 : 10_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
  })) });
  const nationalMunicipalityAreas = new Map(nationalMunicipalityMaps.flatMap(query => query.data?.areas || []).map(area => [municipalityMapKey(area.uf, area.name), area]));
  // Keep the full country visible when zooming into a state. The selected UF
  // receives official colors while neighboring areas remain as map context.
  const features = useMemo(() => geometry.data?.features || [], [geometry.data]);
  const stateFeatures = useMemo(() => {
    const grouped = new Map<string, string[]>();
    for (const feature of features) {
      const paths = grouped.get(feature.uf) || [];
      paths.push(feature.d);
      grouped.set(feature.uf, paths);
    }
    return [...grouped].map(([code, paths]) => ({ code, d: paths.join(' ') }));
  }, [features]);
  const expectedMunicipalities = features.filter(feature => !hasStateFilter || allowedStates.has(feature.uf)).length;
  // Count only municipalities present in this geometry with actual counted votes,
  // rather than candidate registrations or extra areas returned by the API.
  const nationalMunicipalitiesWithResults = features.filter(feature => {
    if (hasStateFilter && !allowedStates.has(feature.uf)) return false;
    const area = nationalMunicipalityAreas.get(municipalityMapKey(feature.uf, feature.name));
    return area?.available && area.sectionsCounted > 0 && area.candidates.some(candidate => candidate.votes > 0);
  }).length;
  const townCodes = useMemo(() => new Map(towns.map(town => [municipalityMapKey(uf, town.name), town.code])), [towns, uf]);
  const areaByName = useMemo(() => new Map((result?.areas || []).map(area => [municipalityMapKey(area.uf, area.name), area])), [result?.areas]);
  const areaByUF = useMemo(() => new Map((result?.areas || []).map(area => [area.uf, area])), [result?.areas]);
  const candidateOptions = useMemo(() => {
    const totals = new Map<string, { candidate: ElectionCandidate; votes: number }>();
    result?.areas.forEach(area => area.candidates.forEach(candidate => {
      const key = candidate.id || candidate.number;
      const previous = totals.get(key);
      totals.set(key, { candidate, votes: (previous?.votes || 0) + candidate.votes });
    }));
    return [...totals.entries()].sort((a, b) => b[1].votes - a[1].votes).slice(0, 40);
  }, [result?.areas]);
  const exteriorCountries = useMemo(() => {
    const groups = new Map<string, { lat: number; lon: number; places: number; votes: Map<string, { candidate: ElectionCandidate; votes: number }> }>();
    for (const area of result?.areas || []) {
      const place = exteriorPlaces.data?.[area.code];
      if (!place) continue;
      const group = groups.get(place.countryCode) || { lat: 0, lon: 0, places: 0, votes: new Map() };
      group.lat += place.lat; group.lon += place.lon; group.places++;
      for (const candidate of area.candidates) {
        const key = candidate.id || candidate.number;
        const previous = group.votes.get(key);
        group.votes.set(key, { candidate, votes: (previous?.votes || 0) + candidate.votes });
      }
      groups.set(place.countryCode, group);
    }
    return [...groups.entries()].map(([countryCode, group]) => ({ countryCode, lat: group.lat / group.places, lon: group.lon / group.places, places: group.places, candidates: [...group.votes.values()].sort((a, b) => b.votes - a.votes) }));
  }, [exteriorPlaces.data, result?.areas]);
  const exteriorCountryCount = useMemo(() => new Set(Object.values(exteriorPlaces.data || {}).map(place => place.countryCode)).size, [exteriorPlaces.data]);
  const activeCandidateKey = candidateOptions.some(([key]) => key === candidateKey) ? candidateKey : candidateOptions[0]?.[0] || '';
  const activeCandidate = candidateOptions.find(([key]) => key === activeCandidateKey)?.[1].candidate;
  const zoomRatio = Number(baseViewBox.split(/\s+/)[2]) / Number(viewBox.split(/\s+/)[2]);
  const showMunicipalityLabels = canZoom && (zoomRatio >= 3.2 || Boolean(selectedMunicipalityId || selectedMunicipality));
  const visibleMunicipalityLabels = useMemo(() => {
    if (!showMunicipalityLabels) return [];
    const [x, y, width, height] = viewBox.split(/\s+/).map(Number);
    const candidates = municipalityLabels.filter(item => (uf === 'BR' || item.uf === uf) && item.x >= x && item.x <= x + width && item.y >= y && item.y <= y + height)
      .sort((a, b) => Number(b.id === selectedMunicipalityId || b.code === selectedMunicipality) - Number(a.id === selectedMunicipalityId || a.code === selectedMunicipality) || b.area - a.area);
    const accepted: MunicipalityLabel[] = [];
    for (const item of candidates) {
      if (accepted.length >= 65) break;
      if (accepted.some(previous => Math.abs(previous.x - item.x) < width / 18 && Math.abs(previous.y - item.y) < height / 27)) continue;
      accepted.push(item);
    }
    return accepted;
  }, [municipalityLabels, selectedMunicipality, showMunicipalityLabels, uf, viewBox]);

  useEffect(() => { viewBoxRef.current = viewBox; }, [viewBox]);

  const animateViewBoxTo = (target: string) => {
    if (zoomAnimation.current !== null) window.cancelAnimationFrame(zoomAnimation.current);
    const startValues = viewBoxRef.current.split(/\s+/).map(Number);
    const endValues = target.split(/\s+/).map(Number);
    if (startValues.length !== 4 || endValues.length !== 4 || startValues.every((value, index) => Math.abs(value - endValues[index]) < 0.01)) {
      viewBoxRef.current = target;
      setViewBox(target);
      return;
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduceMotion ? 1 : 680;
    let startedAt = 0;
    const step = (now: number) => {
      if (!startedAt) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      const next = startValues.map((value, index) => value + (endValues[index] - value) * eased).join(' ');
      viewBoxRef.current = next;
      setViewBox(next);
      if (progress < 1) zoomAnimation.current = window.requestAnimationFrame(step);
      else { zoomAnimation.current = null; viewBoxRef.current = target; }
    };
    zoomAnimation.current = window.requestAnimationFrame(step);
  };

  useEffect(() => () => { if (zoomAnimation.current !== null) window.cancelAnimationFrame(zoomAnimation.current); }, []);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px) and (pointer: fine) and (hover: hover)');
    const update = () => setCanZoom(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const colorFor = (area?: Pick<ElectionMapSnapshot['areas'][number], 'candidates' | 'percentageCounted'>) => {
    const winner = area?.candidates[0];
    // Candidate rows may arrive before the first section is counted. Keep the
    // map neutral until this area has actual votes to compare.
    if (!area || !winner || !hasReportedVotes(area) || (broadcast && winner.votes === area.candidates[1]?.votes)) return emptyMap;
    const leader = electionCandidateColor(winner);
    if (mode === 'counted') {
      const amount = Math.min(1, Math.max(0, area.percentageCounted / 100));
      return mix(emptyMap, '#b79aff', amount);
    }
    if (mode === 'candidate') {
      const selected = area.candidates.find(candidate => (candidate.id || candidate.number) === activeCandidateKey);
      return selected ? mix(emptyMap, electionCandidateColor(selected), Math.min(0.95, 0.25 + selected.percentage / 75)) : emptyMap;
    }
    const gap = Math.max(0, winner.percentage - (area.candidates[1]?.percentage || 0));
    return mix(emptyMap, leader, Math.min(0.92, 0.22 + gap / 45));
  };

  useEffect(() => {
    if (!geometry.data) return;
    const frame = window.requestAnimationFrame(() => {
      const boundsByUF = new Map<string, Bounds>();
      const paths = svgRef.current?.querySelectorAll<SVGPathElement>('[data-map-uf]') || [];
      let selectedBounds: Bounds | undefined;
      const labels: MunicipalityLabel[] = [];
      for (const path of paths) {
        const code = path.dataset.mapUf;
        if (!code) continue;
        const box = path.getBBox();
        const name = path.dataset.mapName;
        if (name && box.width > 0 && box.height > 0) {
          const point = svgRef.current!.createSVGPoint();
          const positions = [[0.5, 0.5], [0.35, 0.5], [0.65, 0.5], [0.5, 0.35], [0.5, 0.65], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
          for (const [relativeX, relativeY] of positions) {
            point.x = box.x + box.width * relativeX;
            point.y = box.y + box.height * relativeY;
            if (path.isPointInFill(point)) {
              labels.push({ id: path.dataset.mapId || `${code}-${name}`, uf: code, code: path.dataset.mapMunicipalityCode || '', name, x: point.x, y: point.y, area: box.width * box.height });
              break;
            }
          }
        }
        const current = boundsByUF.get(code);
        boundsByUF.set(code, current ? {
          left: Math.min(current.left, box.x), top: Math.min(current.top, box.y),
          right: Math.max(current.right, box.x + box.width), bottom: Math.max(current.bottom, box.y + box.height),
        } : { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height });
        if ((selectedMunicipalityId && path.dataset.mapId === selectedMunicipalityId) || (selectedMunicipality && path.dataset.mapMunicipalityCode === selectedMunicipality)) {
          selectedBounds = { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height };
        }
      }
      setMunicipalityLabels(labels);
      if (uf === 'BR') {
        const centers = Object.fromEntries([...boundsByUF].map(([code, box]) => [code, { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }]));
        setStateCenters(centers);
        // Desktop reserves a rail for the small-state callouts. On mobile and
        // touch devices that rail has no room, so fit the country itself.
        const baseline = canZoom
          ? `-130 -50 ${geometry.data!.width + 260} ${geometry.data!.height + 100}`
          : `0 0 ${geometry.data!.width} ${geometry.data!.height}`;
        setBaseViewBox(baseline);
        if (!initializedViewBox.current) { initializedViewBox.current = true; viewBoxRef.current = baseline; setViewBox(baseline); }
        else animateViewBoxTo(baseline);
      } else if (selectedBounds) {
        setStateCenters({});
        const focus = paddedViewBox(selectedBounds, 0.55);
        setBaseViewBox(focus);
        if (!initializedViewBox.current) { initializedViewBox.current = true; viewBoxRef.current = focus; setViewBox(focus); }
        else animateViewBoxTo(focus);
      } else {
        setStateCenters({});
        const bounds = boundsByUF.get(uf);
        if (bounds) {
          const focus = paddedViewBox(bounds, 0.22);
          setBaseViewBox(focus);
          if (!initializedViewBox.current) { initializedViewBox.current = true; viewBoxRef.current = focus; setViewBox(focus); }
          else animateViewBoxTo(focus);
        }
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [uf, geometry.data, features, selectedMunicipality, selectedMunicipalityId, townCodes, canZoom]);

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!canZoom) return;
    event.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const local = point.matrixTransform(matrix.inverse());
    setViewBox(current => boundedZoom(current || baseViewBox, baseViewBox, event.deltaY < 0 ? 0.88 : 1.14, event.deltaY < 0 ? local.x : undefined, event.deltaY < 0 ? local.y : undefined));
  };
  const zoom = (factor: number) => setViewBox(current => boundedZoom(current || baseViewBox, baseViewBox, factor));

  const selectFeature = (feature: GeometryFeature) => {
    if (uf === 'BR' && (!hasStateFilter || allowedStates.has(feature.uf))) onSelectUF(feature.uf);
    else if (feature.uf !== uf) onSelectUF('BR');
    else {
      const code = townCodes.get(municipalityMapKey(feature.uf, feature.name)) || '';
      onSelectMunicipality(code, feature.id, feature.name);
    }
  };

  const returnToBrazilOnBackground = (event: { target: EventTarget | null }) => {
    if (uf === 'BR' || exterior) return;
    const target = event.target as HTMLElement;
    if (target.closest('path[data-map-uf],button,select,[data-map-control]')) return;
    onSelectUF('BR');
  };

  const mobileMapOffset = uf === 'BR' ? 'mt-3' : 'mt-[136px]';
  if (broadcast) return <section className="h-full w-full" aria-label="Mapa do Brasil por estado">
    {geometry.isLoading && <p role="status">Carregando mapa…</p>}
    {geometry.isError && <p role="alert">Mapa temporariamente indisponível.</p>}
    {geometry.data && <svg ref={svgRef} viewBox={viewBox} role="img" aria-label="Liderança presidencial por estado · segundo turno" className="h-full w-full">
      {stateFeatures.map(state => <path key={state.code} data-map-uf={state.code} d={state.d} fill={colorFor(areaByUF.get(state.code))}><title>{state.code}</title></path>)}
      {geometry.data.stateBoundaries?.map(b => <path key={b.id} d={b.d} fill="none" stroke="#10100f" strokeWidth="1.5" />)}
      {Object.entries(stateCenters).filter(([code]) => !SMALL_STATE_LABELS.has(code)).map(([code, point]) => <text key={code} x={point.x} y={point.y} fill="white" stroke="#10100f" strokeWidth="2" paintOrder="stroke" textAnchor="middle" fontSize="20" fontWeight="750">{code}</text>)}
      {Object.entries(SMALL_STATE_CALLOUTS).map(([code, p]) => <g key={code}><path d={`M${p.anchorX} ${p.anchorY} L${p.x - 20} ${p.y}`} stroke="#aaa9a3" strokeWidth="1" fill="none" /><rect x={p.x - 18} y={p.y - 15} width="42" height="28" rx="5" fill="#171715" stroke="#55534d" /><text x={p.x + 3} y={p.y + 5} textAnchor="middle" fill="white" fontSize="18" fontWeight="750">{code}</text></g>)}
    </svg>}
  </section>;

  return <section aria-labelledby="map-title" className={`pointer-events-none relative ${exterior ? 'mt-[136px] h-[min(56dvh,440px)] min-h-[340px]' : `${mobileMapOffset} h-[min(60dvh,560px)] min-h-[360px]`} w-full shrink-0 overflow-hidden bg-[#10100f] lg:absolute lg:inset-x-0 lg:bottom-0 lg:top-[56px] lg:mt-0 lg:h-auto lg:min-h-0`}>
    {exterior ? <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-start gap-1 overflow-hidden px-3 pt-3 lg:block lg:p-0">
      <svg viewBox="0 0 360 180" role="img" aria-label="Mapa-múndi das localidades de votação no Exterior" className="world-map-arrive h-[52%] min-h-0 w-full flex-none opacity-90 lg:absolute lg:inset-0 lg:h-full lg:p-12">
        <g stroke="#0d0d0c" strokeWidth="0.32" strokeLinejoin="round" fillRule="evenodd">
          {worldGeometry.data?.features.map(feature => {
            const country = exteriorCountries.find(item => item.countryCode === feature.code);
            const winner = country?.candidates[0]?.candidate;
            const color = winner ? electionCandidateColor(winner) : '#292927';
            return <path key={feature.id} d={worldPath(feature)} fill={color} stroke={activeExteriorCountry === feature.code ? '#fff' : '#111110'} strokeWidth={activeExteriorCountry === feature.code ? 0.8 : 0.32} className="transition-colors" onClick={() => feature.code && setActiveExteriorCountry(feature.code)}><title>{`${feature.name}${country ? ` · ${country.places} localidades` : ' · sem localidades de votação'}`}</title></path>;
          })}
        </g>
        {exteriorCountries.map(country => {
          const winner = country.candidates[0]?.candidate;
          const color = winner ? electionCandidateColor(winner) : '#8a8881';
          const code = country.countryCode;
          const name = new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(code) || code;
          return <circle key={code} cx={country.lon + 180} cy={90 - country.lat} r={activeExteriorCountry === code ? 2.8 : 1.7} fill={color} stroke="#111110" strokeWidth="0.55" className="cursor-pointer transition-[r,filter] hover:brightness-125" onClick={() => setActiveExteriorCountry(code)}><title>{`${name} · ${country.places} localidades${winner ? ` · ${winner.name} lidera` : ''}`}</title></circle>;
        })}
        <text x="180" y="173" textAnchor="middle" fill="#aaa9a3" fontSize="3.2" fontWeight="600">Exterior · mapa de referência · Natural Earth</text>
      </svg>
      <div className="relative z-10 w-full max-w-sm flex-none rounded-xl border border-white/15 bg-[#171715]/95 px-4 py-3 text-center backdrop-blur lg:absolute lg:bottom-5 lg:left-5 lg:w-auto lg:max-w-[260px] lg:px-4 lg:py-3 lg:text-left lg:shadow-xl">
        <p className="flex items-center justify-center gap-2 text-sm font-semibold text-white lg:justify-start">{activeExteriorCountry && <span aria-hidden="true" className="text-lg">{String.fromCodePoint(...[...activeExteriorCountry].map(letter => 127397 + letter.charCodeAt(0)))}</span>}{activeExteriorCountry ? new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(activeExteriorCountry) : 'Votação no Exterior'}</p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#c2c1bb]">{activeExteriorCountry ? `${exteriorCountries.find(country => country.countryCode === activeExteriorCountry)?.places || 0} localidades de votação neste país.` : result?.state === 'unavailable' ? 'Dados do TSE temporariamente indisponíveis.' : `${exteriorCountryCount || '—'} países no cadastro · ${number.format(result?.completed || 0)} localidades atualizadas.`}</p>
        <button data-map-control type="button" onClick={() => activeExteriorCountry ? setActiveExteriorCountry('') : onSelectUF('BR')} className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">{activeExteriorCountry ? 'Ver todos os países' : 'Voltar ao Brasil'}</button>
      </div>
    </div> : <>
      <div className="pointer-events-auto absolute left-3 right-3 top-2 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#171715]/90 p-1.5 shadow-lg backdrop-blur-xl lg:left-1/2 lg:right-auto lg:w-auto lg:min-w-[410px] lg:-translate-x-1/2">
        <div className="flex min-w-0 items-center gap-1.5">
          {uf !== 'BR' && <button type="button" onClick={() => selectedMunicipalityId || selectedMunicipality ? onSelectMunicipality('', '', '') : onSelectUF('BR')} aria-label={selectedMunicipalityId || selectedMunicipality ? 'Voltar ao estado' : 'Voltar ao Brasil'} className="rounded-full p-1.5 text-[#d4c3ff] hover:bg-white/10"><ArrowLeft className="h-4 w-4" /></button>}
          {uf !== 'BR' && <span aria-label={`Bandeira de ${uf}`} title={`Bandeira de ${uf}`} className="inline-flex h-5 w-7 shrink-0 overflow-hidden rounded border border-white/20 bg-[#242422]"><BrazilianStateFlag uf={uf} locale="pt-BR" width={28} height={20} className="h-full w-full object-cover" /></span>}
          <h2 id="map-title" className="max-w-28 truncate px-1 text-xs font-semibold text-white">{uf === 'BR' ? 'Brasil' : selectedMunicipalityName || towns.find(town => town.code === selectedMunicipality)?.name || stateNames.get(uf) || uf}</h2>
        </div>
        {uf === 'BR' && canZoom && <p role="status" aria-live="polite" className="hidden max-w-52 truncate px-1 text-[10px] text-[#aaa9a3] xl:block">{number.format(nationalMunicipalitiesWithResults)} de {number.format(expectedMunicipalities)} municípios com resultado</p>}
        <div className="ml-auto flex items-center gap-0.5 rounded-lg bg-black/20 p-0.5" role="group" aria-label="Modo de visualização do mapa">
          {MAP_MODES.map(item => <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => setMode(item.id)} className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${mode === item.id ? 'bg-[#33312f] text-white' : 'text-[#a5a49e] hover:text-white'}`}>{item.label}</button>)}
        </div>
        {uf !== 'BR' && towns.length > 0 && <ElectionSelectionMenu label="Município" value={selectedMunicipality} options={[{ value: '', label: 'Todo o estado' }, ...towns.map(town => ({ value: town.code, label: town.name }))]} onSelect={code => {
          if (!code) { onSelectMunicipality('', '', ''); return; }
          const town = towns.find(item => item.code === code);
          const feature = town && features.find(item => item.uf === uf && municipalityMapKey(item.uf, item.name) === municipalityMapKey(uf, town.name));
          onSelectMunicipality(code, feature?.id || '', town?.name || '');
        }} className="w-[140px] sm:w-[170px]" searchable />}
        {mode === 'candidate' && candidateOptions.length > 0 && <ElectionSelectionMenu label="Candidato" value={activeCandidateKey} options={candidateOptions.map(([key, item]) => ({ value: key, label: item.candidate.name, color: electionCandidateColor(item.candidate) }))} onSelect={setCandidateKey} className="w-[150px]" searchable />}
        {mode === 'candidate' && <p role="status" className="basis-full px-2 pb-1 text-[10px] leading-relaxed text-[#aaa9a3]">{candidateOptions.length ? `A cor mostra a votação de ${activeCandidate?.name || 'cada candidato'} nas áreas do mapa.` : 'A lista de candidatos aparece quando o TSE disponibilizar os resultados para este recorte.'}</p>}
      </div>

    <div onWheel={handleWheel} onClick={returnToBrazilOnBackground} className="pointer-events-auto absolute inset-x-0 bottom-10 top-12 z-0 overflow-hidden bg-[#10100f] lg:bottom-0 lg:top-0">
      {geometry.isLoading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#171715]/80 text-sm text-[#c4c3bd]"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Carregando mapa…</div>}
      {geometry.isError && <div role="alert" className="p-6 text-sm text-[#c4c3bd]">Mapa indisponível. Use os seletores de estado e município para acompanhar os resultados.</div>}
      {geometry.data && <svg ref={svgRef} viewBox={viewBox} role="img" aria-label={uf === 'BR' ? 'Mapa do Brasil dividido por municípios e identificado por estado.' : `Mapa dos municípios de ${stateNames.get(uf) || uf}. Selecione um município.`} className="mx-auto block h-full w-full">
        {uf === 'BR' && !canZoom ? stateFeatures.map(state => {
          const area = areaByUF.get(state.code);
          const filteredOut = hasStateFilter && !allowedStates.has(state.code);
          const leader = area?.candidates[0];
          return <path key={state.code} d={state.d} data-map-uf={state.code} fill={filteredOut ? '#151514' : colorFor(area)} stroke="none" aria-label={`${stateNames.get(state.code) || state.code}${leader ? ` · lidera ${leader.name}, ${percent.format(leader.percentage)}%` : ' · aguardando resultados'}`} onClick={() => !filteredOut && onSelectUF(state.code)} pointerEvents={filteredOut ? 'none' : undefined} className={`${filteredOut ? 'cursor-default' : 'cursor-pointer hover:brightness-125'} outline-none transition-[filter] duration-200 motion-reduce:transition-none focus:outline-none focus-visible:stroke-white focus-visible:stroke-[3px]`}><title>{`${stateNames.get(state.code) || state.code}${leader ? ` · ${leader.name}, ${percent.format(leader.percentage)}%` : ' · aguardando resultado oficial'}`}</title></path>;
        }) : features.map(feature => {
          // The geometry's feature id is the IBGE municipality code. Prefer it
          // over the name lookup so map clicks work while the town list loads
          // and for municipalities with duplicate names.
          const municipalityCode = townCodes.get(municipalityMapKey(feature.uf, feature.name)) || '';
          const selected = Boolean((selectedMunicipalityId && feature.id === selectedMunicipalityId) || (selectedMunicipality && municipalityCode === selectedMunicipality));
          const isFilteredOutState = hasStateFilter && !allowedStates.has(feature.uf);
          const hasMunicipalitySelection = Boolean(selectedMunicipalityId || selectedMunicipality);
          const inSelectedArea = uf === 'BR' || (hasMunicipalitySelection ? selected : feature.uf === uf);
          // Use state results as an immediate color base, then replace them
          // with each municipality's official result as detailed files arrive.
          const municipalArea = nationalMunicipalityAreas.get(municipalityMapKey(feature.uf, feature.name));
          const usesStateResult = uf === 'BR' && (!canZoom || !hasReportedVotes(municipalArea));
          const mappedArea = !inSelectedArea ? undefined : uf === 'BR'
            ? usesStateResult ? areaByUF.get(feature.uf) : municipalArea
            : areaByName.get(municipalityMapKey(feature.uf, feature.name));
          const area = selected && municipalityResult ? municipalityResult : mappedArea;
          const areaHasVotes = hasReportedVotes(area);
          const winner = areaHasVotes ? area?.candidates[0] : undefined;
          const markedCandidate = mode === 'candidate' && areaHasVotes ? area?.candidates.find(candidate => (candidate.id || candidate.number) === activeCandidateKey && candidate.votes > 0) : undefined;
          const value = !areaHasVotes ? undefined : mode === 'counted' ? area?.percentageCounted : mode === 'candidate' ? markedCandidate?.percentage : winner?.percentage;
          const fill = isFilteredOutState ? '#151514' : hasStateFilter && !area?.candidates.length ? '#292826' : inSelectedArea ? colorFor(area) : '#171715';
          const boundary = isFilteredOutState ? '#080807' : inSelectedArea ? mix(fill, '#000000', 0.46) : '#080807';
          const areaName = uf === 'BR' ? usesStateResult ? `${stateNames.get(feature.uf) || feature.uf} · resultado estadual; ${feature.name}: aguardando resultado municipal` : `${feature.name} · ${stateNames.get(feature.uf) || feature.uf}` : feature.name;
          const details = mode === 'candidate' ? markedCandidate ? `${markedCandidate.name}, ${number.format(markedCandidate.votes)} votos` : 'sem votos recebidos para o candidato selecionado' : winner ? `${winner.name}, ${number.format(winner.votes)} votos` : area?.state === 'pending' ? 'aguardando divulgação' : 'resultado indisponível';
          const label = `${areaName} · ${details}${area?.stale ? ' · último resultado válido; aguardando atualização' : ''}`;
          return <path key={feature.id} d={feature.d} data-map-id={feature.id} data-map-name={feature.name} data-map-uf={feature.uf} data-map-municipality-code={municipalityCode} fill={fill} stroke={hideMunicipalLines ? 'none' : selected ? '#fff' : uf !== 'BR' && feature.uf === uf ? '#504f4a' : boundary} strokeWidth={hideMunicipalLines ? 0 : selected ? 3 : uf !== 'BR' && feature.uf === uf ? 0.8 : 0.55} vectorEffect="non-scaling-stroke" aria-label={isFilteredOutState ? `${areaName} · sem segundo turno para governador` : label} onClick={() => selectFeature(feature)} pointerEvents={isFilteredOutState ? 'none' : undefined} className={`${isFilteredOutState ? 'cursor-default' : 'cursor-pointer hover:brightness-125'} outline-none transition-[filter] duration-200 motion-reduce:transition-none focus:outline-none focus-visible:stroke-white focus-visible:stroke-[3px]`}><title>{isFilteredOutState ? `${areaName} · sem segundo turno para governador` : `${label}${typeof value === 'number' ? ` · ${percent.format(value)}%` : ''}`}</title></path>;
        })}
        {geometry.data?.stateBoundaries?.filter(boundary => uf === 'BR' || boundary.uf === uf).map(boundary => <path key={`state-${boundary.id}`} d={boundary.d} fill="none" stroke="#10100f" strokeWidth="1.75" vectorEffect="non-scaling-stroke" pointerEvents="none" aria-hidden="true" />)}
        {showMunicipalityLabels && visibleMunicipalityLabels.map(item => <text key={item.id} x={item.x} y={item.y} pointerEvents="none" textAnchor="middle" dominantBaseline="central" fill="#fff" stroke="#111110" strokeWidth={Number(viewBox.split(/\s+/)[2]) / 360} paintOrder="stroke" fontSize={Number(viewBox.split(/\s+/)[2]) / 125} fontWeight="650">{item.name}</text>)}
        {uf === 'BR' && !showMunicipalityLabels && Object.entries(stateCenters).filter(([code]) => !SMALL_STATE_LABELS.has(code) && (!hasStateFilter || allowedStates.has(code))).map(([code, point]) => {
          const area = areaByUF.get(code);
          // Presidential photos belong in the side callouts, not above every
          // state abbreviation where they compete with the vote map.
          const portraits = office === 1 ? [] : stateMarkerCandidates(area, office, round).filter(candidate => candidate.photoUrl);
          const areaHasVotes = hasReportedVotes(area);
          const value = !areaHasVotes ? undefined : mode === 'counted' ? area?.percentageCounted : mode === 'candidate' ? area?.candidates.find(candidate => (candidate.id || candidate.number) === activeCandidateKey && candidate.votes > 0)?.percentage : area?.candidates[0]?.percentage;
          const photoSize = portraits.length > 1 ? 18 : 21;
          const photoGap = 2;
          return <g key={code} pointerEvents="none" aria-hidden="true"><title>{`${stateNames.get(code) || code}${portraits.length ? ` · ${portraits.map(candidate => candidate.name).join(' e ')}` : ''}`}</title>{portraits.map((candidate, index) => { const x = point.x + (index - (portraits.length - 1) / 2) * (photoSize + photoGap) - photoSize / 2; const y = point.y - (photoSize + 7); return <g key={candidate.id || candidate.number}><defs><clipPath id={`state-portrait-${code}-${index}`}><circle cx={x + photoSize / 2} cy={y + photoSize / 2} r={photoSize / 2} /></clipPath></defs><circle cx={x + photoSize / 2} cy={y + photoSize / 2} r={photoSize / 2 + 1} fill={electionCandidateColor(candidate)} stroke="#10100f" strokeWidth="2" />{candidate.photoUrl && <image href={candidate.photoUrl} x={x} y={y} width={photoSize} height={photoSize} preserveAspectRatio="xMidYMid slice" clipPath={`url(#state-portrait-${code}-${index})`} />}</g>; })}<text x={point.x} y={point.y + 2} textAnchor="middle" dominantBaseline="central" fill="#fff" stroke="#10100f" strokeWidth="2.5" paintOrder="stroke" fontSize={canZoom ? 16 : 24} fontWeight="750">{code}</text>{typeof value === 'number' && <text x={point.x} y={point.y + 16} textAnchor="middle" fill="#fff" stroke="#10100f" strokeWidth="2" paintOrder="stroke" fontSize={canZoom ? 11 : 16} fontWeight="700">{percent.format(value)}%</text>}</g>;
        })}
        {uf === 'BR' && canZoom && zoomRatio < 1.6 && Object.entries(SMALL_STATE_CALLOUTS).filter(([code]) => !hasStateFilter || allowedStates.has(code)).map(([code, callout]) => {
          const area = areaByUF.get(code);
          const areaHasVotes = hasReportedVotes(area);
          const value = !areaHasVotes ? undefined : mode === 'counted' ? area?.percentageCounted : mode === 'candidate' ? area?.candidates.find(candidate => (candidate.id || candidate.number) === activeCandidateKey && candidate.votes > 0)?.percentage : area?.candidates[0]?.percentage;
          const label = stateNames.get(code) || code;
          const portraits = office === 1 ? [] : stateMarkerCandidates(area, office, round).filter(candidate => candidate.photoUrl).slice(0, 2);
          return <g key={code} className="hidden lg:block" aria-hidden="true" pointerEvents="none"><path d={`M${callout.anchorX} ${callout.anchorY} L1038 ${callout.y} L1052 ${callout.y}`} fill="none" stroke="#8a8881" strokeWidth="1.25" vectorEffect="non-scaling-stroke" /><rect x="1054" y={callout.y - 15} width={typeof value === 'number' ? 100 : 44} height="30" rx="5" fill={hasReportedVotes(area) ? colorFor(area) : '#2c2b28'} stroke="#ffffff22" strokeWidth="1" /><text x="1060" y={callout.y + 5} fill="#fff" fontSize="12" fontWeight="700">{code}</text>{portraits.map((candidate, index) => { const size = portraits.length > 1 ? 15 : 18; const x = 1082 + index * 16; const y = callout.y - size / 2; const clipId = `callout-portrait-${code}-${index}`; return <g key={candidate.id || candidate.number}><defs><clipPath id={clipId}><circle cx={x + size / 2} cy={callout.y} r={size / 2} /></clipPath></defs><circle cx={x + size / 2} cy={callout.y} r={size / 2 + 1} fill={electionCandidateColor(candidate)} /><image href={candidate.photoUrl} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} /></g>; })}{typeof value === 'number' && <text x="1150" y={callout.y + 5} textAnchor="end" fill="#fff" fontSize="13" fontWeight="700">{percent.format(value)}%</text>}<title>{label}{portraits.length ? ` · ${portraits.map(candidate => candidate.name).join(' e ')}` : ''}{typeof value === 'number' ? ` · ${percent.format(value)}%` : ''}</title></g>;
        })}
      </svg>}
      {canZoom && <div data-map-control className="absolute bottom-4 left-4 flex flex-col overflow-hidden rounded-full border border-white/15 bg-[#1b1b19]/95 shadow-lg backdrop-blur" role="group" aria-label="Zoom do mapa">
        <button type="button" onClick={() => zoom(0.78)} aria-label="Aumentar zoom" title="Aumentar zoom" className="p-2.5 text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b696ff]"><ZoomIn className="h-4 w-4" /></button>
        <span className="h-px bg-white/10" />
        <button type="button" onClick={() => zoom(1.28)} aria-label="Diminuir zoom" title="Diminuir zoom" className="p-2.5 text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b696ff]"><ZoomOut className="h-4 w-4" /></button>
        <span className="h-px bg-white/10" />
        <button type="button" onClick={() => setViewBox(baseViewBox)} aria-label="Restaurar enquadramento do mapa" title="Restaurar enquadramento" className="p-2.5 text-[#d5c7ff] transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#b696ff]"><RotateCcw className="h-3.5 w-3.5" /></button>
      </div>}
    </div>
    {uf === 'BR' && !canZoom && <div className="pointer-events-auto absolute inset-x-2 bottom-1 z-20 flex max-w-full gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:bottom-8 lg:left-auto lg:right-2 lg:top-14 lg:w-12 lg:flex-col lg:justify-center lg:gap-1.5 lg:overflow-visible lg:py-0" aria-label="Estados com identificação lateral">
      {Object.keys(SMALL_STATE_CALLOUTS).filter(code => !hasStateFilter || allowedStates.has(code)).map(code => {
        const area = areaByUF.get(code);
        const portraits = office === 1 ? [] : stateMarkerCandidates(area, office, round).filter(person => person.photoUrl);
        const candidate = mode === 'candidate' ? area?.candidates.find(item => (item.id || item.number) === activeCandidateKey && item.votes > 0) : hasReportedVotes(area) ? area?.candidates[0] : undefined;
        const value = !hasReportedVotes(area) ? undefined : mode === 'counted' ? area?.percentageCounted : candidate?.percentage;
        return <button key={code} type="button" title={`${stateNames.get(code) || code}${portraits.length ? ` · ${portraits.map(person => person.name).join(' e ')}` : ''}${typeof value === 'number' ? ` · ${percent.format(value)}%` : ''}`} aria-label={`Abrir ${stateNames.get(code) || code}${typeof value === 'number' ? `, ${percent.format(value)} por cento` : ''}`} onClick={() => onSelectUF(code)} className="flex min-h-7 w-auto flex-none items-center justify-between gap-1.5 rounded-md border border-white/10 px-2 text-[11px] font-extrabold text-white shadow lg:min-h-6 lg:w-full lg:flex-auto lg:gap-0.5 lg:px-1.5 lg:text-[10px]" style={{ backgroundColor: hasReportedVotes(area) ? colorFor(area) : '#353431' }}><span className="flex items-center gap-1">{portraits.slice(0, 2).map((person, index) => <img key={person.id || person.number} src={person.photoUrl} alt="" className="h-4 w-4 rounded-full border border-white/40 object-cover lg:h-3.5 lg:w-3.5" />)}{code}</span>{typeof value === 'number' && <span>{percent.format(value)}%</span>}</button>;
      })}
    </div>}
    {canZoom && <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 rounded-full bg-[#171715]/70 px-3 py-1.5 text-xs text-[#c9c7c0] backdrop-blur lg:block">{mode === 'counted' ? 'Cor mais clara indica mais seções apuradas.' : mode === 'candidate' ? `Cor azul indica votos para ${activeCandidate?.name || 'o candidato selecionado'}.` : 'A cor indica quem lidera e a intensidade mostra a vantagem. Sem resultado municipal, usamos o estadual.'} · Role sobre o mapa para aproximar</p>}
    </>}
  </section>;
}
