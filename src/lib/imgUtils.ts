const STORAGE_HOST = (import.meta.env.VITE_IMAGE_HOST ?? 'https://images.boatardemt.com').replace(/^https?:\/\//, '');

function isStorageUrl(url: string | undefined): boolean {
  return !!url && url.includes(STORAGE_HOST);
}

function baseUrl(url: string): string {
  return url.split('?')[0];
}

export function imgSrc(url: string | undefined, w = 800): string {
  if (!url) return '';
  if (!isStorageUrl(url)) return url;
  return `${baseUrl(url)}?w=${w}`;
}

export function imgSrcSet(url: string | undefined, widths = [400, 800, 1200]): string | undefined {
  if (!url || !isStorageUrl(url)) return undefined;
  const base = baseUrl(url);
  return widths.map(w => `${base}?w=${w} ${w}w`).join(', ');
}
