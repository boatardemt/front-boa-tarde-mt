import { Link, useLocation } from 'react-router-dom';
import SEO from '../components/SEO';

export default function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <div className="mx-auto max-w-xl py-24 text-center">
      <SEO title="Página não encontrada" noindex url={pathname} />
      <p className="mb-4 text-7xl font-black text-primary">404</p>
      <h1 className="mb-3 text-2xl font-black leading-tight sm:text-3xl">
        Página não encontrada
      </h1>
      <p className="mb-8 text-secondary">
        O endereço que você acessou não existe, foi movido ou não está mais disponível.
      </p>
      <Link
        to="/"
        className="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 font-bold text-white transition-all hover:opacity-90 active:scale-95"
      >
        Voltar à página inicial
      </Link>
    </div>
  );
}
