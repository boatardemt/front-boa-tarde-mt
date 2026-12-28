import { useState, useCallback } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, ExternalLink, HardDrive, Image as ImageIcon, RefreshCw, AlertTriangle, ArrowUpDown, ArrowDown, ArrowUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';

const PAGE_SIZE = 25;

type SortKey = 'date_desc' | 'date_asc' | 'size_desc' | 'size_asc';

interface ImageItem {
  key: string;
  url: string;
  size: number;
}

interface ImagesPage {
  items: ImageItem[];
  total: number;
  hasMore: boolean;
}

function authHeader(): Record<string, string> {
  const token = localStorage.getItem('token');
  return { Authorization: `Bearer ${token ?? ''}` };
}

async function fetchImagesPage({
  offset,
  sort,
}: {
  offset: number;
  sort: SortKey;
}): Promise<ImagesPage> {
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String(offset),
    sort,
  });
  const res = await fetch(`/api/admin/images?${params}`, { headers: authHeader() });
  if (!res.ok) throw new Error('Falha ao carregar imagens');
  const data = await res.json();
  // Support both { items, total, hasMore } and legacy plain array
  if (Array.isArray(data)) {
    const slice = data.slice(offset, offset + PAGE_SIZE);
    return { items: slice, total: data.length, hasMore: offset + PAGE_SIZE < data.length };
  }
  return { items: data.items ?? [], total: data.total ?? 0, hasMore: data.hasMore ?? false };
}

async function deleteImage(key: string): Promise<void> {
  const res = await fetch(`/api/admin/images/${encodeURIComponent(key)}`, {
    method: 'DELETE',
    headers: authHeader(),
  });
  if (!res.ok) throw new Error('Falha ao excluir imagem');
}

function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatKey(key: string): string {
  const parts = key.split('.');
  const ext = parts.length > 1 ? `.${parts[parts.length - 1]}` : '';
  const name = parts.slice(0, -1).join('.');
  if (name.length > 24) return `${name.slice(0, 10)}…${name.slice(-8)}${ext}`;
  return key;
}

interface ConfirmDeleteProps {
  imageKey: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}

function ConfirmDeleteModal({ imageKey, onConfirm, onCancel, loading }: ConfirmDeleteProps) {
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => !loading && onCancel()} />
      <div className="relative bg-surface rounded-xl border border-border shadow-2xl w-full max-w-sm p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">Excluir imagem?</h3>
            <p className="text-xs text-secondary mt-0.5 break-all">{imageKey}</p>
          </div>
        </div>
        <p className="text-sm text-secondary leading-relaxed">
          Ação <strong>irreversível</strong>. Se a imagem estiver em uso em artigo, banner ou
          configuração, ficará quebrada.
        </p>
        <div className="flex gap-3 justify-end pt-1">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-md border border-border text-sm font-semibold text-secondary hover:bg-surface-container transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 rounded-md bg-red-600 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-60 flex items-center gap-2"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Excluir
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

const SORT_OPTIONS: { value: SortKey; label: string; icon: React.ReactNode }[] = [
  { value: 'date_desc', label: 'Mais recente', icon: <ArrowDown className="w-3.5 h-3.5" /> },
  { value: 'date_asc',  label: 'Mais antigo',  icon: <ArrowUp   className="w-3.5 h-3.5" /> },
  { value: 'size_desc', label: 'Maior tamanho', icon: <ArrowDown className="w-3.5 h-3.5" /> },
  { value: 'size_asc',  label: 'Menor tamanho', icon: <ArrowUp   className="w-3.5 h-3.5" /> },
];

