export const topics = [
  ['cidade/cuiaba', 'Cuiabá', 'Notícias da capital de Mato Grosso sobre bairros, transporte, serviços públicos e o cotidiano dos moradores.', 'cuiaba'],
  ['cidade/varzea-grande', 'Várzea Grande', 'Acompanhe o abastecimento de água, a mobilidade, a segurança e os serviços de Várzea Grande.', 'varzea grande|vg'],
  ['cidade/rondonopolis', 'Rondonópolis', 'Notícias de Rondonópolis sobre economia, infraestrutura e serviços no sul de Mato Grosso.', 'rondonopolis'],
  ['cidade/sinop', 'Sinop', 'A cobertura de Sinop reúne notícias da cidade, da economia local e dos serviços no norte de Mato Grosso.', 'sinop'],
  ['assunto/abastecimento-de-agua', 'Abastecimento de água', 'Obras, interrupções, manutenção da rede e avisos sobre o fornecimento de água em Mato Grosso.', 'abastecimento de agua|falta de agua|saneamento|dae vg|aguas cuiaba'],
  ['assunto/transporte-publico', 'Transporte público', 'Tarifas, linhas, horários e mudanças no transporte coletivo em Mato Grosso.', 'transporte publico|transporte coletivo|passagem de onibus|tarifa de onibus|brt'],
  ['assunto/concursos-mt', 'Concursos em MT', 'Editais, inscrições, provas e convocações de concursos e processos seletivos em Mato Grosso.', 'concurso publico|concursos publicos|processo seletivo|concursos em mt'],
  ['assunto/policia-civil-mt', 'Polícia Civil', 'Investigações, operações e comunicados da Polícia Civil em Mato Grosso.', 'policia civil|policia judiciaria civil|pjc'],
  ['assunto/almt', 'Assembleia Legislativa de Mato Grosso', 'Notícias sobre sessões, audiências públicas e atividades da Assembleia Legislativa de Mato Grosso.', 'almt|assembleia legislativa de mato grosso|assembleia legislativa de mt'],
  ['assunto/governo-de-mt', 'Governo de Mato Grosso', 'Comunicados, serviços e ações das secretarias estaduais de Mato Grosso.', 'governo de mt|governo de mato grosso|governo do estado de mato grosso'],
  ['assunto/abilio-brunini', 'Abilio Brunini', 'Reportagens, entrevistas e declarações de Abilio Brunini na cobertura do Boa Tarde MT.', 'abilio brunini'],
  ['assunto/mauro-mendes', 'Mauro Mendes', 'Entrevistas, declarações e notícias sobre Mauro Mendes publicadas pelo Boa Tarde MT.', 'mauro mendes'],
].map(([path, name, description, aliases]) => ({path: '/' + path, name, description, aliases: aliases.split('|')}));
export const catalogLimit = 200;
export const minimumStories = 3;
export function clean(s = '') {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
type Story = {slug?: string; title?: string; excerpt?: string; status?: string; categories?: {slug?: string; name?: string}[]; publishedAt?: string;};
export function topicsFor(story: Story) {
  const text = ' ' + clean([story.title,story.excerpt].join(' ')) + ' ';
  return topics.filter(t => t.aliases.some(a => text.includes(' ' + a + ' ')));
}
export function publicStories<T extends Story>(rows: T[]) {
  const seen = new Set<string>();
  return rows.filter(a => {
    if (!a?.slug || !a.title || (a.status && a.status !== 'published') || seen.has(a.slug) || Date.parse(a.publishedAt || '') > Date.now()) return false;
    seen.add(a.slug);
    return true;
  });
}
export function storiesFor<T extends Story>(topic: typeof topics[number], rows: T[]) {
  return publicStories(rows).filter(a => topicsFor(a).includes(topic));
}

const stop = new Set('para como pelo pela pelos pelas seus suas esta este esse essa sobre apos mais entre contra ainda durante mato grosso estado cidade nesta neste dessa desse onde tambem antes desde afirma segundo anos pode disse governo'.split(' '));
function terms(text: string) {
  return new Set(clean(text).split(' ').filter(w => w.length >= 4 && !stop.has(w)));
}
export function recommend<T extends Story>(current: Story, rows: T[]) {
  const title = terms(current.title || '');
  const words = terms([current.title, current.excerpt].join(' '));
  const subjects = topicsFor(current);
  const categories = current.categories?.map(c => c.slug).filter(Boolean) || [];
  if (!words.size) return [];
  return publicStories(rows).filter(a => a.slug !== current.slug && clean(a.title) !== clean(current.title))
    .map(a => {
      const matches = topicsFor(a).filter(t => subjects.includes(t));
      const headline = terms(a.title || '');
      const overlap = [...terms([a.title, a.excerpt].join(' '))].filter(w => words.has(w));
      const common = overlap.filter(w => title.has(w) && headline.has(w)).length;
      const sameSection = a.categories?.some(c => categories.includes(c.slug));
      const relevance = matches.reduce((v,t) => v + (t.path.startsWith('/cidade/') ? 2 : 6),0)
        + common * 3 + overlap.length + (sameSection ? 1 : 0);
      return {story:a, relevance, contextual: matches.some(t => t.path.startsWith('/assunto/')) || common >= 2 || (common > 0 && overlap.length >= 3)};
    })
    .filter(a => a.relevance >= 3)
    .sort((a,b) => Number(b.contextual) - Number(a.contextual) || b.relevance - a.relevance || (b.story.publishedAt || '').localeCompare(a.story.publishedAt || ''));
}
