import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, LoaderCircle, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { deleteAdminComment, listAdminComments, updateAdminComment, type AdminComment } from '../services/commentService';
import { extractApiError } from '../lib/apiError';

type StatusFilter = 'pending' | 'approved' | 'rejected' | 'all';
const statuses: Array<{ value: StatusFilter; label: string }> = [
  { value: 'pending', label: 'Pendentes' }, { value: 'approved', label: 'Aprovados' },
  { value: 'rejected', label: 'Rejeitados' }, { value: 'all', label: 'Todos' },
];
const formatDate = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));

function CommentCard({ comment, busy, onStatus, onDelete }: { comment: AdminComment; busy: boolean; onStatus: (status: 'approved' | 'rejected') => void; onDelete: () => void }) {
  return <article className="rounded-lg border border-border bg-surface p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="font-semibold">{comment.name}<span className="ml-2 font-normal text-secondary">· {comment.email}</span></p>
        <p className="mt-1 text-xs text-secondary">{formatDate(comment.createdAt)} · {comment.status === 'pending' ? 'Aguardando aprovação' : comment.status === 'approved' ? 'Publicado' : 'Rejeitado'}</p>
      </div>
      {comment.articleSlug && <Link to={`/article/${comment.articleSlug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">{comment.articleTitle}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></Link>}
    </div>
    <p className="mt-4 whitespace-pre-wrap break-words rounded-md bg-background p-3 text-sm leading-relaxed">{comment.body}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      {comment.status !== 'approved' && <button disabled={busy} onClick={() => onStatus('approved')} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"><Check className="h-4 w-4" aria-hidden="true" />Aprovar</button>}
      {comment.status !== 'rejected' && <button disabled={busy} onClick={() => onStatus('rejected')} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-semibold hover:bg-background disabled:opacity-60"><X className="h-4 w-4" aria-hidden="true" />Rejeitar</button>}
      <button disabled={busy} onClick={onDelete} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"><Trash2 className="h-4 w-4" aria-hidden="true" />Excluir</button>
    </div>
  </article>;
}

export default function AdminComments() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>('pending');
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ['admin-comments', status, page], queryFn: () => listAdminComments(status, page) });
  const mutation = useMutation({
    mutationFn: async ({ comment, nextStatus }: { comment: AdminComment; nextStatus: 'approved' | 'rejected' | 'delete' }) => nextStatus === 'delete' ? deleteAdminComment(comment.id) : updateAdminComment(comment.id, nextStatus),
    onSuccess: async (_result, variables) => {
      toast.success(variables.nextStatus === 'approved' ? 'Comentário publicado.' : variables.nextStatus === 'rejected' ? 'Comentário rejeitado.' : 'Comentário excluído.');
      await queryClient.invalidateQueries({ queryKey: ['admin-comments'] });
      await queryClient.invalidateQueries({ queryKey: ['article-comments'] });
    },
    onError: error => toast.error(extractApiError(error, 'Não foi possível atualizar o comentário.')),
  });

  const action = (comment: AdminComment, nextStatus: 'approved' | 'rejected' | 'delete') => {
    if (nextStatus === 'delete' && !window.confirm('Excluir este comentário permanentemente?')) return;
    mutation.mutate({ comment, nextStatus });
  };

  return <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-8">
    <header className="mb-6">
      <h1 className="text-2xl font-semibold">Moderação de comentários</h1>
      <p className="mt-1 text-sm text-secondary">Revise as mensagens antes de publicá-las. E-mails só aparecem nesta área administrativa.</p>
    </header>
    <div className="mb-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2" role="tablist" aria-label="Filtrar comentários">
      {statuses.map(item => <button key={item.value} role="tab" aria-selected={status === item.value} onClick={() => { setStatus(item.value); setPage(1); }} className={`min-h-10 rounded-md px-4 py-2 text-sm font-semibold ${status === item.value ? 'bg-primary text-white' : 'border border-border bg-surface text-secondary hover:text-primary'}`}>{item.label}</button>)}
      {query.data && <span className="ml-auto self-center text-sm text-secondary">{query.data.total} comentário{query.data.total === 1 ? '' : 's'}</span>}
    </div>
    {query.isLoading ? <div className="flex items-center gap-2 py-10 text-sm text-secondary"><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Carregando comentários…</div>
      : query.isError ? <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">Não foi possível carregar a fila. <button onClick={() => void query.refetch()} className="font-semibold underline">Tentar novamente</button></div>
      : query.data?.data.length ? <>
        <div className="space-y-4">{query.data.data.map(comment => <CommentCard key={comment.id} comment={comment} busy={mutation.isPending && mutation.variables?.comment.id === comment.id} onStatus={next => action(comment, next)} onDelete={() => action(comment, 'delete')} />)}</div>
        <nav className="mt-6 flex items-center justify-between" aria-label="Paginação dos comentários">
          <button disabled={page <= 1} onClick={() => setPage(value => value - 1)} className="min-h-10 rounded-md border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40">Anterior</button>
          <span className="text-sm text-secondary">Página {page} de {Math.max(1, Math.ceil(query.data.total / query.data.limit))}</span>
          <button disabled={page * query.data.limit >= query.data.total} onClick={() => setPage(value => value + 1)} className="min-h-10 rounded-md border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40">Próxima</button>
        </nav>
      </> : <div className="rounded-lg border border-border bg-surface px-5 py-10 text-center"><h2 className="font-semibold">Nenhum comentário nesta lista</h2><p className="mt-1 text-sm text-secondary">Comentários enviados pelos leitores aparecerão aqui para revisão.</p></div>}
  </main>;
}
