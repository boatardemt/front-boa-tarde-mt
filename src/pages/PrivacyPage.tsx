import { Helmet } from 'react-helmet-async';

export default function PrivacyPage() {
  return (
    <>
      <Helmet>
        <title>Política de Privacidade — Boa Tarde MT</title>
      </Helmet>
      <div className="max-w-3xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-black text-foreground mb-1">Política de Privacidade</h1>
        <p className="text-sm text-secondary mb-8">Atualizado em 13 de maio de 2026</p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">1. Quem somos</h2>
            <p className="text-secondary leading-relaxed">
              O <strong>Boa Tarde MT</strong> é um veículo de comunicação digital sediado em Cuiabá, Mato Grosso, dedicado à cobertura jornalística local, estadual e nacional. Esta Política de Privacidade descreve como coletamos, utilizamos e protegemos os dados pessoais dos nossos leitores e usuários, em conformidade com a <strong>Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018)</strong>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">2. Dados que coletamos</h2>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li><strong>Newsletter:</strong> endereço de e-mail fornecido voluntariamente ao se inscrever.</li>
              <li><strong>Navegação:</strong> dados técnicos como endereço IP, tipo de navegador, páginas visitadas e tempo de permanência, coletados automaticamente para fins analíticos.</li>
              <li><strong>Fale Conosco:</strong> nome e e-mail informados no formulário de contato.</li>
              <li><strong>Cookies:</strong> utilizamos cookies próprios para funcionamento do site e cookies analíticos para entender o comportamento dos leitores. Veja nossa <a href="/cookies" className="text-primary hover:underline">Política de Cookies</a>.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">3. Finalidade do tratamento</h2>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Envio de boletins informativos (newsletter) — base legal: <em>consentimento</em>.</li>
              <li>Análise de audiência e melhoria do serviço — base legal: <em>legítimo interesse</em>.</li>
              <li>Atendimento a solicitações de contato — base legal: <em>execução de procedimentos preliminares</em>.</li>
              <li>Cumprimento de obrigações legais quando exigido por autoridade competente.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">4. Compartilhamento de dados</h2>
            <p className="text-secondary leading-relaxed">
              Não vendemos, alugamos ou compartilhamos dados pessoais com terceiros para fins comerciais. Podemos compartilhar dados estritamente necessários com provedores de serviço (hospedagem, análise de audiência) que operem sob contratos com cláusulas de proteção de dados equivalentes a esta política.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">5. Seus direitos (LGPD)</h2>
            <p className="text-secondary leading-relaxed mb-2">Você tem direito a:</p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Confirmar a existência de tratamento de seus dados.</li>
              <li>Acessar, corrigir ou solicitar a exclusão dos seus dados.</li>
              <li>Revogar o consentimento a qualquer momento.</li>
              <li>Solicitar a portabilidade dos dados.</li>
              <li>Opor-se a tratamento realizado com fundamento em legítimo interesse.</li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              Para exercer seus direitos, entre em contato pelo e-mail: <a href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com.br'}`} className="text-primary hover:underline">{import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com.br'}</a>.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">6. Retenção de dados</h2>
            <p className="text-secondary leading-relaxed">
              Os dados são mantidos pelo tempo necessário à finalidade para a qual foram coletados ou enquanto houver obrigação legal de guarda. Dados de newsletter são excluídos imediatamente após o cancelamento da inscrição.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">7. Segurança</h2>
            <p className="text-secondary leading-relaxed">
              Adotamos medidas técnicas e administrativas para proteger os dados pessoais contra acesso não autorizado, destruição, perda, alteração ou comunicação indevida.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">8. Alterações nesta política</h2>
            <p className="text-secondary leading-relaxed">
              Esta política pode ser atualizada periodicamente. A data de revisão estará sempre indicada no topo desta página. Recomendamos a leitura periódica.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black text-foreground mb-2">9. Contato e Encarregado (DPO)</h2>
            <p className="text-secondary leading-relaxed">
              Para dúvidas, solicitações ou reclamações relacionadas a esta política, entre em contato:<br />
              E-mail: <a href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com.br'}`} className="text-primary hover:underline">{import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com.br'}</a>
            </p>
          </section>

        </div>
      </div>
    </>
  );
}
