import { useEffect, useMemo, useState } from 'react';
import { useNewsCatalog } from '../hooks/useNewsCatalog';
import { clean, recommend, topicsFor } from '../lib/topics';
import { generateSlug } from '../lib/validators';

type Draft = { title: string; excerpt: string; content: string; tags: string; image: string; imageCaption: string };
type Props = {
  draft: Draft;
  editingId: number | string | null;
  tagLimit: number;
  onTag: (name: string) => void;
  onLink: (title: string, url: string) => void;
};

export default function SeoAssistant({ draft, editingId, tagLimit, onTag, onLink }: Props) {
  const { title, excerpt, content, tags, image, imageCaption } = draft;
  const { data = [], isError } = useNewsCatalog(!!title.trim());
  const [width, setWidth] = useState(0);
  useEffect(() => {
    setWidth(0);
    if (!image) return;
    const img = new Image();
    img.onload = () => setWidth(img.naturalWidth);
    img.src = image;
    return () => { img.onload = null; };
  }, [image]);

  const body = useMemo(() => {
    const el = document.createElement('template');
    el.innerHTML = content;
    return (el.content.textContent || '').replace(/\s+/g, ' ').trim();
  }, [content]);
  const currentTags = tags.split(',').map(clean).filter(Boolean);
  const suggestedTags = topicsFor({title, excerpt: excerpt + ' ' + body})
    .filter(t => !currentTags.includes(clean(t.name)));
  const catalog = useMemo(() => data.filter(a => String(a.id) !== String(editingId)), [data, editingId]);
  const duplicate = title && catalog.find(a => generateSlug(a.title) === generateSlug(title));
  const links = useMemo(() => recommend({title,excerpt},catalog)
    .filter(r => r.contextual && !content.includes('/article/' + r.story.slug)).slice(0, 3), [title,excerpt,catalog,content]);
  const tips = [
    !title.trim() && 'Escreva o título para visualizar a notícia.',
    title.trim().length > 0 && title.trim().length < 25 && 'Confira se o título identifica o fato e o local.',
    title.trim().length > 20 && title === title.toUpperCase() && 'Revise o uso de maiúsculas no título.',
    duplicate && 'Já existe um título com este endereço entre as notícias recentes. Diferencie a nova matéria.',
    !excerpt.trim() ? 'Resuma o fato principal para quem encontra a notícia na busca.' :
      clean(excerpt) === clean(title) ? 'Acrescente ao resumo uma informação que não esteja no título.' : '',
    !image ? 'Inclua uma foto de capa.' : width > 0 && width < 1200 ? 'A capa tem ' + width + ' px de largura. Prefira uma imagem original com 1.200 px ou mais.' : '',
    image && !imageCaption.trim() && 'Descreva a foto e informe o crédito.',
    body.length > 150 && !/href=["']https?:/i.test(content) && 'Confira se é possível incluir um link para a fonte original.',
    currentTags.length !== new Set(currentTags).size && 'Revise as palavras-chave repetidas.',
  ].filter(Boolean);

  return <details className="min-w-0 scroll-mt-36 rounded-xl border border-border bg-surface">
    <summary className="cursor-pointer px-4 py-4 font-semibold focus-visible:outline-primary">
      Assistente de SEO <span className="ml-1 text-sm font-normal text-secondary">{tips.length ? tips.length === 1 ? '1 sugestão' : tips.length + ' sugestões' : 'Ver prévia'}</span>
    </summary>
    <div className="space-y-4 border-t border-border p-4 text-sm">
      <div className="break-words">
        <p className="mb-2 text-xs text-secondary">Prévia aproximada da busca</p>
        <p className="truncate text-xs">www.boatardemt.com › article › {generateSlug(title) || '…'}</p>
        <p className="my-1 text-lg font-medium leading-snug text-primary">{title || 'Título da notícia'} | Boa Tarde MT</p>
        <p className="text-secondary">{excerpt || 'O resumo da matéria aparecerá aqui.'}</p>
      </div>
      {!!tips.length && <ul className="list-disc space-y-1 pl-5">{tips.map(tip => <li key={String(tip)}>{tip}</li>)}</ul>}
      {!!suggestedTags.length && <div>
        <h3 className="mb-2 font-semibold">Adicionar palavras-chave</h3>
        <div className="flex flex-wrap gap-2">{suggestedTags.map(t => <button key={t.path} type="button"
          disabled={currentTags.length >= tagLimit} onClick={() => onTag(t.name)}
          className="min-h-11 rounded-lg border border-border px-3 text-primary hover:border-primary disabled:opacity-50">+ {t.name}</button>)}</div>
      </div>}
      {isError && <p role="status">O acervo recente está indisponível. Você pode continuar editando.</p>}
      {!!links.length && <div>
        <h3 className="font-semibold">Links relacionados</h3>
        {links.map(({story}) => {
          const href = 'https://www.boatardemt.com/article/' + story.slug;
          return <div key={story.slug} className="flex flex-wrap items-center justify-between gap-x-3 border-b border-border py-2">
            <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{story.title}</a>
            <button type="button" className="min-h-11 text-left font-semibold text-primary"
              aria-label={'Inserir no fim do texto: ' + story.title} onClick={() => onLink(story.title, href)}>Inserir no fim do texto</button>
          </div>;
        })}
      </div>}
      <p className="text-xs text-secondary">Revisão opcional. Só você decide quais sugestões aplicar.</p>
    </div>
  </details>;
}
