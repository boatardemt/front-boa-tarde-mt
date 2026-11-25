import { Article, NormalizedArticle } from '../types';
import { parseDate, formatDate, calculateReadTime } from './dateUtils';

export function normalizeArticle(api: any): NormalizedArticle {
  const publishedAt = parseDate(api.publishedAt || api.createdAt);
  // Only trust api.updatedAt if it parses as a real date — parseDate() silently
  // falls back to "now" for garbage input, which would make dateModified render
  // as today's date on every load (worse than never having it).
  const updatedAt = api.updatedAt && !isNaN(new Date(api.updatedAt).getTime())
    ? parseDate(api.updatedAt)
    : undefined;

  const image = api.coverImage || api.image || '';
  
  // Autor: pode vir como objeto ou string
  const authorObj = typeof api.author === 'object' && api.author !== null
    ? api.author
    : { name: api.author || 'Autor Desconhecido', id: 0 };
  
  // Categorias
  const categories = (api.categories || []).map((c: any) => ({
    id: c.id?.toString() || '',
    name: c.name || '',
    slug: c.slug,
  }));
  
  const primaryCategory = categories[0] || {
    id: '',
    name: 'Notícias',
    slug: undefined
  };

  const tags: string[] = Array.isArray(api.tags)
    ? api.tags.map((t: any) => (typeof t === 'string' ? t : t?.name)).filter(Boolean)
    : [];

  return {
    id: Number(api.id),
    title: api.title || '',
    slug: api.slug || `article-${api.id}`,
    excerpt: api.excerpt || '',
    content: api.content || '',
    image,
    imageCaption: api.imageCaption || '',
    whatsappUrl: api.whatsappUrl || '',
    whatsappPrompt: api.whatsappPrompt || '',
    whatsappButtonLabel: api.whatsappButtonLabel || '',
    whatsappButtonColor: api.whatsappButtonColor || 'green',
    publishedAt,
    updatedAt,
    tags,
    formattedDate: formatDate(publishedAt),
    readTime: calculateReadTime(api.content || ''),
    status: api.status || 'published',
    featured: api.featured || false,
    viewCount: api.viewCount || 0,
    author: {
      id: Number(authorObj.id || 0),
      name: authorObj.name || 'Autor Desconhecido',
      slug: authorObj.slug || undefined,
      avatar: authorObj.avatar,
    },
    categories,
    primaryCategory,
  };
}

export function normalizeArticles(apiList: any[]): NormalizedArticle[] {
  if (!Array.isArray(apiList)) return [];
  return apiList.map(normalizeArticle);
}
