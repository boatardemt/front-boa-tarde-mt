import { useState } from 'react';
import { subscribeToNewsletter } from '../../services/newsletterService';
import { isValidEmail } from '../../lib/validators';
import toast from 'react-hot-toast';

export default function NewsletterWidget() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) { toast.error('Email inválido'); return; }
    setLoading(true);
    try {
      await subscribeToNewsletter(email);
      toast.success('Inscrito com sucesso!');
      setEmail('');
    } catch (err: any) {
      if (err.response?.status === 409) toast.error('Email já inscrito');
      else toast.error('Erro ao inscrever. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-1">Newsletter</p>
      <p className="text-[10px] text-secondary mb-2 leading-relaxed">Receba as principais notícias no seu e-mail.</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Seu e-mail"
          required
          disabled={loading}
          className="h-8 rounded-md border border-border bg-background px-3 text-xs focus:border-primary focus:outline-none transition-all disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || !email}
          className="h-8 rounded-md bg-primary text-xs font-bold text-white hover:bg-primary/90 transition-all disabled:opacity-50"
        >
          {loading ? 'Inscrevendo...' : 'Assinar'}
        </button>
      </form>
    </div>
  );
}
