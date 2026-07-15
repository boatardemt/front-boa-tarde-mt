import { Link } from 'react-router-dom';
import { useCookieConsent } from '../lib/cookieConsent';

export default function CookieBanner() {
  const { pending, accept, reject } = useCookieConsent();
  if (!pending) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[9999] bg-[#111] text-white border-t border-white/10 shadow-2xl">
      <div className="mx-auto max-w-[1600px] flex flex-col sm:flex-row items-start sm:items-center gap-4 px-4 py-4">
        <p className="flex-1 text-xs text-white/80 leading-relaxed">
          <span className="font-bold text-white block mb-0.5">Este site usa cookies analíticos</span>
          Utilizamos Google Analytics (Google LLC, EUA), Vercel Analytics (Vercel Inc., EUA) e Microsoft Clarity
          (Microsoft Corporation, EUA) para entender o uso do site.
          Se recusar, nenhum dado será coletado.{' '}
          <Link to="/privacidade" className="underline text-white/90 hover:text-white">
            Política de Privacidade
          </Link>
        </p>
        <div className="flex gap-3 shrink-0">
          <button
            onClick={reject}
            className="px-4 py-2 rounded-md border border-white/30 text-sm font-semibold text-white/80 hover:border-white hover:text-white transition-colors"
          >
            Recusar
          </button>
          <button
            onClick={accept}
            className="px-5 py-2 rounded-md bg-primary text-sm font-bold text-white hover:bg-primary-light transition-colors"
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  );
}
