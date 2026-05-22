import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Instagram, Youtube } from 'lucide-react';
import { imgSrc, imgSrcSet } from '../lib/imgUtils';
import { useConfig } from '../lib/configService';

const EMPTY = {
  channelId: '', instagramPostUrl: '', instagramImageUrl: '',
  instagramCaption: '', instagramUsername: '', instagramProfileImage: '',
};

async function fetchLatestPodcast(channelId: string) {
  const res = await fetch(`/api/podcast/latest?channelId=${encodeURIComponent(channelId)}`);
  if (!res.ok) throw new Error('fetch failed');
  return res.json() as Promise<{ videoId: string; title: string; publishedAt: string }>;
}

export default function PodcastSection() {
  const { data: rawConfig, isLoading: loadingConfig } = useConfig();
  const config = rawConfig ? {
    ...EMPTY,
    ...rawConfig,
    instagramUsername: (rawConfig as any).instagramHandle || (rawConfig as any).instagramUsername || '',
  } : null;

  const hasYoutube = !!config?.channelId;
  const hasInstagram = !!config?.instagramPostUrl;

  const { data: podcast, isLoading: loadingPodcast } = useQuery({
    queryKey: ['podcast-latest', config?.channelId],
    queryFn: () => fetchLatestPodcast(config!.channelId),
    enabled: !!config?.channelId,
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  // Defer the YouTube iframe (~946KB) until the section scrolls into view.
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [loadingConfig]);

  // Still loading config — show skeleton so the section reserves space
  if (loadingConfig) {
    return (
      <section className="flex flex-col gap-4">
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <div className="w-2 h-2 rounded-full bg-red-600" />
          <div className="h-7 w-48 rounded bg-[#e8e8e8] animate-pulse" />
        </div>
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="w-full lg:w-3/4 aspect-video rounded-xl bg-[#e8e8e8] animate-pulse" />
          <div className="w-full lg:w-1/4 rounded-xl bg-[#e8e8e8] animate-pulse min-h-[200px]" />
        </div>
      </section>
    );
  }

  // Config loaded but nothing configured
  if (!hasYoutube && !hasInstagram) return null;

  const videoId = podcast?.videoId;

  const sectionTitle = hasYoutube ? 'Youtube' : 'Instagram';

  return (
    <section ref={sectionRef} className="flex flex-col gap-4">
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <div className="w-2 h-2 rounded-full bg-red-600" />
        <h2 className="text-2xl font-black uppercase tracking-tight">{sectionTitle}</h2>
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* YouTube */}
        {hasYoutube && (
          <div className={hasInstagram ? 'w-full lg:w-3/4' : 'w-full'}>
            {(loadingPodcast || !inView) && (
              <div className="aspect-video w-full rounded-xl bg-[#e8e8e8] animate-pulse flex items-center justify-center">
                <Youtube className="w-12 h-12 text-[#d9d9d9]" />
              </div>
            )}
            {inView && !loadingPodcast && videoId && (
              <div>
                <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                    title={podcast?.title || 'Podcast'}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                    style={{ border: 'none', display: 'block' }}
                  />
                </div>
                {/* min-h reserves space before title loads, preventing CLS */}
                <p className="mt-2 min-h-[1.25rem] text-sm font-semibold text-[#313131] line-clamp-2 px-1">
                  {podcast?.title || ''}
                </p>
              </div>
            )}
            {inView && !loadingPodcast && !videoId && (
              <a
                href={`https://www.youtube.com/channel/${config?.channelId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="aspect-video w-full rounded-xl border border-dashed border-border bg-[#fafafa] flex flex-col items-center justify-center gap-3 hover:border-primary/50 transition-colors"
              >
                <Youtube className="w-12 h-12 text-red-500" />
                <p className="text-sm text-secondary">Não foi possível carregar o último episódio.</p>
                <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                  Ver canal no YouTube <ExternalLink className="w-3 h-3" />
                </span>
              </a>
            )}
          </div>
        )}

        {/* Instagram */}
        {hasInstagram && (
          <div className={hasYoutube ? 'w-full lg:w-1/4' : 'w-full max-w-sm'}>
            <a
              href={config!.instagramPostUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col rounded-xl border border-border bg-surface overflow-hidden hover:shadow-md transition-shadow group h-full"
            >
              {/* Header */}
              <div className="flex items-center gap-2.5 p-3 border-b border-border">
                <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 flex items-center justify-center">
                  {config!.instagramProfileImage
                    ? <img src={imgSrc(config!.instagramProfileImage, 64)} alt={config!.instagramUsername} width={32} height={32} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    : <span className="text-white text-xs font-black">{config!.instagramUsername?.[0]?.toUpperCase() || 'I'}</span>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-[#313131] truncate">
                    {config!.instagramUsername || 'instagram'}
                  </p>
                  <p className="text-[10px] text-secondary">Instagram</p>
                </div>
                <Instagram className="w-4 h-4 text-secondary shrink-0" />
              </div>

              {/* Image — fixed height on mobile, square on lg */}
              <div className="w-full overflow-hidden bg-gradient-to-br from-pink-100 to-purple-100 h-56 sm:h-64 lg:h-auto lg:aspect-square">
                {config!.instagramImageUrl ? (
                  <img
                    src={imgSrc(config!.instagramImageUrl, 400)}
                    srcSet={imgSrcSet(config!.instagramImageUrl, [200, 300, 400])}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 230px"
                    alt="Post do Instagram"
                    width={400}
                    height={400}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Instagram className="w-12 h-12 text-pink-400" />
                  </div>
                )}
              </div>

              {/* Caption */}
              {config!.instagramCaption && (
                <div className="p-3 pb-1">
                  <p className="text-xs text-[#313131] line-clamp-3 leading-relaxed">
                    <span className="font-bold">{config!.instagramUsername}</span>{' '}
                    {config!.instagramCaption}
                  </p>
                </div>
              )}

              {/* Footer */}
              <div className="px-3 py-2.5 mt-auto">
                <span className="text-[10px] font-bold text-primary flex items-center gap-1">
                  Ver no Instagram <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
