import { useState } from 'react';
import SEO from '../components/SEO';
import { Mail, MessageCircle, MapPin, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || 'contato@boatardemt.com';
const CONTACT_WHATSAPP = import.meta.env.VITE_CONTACT_WHATSAPP || '';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) {
      toast.error('Preencha todos os campos obrigatórios.');
      return;
    }
    setSending(true);
    // Abre cliente de e-mail com dados preenchidos
    const subject = encodeURIComponent(`[${form.subject || 'Contato'}] ${form.name}`);
    const body = encodeURIComponent(`Nome: ${form.name}\nE-mail: ${form.email}\n\n${form.message}`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    toast.success('Abrindo seu cliente de e-mail...');
    setSending(false);
  }

  const waLink = CONTACT_WHATSAPP
    ? `https://wa.me/55${CONTACT_WHATSAPP.replace(/\D/g, '')}?text=${encodeURIComponent('Olá! Gostaria de entrar em contato com a redação do Boa Tarde MT.')}`
    : null;

  return (
    <>
      <SEO
        title="Fale Conosco"
        description="Entre em contato com a redação do Boa Tarde MT — sugestões de pauta, correções, parcerias e outros assuntos."
        url="/contato"
      />
      <div className="max-w-4xl mx-auto py-10 px-4">
        <h1 className="text-2xl sm:text-3xl font-semibold text-foreground mb-1 leading-tight">Fale Conosco</h1>
        <p className="text-secondary mb-10 leading-relaxed">
          Entre em contato com a redação do Boa Tarde MT para sugestões de pauta, correções, parcerias ou qualquer outro assunto.
        </p>

        <div className="grid md:grid-cols-2 gap-10">
          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Nome *</label>
              <input
                name="name"
                type="text"
                required
                value={form.name}
                onChange={handleChange}
                className="w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                placeholder="Seu nome completo"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">E-mail *</label>
              <input
                name="email"
                type="email"
                required
                value={form.email}
                onChange={handleChange}
                className="w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                placeholder="seu@email.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Assunto</label>
              <select
                name="subject"
                value={form.subject}
                onChange={handleChange}
                className="w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
              >
                <option value="">Selecione...</option>
                <option value="Sugestão de Pauta">Sugestão de pauta</option>
                <option value="Correção">Correção de informação</option>
                <option value="Parceria Comercial">Parceria comercial</option>
                <option value="Denúncia">Denúncia</option>
                <option value="Outro">Outro</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-1">Mensagem *</label>
              <textarea
                name="message"
                required
                rows={6}
                value={form.message}
                onChange={handleChange}
                className="w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm focus:border-primary focus:outline-none resize-y"
                placeholder="Descreva sua mensagem..."
              />
            </div>
            <p className="text-sm text-secondary">* Campos obrigatórios. Confira a mensagem e envie pelo aplicativo de e-mail. Se ele não abrir, copie o texto e envie para <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
            <button
              type="submit"
              disabled={sending}
              className="rounded-md bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-light transition-colors disabled:opacity-50"
            >
              {sending ? 'Abrindo e-mail...' : 'Abrir no meu e-mail'}
            </button>
            <button type="button" className="min-h-11 text-primary font-semibold" onClick={async () => {
              const text = [form.subject, form.name, form.email, form.message].filter(Boolean).join('\n');
              try {
                await navigator.clipboard.writeText(text);
                toast.success('Mensagem copiada');
              } catch { window.prompt('Copie sua mensagem', text); }
            }}>Copiar mensagem</button>
          </form>

          {/* Info */}
          <div className="flex flex-col gap-6">
            <div className="border-t-2 border-primary pt-4">
              <p className="text-[13px] font-semibold text-secondary mb-3">Contatos diretos</p>
              <div className="flex flex-col gap-4">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="flex items-center gap-3 group"
                >
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
                    <Mail className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">E-mail da redação</p>
                    <p className="text-sm text-primary group-hover:underline">{CONTACT_EMAIL}</p>
                  </div>
                </a>

                {waLink && (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 group"
                  >
                    <div className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center shrink-0 group-hover:bg-green-200 transition-colors">
                      <MessageCircle className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground">WhatsApp</p>
                      <p className="text-sm text-green-600 group-hover:underline">Enviar mensagem</p>
                    </div>
                  </a>
                )}

                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">Localização</p>
                    <p className="text-sm text-secondary">Cuiabá, Mato Grosso — Brasil</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">Horário de atendimento</p>
                    <p className="text-sm text-secondary">Segunda a sexta, 8h às 18h</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-xs text-secondary leading-relaxed">
                Para denúncias com necessidade de sigilo, utilize exclusivamente o e-mail da redação. Garantimos o sigilo da fonte conforme o art. 5º, XIV da Constituição Federal e o art. 7º da Lei de Imprensa.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
