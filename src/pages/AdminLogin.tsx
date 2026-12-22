import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import toast from 'react-hot-toast';
import { getAntiBotToken } from '../services/antiBotService';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [antiBotToken, setAntiBotToken] = useState('');
  const [website, setWebsite] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    let active = true;
    getAntiBotToken('login').then(token => { if (active) setAntiBotToken(token); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!antiBotToken) {
      setError('Preparando acesso. Tente novamente em instantes.');
      getAntiBotToken('login').then(token => { setAntiBotToken(token); setError(''); }).catch(() => setError('Não foi possível preparar o acesso. Atualize a página e tente novamente.'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login({ email, password, website, antiBotToken });
      toast.success('Login efetuado com sucesso!');
      navigate('/admin/dashboard');
    } catch (err: any) {
      getAntiBotToken('login').then(setAntiBotToken).catch(() => {});
      toast.error(err.message || 'Erro ao fazer login');
      setError(err.message || 'Erro ao fazer login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-5 sm:p-8">
        <div className="mb-8 flex flex-col items-center justify-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-semibold">Área do Administrador</h1>
          <p className="text-sm text-secondary">Faça login para acessar o painel</p>
        </div>

        {error && (
          <div className="mb-4 rounded bg-red-100 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="admin-website">Website</label>
            <input id="admin-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
          </div>
          <input type="hidden" name="antiBotToken" value={antiBotToken} readOnly />
          <div>
            <label className="mb-2 block text-sm font-medium text-heading">Email</label>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
              placeholder="admin@boatardemt.com"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-heading">Senha</label>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-4 py-2 focus:border-primary focus:outline-none"
              placeholder="••••••••"
            />
          </div>
          
          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full rounded-md bg-primary py-3 font-semibold text-white transition-colors hover:bg-primary-light disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
          <Link
            to="/forgot-password"
            className="inline-flex items-center min-h-11 text-xs text-secondary hover:text-primary transition-colors text-center mt-1"
          >
            Esqueci minha senha
          </Link>
        </form>
      </div>
    </div>
  );
}
