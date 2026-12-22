import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, Upload, X, Image as ImageIcon } from 'lucide-react';
import {
  adminGetBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
  BannerFormData,
} from '../services/bannerService';
import { Banner, BannerPosition, BannerSize } from '../types';
import { uploadImage } from '../lib/uploadImage';
import { imgSrc } from '../lib/imgUtils';
import { useConfig } from '../lib/configService';
import Toggle from '../components/Toggle';
import toast from 'react-hot-toast';

const POSITION_LABELS: Record<BannerPosition, string> = {
  home_top:              'Home — topo da página',
  home_between_sections: 'Home — entre seções',
  category_top:          'Categoria — topo da grade',
  article_top:           'Artigo — entre título e conteúdo',
  article_after_content: 'Artigo — após conteúdo',
  sidebar:               'Sidebar direita',
};

const SIZE_LABELS: Record<BannerSize, string> = {
  leaderboard:      'Leaderboard 728×90',
  mobile_banner:    'Mobile Banner 320×50',
  medium_rectangle: 'Medium Rectangle 300×250',
  half_page:        'Half Page 300×600',
  billboard:        'Billboard 970×250',
};

const POSITIONS: BannerPosition[] = [
  'home_top',
  'home_between_sections',
  'category_top',
  'article_top',
  'article_after_content',
  'sidebar',
];

const SIZES: BannerSize[] = [
  'leaderboard',
  'mobile_banner',
  'medium_rectangle',
  'half_page',
  'billboard',
];

const POSITION_ALLOWED_SIZES: Record<BannerPosition, BannerSize[]> = {
  home_top:              ['leaderboard', 'billboard', 'mobile_banner'],
  home_between_sections: ['leaderboard', 'billboard'],
  category_top:          ['leaderboard', 'billboard'],
  article_top:           ['leaderboard', 'medium_rectangle', 'billboard'],
  article_after_content: ['leaderboard', 'medium_rectangle', 'billboard'],
  sidebar:               ['medium_rectangle', 'half_page', 'mobile_banner'],
};

function allowedSizesForPositions(positions: BannerPosition[]): BannerSize[] {
  if (positions.length === 0) return SIZES;
  return [...new Set(positions.flatMap(p => POSITION_ALLOWED_SIZES[p]))] as BannerSize[];
}

const EMPTY_FORM: BannerFormData = {
  title: '',
  imageUrl: '',
  linkUrl: '',
  openInNewTab: true,
  altText: '',
  positions: ['category_top'],
  sizeByPosition: { category_top: 'leaderboard' },
  afterSectionIds: [],
  startDate: '',
  endDate: '',
  isActive: true,
};

function getBannerStatus(b: Banner): { label: string; color: string } {
  if (!b.isActive) return { label: 'Inativo', color: 'bg-gray-100 text-gray-600' };
  const now = new Date();
  const start = b.startDate ? new Date(b.startDate) : null;
  const end = b.endDate ? new Date(b.endDate) : null;
  if (start && start > now) return { label: 'Agendado', color: 'bg-blue-100 text-blue-700' };
  if (end && end < now) return { label: 'Expirado', color: 'bg-red-100 text-red-700' };
  return { label: 'Ativo', color: 'bg-green-100 text-green-700' };
}