export default function AdminImages() {
  const qc = useQueryClient();
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('date_desc');

  const {
    data,
    isLoading,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['admin-images', sort],
    queryFn: ({ pageParam = 0 }) => fetchImagesPage({ offset: pageParam as number, sort }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.hasMore ? allPages.reduce((acc, p) => acc + p.items.length, 0) : undefined,
    staleTime: 60_000,
  });

  const allItems: ImageItem[] = data?.pages.flatMap(p => p.items) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  const filtered = search.trim()
    ? allItems.filter(img => img.key.toLowerCase().includes(search.trim().toLowerCase()))
    : allItems;

  const deleteMutation = useMutation({
    mutationFn: deleteImage,
    onSuccess: () => {
      toast.success('Imagem excluída.');
      qc.invalidateQueries({ queryKey: ['admin-images'] });
      setConfirmKey(null);
    },
    onError: () => toast.error('Erro ao excluir imagem.'),
  });

  const handleSortChange = useCallback((s: SortKey) => {
    setSort(s);
    setSearch('');
  }, []);

  return (
    <div className="mt-8 pb-8 w-full max-w-7xl mx-auto px-4 md:px-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-semibold flex items-center gap-2">
            <HardDrive className="w-6 h-6 text-primary" />
            Biblioteca de imagens
          </h2>
          {!isLoading && !isError && (
            <p className="text-sm text-secondary mt-0.5">
              Exibindo {allItems.length} de {total} {total === 1 ? 'imagem' : 'imagens'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sort */}
          <select aria-label="Ordenar imagens" className="lg:hidden w-full min-h-11 rounded-lg border border-border bg-white px-3" value={sort}
            onChange={e => handleSortChange(e.target.value as SortKey)}>
            {SORT_OPTIONS.map(opt => <option value={opt.value} key={opt.value}>{opt.label}</option>)}
          </select>
          <div className="hidden lg:flex items-center gap-1 rounded-md border border-border bg-background p-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-secondary ml-1 shrink-0" />
            {SORT_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => handleSortChange(opt.value)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                  sort === opt.value
                    ? 'bg-primary text-white'
                    : 'text-secondary hover:text-[#313131]'
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <input
            type="text"
            placeholder="Buscar por nome..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-9 w-44 rounded-md border border-border bg-background pl-3 pr-3 text-sm focus:border-primary focus:outline-none"
          />

          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 h-9 px-3 rounded-md border border-border text-sm text-secondary hover:text-primary hover:border-primary transition-colors"
            title="Recarregar"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-surface shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-14 rounded-lg bg-[#e8e8e8] animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-secondary">
            <AlertTriangle className="w-8 h-8 text-red-400" />
            <p className="font-semibold">Erro ao carregar imagens.</p>
            <button onClick={() => refetch()} className="text-sm text-primary hover:underline">
              Tentar novamente
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-secondary">
            <ImageIcon className="w-8 h-8 text-[#d9d9d9]" />
            <p className="font-semibold">
              {search ? 'Nenhum resultado para a busca.' : 'Nenhuma imagem na biblioteca.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-container">
                    <th className="text-left font-semibold text-secondary px-4 py-3 w-8">#</th>
                    <th className="text-left font-semibold text-secondary px-4 py-3">Preview</th>
                    <th className="text-left font-semibold text-secondary px-4 py-3">Arquivo</th>
                    <th className="text-left font-semibold text-secondary px-4 py-3 whitespace-nowrap">Tamanho</th>
                    <th className="text-right font-semibold text-secondary px-4 py-3">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((img, i) => (
                    <tr key={img.key} className="hover:bg-surface-container transition-colors group">
                      <td className="px-4 py-3 text-secondary text-xs">{i + 1}</td>
                      <td className="px-4 py-3">
                        <a href={img.url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={img.url}
                            alt={img.key}
                            className="w-12 h-12 object-cover rounded-md border border-border bg-[#f5f5f5]"
                            loading="lazy"
                            onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                        </a>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <a
                          href={img.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-primary hover:underline font-medium group/link"
                          title={img.key}
                        >
                          <span className="truncate">{formatKey(img.key)}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-0 group-hover/link:opacity-100 transition-opacity" />
                        </a>
                      </td>
                      <td className="px-4 py-3 text-secondary whitespace-nowrap">
                        {formatBytes(img.size)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setConfirmKey(img.key)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 hover:border-red-400 transition-colors opacity-0 group-hover:opacity-100"
                          title="Excluir imagem"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Load more */}
            {!search && hasNextPage && (
              <div className="flex justify-center py-4 border-t border-border">
                <button
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-md border border-border text-sm font-semibold text-secondary hover:text-primary hover:border-primary transition-colors disabled:opacity-60"
                >
                  {isFetchingNextPage
                    ? <><RefreshCw className="w-4 h-4 animate-spin" /> Carregando...</>
                    : `Carregar mais (${total - allItems.length} restantes)`}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {confirmKey && (
        <ConfirmDeleteModal
          imageKey={confirmKey}
          onConfirm={() => deleteMutation.mutate(confirmKey)}
          onCancel={() => !deleteMutation.isPending && setConfirmKey(null)}
          loading={deleteMutation.isPending}
        />
      )}
    </div>
  );
}
