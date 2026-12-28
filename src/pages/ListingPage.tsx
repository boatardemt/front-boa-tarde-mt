import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getListingById } from '../services/listingService';
import { Phone, Mail, ArrowLeft, MessageCircle, Tag, ChevronLeft, ChevronRight, X, Maximize2, Play } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import SEO from '../components/SEO';
import YouTubeFacade from '../components/YouTubeFacade';
import ShareButton from '../components/ShareButton';
import NotFoundBlock from '../components/NotFoundBlock';
import ImgWithSkeleton from '../components/ImgWithSkeleton';
import { Listing } from '../types';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { extractYouTubeId, youtubeThumbnail } from '../lib/youtube';

type MediaItem =
  | { type: 'video'; videoId: string }
  | { type: 'image'; src: string };

const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://www.boatardemt.com';

function fmtPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return 'A combinar';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(price);
}

function fmtDate(raw: string | null | undefined): string {
  if (!raw) return '';
  const d = new Date(raw.replace(/(\.\d{3})\d+/, '$1'));
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function buildProductSchema(listing: Listing, url: string): Record<string, any> {
  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description,
    url,
    ...(listing.coverImage ? { image: [listing.coverImage] } : {}),
    ...(listing.category ? { category: listing.category } : {}),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'BRL',
      availability: listing.status === 'sold'
        ? 'https://schema.org/SoldOut'
        : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/UsedCondition',
      ...(listing.price !== null && listing.price !== undefined
        ? { price: listing.price.toFixed(2) }
        : {}),
      ...(listing.createdAt ? { priceValidUntil: new Date(new Date(listing.createdAt).getTime() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) } : {}),
      seller: {
        '@type': 'Organization',
        name: 'Boa Tarde MT',
      },
    },
  };
  return schema;
}

