import { Link } from 'react-router-dom';

interface NotFoundBlockProps {
  title: string;
  message: string;
  primaryTo?: string;
  primaryLabel?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
}

export default function NotFoundBlock({
  title,
  message,
  primaryTo = '/',
  primaryLabel = 'Voltar à página inicial',
  secondaryTo = '/search',
  secondaryLabel = 'Buscar notícias',
}: NotFoundBlockProps) {
  return (
    <div className="mx-auto max-w-xl py-24 text-center">
      <p className="mb-4 text-3xl font-semibold text-primary">404</p>
      <h1 className="mb-3 text-2xl font-semibold leading-tight sm:text-3xl">{title}</h1>
      <p className="mb-8 text-secondary">{message}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          to={primaryTo}
          className="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 font-semibold text-white transition-colors hover:opacity-90"
        >
          {primaryLabel}
        </Link>
        {secondaryTo && secondaryLabel && (
          <Link
            to={secondaryTo}
            className="inline-flex items-center gap-2 rounded border border-border px-6 py-3 font-semibold text-secondary transition-colors hover:border-primary hover:text-primary"
          >
            {secondaryLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
