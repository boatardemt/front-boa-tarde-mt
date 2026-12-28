import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Eye, AlertCircle } from 'lucide-react';
import { processContent } from '../lib/processContent';
import { renderInstagramEmbeds } from '../lib/instagramEmbed';
import { imgSrc } from '../lib/imgUtils';
import SEO from '../components/SEO';

interface PreviewData {
  title: string;
  excerpt: string;
  content: string;
  author: string | { id?: number; name?: string; avatar?: string; role?: string };
  authorRole: string;
  authorImage: string;
  date: string;
  category: string;
  image: string;
  imageCaption: string;
  whatsappUrl?: string;
  whatsappPrompt?: string;
  whatsappButtonLabel?: string;
  whatsappButtonColor?: string;
  readTime?: string;
  status: 'published' | 'scheduled' | 'draft' | 'private';
}

const STORAGE_KEY = 'admin-article-preview';

export default function AdminArticlePreview() {
  const [data, setData] = useState<PreviewData | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setMissing(true);
      return;
    }
    try {
      setData(JSON.parse(raw) as PreviewData);
    } catch {
      setMissing(true);
    }
  }, []);

  const processedContent = useMemo(
    () => processContent(data?.content || '<p>Conteúdo da notícia será exibido aqui...</p>'),
    [data?.content]
  );

  const contentRef = useRef<HTMLElement>(null);
  const lastWrittenHtmlRef = useRef<string | null>(null);
  useEffect(() => {
    if (!contentRef.current) return;
    if (lastWrittenHtmlRef.current !== processedContent) {
      contentRef.current.innerHTML = processedContent;
      lastWrittenHtmlRef.current = processedContent;
    }
    return renderInstagramEmbeds(contentRef.current);
  }, [processedContent]);

  if (missing) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <AlertCircle className="w-12 h-12 text-amber-500" />
          <h1 className="text-2xl font-semibold">Nenhum preview disponível</h1>
          <p className="text-secondary">
            Abra esta página clicando em "Pré-visualizar" no editor de notícias.
          </p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const authorName =
    typeof data.author === 'object' && data.author
      ? data.author.name || 'Autor'
      : (data.author as string) || 'Autor';
  const authorAvatar =
    typeof data.author === 'object' && data.author
      ? data.author.avatar || ''
      : data.authorImage || '';

  const formattedDate = (() => {
    if (!data.date) return new Date().toLocaleDateString('pt-BR');
    const d = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.date) ? data.date + ':00-04:00' : data.date);
    if (isNaN(d.getTime())) return data.date;
    return d.toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short', timeZone:'America/Cuiaba' }) + ' (MT)';
  })();
  const whatsappHref = (() => {
    try {
      const url = new URL(data.whatsappUrl || '');
      return url.protocol === 'https:' && ['wa.me', 'api.whatsapp.com', 'chat.whatsapp.com', 'whatsapp.com', 'www.whatsapp.com'].includes(url.hostname.toLowerCase()) ? url.href : '';
    } catch { return ''; }
  })();

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-8">
      <SEO title={`Preview: ${data.title || 'Sem título'}`} description="" noindex />

      <div className="mb-6 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
        <Eye className="w-5 h-5 text-amber-600 shrink-0" />
        <div className="flex-1">
          <p className="font-semibold text-sm text-amber-900">PRÉ-VISUALIZAÇÃO</p>
          <p className="text-xs text-amber-700">
            Status:{' '}
            <span className="font-semibold">
              {data.status === 'published' ? 'Publicado' : data.status === 'scheduled' ? 'Agendada' : data.status === 'draft' ? 'Rascunho' : 'Privado'}
            </span>
            {' '}— esta notícia ainda não foi salva no servidor.
          </p>
        </div>
      </div>

      <main className="flex-1 min-w-0">
        <button onClick={() => window.close()} className="mb-4 text-sm font-medium text-primary">Fechar prévia e voltar ao editor</button>
        <nav className="mb-4 flex items-center gap-2 text-xs text-secondary">
          <span>Início</span>
          <span>/</span>
          <span>{data.category || 'Categoria'}</span>
          <span>/</span>
          <span className="font-semibold">Artigo</span>
        </nav>

        <header className="mb-4">
          <h1 className="story-title">
            {data.title || 'Título da Notícia'}
          </h1>
          <p className="mb-4 text-base leading-relaxed text-secondary sm:text-xl">
            {data.excerpt || 'Resumo da notícia...'}
          </p>

          <div className="flex flex-col items-start justify-between gap-3 border-y border-border py-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {authorAvatar ? (
                <img
                  src={imgSrc(authorAvatar, 80)}
                  alt={authorName}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-semibold text-lg">
                  {authorName[0]?.toUpperCase() || 'A'}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold">{authorName}</p>
                <p className="text-xs text-secondary">{data.authorRole || 'Jornalista'}</p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-xs text-secondary">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" /> {formattedDate}
              </span>
            </div>
          </div>
        </header>

        {data.image && (
          <figure className="mb-5">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-lg shadow-md bg-[#e8e8e8]">
              <img src={data.image} alt={data.title} className="w-full h-full object-cover" />
            </div>
            {data.imageCaption && (
              <figcaption className="mt-2 text-left text-[13px] text-secondary">
                {data.imageCaption}
              </figcaption>
            )}
          </figure>
        )}

        <article ref={contentRef} className="article-content max-w-none break-words" />
        {whatsappHref && <section aria-label="Contato por WhatsApp" className="my-8 rounded-xl border border-green-200 bg-green-50 px-4 py-6 text-center sm:px-8">
          <p className="mx-auto mb-4 max-w-2xl text-base font-semibold text-zinc-800">{data.whatsappPrompt || 'Fale diretamente pelo WhatsApp:'}</p>
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-lg px-6 py-3 text-center font-semibold text-white shadow-md ${data.whatsappButtonColor === 'purple' ? 'bg-purple-700' : data.whatsappButtonColor === 'blue' ? 'bg-blue-700' : data.whatsappButtonColor === 'dark' ? 'bg-zinc-900' : 'bg-[#25a849]'}`}>
            <span aria-hidden="true">💬</span><span>{data.whatsappButtonLabel || 'Falar no WhatsApp'}</span>
          </a>
        </section>}

        <footer className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-8">
          {data.category && (
            <span className="rounded-full bg-[#f0f0f0] px-3 py-1 text-xs text-secondary">
              {data.category}
            </span>
          )}
        </footer>
      </main>
    </div>
  );
}