export default function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const pageUrl = `${SITE_URL}/listing/${id}`;
  const [activeImg, setActiveImg] = useState(0);
  const openPhoto = useRef<HTMLButtonElement>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const { data: listing, isLoading, error } = useQuery({
    queryKey: ['listing', id],
    queryFn: () => getListingById(id!),
    enabled: !!id,
  });

  const allImages = listing
    ? ([listing.coverImage, ...(listing.images || [])].filter(Boolean) as string[])
    : [];
  const videoId = listing?.videoUrl ? extractYouTubeId(listing.videoUrl) : null;
  const mediaItems: MediaItem[] = [
    ...(videoId ? [{ type: 'video', videoId } as MediaItem] : []),
    ...allImages.map(src => ({ type: 'image', src } as MediaItem)),
  ];
  const currentMedia = mediaItems[activeImg];
  // Photos occupy this contiguous range of mediaItems; lightbox nav stays inside it.
  const imageRangeStart = videoId ? 1 : 0;
  const imageRangeLen = mediaItems.length - imageRangeStart;
  const stepImage = (dir: 1 | -1) =>
    setActiveImg(i => imageRangeStart + (((i - imageRangeStart) + dir + imageRangeLen) % imageRangeLen));

  useEffect(() => {
    if (!lightboxOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') stepImage(-1);
      if (e.key === 'ArrowRight') stepImage(1);
    }
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); openPhoto.current?.focus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxOpen]);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <>
        {/* Sem este SEO, o Helmet retém o canonical/title da página anterior
            na navegação SPA — canonical stale apontando pra outra URL. */}
        <SEO noindex title="Anúncio não encontrado" url={`/listing/${id}`} />
        <NotFoundBlock
          title="Anúncio não encontrado"
          message="Esse anúncio não existe, foi removido ou vendido há muito tempo."
        />
      </>
    );
  }

  const waLink = listing.whatsapp
    ? `https://wa.me/55${listing.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá! Tenho interesse no anúncio: ${listing.title}`)}`
    : null;

  const priceText = fmtPrice(listing.price);
  const metaDescription = `${priceText} — ${listing.description.slice(0, 150).replace(/\s+/g, ' ')}`;

  return (
    <>
      <SEO
        title={`${listing.title} — Anúncio`}
        description={metaDescription}
        type="product"
        image={listing.coverImage || undefined}
        url={`/listing/${listing.slug || listing.id}`}
        structuredData={buildProductSchema(listing, pageUrl)}
      />
      {listing.price !== null && listing.price !== undefined && (
        <Helmet>
          <meta property="product:price:amount" content={String(listing.price)} />
          <meta property="product:price:currency" content="BRL" />
          <meta property="product:availability" content={listing.status === 'sold' ? 'out of stock' : 'in stock'} />
        </Helmet>
      )}

      <div className="max-w-3xl mx-auto py-6 px-4">
        {/* Back */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar aos anúncios
        </Link>

        {/* Media gallery — video (if any) leads, then photos */}
        {mediaItems.length > 0 && currentMedia && (
          <div className="mb-6 flex flex-col gap-3">
            {/* Main viewer */}
            <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-zinc-100">
              {currentMedia.type === 'video' ? (
                <YouTubeFacade videoId={currentMedia.videoId} title={listing.title} className="h-full w-full" />
              ) : (
                <button
                  type="button"
                  ref={openPhoto} onClick={() => setLightboxOpen(true)}
                  aria-label="Ver foto em tela cheia"
                  className="group/img block h-full w-full cursor-zoom-in"
                >
                  <ImgWithSkeleton
                    key={activeImg}
                    src={currentMedia.src}
                    alt={`${listing.title} — foto ${activeImg + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[13px] font-semibold text-white opacity-0 transition-opacity group-hover/img:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5" /> Tela cheia
                  </span>
                </button>
              )}

              {listing.status === 'sold' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 pointer-events-none">
                  <span className="bg-red-600 text-white text-2xl font-semibold px-6 py-2 rounded-full rotate-[-8deg]">
                    VENDIDO
                  </span>
                </div>
              )}

              {mediaItems.length > 1 && (
                <>
                  <button
                    onClick={() => setActiveImg(i => (i - 1 + mediaItems.length) % mediaItems.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5 transition-colors"
                    aria-label="Mídia anterior"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setActiveImg(i => (i + 1) % mediaItems.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5 transition-colors"
                    aria-label="Próxima mídia"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-2 right-3 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full">
                    {activeImg + 1}/{mediaItems.length}
                  </span>
                </>
              )}
            </div>

            {/* Thumbnails */}
            {mediaItems.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {mediaItems.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`relative shrink-0 w-16 h-12 rounded-md overflow-hidden border-2 transition-colors ${
                      activeImg === i ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    {item.type === 'video' ? (
                      <>
                        <img src={youtubeThumbnail(item.videoId, 'mqdefault')} alt="Vídeo" className="w-full h-full object-cover" />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <Play className="h-4 w-4 fill-white text-white" />
                        </span>
                      </>
                    ) : (
                      <img src={item.src} alt={`thumb ${i + 1}`} className="w-full h-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Title + price */}
        <div className="flex flex-col sm:flex-row items-start justify-between gap-2 sm:gap-4 mb-3">
          <h1 className="text-2xl sm:text-3xl font-semibold leading-tight text-foreground flex-1">
            {listing.title}
          </h1>
          <div className="shrink-0 text-right">
            <span className="text-xl font-semibold text-primary">{priceText}</span>
          </div>
        </div>

        {/* Meta */}
        <div className="flex items-center gap-3 text-sm text-secondary mb-6 flex-wrap">
          {listing.category && (
            <span className="flex items-center gap-1">
              <Tag className="w-3.5 h-3.5" />
              {listing.category}
            </span>
          )}
          {listing.createdAt && (
            <span>Publicado em {fmtDate(listing.createdAt)}</span>
          )}
          {listing.status === 'sold' && (
            <span className="bg-red-100 text-red-700 text-xs font-semibold px-2 py-0.5 rounded-full">VENDIDO</span>
          )}
          <ShareButton
            url={pageUrl}
            title={listing.title}
            excerpt={`${priceText} — ${listing.description}`.slice(0, 150)}
            showLabel
            size="sm"
            className="ml-auto"
          />
        </div>

        {/* Description */}
        <div className="prose prose-sm max-w-none text-foreground mb-8 whitespace-pre-wrap leading-relaxed">
          {listing.description}
        </div>

        {/* Contact card */}
        {(waLink || listing.phone || listing.email) && (
          <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-base font-semibold mb-4">Contato do anunciante</h2>
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg bg-green-500 hover:bg-green-600 px-5 py-3 text-sm font-semibold text-white transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
              )}
              {listing.phone && (
                <a
                  href={`tel:${listing.phone}`}
                  className="flex items-center gap-2 rounded-lg border border-border bg-background hover:border-primary hover:text-primary px-5 py-3 text-sm font-semibold text-secondary transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  {listing.phone}
                </a>
              )}
              {listing.email && (
                <a
                  href={`mailto:${listing.email}`}
                  className="flex items-center gap-2 rounded-lg border border-border bg-background hover:border-primary hover:text-primary px-5 py-3 text-sm font-semibold text-secondary transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  {listing.email}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen image lightbox — portaled to <body> so it escapes
          PageWrapper's `.page-enter` transform animation (any element with
          an animated transform becomes a containing block for `fixed`
          descendants, which otherwise traps this at the page's box instead
          of the real viewport). */}
      {lightboxOpen && currentMedia?.type === 'image' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            onClick={() => setLightboxOpen(false)}
            autoFocus aria-label="Fechar"
            className="absolute top-4 right-4 z-10 text-white/80 hover:text-white transition-colors"
          >
            <X className="h-8 w-8" />
          </button>

          <img
            src={currentMedia.src}
            alt={`${listing.title} — foto ${activeImg + 1}`}
            className="max-h-full max-w-full object-contain"
            onClick={e => e.stopPropagation()}
          />

          {mediaItems.length > 1 && (
            <>
              <button
                onClick={e => { e.stopPropagation(); stepImage(-1); }}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white transition-colors"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-10 w-10" />
              </button>
              <button
                onClick={e => { e.stopPropagation(); stepImage(1); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white transition-colors"
                aria-label="Próxima foto"
              >
                <ChevronRight className="h-10 w-10" />
              </button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                {activeImg - imageRangeStart + 1}/{imageRangeLen}
              </span>
            </>
          )}
        </div>,
        document.body
      )}
    </>
  );
}
