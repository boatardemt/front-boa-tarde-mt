import { Article, NormalizedArticle } from '../types';
import { parseDate, formatDate, calculateReadTime } from './dateUtils';

export function normalizeArticle(api: any): NormalizedArticle {
  const publishedAt = parseDate(api.publishedAt || api.createdAt);
  
  // Imagem: tentar todos os formatos possíveis
  const image = 
    api.coverImageBase64 || 
    api.coverImage || 
    api.image || 
    '';
  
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
  
  return {
    id: Number(api.id),
    title: api.title || '',
    slug: api.slug || `article-${api.id}`,
    excerpt: api.excerpt || '',
    content: api.content || '',
    image,
    imageCaption: api.imageCaption || '',
    publishedAt,
    formattedDate: formatDate(publishedAt),
    readTime: calculateReadTime(api.content || ''),
    status: api.status || 'published',
    featured: api.featured || false,
    viewCount: api.viewCount || 0,
    author: {
      id: Number(authorObj.id || 0),
      name: authorObj.name || 'Autor Desconhecido',
      avatar: authorObj.avatarBase64 || authorObj.avatar,
    },
    categories,
    primaryCategory,
  };
}

export function normalizeArticles(apiList: any[]): NormalizedArticle[] {
  if (!Array.isArray(apiList)) return [];
  return apiList.map(normalizeArticle);
}
