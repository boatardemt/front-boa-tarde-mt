import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, KeyRound } from 'lucide-react';
import { forgotPassword } from '../services/authService';
import { getAntiBotToken } from '../services/antiBotService';

function UseCodeForm({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) { setError('Digite o código de 8 caracteres recebido por e-mail.'); return; }
    navigate(`/reset-password?code=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[#313131] text-center">
        Digite o código de <strong>8 caracteres</strong> exibido no e-mail recebido
        (ex.: <span className="font-mono">A7K2XP91</span>).
      </p>
      {error && <div className="rounded bg-red-100 p-3 text-sm text-red-600">{error}</div>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-[#313131]">Código de redefinição</label>
          <input
            type="text"
            autoFocus
            maxLength={8}
            value={code}
            onChange={e => { setCode(e.target.value.toUpperCase()); setError(''); }}
            className="w-full rounded-md border border-border bg-background px-4 py-2 font-mono text-lg tracking-widest text-center uppercase focus:border-primary focus:outline-none"
            placeholder="A7K2XP91"
          />
        </div>
        <button
          type="submit"
          className="mt-1 w-full rounded-md bg-primary py-3 font-bold text-white transition-all hover:bg-primary-light active:scale-95"
        >
          Continuar
        </button>
      </form>
      <button
        onClick={onBack}
        className="text-xs text-secondary hover:text-primary transition-colors text-center"
      >
        ← Voltar
      </button>
    </div>
  );
}

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [antiBotToken, setAntiBotToken] = useState('');
  const [website, setWebsite] = useState('');

  useEffect(() => {
    getAntiBotToken('forgot-password').then(setAntiBotToken).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!antiBotToken) {
      setError('Preparando a solicitação. Tente novamente em instantes.');
      getAntiBotToken('forgot-password').then(token => { setAntiBotToken(token); setError(''); }).catch(() => setError('Não foi possível preparar a solicitação. Atualize a página e tente novamente.'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      await forgotPassword(email, antiBotToken, website);
      setSent(true);
    } catch {
      setError('Erro ao enviar. Tente novamente.');
      getAntiBotToken('forgot-password').then(setAntiBotToken).catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  const icon = showCode
    ? <KeyRound className="h-8 w-8" />
    : <Mail className="h-8 w-8" />;

  const subtitle = showCode
    ? 'Insira o código recebido por e-mail'
    : sent
      ? 'Verifique sua caixa de entrada'
      : 'Informe seu e-mail para receber o link de redefinição';

  return (
    <div className="flex min-h-[60vh] items-center justify-center py-12">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-8 shadow-lg">
        <div className="mb-8 flex flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            {icon}
          </div>
          <h1 className="text-2xl font-black">Recuperar senha</h1>
          <p className="text-sm text-secondary">{subtitle}</p>
        </div>

        {showCode ? (
          <UseCodeForm onBack={() => setShowCode(false)} />
        ) : sent ? (
          <div className="flex flex-col gap-4 text-center">
            <p className="text-sm text-[#313131]">
              Se o e-mail estiver cadastrado, você receberá as instruções em breve.
            </p>
            <button
              onClick={() => setShowCode(true)}
              className="w-full rounded-md border border-primary py-2.5 text-sm font-bold text-primary hover:bg-primary/5 transition-colors"
            >
              Já tenho o código
            </button>
            <Link
              to="/admin"
              className="text-xs text-secondary hover:text-primary transition-colors"
            >
              Voltar ao login
            </Link>
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-4 rounded bg-red-100 p-3 text-sm text-red-600">{error}</div>
            )}
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="recovery-website">Website</label>
                <input id="recovery-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
              </div>
              <input type="hidden" name="antiBotToken" value={antiBotToken} readOnly />
              <div>
                <label className="mb-2 block text-sm font-medium text-[#313131]">E-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
                  placeholder="seu@email.com"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full rounded-md bg-primary py-3 font-bold text-white transition-all hover:bg-primary-light active:scale-95 disabled:opacity-50"
              >
                {loading ? 'Enviando...' : 'Enviar link de redefinição'}
              </button>
              <button
                type="button"
                onClick={() => setShowCode(true)}
                className="text-xs text-secondary hover:text-primary transition-colors text-center"
              >
                Já tenho o código
              </button>
              <Link
                to="/admin"
                className="text-xs text-secondary hover:text-primary transition-colors text-center"
              >
                Voltar ao login
              </Link>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
