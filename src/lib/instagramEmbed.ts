/** Only individual Instagram publications can become embeds. */
export function normalizeInstagramPostUrl(value: string): string | null {
  try {
    const input = value.trim();
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    if (!['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am'].includes(url.hostname)) return null;
    const match = url.pathname.match(/^\/(p|reel|tv)\/([a-zA-Z0-9_-]+)\/?$/);
    return match ? `https://www.instagram.com/${match[1]}/${match[2]}/` : null;
  } catch {
    return null;
  }
}

/** Store ordinary links in Quill/API; create Instagram markup only for display. */
export function embedInstagramLinks(html: string): string {
  if (typeof DOMParser === 'undefined' || !/instagram\.com|instagr\.am/i.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  while (true) {
    const anchor = Array.from(doc.body.querySelectorAll('a[href]')).find(link =>
      !link.closest('.instagram-media') && normalizeInstagramPostUrl(link.getAttribute('href') || '')
    );
    if (!anchor) break;
    const url = normalizeInstagramPostUrl(anchor.getAttribute('href') || '')!;
    const embed = doc.createElement('blockquote');
    embed.className = 'instagram-media';
    embed.setAttribute('data-instgrm-permalink', url);
    embed.setAttribute('data-instgrm-version', '14');
    embed.setAttribute('data-instgrm-captioned', '');
    const fallback = doc.createElement('a');
    fallback.href = url;
    fallback.target = '_blank';
    fallback.rel = 'noopener noreferrer';
    fallback.textContent = 'Ver esta publicação no Instagram';
    embed.append(fallback);

    // Split paragraphs/headings so the post preserves the link's position
    // without putting a block element inside another paragraph.
    const block = anchor.closest('p,h1,h2,h3,h4,h5,h6');
    if (block) {
      const before = block.cloneNode(false) as Element;
      const after = block.cloneNode(false) as Element;
      const range = doc.createRange();
      range.selectNodeContents(block);
      range.setEndBefore(anchor);
      before.append(range.cloneContents());
      range.selectNodeContents(block);
      range.setStartAfter(anchor);
      after.append(range.cloneContents());
      const hasContent = (node: Element) => !!node.textContent?.trim() || !!node.querySelector('img,iframe,br');
      block.replaceWith(...(hasContent(before) ? [before] : []), embed, ...(hasContent(after) ? [after] : []));
    } else {
      anchor.replaceWith(embed);
    }
  }
  return doc.body.innerHTML;
}

/** Call after React writes article HTML, including on navigation and preview. */
export function renderInstagramEmbeds(container: HTMLElement): () => void {
  if (!container.querySelector('.instagram-media')) return () => {};
  const process = () => {
    if (container.isConnected) {
      (window as Window & { instgrm?: { Embeds?: { process: () => void } } }).instgrm?.Embeds?.process();
    }
  };
  let script = document.querySelector<HTMLScriptElement>('script[src="https://www.instagram.com/embed.js"]');
  const ready = (window as Window & { instgrm?: { Embeds?: unknown } }).instgrm?.Embeds;
  if (ready) {
    process();
    return () => {};
  }
  if (!script) {
    script = document.createElement('script');
    script.src = 'https://www.instagram.com/embed.js';
    script.async = true;
    script.addEventListener('load', process);
    script.addEventListener('error', () => script?.remove(), { once: true });
    document.body.append(script);
  } else {
    script.addEventListener('load', process);
  }
  return () => script?.removeEventListener('load', process);
}
