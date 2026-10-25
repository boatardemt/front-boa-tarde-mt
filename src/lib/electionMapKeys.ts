const normalize = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// TSE names aligned with the IBGE geometry bundled in public/maps.
// These are explicit aliases within a UF, never approximate name matching.
const aliases: Record<string, string> = {
  'GO:bomjesus': 'bomjesusdegoias',
  'MG:baraodemontealto': 'baraodomontealto',
  'MG:donaeusebia': 'donaeuzebia',
  'MG:saothomedasletras': 'saotomedasletras',
  'MT:santoantoniodoleverger': 'santoantoniodeleverger',
  'PA:eldoradodoscarajas': 'eldoradodocarajas',
  'PR:munhozdemello': 'munhozdemelo',
  'RN:boasaude': 'januariocicco',
  'RO:alvoradadooeste': 'alvoradadoeste',
  'RO:espigaodooeste': 'espigaodoeste',
  'RR:saoluiz': 'saoluizdoanaua',
  'SE:amparodesaofrancisco': 'amparodosaofrancisco',
  'SP:saoluisdoparaitinga': 'saoluizdoparaitinga',
};

export function municipalityMapKey(uf: string, name: string) {
  const key = `${uf}:${normalize(name)}`;
  return `${uf}:${aliases[key] || normalize(name)}`;
}
