import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { resetPassword } from '../services/authService';
import toast from 'react-hot-toast';
import { getAntiBotToken } from '../services/antiBotService';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const code  = searchParams.get('code')  || '';
  const credential = code ? { code } : token ? { token } : null;
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [antiBotToken, setAntiBotToken] = useState('');
  const [website, setWebsite] = useState('');

  useEffect(() => {
    if (!credential) return;
    getAntiBotToken('reset-password').then(setAntiBotToken).catch(() => {});
  }, [token, code]);

  if (!credential) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-lg border border-border bg-surface p-5 sm:p-8 text-center flex flex-col gap-4">
          <p className="text-red-600 font-semibold">Link inválido ou expirado.</p>
          <Link to="/forgot-password" className="text-sm font-semibold text-primary hover:text-primary-light transition-colors">
            Solicitar novo link
          </Link>
          <Link to="/admin" className="text-xs text-secondary hover:text-primary transition-colors">
            Voltar ao login
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('A senha deve ter no mínimo 6 caracteres.'); return; }
    if (password !== confirm) { setError('As senhas não coincidem.'); return; }
    if (!antiBotToken) {
      setError('Preparando o envio. Tente novamente em instantes.');
      getAntiBotToken('reset-password').then(token => { setAntiBotToken(token); setError(''); }).catch(() => setError('Não foi possível preparar a redefinição. Atualize a página e tente novamente.'));
      return;
    }
    setLoading(true);
    try {
      await resetPassword(credential, password, antiBotToken, website);
      toast.success('Senha redefinida com sucesso!');
      setTimeout(() => navigate('/admin'), 1500);
    } catch (err: any) {
      const status = err?.response?.status;
      const apiMessage = err?.response?.data?.error;
      setError(typeof apiMessage === 'string' && apiMessage.startsWith('Atualize a página')
        ? apiMessage
        : status === 400 ? 'Código inválido ou expirado. Solicite um novo.' : 'Erro ao redefinir senha. Tente novamente.');
      getAntiBotToken('reset-password').then(setAntiBotToken).catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-5 sm:p-8">
        <div className="mb-8 flex flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <KeyRound className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-semibold">Nova senha</h1>
          <p className="text-sm text-secondary">Escolha uma senha com no mínimo 6 caracteres</p>
        </div>

        {error && (
          <div className="mb-4 rounded bg-red-100 p-3 text-sm text-red-600">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="reset-website">Website</label>
            <input id="reset-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
          </div>
          <input type="hidden" name="antiBotToken" value={antiBotToken} readOnly />
          <div>
            <label className="mb-2 block text-sm font-medium text-[#313131]">Nova senha</label>
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-[#313131]">Confirmar senha</label>
            <input
              type="password"
              required
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-md bg-primary py-3 font-semibold text-white transition-colors hover:bg-primary-light disabled:opacity-50"
          >
            {loading ? 'Salvando...' : 'Redefinir senha'}
          </button>
          <Link to="/admin" className="text-xs text-secondary hover:text-primary transition-colors text-center">
            Voltar ao login
          </Link>
        </form>
      </div>
    </div>
  );
}
