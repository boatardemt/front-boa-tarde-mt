export const newsWindowMs = 48 * 60 * 60 * 1000;

type NewsEntry = { slug: string; title: string; publishedAt: string; coverImage?: string };

// Preserve the original publication time. An API error must not look like an empty feed.
export function newsEntries(payload: unknown, now = Date.now()): NewsEntry[] {
  const rows = Array.isArray(payload) ? payload : (payload as {data?: unknown})?.data;
  if (!Array.isArray(rows)) throw new Error('Invalid news feed');
  const seen = new Set<string>();
  return rows.filter(row => {
    const date = Date.parse(row?.publishedAt);
    if (!Number.isFinite(date) || date > now || date < now - newsWindowMs ||
        (row.status && row.status !== 'published') || !row.title?.trim() ||
        !/^[a-z0-9-]+$/.test(row.slug || '') || seen.has(row.slug)) return false;
    seen.add(row.slug);
    return true;
  }).slice(0, 1000);
}
