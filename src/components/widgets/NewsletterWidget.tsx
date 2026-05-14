import { useState } from 'react';
import { Link } from 'react-router-dom';
import { subscribeToNewsletter } from '../../services/newsletterService';
import { isValidEmail } from '../../lib/validators';
import toast from 'react-hot-toast';

export default function NewsletterWidget() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) { toast.error('E-mail inválido'); return; }
    setLoading(true);
    try {
      await subscribeToNewsletter(email);
      setDone(true);
      setEmail('');
    } catch {
      toast.error('Erro ao inscrever. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border-t-2 border-primary pt-3">
      <p className="text-[9px] font-black uppercase tracking-[0.18em] text-secondary mb-1">Newsletter</p>

      {done ? (
        <div className="py-3">
          <p className="text-sm font-bold text-foreground">Tudo certo!</p>
          <p className="text-[11px] text-secondary mt-0.5">Você receberá as próximas edições por e-mail. Para cancelar, clique no link de descadastro no rodapé de qualquer e-mail.</p>
        </div>
      ) : (
        <>
          <p className="text-[12px] font-semibold text-foreground leading-snug mb-3">
            As notícias de Mato Grosso direto na sua caixa de entrada.
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="seu@email.com"
              required
              disabled={loading}
              className="h-9 rounded border border-border bg-background px-3 text-xs focus:border-primary focus:outline-none transition-colors disabled:opacity-50 placeholder:text-secondary/50"
            />
            <button
              type="submit"
              disabled={loading || !email}
              className="h-9 rounded bg-primary text-xs font-black text-white hover:bg-primary-light transition-colors disabled:opacity-40 tracking-wide uppercase"
            >
              {loading ? 'Aguarde...' : 'Assinar grátis'}
            </button>
          </form>
          <p className="text-[10px] text-secondary/70 mt-2 leading-snug">
            Serviço para maiores de 18 anos. Ao assinar, você concorda com nossa{' '}
            <Link to="/privacidade" className="underline hover:text-secondary">Política de Privacidade</Link>.
            Cancele pelo link no rodapé de qualquer e-mail.
          </p>
        </>
      )}
    </div>
  );
}
