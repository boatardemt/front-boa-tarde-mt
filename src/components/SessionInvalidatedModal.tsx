import { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { getSessionInvalidated, subscribeSessionInvalidated } from '../lib/sessionState';

export default function SessionInvalidatedModal() {
  const [open, setOpen] = useState(getSessionInvalidated());

  useEffect(() => subscribeSessionInvalidated(setOpen), []);

  if (!open) return null;

  const handleLogin = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    window.location.href = '/admin';
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-invalidated-title"
    >
      <div className="w-full max-w-md rounded-xl bg-surface border border-border shadow-2xl p-6 md:p-8 flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
          <Shield className="w-6 h-6 text-red-600" />
        </div>
        <h2 id="session-invalidated-title" className="text-xl font-semibold text-[#313131] mb-2">
          Sessão invalidada
        </h2>
        <p className="text-sm text-secondary mb-6">
          Sua senha foi alterada ou sua sessão foi revogada. Por segurança, faça login novamente.
        </p>
        <button
          autoFocus onKeyDown={e => { if (e.key === 'Tab') e.preventDefault(); }} onClick={handleLogin}
          className="w-full rounded-md bg-primary py-3 px-6 font-semibold text-sm text-white hover:bg-primary-light transition-colors"
        >
          Fazer login novamente
        </button>
      </div>
    </div>
  );
}