export default function AdminBanners() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [filterPos, setFilterPos] = useState<BannerPosition | ''>('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<BannerFormData>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const { data: config } = useConfig();

  const homeSections: Array<{ id: string; label: string }> = (() => {
    if (!config?.homeLayout) return [];
    try {
      const parsed = JSON.parse(config.homeLayout);
      if (Array.isArray(parsed?.sections)) {
        return parsed.sections.map((s: any, i: number) => ({
          id: s.id,
          label: s.customTitle || `Seção ${i + 1} — ${s.type}`,
        }));
      }
    } catch {}
    return [];
  })();

  const { data: banners = [], isLoading } = useQuery({
    queryKey: ['admin-banners', filterPos],
    queryFn: () => adminGetBanners(filterPos || undefined),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-banners'] });
    qc.invalidateQueries({ queryKey: ['banners'] });
  };

  const createMut = useMutation({
    mutationFn: adminCreateBanner,
    onSuccess: () => { invalidate(); toast.success('Banner criado!'); resetForm(); },
    onError: (err: any) => toast.error(err.message || 'Erro ao criar'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<BannerFormData> }) =>
      adminUpdateBanner(id, data),
    onSuccess: () => { invalidate(); toast.success('Banner atualizado!'); resetForm(); },
    onError: (err: any) => toast.error(err.message || 'Erro ao atualizar'),
  });

  const deleteMut = useMutation({
    mutationFn: adminDeleteBanner,
    onSuccess: () => { invalidate(); toast.success('Banner excluído!'); setConfirmDelete(null); },
    onError: (err: any) => toast.error(err.message || 'Erro ao excluir'),
  });

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
  }

  function openEdit(b: Banner) {
    setForm({
      title: b.title,
      imageUrl: b.imageUrl,
      linkUrl: b.linkUrl,
      openInNewTab: b.openInNewTab,
      altText: b.altText ?? '',
      positions: b.positions ?? [],
      sizeByPosition: b.sizeByPosition ?? {},
      afterSectionIds: b.afterSectionIds ?? [],
      startDate: b.startDate ? b.startDate.slice(0, 16) : '',
      endDate: b.endDate ? b.endDate.slice(0, 16) : '',
      isActive: b.isActive,
    });
    setEditingId(b.id);
    setShowForm(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Imagem maior que 5MB'); return; }
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setForm(f => ({ ...f, imageUrl: url }));
      toast.success('Imagem enviada!');
    } catch {
      toast.error('Erro no upload da imagem');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Título obrigatório'); return; }
    if (!form.imageUrl) { toast.error('Imagem obrigatória'); return; }
    if (!form.linkUrl.trim()) { toast.error('URL de destino obrigatória'); return; }
    if (form.positions.length === 0) { toast.error('Selecione ao menos uma posição'); return; }
    if (form.positions.includes('home_between_sections') && form.afterSectionIds.length === 0) {
      toast.error('Selecione ao menos uma seção da Home'); return;
    }
    const missingSizes = form.positions.filter(p => !form.sizeByPosition[p]);
    if (missingSizes.length > 0) {
      toast.error(`Selecione o tamanho para: ${missingSizes.map(p => POSITION_LABELS[p]).join(', ')}`);
      return;
    }
    const payload: BannerFormData = {
      ...form,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      altText: form.altText || undefined,
    };
    if (editingId !== null) {
      updateMut.mutate({ id: editingId, data: payload });
    } else {
      createMut.mutate(payload);
    }
  }

  const isSaving = createMut.isPending || updateMut.isPending;

  useEffect(() => {
    const anyOpen = showForm || confirmDelete !== null;
    if (!anyOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [showForm, confirmDelete]);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-6 mt-8 pb-16">
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <h2 className="text-2xl font-semibold flex items-center gap-2">
          <ImageIcon className="w-6 h-6 text-primary" />
          Banners de Anúncios
        </h2>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" /> Novo Banner
        </button>
      </div>

      <div className="mb-4">
        <select
          value={filterPos}
          onChange={e => setFilterPos(e.target.value as BannerPosition | '')}
          className="rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
        >
          <option value="">Todas as posições</option>
          {POSITIONS.map(p => (
            <option key={p} value={p}>{POSITION_LABELS[p]}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="text-secondary text-sm py-8 text-center">Carregando...</div>
      ) : banners.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-12 text-center text-secondary">
          Nenhum banner cadastrado. Escolha a posição ao criar um banner para ver os formatos aceitos.
          <p className="mt-3 text-sm">{Object.values(SIZE_LABELS).join(' · ')}</p>
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#f5f5f5] border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Banner</th>
                <th className="text-left px-4 py-3 font-semibold hidden md:table-cell">Posição</th>
                <th className="text-left px-4 py-3 font-semibold hidden sm:table-cell">Tamanho</th>
                <th className="text-left px-4 py-3 font-semibold">Status</th>
                <th className="text-left px-4 py-3 font-semibold hidden lg:table-cell">Período</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {banners.map(b => {
                const status = getBannerStatus(b);
                return (
                  <tr
                    key={b.id}
                    className="border-b border-border last:border-0 hover:bg-[#fafafa] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {b.imageUrl ? (
                          <img
                            src={imgSrc(b.imageUrl, 80)}
                            alt={b.title}
                            className="w-16 h-10 object-cover rounded border border-border flex-shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-10 bg-[#e8e8e8] rounded border border-border flex items-center justify-center flex-shrink-0">
                            <ImageIcon className="w-4 h-4 text-secondary" />
                          </div>
                        )}
                        <span className="font-medium line-clamp-1">{b.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-secondary hidden md:table-cell">
                      {(b.positions ?? []).map(p => POSITION_LABELS[p]).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-secondary hidden sm:table-cell">
                      {Object.values(b.sizeByPosition ?? {}).map(s => SIZE_LABELS[s as BannerSize]).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.color}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-secondary text-xs hidden lg:table-cell">
                      {b.startDate || b.endDate ? (
                        <>
                          {b.startDate
                            ? new Date(b.startDate).toLocaleDateString('pt-BR')
                            : '—'}
                          {' → '}
                          {b.endDate
                            ? new Date(b.endDate).toLocaleDateString('pt-BR')
                            : '∞'}
                        </>
                      ) : (
                        'Sempre ativo'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          onClick={() => openEdit(b)}
                          className="text-secondary hover:text-primary transition-colors p-1"
                          title="Editar"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete(b.id)}
                          className="text-secondary hover:text-red-500 transition-colors p-1"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {confirmDelete !== null && createPortal(
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40">
          <div className="bg-surface rounded-xl shadow-2xl border border-border p-6 max-w-sm w-full mx-4">
            <h3 className="font-semibold text-lg mb-2">Excluir banner?</h3>
            <p className="text-secondary text-sm mb-6">Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg border border-border text-sm font-semibold hover:bg-[#f5f5f5] transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => deleteMut.mutate(confirmDelete!)}
                disabled={deleteMut.isPending}
                className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {deleteMut.isPending ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {showForm && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={resetForm}
        >
          <div
            className="bg-surface rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
              <h3 className="font-semibold text-lg">
                {editingId !== null ? 'Editar Banner' : 'Novo Banner'}
              </h3>
              <button
                onClick={resetForm}
                className="text-secondary hover:text-primary transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body com scroll */}
            <form id="banner-form" onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto px-6 py-5 flex flex-col gap-5">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Título interno <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="Ex: Banner Black Friday Sidebar"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Imagem do banner <span className="text-red-500">*</span>
                </label>
                {form.imageUrl ? (
                  <div className="relative">
                    <img
                      src={imgSrc(form.imageUrl, 400)}
                      alt="Preview"
                      className="w-full rounded-lg border border-border object-contain max-h-40"
                    />
                    <button
                      type="button"
                      onClick={() => setForm(f => ({ ...f, imageUrl: '' }))}
                      className="absolute top-2 right-2 bg-white rounded-full p-1 shadow border border-border hover:bg-red-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5 text-red-500" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-[#fafafa] p-6 cursor-pointer hover:border-primary/50 transition-colors">
                    {uploading ? (
                      <span className="text-sm text-secondary">Enviando...</span>
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-secondary" />
                        <span className="text-sm text-secondary">Clique para enviar imagem</span>
                        <span className="text-xs text-secondary">PNG, JPG, WebP — máx. 5MB</span>
                      </>
                    )}
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                      disabled={uploading}
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Posições <span className="text-red-500">*</span>
                  <span className="ml-1 text-secondary font-normal normal-case">(pode selecionar várias)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {POSITIONS.map(p => {
                    const checked = form.positions.includes(p);
                    return (
                      <label
                        key={p}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 cursor-pointer transition-colors ${
                          checked ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? form.positions.filter(x => x !== p)
                              : [...form.positions, p];
                            const allowed = allowedSizesForPositions(next);
                            setForm(f => ({
                              ...f,
                              positions: next,
                              afterSectionIds: next.includes('home_between_sections') ? f.afterSectionIds : [],
                              sizeByPosition: Object.fromEntries(
                                Object.entries(f.sizeByPosition).filter(([p]) => next.includes(p as BannerPosition))
                              ) as Partial<Record<BannerPosition, BannerSize>>,
                            }));
                          }}
                          className="accent-primary"
                        />
                        <span className="text-sm">{POSITION_LABELS[p]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {form.positions.includes('home_between_sections') && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Após quais seções da Home <span className="text-red-500">*</span>
                    <span className="ml-1 text-secondary font-normal normal-case">(pode selecionar várias)</span>
                  </label>
                  {homeSections.length > 0 ? (
                    <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto rounded-lg border border-border bg-background p-2">
                      {homeSections.map(s => {
                        const checked = form.afterSectionIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 cursor-pointer transition-colors text-sm ${
                              checked ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-[#f5f5f5]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setForm(f => ({
                                  ...f,
                                  afterSectionIds: checked
                                    ? f.afterSectionIds.filter(id => id !== s.id)
                                    : [...f.afterSectionIds, s.id],
                                }))
                              }
                              className="accent-primary"
                            />
                            {s.label}
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-secondary rounded-lg border border-dashed border-border p-3">
                      Nenhuma seção configurada na Home. Configure em <strong>Layout da Home</strong>.
                    </p>
                  )}
                </div>
              )}

              {form.positions.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold mb-2">
                    Tamanho por posição <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-col gap-2">
                    {form.positions.map(p => (
                      <div key={p} className="flex items-center gap-3">
                        <span className="text-xs text-secondary w-44 shrink-0">{POSITION_LABELS[p]}</span>
                        <select
                          value={form.sizeByPosition[p] ?? ''}
                          onChange={e =>
                            setForm(f => ({
                              ...f,
                              sizeByPosition: { ...f.sizeByPosition, [p]: e.target.value as BannerSize },
                            }))
                          }
                          className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
                        >
                          <option value="">Selecionar tamanho…</option>
                          {POSITION_ALLOWED_SIZES[p].map(s => (
                            <option key={s} value={s}>{SIZE_LABELS[s]}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  URL de destino <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  value={form.linkUrl}
                  onChange={e => setForm(f => ({ ...f, linkUrl: e.target.value }))}
                  placeholder="https://exemplo.com/destino"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Texto alternativo (alt)
                </label>
                <input
                  type="text"
                  value={form.altText}
                  onChange={e => setForm(f => ({ ...f, altText: e.target.value }))}
                  placeholder="Descrição da imagem para acessibilidade"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Data de início</label>
                  <input
                    type="datetime-local"
                    value={form.startDate}
                    onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Data de fim</label>
                  <input
                    type="datetime-local"
                    value={form.endDate}
                    onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-1">
                <Toggle
                  label="Abrir link em nova aba"
                  checked={form.openInNewTab}
                  onChange={v => setForm(f => ({ ...f, openInNewTab: v }))}
                />
                <Toggle
                  label="Banner ativo"
                  checked={form.isActive}
                  onChange={v => setForm(f => ({ ...f, isActive: v }))}
                />
              </div>

            </form>

            {/* Footer fixo */}
            <div className="shrink-0 border-t border-border px-6 py-4 flex gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold hover:bg-[#f5f5f5] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="banner-form"
                disabled={isSaving}
                className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {isSaving
                  ? 'Salvando...'
                  : editingId !== null
                  ? 'Salvar alterações'
                  : 'Criar banner'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
