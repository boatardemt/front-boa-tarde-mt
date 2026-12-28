import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';

interface LiveConfig {
  isLive: boolean;
  url: string;
  title: string;
}

async function fetchLive(): Promise<LiveConfig> {
  const res = await fetch('/api/live');
  if (!res.ok) return { isLive: false, url: '', title: '' };
  return res.json();
}

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('?')[0];
    if (u.pathname.includes('/live/')) return u.pathname.split('/live/')[1]?.split('?')[0];
    if (u.pathname.includes('/embed/')) return u.pathname.split('/embed/')[1]?.split('?')[0];
    if (u.pathname.includes('/shorts/')) return u.pathname.split('/shorts/')[1]?.split('?')[0];
    return u.searchParams.get('v');
  } catch {
    return null;
  }
}

export default function LiveBanner() {
  const opener = useRef<HTMLButtonElement>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const { data: config } = useQuery<LiveConfig>({
    queryKey: ['live-status'],
    queryFn: fetchLive,
    refetchInterval: 20000,
    staleTime: 15000,
    placeholderData: { isLive: false, url: '', title: '' },
  });

  if (!config?.isLive || !config.url) return null;

  const videoId = extractYouTubeId(config.url);

  return (
    <>
      <div className="w-full bg-red-600 text-white">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-2.5 md:px-6">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-white" />
          <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[13px] font-semibold text-red-600">
            AO VIVO
          </span>
          <span className="flex-1 truncate text-sm font-semibold">
            {config.title || 'Transmissão ao vivo'}
          </span>
          {videoId && (
            <button
              ref={opener} onClick={() => setModalOpen(true)}
              className="shrink-0 rounded-full border border-white/40 bg-white/20 px-3 py-1 text-xs font-semibold transition hover:bg-white/30"
            >
              Assistir
            </button>
          )}
        </div>
      </div>

      {modalOpen && videoId && (
        <dialog aria-label="Transmissão ao vivo" ref={node => { if (node && !node.open) node.showModal(); }}
          onClose={() => { setModalOpen(false); opener.current?.focus(); }}
          className="fixed inset-0 m-0 max-w-none max-h-none w-screen h-dvh z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={e => e.currentTarget.closest('dialog')?.close()}
        >
          <div className="relative w-full max-w-4xl" onClick={e => e.stopPropagation()}>
            <button
              onClick={e => e.currentTarget.closest('dialog')?.close()}
              aria-label="Fechar vídeo" autoFocus className="absolute -top-10 right-0 text-white hover:text-red-400"
            >
              <X className="h-6 w-6" />
            </button>
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&rel=0&modestbranding=1`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="h-full w-full"
                style={{ border: 'none', display: 'block' }}
                title={config.title || 'Transmissão ao vivo'}
              />
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
