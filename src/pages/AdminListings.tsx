import { useState, useRef, useCallback } from 'react';
import { Listing } from '../types';
import { createListing, updateListing, deleteListing } from '../services/listingService';
import { useAdminListings, useInvalidateData } from '../lib/store';
import { uploadImage, uploadImages } from '../lib/uploadImage';
import { extractYouTubeId, youtubeWatchUrl } from '../lib/youtube';
import { Plus, Edit2, Trash2, X, Save, Upload, ChevronLeft, Youtube } from 'lucide-react';
import toast from 'react-hot-toast';

interface ListingFormData {
  title: string;
  description: string;
  price: string;
  priceOnRequest: boolean;
  coverImage: string;
  images: string[];
  videoUrl: string;
  whatsapp: string;
  phone: string;
  email: string;
  status: 'active' | 'sold' | 'draft';
  category: string;
}

function maskPhone(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function getInitialForm(): ListingFormData {
  return {
    title: '',
    description: '',
    price: '',
    priceOnRequest: false,
    coverImage: '',
    images: [],
    videoUrl: '',
    whatsapp: '',
    phone: '',
    email: '',
    status: 'active',
    category: '',
  };
}

function fmtPrice(listing: Listing): string {
  if (listing.price === null || listing.price === undefined) return 'A combinar';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(listing.price);
}

export default function AdminListings() {
  const { listings, loading, error, refetch } = useAdminListings();
  const { invalidateListings } = useInvalidateData();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'form'>('list');
  const [formData, setFormData] = useState<ListingFormData>(getInitialForm());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<Listing | null>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<HTMLInputElement>(null);

  function handleNew() {
    setEditingId(null);
    setFormData(getInitialForm());
    setMobileView('form');
  }

  function handleEdit(listing: Listing) {
    setEditingId(listing.id);
    setMobileView('form');
    setFormData({
      title: listing.title || '',
      description: listing.description || '',
      price: listing.price !== null && listing.price !== undefined ? String(listing.price) : '',
      priceOnRequest: listing.price === null,
      coverImage: listing.coverImage || '',
      images: listing.images || [],
      videoUrl: listing.videoUrl || '',
      whatsapp: listing.whatsapp ? maskPhone(listing.whatsapp) : '',
      phone: listing.phone ? maskPhone(listing.phone) : '',
      email: listing.email || '',
      status: listing.status || 'active',
      category: listing.category || '',
    });
  }

  async function handleImageUpload(file: File) {
    try {
      const url = await uploadImage(file);
      setFormData(prev => ({ ...prev, coverImage: url }));
    } catch {
      toast.error('Erro ao fazer upload da imagem de capa');
    }
  }

  async function handleExtraImagesUpload(files: FileList) {
    try {
      const urls = await uploadImages(Array.from(files));
      setFormData(prev => ({ ...prev, images: [...prev.images, ...urls].slice(0, 8) }));
    } catch {
      toast.error('Erro ao fazer upload das imagens');
    }
  }

  function removeExtraImage(index: number) {
    setFormData(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  }

  function validate(): string | null {
    if (!formData.title.trim()) return 'Título obrigatório';
    if (!formData.description.trim()) return 'Descrição obrigatória';
    if (!formData.priceOnRequest && formData.price && Number(formData.price) < 0) return 'Preço inválido';
    if (formData.whatsapp && !/^\d{10,11}$/.test(formData.whatsapp.replace(/\D/g, ''))) return 'WhatsApp inválido (somente números, 10 ou 11 dígitos)';
    if (formData.phone && !/^\d{8,11}$/.test(formData.phone.replace(/\D/g, ''))) return 'Telefone inválido';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return 'E-mail inválido';
    if (!formData.whatsapp && !formData.phone && !formData.email) return 'Informe ao menos um contato (WhatsApp, telefone ou e-mail)';
    if (formData.videoUrl.trim() && !extractYouTubeId(formData.videoUrl.trim())) return 'URL do vídeo do YouTube inválida';
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) { toast.error(err); return; }
    setIsSubmitting(true);
    try {
      const trimmedVideoUrl = formData.videoUrl.trim();
      const videoId = trimmedVideoUrl ? extractYouTubeId(trimmedVideoUrl) : null;
      const payload: Partial<Listing> = {
        title: formData.title,
        description: formData.description,
        price: formData.priceOnRequest ? null : (formData.price ? Number(formData.price) : null),
        coverImage: formData.coverImage || undefined,
        images: formData.images.length > 0 ? formData.images : undefined,
        videoUrl: videoId ? youtubeWatchUrl(videoId) : undefined,
        whatsapp: formData.whatsapp ? formData.whatsapp.replace(/\D/g, '') : undefined,
        phone: formData.phone ? formData.phone.replace(/\D/g, '') : undefined,
        email: formData.email || undefined,
        status: formData.status,
        category: formData.category || undefined,
      };

      if (editingId) {
        await updateListing(editingId, payload);
        toast.success('Anúncio atualizado!');
      } else {
        await createListing(payload);
        toast.success('Anúncio criado!');
      }

      invalidateListings();
      refetch();
      setEditingId(null);
      setFormData(getInitialForm());
      setMobileView('list');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar anúncio');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete(listing: Listing) {
    try {
      await deleteListing(listing.id);
      toast.success('Anúncio excluído');
      invalidateListings();
      refetch();
      if (editingId === listing.id) {
        setEditingId(null);
        setFormData(getInitialForm());
      }
    } catch {
      toast.error('Erro ao excluir');
    } finally {
      setDeleteConfirm(null);
    }
  }

  const statusLabel: Record<string, string> = { active: 'Ativo', sold: 'Vendido', draft: 'Rascunho' };
  const statusColor: Record<string, string> = {
    active: 'bg-green-100 text-green-700',
    sold: 'bg-red-100 text-red-700',
    draft: 'bg-amber-100 text-amber-700',
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Left — list */}
      <div className={`w-full lg:w-72 shrink-0 flex-col gap-3 ${mobileView === 'form' ? 'hidden lg:flex' : 'flex'}`}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-secondary">Anúncios</h3>
          <button
            onClick={handleNew}
            className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-light transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Novo anúncio
          </button>
        </div>

        {loading && <p className="text-sm text-secondary">Carregando...</p>}
        {error && (
          <div className="rounded-md bg-red-50 border border-red-200 p-3 text-xs text-red-700">
            <p className="font-semibold mb-1">Erro ao carregar anúncios</p>
            <p>{(error as any)?.response?.status === 404
              ? 'Endpoint GET /admin/listings não encontrado no backend.'
              : (error as any)?.message || 'Erro desconhecido'}</p>
            <button onClick={() => refetch()} className="mt-2 underline">Tentar novamente</button>
          </div>
        )}

        <div className="flex flex-col gap-2 overflow-y-auto">
          {listings.map(listing => (
            <div
              key={listing.id}
              className={`flex flex-col gap-2 p-3 rounded-lg border transition-colors ${
                editingId === listing.id ? 'border-primary bg-primary/5' : 'border-border bg-background'
              }`}
            >
              <div className="flex items-start gap-2">
                {listing.coverImage && (
                  <img src={listing.coverImage} alt={listing.title} className="w-12 h-10 object-cover rounded shrink-0 cursor-pointer" onClick={() => handleEdit(listing)} />
                )}
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => handleEdit(listing)}>
                  <p className="text-sm font-semibold leading-snug line-clamp-2">{listing.title}</p>
                  <p className="text-xs text-primary font-semibold mt-0.5">{fmtPrice(listing)}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={e => { e.stopPropagation(); handleEdit(listing); }}
                    className="p-1 rounded hover:bg-primary/10 text-secondary hover:text-primary transition-colors"
                    title="Editar"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); setDeleteConfirm(listing); }}
                    className="p-1 rounded hover:bg-red-50 text-secondary hover:text-red-500 transition-colors"
                    title="Excluir"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Status badges + quick-change */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['active', 'draft', 'sold'] as const).map(s => (
                  <button
                    key={s}
                    onClick={async () => {
                      if (listing.status === s) return;
                      try {
                        await updateListing(listing.id, { status: s });
                        refetch();
                      } catch { toast.error('Erro ao alterar status'); }
                    }}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                      listing.status === s
                        ? statusColor[s]
                        : 'border-border text-secondary/50 hover:border-primary/50 hover:text-secondary'
                    } ${listing.status === s ? '' : 'border'}`}
                    title={`Marcar como ${statusLabel[s]}`}
                  >
                    {statusLabel[s]}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!loading && !error && listings.length === 0 && (
            <p className="text-sm text-secondary text-center py-8">Nenhum anúncio ainda</p>
          )}
        </div>
      </div>

      {/* Right — form */}
      <div className={`flex-1 min-w-0 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
        <button
          type="button"
          onClick={() => { setMobileView('list'); }}
          className="lg:hidden mb-4 flex items-center gap-1 text-sm text-secondary hover:text-primary transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Voltar para lista
        </button>
        <h2 className="flex items-center gap-2 text-lg font-semibold mb-4">
          {editingId ? <><Edit2 className="w-5 h-5 text-primary" /> Editar Anúncio</> : <><Plus className="w-5 h-5 text-primary" /> Novo Anúncio</>}
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-2xl">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Nome do produto *</label>
            <input
              required
              type="text"
              value={formData.title}
              onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              placeholder="Ex: iPhone 13 Pro Max 256GB"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Categoria</label>
            <input
              type="text"
              value={formData.category}
              onChange={e => setFormData(prev => ({ ...prev, category: e.target.value }))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              placeholder="Ex: Eletrônicos, Imóveis, Veículos..."
            />
          </div>

          {/* Price */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Preço</label>
            <p className="text-sm text-secondary mb-2">No anúncio · {formData.priceOnRequest || !formData.price ? 'A combinar' : Number(formData.price).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</p>
            <div className="flex gap-3 items-center">
              <input
                type="number"
                min="0"
                step="0.01"
                value={formData.priceOnRequest ? '' : formData.price}
                disabled={formData.priceOnRequest}
                onChange={e => setFormData(prev => ({ ...prev, price: e.target.value }))}
                className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none disabled:opacity-40"
                placeholder="0,00"
              />
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.priceOnRequest}
                  onChange={e => setFormData(prev => ({ ...prev, priceOnRequest: e.target.checked, price: '' }))}
                  className="rounded"
                />
                A combinar
              </label>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Descrição *</label>
            <textarea
              required
              rows={6}
              value={formData.description}
              onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none resize-y"
              placeholder="Descreva o produto: estado de conservação, características, motivo da venda..."
            />
          </div>

          {/* Image */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Foto principal</label>
            <div className="flex gap-3 items-start">
              {formData.coverImage && (
                <div className="relative w-24 h-20 rounded-md overflow-hidden border border-border shrink-0">
                  <img src={formData.coverImage} alt="preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, coverImage: '' }))}
                    className="absolute top-1 right-1 bg-black/60 rounded-full p-0.5 text-white hover:bg-black/80"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => imageRef.current?.click()}
                className="flex items-center gap-2 rounded-md border border-dashed border-border px-4 py-3 text-sm text-secondary hover:border-primary hover:text-primary transition-colors"
              >
                <Upload className="w-4 h-4" />
                {formData.coverImage ? 'Trocar foto' : 'Enviar foto'}
              </button>
              <input
                ref={imageRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => { if (e.target.files?.[0]) handleImageUpload(e.target.files[0]); }}
              />
            </div>
          </div>

          {/* Extra images */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Fotos adicionais <span className="text-secondary font-normal">(até 8)</span></label>
            <div className="flex flex-wrap gap-2 items-start">
              {formData.images.map((img, i) => (
                <div key={i} className="relative w-20 h-16 rounded-md overflow-hidden border border-border shrink-0">
                  <img src={img} alt={`foto ${i + 2}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeExtraImage(i)}
                    className="absolute top-0.5 right-0.5 bg-black/60 rounded-full p-0.5 text-white hover:bg-black/80"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {formData.images.length < 8 && (
                <button
                  type="button"
                  onClick={() => imagesRef.current?.click()}
                  className="w-20 h-16 flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border text-secondary hover:border-primary hover:text-primary transition-colors text-xs"
                >
                  <Upload className="w-4 h-4" />
                  Adicionar
                </button>
              )}
              <input
                ref={imagesRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={e => { if (e.target.files?.length) handleExtraImagesUpload(e.target.files); }}
              />
            </div>
          </div>

          {/* Video */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Vídeo do YouTube (opcional)</label>
            <div className="flex items-center gap-2">
              <Youtube className="w-4 h-4 text-secondary shrink-0" />
              <input
                type="url"
                value={formData.videoUrl}
                onChange={e => setFormData(prev => ({ ...prev, videoUrl: e.target.value }))}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
            <p className="text-xs text-secondary mt-1">Se preenchido, o vídeo aparece como a primeira mídia na página do anúncio.</p>
          </div>

          {/* Contact */}
          <div className="rounded-lg border border-border p-4 flex flex-col gap-3">
            <p className="text-sm font-semibold text-[#313131]">Contato</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1">WhatsApp</label>
                <input
                  type="tel"
                  value={formData.whatsapp}
                  onChange={e => setFormData(prev => ({ ...prev, whatsapp: maskPhone(e.target.value) }))}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="(65) 99999-9999"
                  maxLength={16}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1">Telefone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={e => setFormData(prev => ({ ...prev, phone: maskPhone(e.target.value) }))}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="(65) 3333-3333"
                  maxLength={16}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1">E-mail</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                  placeholder="contato@exemplo.com"
                />
              </div>
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-[#313131] mb-1">Status</label>
            <select
              value={formData.status}
              onChange={e => setFormData(prev => ({ ...prev, status: e.target.value as ListingFormData['status'] }))}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="active">Ativo</option>
              <option value="draft">Rascunho</option>
              <option value="sold">Vendido</option>
            </select>
          </div>

          {/* Submit */}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-light transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Salvando...' : editingId ? 'Atualizar' : 'Publicar anúncio'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => { setEditingId(null); setFormData(getInitialForm()); setMobileView('list'); }}
                className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium text-secondary hover:border-primary hover:text-primary transition-colors"
              >
                <X className="w-4 h-4" /> Cancelar
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Delete confirm modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-surface rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-3">
              <Trash2 className="w-6 h-6 text-red-500" />
              <h3 className="font-semibold text-lg">Excluir anúncio?</h3>
            </div>
            <p className="text-sm text-secondary mb-5">
              "<span className="font-semibold text-foreground">{deleteConfirm.title}</span>" será removido permanentemente.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="rounded-md border border-border px-4 py-2 text-sm font-medium text-secondary hover:border-primary transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600 transition-colors"
              >
                Sim, excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
