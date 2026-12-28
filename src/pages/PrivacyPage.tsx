import SEO from '../components/SEO';
import { removeConsent } from '../lib/cookieConsent';

export default function PrivacyPage() {
  function handleWithdraw() {
    removeConsent();
    window.location.reload();
  }

  return (
    <>
      <SEO
        title="Política de Privacidade"
        description="Política de privacidade do Boa Tarde MT — como coletamos, usamos e protegemos seus dados."
        url="/privacidade"
      />
      <div className="max-w-3xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-semibold text-foreground mb-1">Política de Privacidade</h1>
        <p className="text-sm text-secondary mb-8">Atualizado em 25 de maio de 2026</p>

        <details id="sumario" className="scroll-mt-24 mb-6 border-y border-border py-4">
          <summary className="cursor-pointer font-semibold">Nesta página</summary>
          <ul className="pt-4 space-y-2 text-primary">
              <li><a href="#item-1" className="hover:underline">1. Quem somos (Controlador)</a></li>
              <li><a href="#item-2" className="hover:underline">2. Dados que coletamos</a></li>
              <li><a href="#item-3" className="hover:underline">3. Finalidade do tratamento</a></li>
              <li><a href="#item-4" className="hover:underline">4. Cookies e ferramentas de análise</a></li>
              <li><a href="#item-5" className="hover:underline">5. Compartilhamento de dados</a></li>
              <li><a href="#item-6" className="hover:underline">6. Seus direitos (LGPD)</a></li>
              <li><a href="#item-7" className="hover:underline">7. Retirada de consentimento de cookies</a></li>
              <li><a href="#item-8" className="hover:underline">8. Publicidade e anunciantes</a></li>
              <li><a href="#item-9" className="hover:underline">9. Cancelamento da newsletter</a></li>
              <li><a href="#item-10" className="hover:underline">10. Retenção de dados</a></li>
              <li><a href="#item-11" className="hover:underline">11. Segurança</a></li>
              <li><a href="#item-12" className="hover:underline">12. Alterações nesta política</a></li>
              <li><a href="#item-13" className="hover:underline">13. Contato e Encarregado (DPO)</a></li>
          </ul>
        </details>
        <div className="reading prose prose-sm max-w-none text-foreground space-y-8">

          <section>
            <h2 id="item-1" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">1. Quem somos (Controlador)</h2>
            <p className="text-secondary leading-relaxed">
              O <strong>Boa Tarde MT</strong> é um veículo de comunicação digital sediado em Cuiabá, Mato Grosso,
              dedicado à cobertura jornalística local, estadual e nacional.
            </p>
            <ul className="list-none pl-0 text-secondary space-y-0.5 leading-relaxed mt-2">
              <li><strong>Controlador:</strong> Luis Eduardo Gomes de Souza</li>
              <li><strong>CNPJ:</strong> 52.900.447/0001-10</li>
              <li><strong>Sede:</strong> Cuiabá, Mato Grosso — Brasil</li>
              <li>
                <strong>E-mail:</strong>{' '}
                <a
                  href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}`}
                  className="text-primary hover:underline"
                >
                  {import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}
                </a>
              </li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              Esta Política de Privacidade descreve como coletamos, utilizamos e protegemos os dados pessoais
              dos nossos leitores e usuários, em conformidade com a{' '}
              <strong>Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018)</strong>.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-2" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">2. Dados que coletamos</h2>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>
                <strong>Newsletter:</strong> endereço de e-mail fornecido voluntariamente ao se inscrever,
                data e hora do consentimento (<em>consent_at</em>) e IP anonimizado (<em>último octeto IPv4
                zerado; prefixo /48 para IPv6</em>) — registrados para fins de accountability conforme Art. 6°, X, LGPD.
              </li>
              <li>
                <strong>Navegação (somente com seu consentimento):</strong> IP anonimizado, páginas visitadas,
                tempo de sessão e tipo de dispositivo — coletados apenas se você aceitar cookies analíticos.
                Nenhum dado pessoal identificável é coletado por essas ferramentas.
              </li>
              <li><strong>Fale Conosco:</strong> nome e e-mail informados no formulário de contato.</li>
              <li>
                <strong>Comentários em notícias:</strong> nome, e-mail e texto enviados voluntariamente.
                O nome e o comentário aprovado ficam visíveis publicamente; o e-mail não é exibido.
              </li>
              <li>
                <strong>Publicidade (anúncios em banner):</strong> ao exibir banners de anunciantes, o servidor
                que hospeda a imagem do anúncio pode registrar seu endereço IP e outros metadados da requisição
                HTTP. O Boa Tarde MT não controla esse processamento, que ocorre nos sistemas do anunciante.
                Cliques em anúncios redirecionam para sites de terceiros, regidos pelas suas próprias políticas
                de privacidade.
              </li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-3" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">3. Finalidade do tratamento</h2>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Envio de boletins informativos (newsletter) — base legal: <em>consentimento (Art. 7°, I, LGPD)</em>.</li>
              <li>Análise de audiência e melhoria do serviço — base legal: <em>consentimento explícito (Art. 7°, I, LGPD)</em>.</li>
              <li>Atendimento a solicitações de contato — base legal: <em>execução de procedimentos preliminares</em>.</li>
              <li>
                Recebimento, moderação e exibição de comentários em notícias. O e-mail é usado pela equipe
                para administrar a moderação e prevenir abuso, e permanece restrito ao painel administrativo.
              </li>
              <li>
                Exibição de publicidade (banners) configurada pela equipe editorial do Boa Tarde MT —
                base legal: <em>legítimo interesse do controlador (Art. 7°, IX, LGPD)</em>, na viabilização
                econômica do serviço jornalístico gratuito. Os banners não utilizam perfis comportamentais
                do usuário para segmentação.
              </li>
              <li>Cumprimento de obrigações legais quando exigido por autoridade competente.</li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-4" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">4. Cookies e ferramentas de análise</h2>
            <p className="text-secondary leading-relaxed mb-2">
              Utilizamos as seguintes ferramentas analíticas, <strong>somente após seu consentimento explícito</strong>:
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-2 leading-relaxed">
              <li>
                <strong>Google Analytics</strong> (Google LLC, EUA) — coleta dados de navegação anonimizados
                (páginas, sessões, tipo de dispositivo). Cookies podem durar até 2 anos. Mais informações:&nbsp;
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  policies.google.com/privacy
                </a>.
              </li>
              <li>
                <strong>Vercel Analytics</strong> (Vercel Inc., EUA) — análise de desempenho e tráfego por sessão,
                sem cookies persistentes.
              </li>
              <li>
                <strong>Microsoft Clarity</strong> (Microsoft Corporation, EUA) — mapas de calor e gravações de
                sessão anonimizadas para entender como visitantes navegam pelo site. Mais informações:&nbsp;
                <a href="https://privacy.microsoft.com/pt-br/privacystatement" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  privacy.microsoft.com
                </a>.
              </li>
              <li>
                <strong>Vercel Speed Insights</strong> (Vercel Inc., EUA) — métricas de performance da página
                (Web Vitals), sem dados pessoais identificáveis.
              </li>
              <li>
                <strong>Banners publicitários</strong> — os anúncios exibidos no site são gerenciados pela
                redação do Boa Tarde MT e não envolvem redes de publicidade comportamental de terceiros
                (como Google AdSense ou Meta Ads). As imagens dos anúncios podem ser servidas a partir
                de servidores dos anunciantes; nesses casos, o servidor do anunciante recebe seu endereço IP
                como parte da requisição HTTP normal do navegador. Esse tratamento ocorre na base legal de
                <em> legítimo interesse</em> e independe de consentimento de cookies.
              </li>
            </ul>
            <p className="text-secondary leading-relaxed mt-3">
              Se você recusar ou ainda não tiver respondido ao banner de cookies, as ferramentas analíticas
              (Google Analytics, Vercel Analytics, Speed Insights, Microsoft Clarity) não serão carregadas. Os banners
              publicitários continuam sendo exibidos, pois fazem parte da estrutura editorial do site.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-5" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">5. Compartilhamento de dados</h2>
            <p className="text-secondary leading-relaxed">
              Não vendemos, alugamos ou compartilhamos dados pessoais com terceiros para fins comerciais.
              Os dados analíticos são processados pelos provedores listados na seção 4, sob suas próprias
              políticas de privacidade, apenas quando você consentir. Os anunciantes cujos banners são
              exibidos no site podem receber seu endereço IP indiretamente por meio do carregamento das
              imagens hospedadas em seus servidores; esse processamento é realizado por eles, não pelo
              Boa Tarde MT, e está sujeito às políticas de privacidade de cada anunciante.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-6" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">6. Seus direitos (LGPD)</h2>
            <p className="text-secondary leading-relaxed mb-2">Você tem direito a:</p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Confirmar a existência de tratamento de seus dados.</li>
              <li>Acessar, corrigir ou solicitar a exclusão dos seus dados.</li>
              <li>Revogar o consentimento a qualquer momento.</li>
              <li>Solicitar a portabilidade dos dados.</li>
              <li>Opor-se a tratamento realizado com fundamento em legítimo interesse.</li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              Para exercer seus direitos, entre em contato pelo e-mail:{' '}
              <a
                href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}`}
                className="text-primary hover:underline"
              >
                {import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}
              </a>.{' '}
              Respondemos em até <strong>15 dias úteis</strong>, conforme Art. 18 da LGPD.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-7" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">7. Retirada de consentimento de cookies</h2>
            <p className="text-secondary leading-relaxed mb-3">
              Você pode retirar seu consentimento para cookies analíticos a qualquer momento. Após retirar,
              Google Analytics, Vercel Analytics, Speed Insights e Microsoft Clarity não serão mais carregados.
            </p>
            <button
              onClick={handleWithdraw}
              className="px-5 py-2 rounded-md border border-primary text-sm font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
            >
              Retirar consentimento
            </button>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-8" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">8. Publicidade e anunciantes</h2>
            <p className="text-secondary leading-relaxed mb-2">
              O Boa Tarde MT exibe banners publicitários para viabilizar a oferta gratuita do conteúdo
              jornalístico. Sobre esses anúncios:
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>
                Os banners são <strong>selecionados e configurados pela redação</strong>, sem uso de perfis
                comportamentais de navegação do usuário para segmentação. Não operamos redes de publicidade
                programática ou comportamental.
              </li>
              <li>
                As imagens dos anúncios podem ser hospedadas em servidores dos próprios anunciantes.
                Ao carregar a página, seu navegador pode fazer uma requisição direta a esses servidores,
                transmitindo dados técnicos como endereço IP e cabeçalhos HTTP. Esse processamento
                é realizado pelo anunciante e não pelo Boa Tarde MT.
              </li>
              <li>
                Ao <strong>clicar em um anúncio</strong>, você será redirecionado para o site do anunciante,
                que possui sua própria política de privacidade. Recomendamos consultar essas políticas
                antes de fornecer quaisquer dados pessoais no site de destino.
              </li>
              <li>
                Para <strong>solicitar a remoção de um anúncio</strong> ou relatar conteúdo publicitário
                inadequado, entre em contato pelo e-mail{' '}
                <a
                  href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}`}
                  className="text-primary hover:underline"
                >
                  {import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}
                </a>.
              </li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-9" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">9. Cancelamento da newsletter</h2>
            <p className="text-secondary leading-relaxed mb-2">
              Você pode cancelar a newsletter a qualquer momento, gratuitamente, por qualquer destes meios:
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>
                <strong>Link de descadastro</strong> presente no rodapé de cada e-mail da newsletter
                — cancelamento imediato e automático, sem necessidade de login.
              </li>
              <li>
                Envie e-mail para{' '}
                <a
                  href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}?subject=Cancelar%20newsletter`}
                  className="text-primary hover:underline"
                >
                  {import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}
                </a>{' '}
                com o assunto <strong>"Cancelar newsletter"</strong>.
              </li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              O cancelamento via link é imediato. Via e-mail, processado em até 5 dias úteis.
              Seu endereço será removido permanentemente da base.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-10" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">10. Retenção de dados</h2>
            <p className="text-secondary leading-relaxed">
              Os dados são mantidos pelo tempo necessário à finalidade para a qual foram coletados ou enquanto houver
              obrigação legal de guarda. Dados de newsletter são excluídos imediatamente após o cancelamento da inscrição.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-11" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">11. Segurança</h2>
            <p className="text-secondary leading-relaxed">
              Adotamos medidas técnicas e administrativas para proteger os dados pessoais contra acesso não autorizado,
              destruição, perda, alteração ou comunicação indevida.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-12" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">12. Alterações nesta política</h2>
            <p className="text-secondary leading-relaxed">
              Esta política pode ser atualizada periodicamente. A data de revisão estará sempre indicada no topo
              desta página. Recomendamos a leitura periódica.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-13" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">13. Contato e Encarregado (DPO)</h2>
            <p className="text-secondary leading-relaxed mb-2">
              Para dúvidas, solicitações de exercício de direitos ou reclamações relacionadas a esta política,
              entre em contato com o Encarregado pelo Tratamento de Dados Pessoais (Art. 41, LGPD):
            </p>
            <ul className="list-none pl-0 text-secondary space-y-0.5 leading-relaxed">
              <li><strong>Encarregado (DPO):</strong> Luis Eduardo Gomes de Souza</li>
              <li>
                <strong>E-mail:</strong>{' '}
                <a
                  href={`mailto:${import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}`}
                  className="text-primary hover:underline"
                >
                  {import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com'}
                </a>
              </li>
              <li><strong>CNPJ:</strong> 52.900.447/0001-10</li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              Respondemos em até <strong>15 dias úteis</strong> (Art. 18, LGPD).
              Caso não obtenha resposta satisfatória, você pode contatar a{' '}
              <strong>ANPD — Autoridade Nacional de Proteção de Dados</strong>{' '}
              em{' '}
              <a
                href="https://www.gov.br/anpd/pt-br"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                gov.br/anpd
              </a>.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

        </div>
      </div>
    </>
  );
}
