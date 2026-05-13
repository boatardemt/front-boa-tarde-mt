import { Helmet } from 'react-helmet-async';

export default function TermsPage() {
  return (
    <>
      <Helmet>
        <title>Termos de Uso — Boa Tarde MT</title>
      </Helmet>
      <div className="max-w-3xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-black text-foreground mb-1">Termos de Uso</h1>
        <p className="text-sm text-secondary mb-8">Atualizado em 13 de maio de 2026</p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">1. Aceitação</h2>
            <p className="text-secondary leading-relaxed">
              Ao acessar e utilizar o site <strong>Boa Tarde MT</strong>, você concorda com estes Termos de Uso. Caso não concorde, por favor, não utilize o serviço.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">2. Sobre o serviço</h2>
            <p className="text-secondary leading-relaxed">
              O Boa Tarde MT é um veículo de comunicação digital que publica notícias, reportagens e conteúdos informativos sobre Mato Grosso e assuntos de interesse público. O conteúdo é de natureza jornalística e não constitui aconselhamento jurídico, médico, financeiro ou de qualquer outra natureza profissional.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">3. Propriedade intelectual</h2>
            <p className="text-secondary leading-relaxed">
              Todo o conteúdo publicado no Boa Tarde MT — textos, fotografias, vídeos, logotipos e identidade visual — é protegido por direitos autorais e de propriedade intelectual. É vedada a reprodução total ou parcial sem autorização expressa e por escrito da redação, ressalvadas as hipóteses legais de citação com indicação da fonte.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">4. Uso aceitável</h2>
            <p className="text-secondary leading-relaxed mb-2">É proibido utilizar este site para:</p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Atividades ilegais ou que violem direitos de terceiros.</li>
              <li>Disseminação de desinformação ou conteúdo enganoso.</li>
              <li>Tentativas de acesso não autorizado a sistemas.</li>
              <li>Scraping automatizado sem autorização prévia.</li>
              <li>Qualquer conduta que prejudique a integridade do serviço.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">5. Links externos</h2>
            <p className="text-secondary leading-relaxed">
              O Boa Tarde MT pode conter links para sites de terceiros. Não nos responsabilizamos pelo conteúdo, políticas de privacidade ou práticas de sites externos.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">6. Disponibilidade</h2>
            <p className="text-secondary leading-relaxed">
              O serviço é disponibilizado sem garantia de disponibilidade contínua. Podemos interromper, modificar ou encerrar o serviço a qualquer momento sem aviso prévio.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">7. Limitação de responsabilidade</h2>
            <p className="text-secondary leading-relaxed">
              O Boa Tarde MT não se responsabiliza por danos diretos, indiretos, incidentais ou consequentes decorrentes do uso ou impossibilidade de uso do site ou de seu conteúdo.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">8. Lei aplicável</h2>
            <p className="text-secondary leading-relaxed">
              Estes termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro da comarca de Cuiabá/MT para dirimir eventuais litígios.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">9. Contato</h2>
            <p className="text-secondary leading-relaxed">
              Dúvidas sobre estes termos: <a href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com.br'}`} className="text-primary hover:underline">{import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com.br'}</a>
            </p>
          </section>

        </div>
      </div>
    </>
  );
}
