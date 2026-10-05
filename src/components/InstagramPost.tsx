import { useEffect, useRef } from 'react';
import { embedInstagramLinks, normalizeInstagramPostUrl, renderInstagramEmbeds } from '../lib/instagramEmbed';

export default function InstagramPost({ url }: { url: string }) {
  const container = useRef<HTMLDivElement>(null);
  const permalink = normalizeInstagramPostUrl(url);

  useEffect(() => {
    const element = container.current;
    if (!element || !permalink) return;
    element.innerHTML = embedInstagramLinks(`<a href="${permalink}">Ver esta publicação no Instagram</a>`);
    let cleanup = () => {};
    // Keep Instagram's script and iframe off the homepage's initial load.
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        cleanup = renderInstagramEmbeds(element);
        observer.disconnect();
      }
    }, { rootMargin: '200px' });
    observer.observe(element);
    return () => { observer.disconnect(); cleanup(); };
  }, [permalink]);

  return permalink ? <div ref={container} className="instagram-embed w-full min-w-0" /> : null;
}
