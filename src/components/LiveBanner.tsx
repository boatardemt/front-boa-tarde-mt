import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface LiveConfig {
  isLive: boolean;
  url: string;
  title: string;
}

function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
    if (u.pathname.includes('/live/')) return u.pathname.split('/live/')[1]?.split('?')[0];
    return u.searchParams.get('v');
  } catch {
    return null;
  }
}

export default function LiveBanner() {
  const [config, setConfig] = useState<LiveConfig | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    function load() {
      try {
        const raw = localStorage.getItem('btmt_live_config');
        if (raw) setConfig(JSON.parse(raw));
      } catch {}
    }
    load();
    window.addEventListener('btmt_live_changed', load);
    return () => window.removeEventListener('btmt_live_changed', load);
  }, []);

  if (!config?.isLive || !config.url) return null;

  const videoId = extractYouTubeId(config.url);

  return (
    <>
      <div className="w-full bg-red-600 text-white">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-2.5 md:px-6">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-white" />
          <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[10px] font-black tracking-widest text-red-600">
            AO VIVO
          </span>
          <span className="flex-1 truncate text-sm font-semibold">
            {config.title || 'Transmissão ao vivo'}
          </span>
          {videoId && (
            <button
              onClick={() => setModalOpen(true)}
              className="shrink-0 rounded-full border border-white/40 bg-white/20 px-3 py-1 text-xs font-bold transition hover:bg-white/30"
            >
              ▶ Assistir
            </button>
          )}
        </div>
      </div>

      {modalOpen && videoId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div className="relative w-full max-w-4xl" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setModalOpen(false)}
              className="absolute -top-10 right-0 text-white hover:text-red-400"
            >
              <X className="h-6 w-6" />
            </button>
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
                className="h-full w-full"
                style={{ border: 'none', display: 'block' }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
