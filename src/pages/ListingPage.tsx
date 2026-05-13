import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getListingById } from '../services/listingService';
import { Phone, Mail, ArrowLeft, MessageCircle, Tag, ChevronLeft, ChevronRight } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Listing } from '../types';
import { useState } from 'react';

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

function buildProductSchema(listing: Listing, url: string) {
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
  return JSON.stringify(schema);
}

export default function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const pageUrl = window.location.href;
  const [activeImg, setActiveImg] = useState(0);

  const { data: listing, isLoading, error } = useQuery({
    queryKey: ['listing', id],
    queryFn: () => getListingById(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <p className="text-secondary text-lg mb-4">Anúncio não encontrado.</p>
        <Link to="/" className="text-primary hover:underline">← Voltar à home</Link>
      </div>
    );
  }

  const allImages = [listing.coverImage, ...(listing.images || [])].filter(Boolean) as string[];

  const waLink = listing.whatsapp
    ? `https://wa.me/55${listing.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá! Tenho interesse no anúncio: ${listing.title}`)}`
    : null;

  const priceText = fmtPrice(listing.price);
  const metaDescription = `${priceText} — ${listing.description.slice(0, 150).replace(/\s+/g, ' ')}`;

  return (
    <>
      <Helmet>
        <title>{listing.title} — Anúncio | Boa Tarde MT</title>
        <meta name="description" content={metaDescription} />

        {/* Open Graph */}
        <meta property="og:title" content={listing.title} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:type" content="product" />
        <meta property="og:url" content={pageUrl} />
        {listing.coverImage && <meta property="og:image" content={listing.coverImage} />}
        {listing.price !== null && listing.price !== undefined && (
          <>
            <meta property="product:price:amount" content={String(listing.price)} />
            <meta property="product:price:currency" content="BRL" />
            <meta property="product:availability" content={listing.status === 'sold' ? 'out of stock' : 'in stock'} />
          </>
        )}

        {/* Google Shopping / Schema.org Product */}
        <script type="application/ld+json">{buildProductSchema(listing, pageUrl)}</script>
      </Helmet>

      <div className="max-w-3xl mx-auto py-6 px-4">
        {/* Back */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-primary transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar aos anúncios
        </Link>

        {/* Photo gallery */}
        {allImages.length > 0 && (
          <div className="mb-6 flex flex-col gap-3">
            {/* Main viewer */}
            <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-zinc-100">
              <img
                key={activeImg}
                src={allImages[activeImg]}
                alt={`${listing.title} — foto ${activeImg + 1}`}
                className="w-full h-full object-cover"
              />
              {listing.status === 'sold' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                  <span className="bg-red-600 text-white text-2xl font-black px-6 py-2 rounded-full uppercase tracking-widest rotate-[-8deg]">
                    VENDIDO
                  </span>
                </div>
              )}
              {allImages.length > 1 && (
                <>
                  <button
                    onClick={() => setActiveImg(i => (i - 1 + allImages.length) % allImages.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5 transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setActiveImg(i => (i + 1) % allImages.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full p-1.5 transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-2 right-3 bg-black/50 text-white text-xs px-2 py-0.5 rounded-full">
                    {activeImg + 1}/{allImages.length}
                  </span>
                </>
              )}
            </div>

            {/* Thumbnails */}
            {allImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {allImages.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`shrink-0 w-16 h-12 rounded-md overflow-hidden border-2 transition-colors ${
                      activeImg === i ? 'border-primary' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`thumb ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Title + price */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
          <h1 className="text-2xl sm:text-3xl font-black leading-tight text-foreground flex-1">
            {listing.title}
          </h1>
          <div className="shrink-0 text-right">
            <span className="text-2xl font-black text-primary">{priceText}</span>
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
            <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">VENDIDO</span>
          )}
        </div>

        {/* Description */}
        <div className="prose prose-sm max-w-none text-foreground mb-8 whitespace-pre-wrap leading-relaxed">
          {listing.description}
        </div>

        {/* Contact card */}
        {(waLink || listing.phone || listing.email) && (
          <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-base font-bold mb-4">Entre em contato</h2>
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg bg-green-500 hover:bg-green-600 px-5 py-3 text-sm font-bold text-white transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
              )}
              {listing.phone && (
                <a
                  href={`tel:${listing.phone}`}
                  className="flex items-center gap-2 rounded-lg border border-border bg-background hover:border-primary hover:text-primary px-5 py-3 text-sm font-bold text-secondary transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  {listing.phone}
                </a>
              )}
              {listing.email && (
                <a
                  href={`mailto:${listing.email}`}
                  className="flex items-center gap-2 rounded-lg border border-border bg-background hover:border-primary hover:text-primary px-5 py-3 text-sm font-bold text-secondary transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  {listing.email}
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
