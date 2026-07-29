import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ExternalLink, Instagram, Youtube, Play } from 'lucide-react';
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

// The Instagram card's height is deterministic (fixed chrome + aspect-square
// image + a fixed-height caption area), so both the skeleton and the loaded
// card occupy the same box — no layout shift when config resolves.
function InstagramSkeleton() {
  return (
    <div className="flex flex-col rounded-xl border border-border bg-surface overflow-hidden">
      <div className="flex items-center gap-2.5 p-3 border-b border-border">
        <div className="w-8 h-8 rounded-full bg-[#e8e8e8] animate-pulse shrink-0" />
        <div className="flex-1 flex flex-col gap-1">
          <div className="h-3 w-24 rounded bg-[#e8e8e8] animate-pulse" />
          <div className="h-2 w-14 rounded bg-[#e8e8e8] animate-pulse" />
        </div>
      </div>
      <div className="w-full aspect-square bg-[#e8e8e8] animate-pulse" />
      <div className="p-3 flex flex-col gap-1.5">
        <div className="h-2.5 w-full rounded bg-[#e8e8e8] animate-pulse" />
        <div className="h-2.5 w-2/3 rounded bg-[#e8e8e8] animate-pulse" />
      </div>
    </div>
  );
}

// Exported so Home's own page-level loading skeleton (shown before this
// component even mounts, while `feed` is still in flight) can reuse the
// exact same markup instead of a hand-copied duplicate. Two independent
// implementations of "what this looks like while loading" drift out of
// pixel-parity over time — that drift was itself the largest CLS
// contributor measured on the homepage.
export function PodcastSectionSkeleton() {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <div className="w-2 h-2 rounded-full bg-red-600" />
        <div className="h-7 w-48 rounded bg-[#e8e8e8] animate-pulse" />
      </div>
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="w-full lg:w-3/4">
          <div className="aspect-video w-full rounded-xl bg-[#e8e8e8] animate-pulse" />
          <div className="mt-2 min-h-[1.25rem]" />
        </div>
        <div className="w-full lg:w-1/4">
          <InstagramSkeleton />
        </div>
      </div>
    </section>
  );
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

  // The heavy YouTube iframe (~840 KiB, ~886 ms main-thread) is only mounted
  // after the user clicks play. Until then we show a lightweight thumbnail
  // facade (i.ytimg.com is preconnected in index.html), which also keeps the
  // box a constant aspect-video — no CLS from a late iframe injection.
  const [playing, setPlaying] = useState(false);

  // Config still loading — render the shared skeleton (see
  // PodcastSectionSkeleton above) so nothing shifts once it resolves.
  if (loadingConfig) {
    return <PodcastSectionSkeleton />;
  }

  // Config loaded but nothing configured
  if (!hasYoutube && !hasInstagram) return null;

  const videoId = podcast?.videoId;

  const sectionTitle = hasYoutube ? 'Youtube' : 'Instagram';

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <div className="w-2 h-2 rounded-full bg-red-600" />
        <h2 className="text-2xl font-black uppercase tracking-tight">{sectionTitle}</h2>
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        {/* YouTube */}
        {hasYoutube && (
          <div className={hasInstagram ? 'w-full lg:w-3/4' : 'w-full'}>
            {/* Constant aspect-video box across all states — no CLS */}
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              {loadingPodcast && (
                <div className="w-full h-full bg-[#e8e8e8] animate-pulse flex items-center justify-center">
                  <Youtube className="w-12 h-12 text-[#d9d9d9]" />
                </div>
              )}
              {!loadingPodcast && videoId && playing && (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
                  title={podcast?.title || 'Podcast'}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                  style={{ border: 'none', display: 'block' }}
                />
              )}
              {!loadingPodcast && videoId && !playing && (
                <button
                  type="button"
                  onClick={() => setPlaying(true)}
                  aria-label={`Reproduzir: ${podcast?.title || 'último episódio'}`}
                  className="group relative block w-full h-full"
                >
                  <img
                    src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
                    alt={podcast?.title || 'Podcast'}
                    width={480}
                    height={360}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/35">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 shadow-lg transition-transform group-hover:scale-105">
                      <Play className="h-7 w-7 translate-x-0.5 text-white" fill="white" />
                    </span>
                  </span>
                </button>
              )}
              {!loadingPodcast && !videoId && (
                <a
                  href={`https://www.youtube.com/channel/${config?.channelId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-full rounded-xl border border-dashed border-border bg-[#fafafa] flex flex-col items-center justify-center gap-3 hover:border-primary/50 transition-colors"
                >
                  <Youtube className="w-12 h-12 text-red-500" />
                  <p className="text-sm text-secondary">Não foi possível carregar o último episódio.</p>
                  <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
                    Ver canal no YouTube <ExternalLink className="w-3 h-3" />
                  </span>
                </a>
              )}
            </div>
            {/* min-h reserves space before title loads, preventing CLS */}
            <p className="mt-2 min-h-[1.25rem] text-sm font-semibold text-[#313131] line-clamp-2 px-1">
              {podcast?.title || ''}
            </p>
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

              {/* Image — aspect-ratio preserves proportions on all screen sizes */}
              <div className="w-full overflow-hidden bg-gradient-to-br from-pink-100 to-purple-100 aspect-square">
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
                    className="w-full h-full object-contain outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Instagram className="w-12 h-12 text-pink-400" />
                  </div>
                )}
              </div>

              {/* Caption — fixed min-height so short/long/absent captions don't
                  change the card height (keeps the reserved space stable) */}
              <div className="p-3 pb-1 min-h-[3.5rem]">
                {config!.instagramCaption && (
                  <p className="text-xs text-[#313131] line-clamp-3 leading-relaxed">
                    <span className="font-bold">{config!.instagramUsername}</span>{' '}
                    {config!.instagramCaption}
                  </p>
                )}
              </div>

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
