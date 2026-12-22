import { Link } from 'react-router-dom';
import { useCookieConsent } from '../lib/cookieConsent';

export default function CookieBanner() {
  const { pending, accept, reject } = useCookieConsent();
  if (!pending) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[9999] bg-[#111] text-white border-t border-white/10 shadow-2xl">
      <div className="mx-auto max-w-[1600px] flex flex-col sm:flex-row items-start sm:items-center gap-2 px-4 py-3 max-h-[70dvh] overflow-auto">
        <div className="text-[13px] flex-1">
          Usamos cookies para entender como o portal é utilizado. <Link to="/privacidade" className="underline">Privacidade</Link>
          <details className="mt-1 text-white/85"><summary className="cursor-pointer">Ferramentas de análise</summary>
            Google Analytics (Google LLC, EUA), Vercel Analytics (Vercel Inc., EUA) e Microsoft Clarity (Microsoft Corporation, EUA). Ao recusar, estas ferramentas ficam desativadas.
          </details>
        </div>
        <div className="flex gap-3 shrink-0">
          <button
            onClick={reject}
            className="px-5 min-h-11 rounded-lg border border-white/70 text-sm text-white font-medium hover:bg-white/15"
          >
            Recusar
          </button>
          <button
            onClick={accept}
            className="px-5 min-h-11 rounded-lg border border-white/70 text-sm text-white font-medium hover:bg-white/15"
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  );
}
