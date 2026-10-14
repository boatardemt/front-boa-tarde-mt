import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const api = 'https://servicodados.ibge.gov.br/api';
const [shapeResponse, citiesResponse, stateResponse] = await Promise.all([
  fetch(`${api}/v3/malhas/paises/BR?intrarregiao=municipio&formato=application/vnd.geo+json&qualidade=minima`),
  fetch(`${api}/v1/localidades/municipios?orderBy=nome`),
  fetch(`${api}/v3/malhas/paises/BR?intrarregiao=UF&formato=application/vnd.geo+json&qualidade=minima`),
]);
if (!shapeResponse.ok || !citiesResponse.ok || !stateResponse.ok) throw new Error(`IBGE respondeu ${shapeResponse.status}/${citiesResponse.status}/${stateResponse.status}`);
const [shapes, cities, stateShapes] = await Promise.all([shapeResponse.json(), citiesResponse.json(), stateResponse.json()]);
const byId = new Map(cities.map(city => [String(city.id), {
  name: city.nome,
  uf: city.microrregiao?.mesorregiao?.UF?.sigla || city['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla,
}]));
const ufByStateId = new Map(cities.map(city => {
  const state = city.microrregiao?.mesorregiao?.UF || city['regiao-imediata']?.['regiao-intermediaria']?.UF;
  return [String(state?.id || ''), state?.sigla || ''];
}).filter(([id, uf]) => id && uf));

const all = [];
const visit = value => {
  if (typeof value?.[0] === 'number') {
    all.push(value);
    return;
  }
  for (const child of value || []) visit(child);
};
for (const feature of shapes.features || []) visit(feature.geometry?.coordinates);
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
for (const point of all) {
  minX = Math.min(minX, point[0]); maxX = Math.max(maxX, point[0]);
  minY = Math.min(minY, point[1]); maxY = Math.max(maxY, point[1]);
}
const width = 1000;
const height = Math.round(width * (maxY - minY) / (maxX - minX));
const px = x => ((x - minX) / (maxX - minX) * width).toFixed(1);
const py = y => ((maxY - y) / (maxY - minY) * height).toFixed(1);
const rings = geometry => geometry.type === 'Polygon' ? geometry.coordinates : geometry.coordinates.flat();
const makePath = geometry => rings(geometry).map(ring => {
  if (!ring.length) return '';
  const [first, ...rest] = ring;
  return `M${px(first[0])} ${py(first[1])}${rest.map(point => `L${px(point[0])} ${py(point[1])}`).join('')}Z`;
}).join('');
const features = (shapes.features || []).flatMap(feature => {
  const id = String(feature.properties?.codarea || '');
  const locality = byId.get(id);
  if (!locality?.uf) return [];
  const d = makePath(feature.geometry);
  return d ? [{ id, uf: locality.uf, name: locality.name, d }] : [];
});
if (features.length < 5000) throw new Error(`A malha IBGE veio incompleta (${features.length} municípios)`);
const stateBoundaries = (stateShapes.features || []).flatMap(feature => {
  const id = String(feature.properties?.codarea || '');
  const uf = ufByStateId.get(id);
  const d = makePath(feature.geometry);
  return uf && d ? [{ id, uf, d }] : [];
});
if (stateBoundaries.length !== 27) throw new Error(`A malha estadual do IBGE veio incompleta (${stateBoundaries.length} UFs)`);

const output = resolve('public/maps/brazil-municipalities.json');
await mkdir(dirname(output), { recursive: true });
const data = { source: 'IBGE API de Malhas v3, qualidade mínima', generatedAt: new Date().toISOString(), width, height, features, stateBoundaries };
await writeFile(output, JSON.stringify(data));
console.log(`Gerados ${features.length} municípios e ${stateBoundaries.length} limites estaduais (${(Buffer.byteLength(JSON.stringify(data)) / 1024).toFixed(0)} KB) em ${output}`);
