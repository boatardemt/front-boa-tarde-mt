import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com';

export default function TermsPage() {
  return (
    <>
      <SEO
        title="Termos de Uso"
        description="Termos de uso do portal Boa Tarde MT — condições de acesso e utilização do site."
        url="/termos"
      />
      <div className="max-w-3xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-semibold text-foreground mb-1">Termos de Uso</h1>
        <p className="text-sm text-secondary mb-8">Atualizado em 25 de maio de 2026</p>

        <details id="sumario" className="scroll-mt-24 mb-6 border-y border-border py-4">
          <summary className="cursor-pointer font-semibold">Nesta página</summary>
          <ul className="pt-4 space-y-2 text-primary">
              <li><a href="#item-1" className="hover:underline">1. Aceitação</a></li>
              <li><a href="#item-2" className="hover:underline">2. Sobre o serviço e o controlador</a></li>
              <li><a href="#item-3" className="hover:underline">3. Propriedade intelectual</a></li>
              <li><a href="#item-4" className="hover:underline">4. Uso aceitável</a></li>
              <li><a href="#item-5" className="hover:underline">5. Newsletter</a></li>
              <li><a href="#item-6" className="hover:underline">6. Cookies, publicidade e dados analíticos</a></li>
              <li><a href="#item-7" className="hover:underline">7. Publicidade</a></li>
              <li><a href="#item-8" className="hover:underline">8. Proteção de dados pessoais (LGPD)</a></li>
              <li><a href="#item-9" className="hover:underline">9. Links externos</a></li>
              <li><a href="#item-10" className="hover:underline">10. Disponibilidade</a></li>
              <li><a href="#item-11" className="hover:underline">11. Limitação de responsabilidade</a></li>
              <li><a href="#item-12" className="hover:underline">12. Alterações nestes termos</a></li>
              <li><a href="#item-13" className="hover:underline">13. Lei aplicável e foro</a></li>
              <li><a href="#item-14" className="hover:underline">14. Contato</a></li>
          </ul>
        </details>
        <div className="reading prose prose-sm max-w-none text-foreground space-y-8">

          <section>
            <h2 id="item-1" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">1. Aceitação</h2>
            <p className="text-secondary leading-relaxed">
              Ao acessar e utilizar o site <strong>Boa Tarde MT</strong>, você declara ter lido,
              compreendido e concordado com estes Termos de Uso, com nossa{' '}
              <Link to="/privacidade" className="text-primary hover:underline">Política de Privacidade</Link> e
              com a legislação brasileira aplicável, em especial a{' '}
              <strong>Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018)</strong> e o{' '}
              <strong>Marco Civil da Internet (Lei nº 12.965/2014)</strong>.
              Caso não concorde, por favor, não utilize o serviço.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-2" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">2. Sobre o serviço e o controlador</h2>
            <p className="text-secondary leading-relaxed mb-2">
              O <strong>Boa Tarde MT</strong> é um veículo de comunicação digital sediado em Cuiabá, Mato Grosso,
              dedicado à cobertura jornalística local, estadual e nacional. O conteúdo publicado é de natureza
              exclusivamente jornalística e não constitui aconselhamento jurídico, médico, financeiro ou de qualquer
              outra natureza profissional. O acesso ao conteúdo editorial é gratuito.
            </p>
            <ul className="list-none pl-0 text-secondary space-y-0.5 leading-relaxed">
              <li><strong>Responsável:</strong> Luis Eduardo Gomes de Souza</li>
              <li><strong>CNPJ:</strong> 52.900.447/0001-10</li>
              <li><strong>Sede:</strong> Cuiabá, Mato Grosso — Brasil</li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-3" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">3. Propriedade intelectual</h2>
            <p className="text-secondary leading-relaxed">
              Todo o conteúdo publicado no Boa Tarde MT — textos, fotografias, vídeos, logotipos e identidade visual —
              é protegido pela <strong>Lei de Direitos Autorais (Lei nº 9.610/1998)</strong> e demais normas de
              propriedade intelectual. É vedada a reprodução total ou parcial sem autorização expressa e por escrito
              da redação, ressalvadas as hipóteses legais de citação com indicação da fonte conforme o art. 46 da
              Lei nº 9.610/1998.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-4" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">4. Uso aceitável</h2>
            <p className="text-secondary leading-relaxed mb-2">
              Nos termos do art. 3º e art. 4º do Marco Civil da Internet, é proibido utilizar este site para:
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Atividades ilegais ou que violem direitos de terceiros.</li>
              <li>Disseminação de desinformação, conteúdo enganoso ou que atente contra a honra e imagem de pessoas.</li>
              <li>Tentativas de acesso não autorizado a sistemas, servidores ou bases de dados.</li>
              <li>Coleta automatizada de dados (<em>scraping</em>) sem autorização prévia por escrito da redação.</li>
              <li>Qualquer conduta que prejudique a disponibilidade, integridade ou confidencialidade do serviço.</li>
              <li>Violação de dados pessoais de terceiros ou prática de atos contrários à LGPD.</li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-5" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">5. Newsletter</h2>
            <p className="text-secondary leading-relaxed mb-2">
              O serviço de newsletter é opcional e destinado exclusivamente a <strong>maiores de 18 anos</strong>.
              Ao se inscrever, você:
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>
                Consente com o recebimento de e-mails com conteúdo editorial do Boa Tarde MT, com base legal
                no <strong>Art. 7°, I, da LGPD</strong> (consentimento).
              </li>
              <li>
                Autoriza o armazenamento do seu endereço de e-mail exclusivamente para esta finalidade.
              </li>
              <li>
                Pode cancelar a inscrição a qualquer momento, gratuitamente, clicando no{' '}
                <strong>link de descadastro</strong> no rodapé de qualquer e-mail recebido
                (cancelamento imediato e automático) ou enviando mensagem para{' '}
                <a href={`mailto:${CONTACT_EMAIL}?subject=Cancelar%20newsletter`} className="text-primary hover:underline">
                  {CONTACT_EMAIL}
                </a>{' '}
                com o assunto <strong>"Cancelar newsletter"</strong> — Art. 8°, §5°, LGPD.
              </li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              Seu e-mail não será compartilhado com terceiros para fins comerciais nem utilizado para
              qualquer finalidade além do envio da newsletter.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-6" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">6. Cookies, publicidade e dados analíticos</h2>
            <p className="text-secondary leading-relaxed mb-2">
              Este site utiliza cookies analíticos (Google Analytics e Vercel Analytics) exclusivamente com seu
              consentimento prévio, conforme Art. 7°, I, da LGPD. Nenhum dado analítico é coletado antes do
              seu aceite.
            </p>
            <p className="text-secondary leading-relaxed mb-2">
              O site também exibe <strong>banners publicitários</strong> configurados pela equipe editorial,
              como meio de viabilizar a oferta gratuita do conteúdo. Esses anúncios não utilizam perfis
              comportamentais de navegação do usuário. Imagens de anúncios podem ser carregadas diretamente
              de servidores dos anunciantes, que processam dados técnicos da requisição (como endereço IP)
              conforme suas próprias políticas de privacidade. Ao clicar em um anúncio, você é redirecionado
              para o site do anunciante, que possui termos e políticas próprios.
            </p>
            <p className="text-secondary leading-relaxed">
              Você pode rejeitar ou retirar o consentimento de cookies analíticos a qualquer momento.
              Para detalhes completos sobre cookies, publicidade e como exercer seus direitos, consulte nossa{' '}
              <Link to="/privacidade" className="text-primary hover:underline">Política de Privacidade</Link>.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-7" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">7. Publicidade</h2>
            <p className="text-secondary leading-relaxed mb-2">
              O Boa Tarde MT exibe anúncios em banner como forma de sustentação econômica do veículo.
              Ao utilizar o site, você declara ciência de que:
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>
                Os anúncios são <strong>selecionados e publicados pela redação</strong>; o Boa Tarde MT
                não realiza publicidade programática ou segmentação comportamental.
              </li>
              <li>
                O Boa Tarde MT <strong>não se responsabiliza</strong> pelo conteúdo, produtos, serviços ou
                práticas de privacidade dos sites de anunciantes acessados via clique nos banners.
              </li>
              <li>
                Caso identifique um anúncio com conteúdo enganoso, ilegal ou inadequado, entre em contato
                pelo e-mail{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
                  {CONTACT_EMAIL}
                </a>{' '}
                para que a situação seja avaliada e, se necessário, o anúncio seja removido.
              </li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-8" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">8. Proteção de dados pessoais (LGPD)</h2>
            <p className="text-secondary leading-relaxed mb-2">
              O tratamento de dados pessoais realizado pelo Boa Tarde MT obedece à LGPD (Lei nº 13.709/2018).
              Como titular de dados, você tem direito a (Art. 18, LGPD):
            </p>
            <ul className="list-disc pl-5 text-secondary space-y-1 leading-relaxed">
              <li>Confirmar a existência de tratamento e acessar seus dados.</li>
              <li>Solicitar correção de dados incompletos, inexatos ou desatualizados.</li>
              <li>Solicitar anonimização, bloqueio ou eliminação de dados desnecessários.</li>
              <li>Revogar o consentimento a qualquer momento, sem prejuízo.</li>
              <li>Solicitar a portabilidade dos seus dados.</li>
            </ul>
            <p className="text-secondary leading-relaxed mt-2">
              Exercício de direitos e informações completas:{' '}
              <Link to="/privacidade" className="text-primary hover:underline">Política de Privacidade</Link>.
              Respondemos em até <strong>15 dias úteis</strong> (Art. 18, LGPD).
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-9" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">9. Links externos</h2>
            <p className="text-secondary leading-relaxed">
              O Boa Tarde MT pode conter links para sites de terceiros. Não nos responsabilizamos pelo conteúdo,
              políticas de privacidade ou práticas de sites externos, conforme art. 19 do Marco Civil da Internet.
              A inclusão de um link não implica endosso do conteúdo vinculado.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-10" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">10. Disponibilidade</h2>
            <p className="text-secondary leading-relaxed">
              O serviço é disponibilizado sem garantia de disponibilidade contínua, ininterrupta ou livre de erros.
              Podemos interromper, modificar ou encerrar funcionalidades a qualquer momento, sem aviso prévio,
              por razões técnicas, editoriais ou legais.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-11" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">11. Limitação de responsabilidade</h2>
            <p className="text-secondary leading-relaxed">
              O Boa Tarde MT não se responsabiliza por danos diretos, indiretos, incidentais ou consequentes
              decorrentes do uso ou impossibilidade de uso do site, do conteúdo editorial ou dos serviços
              oferecidos, na extensão máxima permitida pela legislação brasileira.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-12" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">12. Alterações nestes termos</h2>
            <p className="text-secondary leading-relaxed">
              Estes Termos de Uso podem ser revisados periodicamente. Alterações relevantes serão comunicadas
              com destaque no site. A data de atualização estará sempre indicada no topo desta página.
              O uso continuado do serviço após alterações constitui aceitação dos novos termos.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-13" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">13. Lei aplicável e foro</h2>
            <p className="text-secondary leading-relaxed">
              Estes termos são regidos pelas leis da República Federativa do Brasil, especialmente a LGPD
              (Lei nº 13.709/2018), o Marco Civil da Internet (Lei nº 12.965/2014) e o Código de Defesa
              do Consumidor (Lei nº 8.078/1990), no que couber. Fica eleito o foro da comarca de{' '}
              <strong>Cuiabá/MT</strong> para dirimir eventuais litígios, ressalvadas as hipóteses de
              competência exclusiva previstas em lei.
            </p>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

          <section>
            <h2 id="item-14" className="scroll-mt-24 text-lg font-semibold text-foreground mb-2">14. Contato</h2>
            <p className="text-secondary leading-relaxed mb-2">
              Dúvidas sobre estes Termos de Uso ou sobre o tratamento de dados pessoais:
            </p>
            <ul className="list-none pl-0 text-secondary space-y-0.5 leading-relaxed">
              <li><strong>Responsável / DPO:</strong> Luis Eduardo Gomes de Souza</li>
              <li>
                <strong>E-mail:</strong>{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li><strong>CNPJ:</strong> 52.900.447/0001-10</li>
            </ul>          <a href="#sumario" className="inline-block pt-3 text-sm text-primary underline">Voltar ao início</a>
          </section>

        </div>
      </div>
    </>
  );
}
