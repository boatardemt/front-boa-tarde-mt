import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, MessageCircle, Send } from 'lucide-react';
import { createArticleComment, listArticleComments } from '../services/commentService';
import { extractApiError } from '../lib/apiError';
import { getAntiBotToken } from '../services/antiBotService';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

function getCommentInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase('pt-BR');
}

export default function ArticleComments({ slug }: { slug: string }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', email: '', body: '', website: '' });
  const [antiBotToken, setAntiBotToken] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const refreshAntiBotToken = useCallback(async () => {
    const token = await getAntiBotToken('comment', slug);
    setAntiBotToken(token);
  }, [slug]);
  useEffect(() => {
    let active = true;
    getAntiBotToken('comment', slug).then(token => { if (active) setAntiBotToken(token); }).catch(() => {});
    return () => { active = false; };
  }, [slug]);
  const comments = useInfiniteQuery({
    queryKey: ['article-comments', slug],
    queryFn: ({ pageParam }) => listArticleComments(slug, pageParam),
    initialPageParam: 1,
    getNextPageParam: last => last.page * last.limit < last.total ? last.page + 1 : undefined,
    staleTime: 30_000,
  });
  const send = useMutation({
    mutationFn: () => createArticleComment(slug, { ...form, antiBotToken }),
    onSuccess: async response => {
      setForm({ name: '', email: '', body: '', website: '' });
      setAntiBotToken('');
      void refreshAntiBotToken();
      setError('');
      setNotice(response.message || 'Comentário enviado para análise da equipe.');
      await queryClient.invalidateQueries({ queryKey: ['article-comments', slug] });
    },
    onError: err => { setNotice(''); setError(extractApiError(err, 'Não foi possível enviar o comentário. Tente novamente.')); void refreshAntiBotToken().catch(() => {}); },
  });
  const total = comments.data?.pages[0]?.total ?? 0;
  const items = comments.data?.pages.flatMap(page => page.data) ?? [];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice('');
    setError('');
    if (!antiBotToken) {
      setError('Preparando o envio. Tente novamente em instantes.');
      void refreshAntiBotToken().catch(() => setError('Não foi possível preparar o envio. Atualize a página e tente novamente.'));
      return;
    }
    send.mutate();
  };

  return (
    <section aria-labelledby="article-comments-title" className="mt-12 border-t border-border pt-8">
      <div className="mb-6 flex items-center gap-3">
        <MessageCircle className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 id="article-comments-title" className="text-lg font-black sm:text-xl">Comentários</h2>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary" aria-label={`${total} comentários publicados`}>{total}</span>
      </div>

      <form onSubmit={submit} className="rounded-lg border border-border bg-surface p-4 sm:p-5">
        <h3 className="mb-1 text-base font-bold">Deixe seu comentário</h3>
        <p className="mb-4 text-sm text-secondary">Seu e-mail não será publicado. Comentários passam por análise antes de aparecer na notícia.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="comment-name" className="mb-1 block text-sm font-semibold">Nome</label>
            <input id="comment-name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={form.name} onChange={e => setForm(current => ({ ...current, name: e.target.value }))} className="h-11 w-full rounded-md border border-border bg-background px-3 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
          <div>
            <label htmlFor="comment-email" className="mb-1 block text-sm font-semibold">E-mail <span className="font-normal text-secondary">(privado)</span></label>
            <input id="comment-email" name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={e => setForm(current => ({ ...current, email: e.target.value }))} className="h-11 w-full rounded-md border border-border bg-background px-3 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
        </div>
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="comment-website">Website</label>
          <input id="comment-website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={e => setForm(current => ({ ...current, website: e.target.value }))} />
        </div>
        <input type="hidden" name="antiBotToken" value={antiBotToken} readOnly />
        <div className="mt-4">
          <label htmlFor="comment-body" className="mb-1 block text-sm font-semibold">Comentário</label>
          <textarea id="comment-body" name="comment" required minLength={3} maxLength={2000} rows={5} value={form.body} onChange={e => setForm(current => ({ ...current, body: e.target.value }))} className="w-full resize-y rounded-md border border-border bg-background px-3 py-2.5 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" aria-describedby="comment-guidance comment-count" />
          <div className="mt-1 flex justify-between gap-3 text-xs text-secondary"><span id="comment-guidance">Até 2.000 caracteres. Não publique dados pessoais.</span><span id="comment-count" aria-live="polite">{form.body.length}/2.000</span></div>
        </div>
        {notice && <p className="mt-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800" role="status">{notice}</p>}
        {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        <button type="submit" disabled={send.isPending} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-primary-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60">
          <Send className="h-4 w-4" aria-hidden="true" />{send.isPending ? 'Enviando…' : 'Enviar comentário'}
        </button>
      </form>

      <div className="mt-7" aria-live="polite">
        {comments.isLoading ? <p className="py-5 text-sm text-secondary">Carregando comentários…</p>
          : comments.isError ? <div className="py-5 text-sm text-secondary"><p>Não foi possível carregar os comentários agora.</p><button className="mt-2 font-bold text-primary underline" onClick={() => void comments.refetch()}>Tentar novamente</button></div>
          : items.length === 0 ? <p className="rounded-md bg-background px-4 py-5 text-sm text-secondary">Ainda não há comentários publicados. Seja o primeiro a comentar.</p>
          : <>
            <ul className="space-y-3">
              {items.map(comment => <li key={comment.id} className="rounded-xl border border-border border-l-4 border-l-primary bg-surface p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black tracking-wide text-primary ring-2 ring-background">
                    {getCommentInitials(comment.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <h3 className="truncate text-base font-extrabold text-heading">{comment.name}</h3>
                      <time className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary" dateTime={comment.createdAt}>
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {dateFormatter.format(new Date(comment.createdAt))}
                      </time>
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                      <MessageCircle className="h-3 w-3" aria-hidden="true" />Comentário
                    </span>
                  </div>
                </div>
                <div className="mt-4 rounded-lg bg-background px-4 py-3 sm:px-5 sm:py-4">
                  <p className="whitespace-pre-wrap break-words text-base leading-7 text-heading">{comment.body}</p>
                </div>
              </li>)}
            </ul>
            {comments.hasNextPage && <button type="button" disabled={comments.isFetchingNextPage} onClick={() => void comments.fetchNextPage()} className="mt-4 min-h-10 rounded-md border border-border px-4 py-2 text-sm font-semibold hover:bg-background disabled:opacity-60">{comments.isFetchingNextPage ? 'Carregando…' : 'Carregar comentários anteriores'}</button>}
          </>}
      </div>
      <p className="mt-5 text-xs leading-relaxed text-secondary">Comentários representam a opinião de seus autores. A equipe pode ocultar mensagens ofensivas, discriminatórias, com dados pessoais ou que violem direitos de terceiros.</p>
    </section>
  );
}
