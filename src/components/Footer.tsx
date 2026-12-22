import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="w-full border-t border-border bg-surface py-5 md:py-8">
      <div className="container mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 md:gap-6 px-4 md:flex-row md:px-6 text-sm">
        <Link to="/">
          <img src={`${import.meta.env.VITE_DEFAULT_IMAGE ?? 'https://images.boatardemt.com/3bb695ad-c6fb-4be3-9613-6604118a2da3.webp'}?w=112`} alt="Boa Tarde MT" width={56} height={56} className="w-10 h-10 md:w-14 md:h-14 object-contain" />
        </Link>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-secondary text-xs md:text-sm">
          <Link to="/privacidade" className="inline-flex items-center min-h-11 px-1.5 py-1 hover:text-primary hover:underline transition-colors">Privacidade</Link>
          <span className="text-border">·</span>
          <Link to="/termos" className="inline-flex items-center min-h-11 px-1.5 py-1 hover:text-primary hover:underline transition-colors">Termos</Link>
          <span className="text-border">·</span>
          <Link to="/contato" className="inline-flex items-center min-h-11 px-1.5 py-1 hover:text-primary hover:underline transition-colors">Contato</Link>
          <span className="text-border">·</span>
          <Link to="/conselho-editorial" className="inline-flex items-center min-h-11 px-1.5 py-1 hover:text-primary hover:underline transition-colors">Conselho Editorial</Link>
          <span className="text-border">·</span>
          <Link to="/correcoes" className="inline-flex items-center min-h-11 px-1.5 py-1 hover:text-primary hover:underline transition-colors">Correções</Link>
        </div>
        <div className="flex flex-col items-center gap-1 text-secondary md:items-end text-xs">
          <span>© 2026 Boa Tarde MT. Todos os direitos reservados.</span>
          <Link to="/admin" className="sm:border-l sm:pl-4 border-border inline-flex items-center min-h-11 px-1.5 py-1 hover:text-primary hover:underline transition-colors">Acesso da equipe</Link>
        </div>
      </div>
    </footer>
  );
}
