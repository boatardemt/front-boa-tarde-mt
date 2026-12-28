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
      <h1 className="mb-6 md:mb-8 text-2xl sm:text-3xl md:text-4xl font-semibold leading-tight">Sobre o Boa Tarde MT</h1>
      <div className="prose prose-lg dark:prose-invert">
        <p className="mb-6 text-lg text-secondary">
          O Boa Tarde MT cobre Cuiabá, a região metropolitana e o interior de Mato Grosso. Acompanhamos também as notícias do Brasil e do mundo que afetam a vida no estado.
        </p>
        <h2 className="text-2xl mb-3">Nossa missão</h2>
        <p className="text-lg mb-4">Explicar o que acontece em Mato Grosso com precisão, contexto e espaço para ouvir os envolvidos.</p>
        <a href="/conselho-editorial" className="text-primary underline">Conheça a equipe e os princípios editoriais</a>
        <h2 className="mt-8 mb-3 text-2xl">Contato</h2>
        <p className="mb-4"><a href="/contato" className="text-primary underline">Sugerir uma pauta</a> ou <a href="/correcoes" className="text-primary underline">solicitar uma correção</a></p>
        <div className="flex flex-col gap-2">
          <a href="mailto:contato@boatardemt.com">contato@boatardemt.com</a>
          <a href="mailto:redacao@boatardemt.com">redacao@boatardemt.com</a>
          <a href="tel:+5565996157094">(65) 99615-7094</a>
        </div>
      </div>
      </div>
    </>
  );
}
