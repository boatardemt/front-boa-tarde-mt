import SEO from '../components/SEO';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com';

export default function CorrectionsPage() {
  return (
    <>
      <SEO
        title="Política de Correções"
        description="Como o Boa Tarde MT corrige erros, atualiza matérias e registra erratas — nosso compromisso com a precisão jornalística."
        url="/correcoes"
      />
      <div className="max-w-3xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-semibold text-foreground mb-1">Política de Correções</h1>
        <p className="text-sm text-secondary mb-8">
          Nosso compromisso com a precisão e a transparência
        </p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">
          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">1. Compromisso com a precisão</h2>
            <p className="text-secondary leading-relaxed">
              O Boa Tarde MT trabalha para publicar informações precisas e verificadas. Quando
              um erro é identificado — seja por nossa equipe, por leitores ou pelas fontes —
              corrigimos a informação o mais rápido possível e de forma transparente.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">2. Como solicitar uma correção</h2>
            <a className="inline-block py-2 text-primary underline" href={`mailto:${CONTACT_EMAIL}?subject=Correção&body=Link%20da%20matéria%3A%20%0ATrecho%3A%20%0AFonte%3A%20`}>Solicitar correção por e-mail</a>
            <p className="text-secondary leading-relaxed">
              Se você identificou um erro factual em qualquer matéria, entre em contato pelo
              e-mail{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
                {CONTACT_EMAIL}
              </a>{' '}
              informando o link da matéria, o trecho incorreto e, se possível, a informação
              correta com a respectiva fonte. Toda solicitação é analisada pela redação.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">3. Como registramos as correções</h2>
            <p className="text-secondary leading-relaxed">
              Ao corrigir uma matéria já publicada, atualizamos o conteúdo e a data de
              modificação do artigo. Correções de erros factuais relevantes são sinalizadas
              no corpo da matéria, deixando claro o que foi alterado e quando. Pequenos ajustes
              de digitação ou formatação podem ser feitos sem nota, desde que não alterem o
              sentido da informação.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">4. Atualizações de matérias em desenvolvimento</h2>
            <p className="text-secondary leading-relaxed">
              Notícias em andamento podem ser atualizadas à medida que novas informações são
              apuradas. Nesses casos, a data de atualização da matéria é alterada para refletir
              a versão mais recente do conteúdo.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground mb-2">5. Direito de resposta</h2>
            <p className="text-secondary leading-relaxed">
              Pessoas ou instituições citadas em nossas matérias que se considerem prejudicadas
              por informação incorreta ou imprecisa têm direito de resposta. Solicitações devem
              ser enviadas para{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
                {CONTACT_EMAIL}
              </a>{' '}
              e são avaliadas pela redação conforme a legislação aplicável.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
