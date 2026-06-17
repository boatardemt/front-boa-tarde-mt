import SEO from '../components/SEO';

export default function AboutPage() {
  return (
    <>
      <SEO
        title="Sobre"
        description="Conheça o Boa Tarde MT — portal de notícias de Mato Grosso, nossa missão e nosso compromisso com o jornalismo de qualidade."
        url="/about"
      />
      <div className="mx-auto max-w-3xl py-12">
      <h1 className="mb-6 md:mb-8 text-2xl sm:text-3xl md:text-4xl font-black leading-tight">Sobre o Boa Tarde MT</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p className="mb-6 text-lg text-secondary">
          O Boa Tarde MT é a sua fonte confiável para as últimas notícias do Mato Grosso, do Brasil e do mundo. 
          Nossa equipe de jornalistas dedicados trabalha 24 horas por dia para trazer a você uma cobertura aprofundada, 
          análises imparciais e reportagens investigativas sobre os assuntos que mais importam.
        </p>
        <h2 className="mb-4 mt-8 text-2xl font-bold">Nossa Missão</h2>
        <p className="mb-6 text-lg text-secondary">
          Fornecer informações precisas, rápidas e relevantes, capacitando nossos leitores a tomarem decisões bem informadas 
          em suas vidas pessoais e profissionais. Adotamos o mais alto padrão de ética jornalística em tudo o que fazemos.
        </p>
        <h2 className="mb-4 mt-8 text-2xl font-bold">Contato</h2>
        <p className="mb-6 text-lg text-secondary">
          Tem alguma dica ou pergunta para a nossa equipe? Entre em contato conosco:
          <br />
          Email: 

          contato@boatardemt.com
          redacao@boatardemt.com
          
          <br />
          Telefone: (65) 99615-7094
        </p>
      </div>
      </div>
    </>
  );
}
