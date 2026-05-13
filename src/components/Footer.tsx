import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="w-full border-t border-border bg-surface py-8">
      <div className="container mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 md:flex-row md:px-6 text-sm">
        <Link to="/">
          <img src="/logo.png" alt="Boa Tarde MT" className="h-14 w-auto object-contain" />
        </Link>
        <div className="flex flex-wrap items-center justify-center gap-4 text-secondary">
          <Link to="/privacidade" className="hover:text-primary hover:underline transition-colors">Política de Privacidade</Link>
          <span className="hidden md:block">|</span>
          <Link to="/termos" className="hover:text-primary hover:underline transition-colors">Termos de Uso</Link>
          <span className="hidden md:block">|</span>
          <Link to="/contato" className="hover:text-primary hover:underline transition-colors">Fale Conosco</Link>
          <span className="hidden md:block">|</span>
          <Link to="/conselho-editorial" className="hover:text-primary hover:underline transition-colors">Conselho Editorial</Link>
        </div>
        <div className="flex flex-col items-center gap-2 text-secondary md:items-end">
          <span>© 2026 Boa Tarde MT. Todos os direitos reservados.</span>
          <Link to="/admin" className="text-xs hover:text-primary hover:underline transition-colors">Área do Administrador</Link>
        </div>
      </div>
    </footer>
  );
}
