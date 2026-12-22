import { useEffect, useRef, useState } from 'react';
import { normalizeInstagramPostUrl } from '../lib/instagramEmbed';

export default function InstagramPost({ url }: { url: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const permalink = normalizeInstagramPostUrl(url);
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    setHeight(undefined);
    function measure(event: MessageEvent) {
      if (event.origin !== 'https://www.instagram.com' || event.source !== frame.current?.contentWindow) return;
      try {
        const message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        const next = Number(message?.details?.height);
        if (message?.type === 'MEASURE' && next >= 100 && next <= 4000) setHeight(Math.ceil(next));
      } catch { /* Ignore unrelated messages. */ }
    }
    window.addEventListener('message', measure);
    return () => window.removeEventListener('message', measure);
  }, [permalink]);

  return permalink ? <div className="mx-auto w-full min-w-0 max-w-[540px]">
    <iframe ref={frame} title="Publicação do Boa Tarde MT no Instagram"
      src={permalink + 'embed/'} loading="lazy" allowFullScreen
      className="block w-full border-0" style={{ height: height ?? (permalink.includes('/reel/') ? 740 : 610) }} />
    <a className="text-primary text-sm inline-block mt-2" target="_blank" rel="noopener noreferrer" href={permalink}>Abrir no Instagram ↗</a>
  </div> : null;
}
