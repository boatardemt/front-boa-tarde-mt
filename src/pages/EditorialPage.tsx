import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com';

// Avatar atual do responsável (mesma imagem usada nas matérias). Quando o backend
// expuser o perfil de autor (ver task de enriquecimento de autor), passar a buscar.
const TEAM = [
  {
    id: 1,
    name: 'Luizão',
    role: 'Fundador, Jornalista, Repórter e Apresentador',
    bio: 'Luizão é fundador do Boa Tarde MT, onde atua como principal jornalista e repórter do portal. Também apresenta o podcast Boa Tarde MT, conduzindo entrevistas e conversas sobre os acontecimentos que fazem parte da vida dos mato-grossenses.',
    avatar: 'https://images.boatardemt.com/3e9c2e4a-cd1e-4281-b395-e3e01533a26a.webp',
  },
];

const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Luizão',
  jobTitle: 'Fundador, jornalista, repórter e apresentador',
  description: TEAM[0].bio,
  url: 'https://www.boatardemt.com/autor/luizao',
  image: 'https://images.boatardemt.com/3e9c2e4a-cd1e-4281-b395-e3e01533a26a.webp',
  worksFor: {
    '@type': 'NewsMediaOrganization',
    name: 'Boa Tarde MT',
    url: 'https://www.boatardemt.com',
  },
};

export default function EditorialPage() {
  return (
    <>
      <SEO
        title="Conselho Editorial"
        description="Quem assina o Boa Tarde MT e os princípios editoriais que guiam o jornalismo do portal de notícias de Mato Grosso."
        url="/conselho-editorial"
        structuredData={personSchema}
      />
      <div className="max-w-3xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-black text-foreground mb-1">Conselho Editorial</h1>
        <p className="text-sm text-secondary mb-8">Quem assina e os princípios que guiam o jornalismo do Boa Tarde MT</p>

        {/* Mission */}
        <div className="border-t-2 border-primary pt-4 mb-10">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-3">Nossa missão</p>
          <p className="text-base text-foreground leading-relaxed">
            O <strong>Boa Tarde MT</strong> nasceu com o compromisso de levar informação de qualidade, verificada e contextualizada ao povo mato-grossense. Acreditamos num jornalismo independente, plural e que coloca o interesse público acima de interesses políticos ou econômicos.
          </p>
          <p className="text-base text-foreground leading-relaxed mt-3">
            Cobrimos Mato Grosso com foco em Cuiabá e região metropolitana, sem perder de vista o cenário nacional que afeta diretamente a vida do estado. Somos um veículo digital, mas com os valores do jornalismo clássico: apuração rigorosa, contraditório, transparência e responsabilidade com a verdade.
          </p>
        </div>

        {/* Principles */}
        <div className="mb-10">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-4">Princípios editoriais</p>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { title: 'Independência', desc: 'Não temos vinculação partidária. Nossa linha editorial é determinada exclusivamente pelos valores jornalísticos.' },
              { title: 'Verificação', desc: 'Todo conteúdo passa por checagem antes da publicação. Corrigimos erros com transparência e agilidade.' },
              { title: 'Pluralidade', desc: 'Ouvimos diferentes fontes e perspectivas. O contraditório é direito das pessoas e dever da imprensa.' },
              { title: 'Contextualização', desc: 'Não publicamos apenas o fato — explicamos o que ele significa para Mato Grosso e seus cidadãos.' },
            ].map(p => (
              <div key={p.title} className="border border-border rounded-lg p-4">
                <p className="text-sm font-black text-primary mb-1">{p.title}</p>
                <p className="text-xs text-secondary leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Team */}
        <div className="mb-10">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-4">Direção e Redação</p>
          <div className="flex flex-col divide-y divide-border">
            {TEAM.map(member => (
              <div key={member.id} className="py-4 flex gap-4 items-start">
                <img
                  src={`${member.avatar}?w=96`}
                  alt={member.name}
                  width={48}
                  height={48}
                  className="w-12 h-12 rounded-full object-cover border border-border shrink-0"
                />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    <Link to="/autor/luizao" className="hover:text-primary hover:underline transition-colors">
                      {member.name}
                    </Link>
                  </p>
                  <p className="text-[10px] font-black text-primary uppercase tracking-wider mb-1">{member.role}</p>
                  <p className="text-xs text-secondary leading-relaxed">{member.bio}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Corrections policy */}
        <div className="border-t border-border pt-6 mb-6">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-3">Política de correções</p>
          <p className="text-sm text-secondary leading-relaxed">
            Erros acontecem. Quando identificamos ou somos comunicados de uma imprecisão, corrigimos o conteúdo com nota explícita de correção, indicando o que foi alterado e quando. Jamais excluímos um texto por pressão — se necessário, incluímos o direito de resposta. Para reportar um erro, envie e-mail para <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a> com o assunto "Correção".
          </p>
        </div>

        {/* Funding */}
        <div className="border-t border-border pt-6">
          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-3">Transparência financeira</p>
          <p className="text-sm text-secondary leading-relaxed">
            O Boa Tarde MT é financiado por publicidade digital e parcerias comerciais. Todo conteúdo patrocinado é claramente identificado como tal. Nossos anunciantes não têm influência sobre a linha editorial ou a cobertura jornalística.
          </p>
        </div>
      </div>
    </>
  );
}
