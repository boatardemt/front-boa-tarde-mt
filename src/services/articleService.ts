import apiClient from './api';
import { Article, Category } from '../types';

export async function listArticles(
  page = 1,
  limit = 10,
  status = 'published',
  featured = false,
  categorySlug?: string
): Promise<Article[]> {
  const response = await apiClient.get<Article[] | { data: Article[] }>('/articles', {
    params: { page, limit, status, featured, ...(categorySlug ? { category: categorySlug } : {}), _t: Date.now() },
  });
  const data = (response.data as any).data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function listArticlesByAuthor(
  authorSlug: string,
  page = 1,
  limit = 50
): Promise<Article[]> {
  const response = await apiClient.get<Article[] | { data: Article[] }>('/articles', {
    params: { author: authorSlug, page, limit, status: 'published', _t: Date.now() },
  });
  const data = (response.data as any).data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function searchArticles(query: string, options?: any): Promise<Article[]> {
  const response = await apiClient.get<Article[] | { data: Article[] }>('/articles/search', {
    params: { q: query },
    ...options
  });
  const data = (response.data as any).data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function getArticleBySlug(slug: string | number): Promise<Article> {
  const response = await apiClient.get<Article | { data: Article }>(`/articles/${slug}`);
  return (response.data as any).data || response.data;
}

export interface CreateArticleRequest {
  title: string;
  content: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  status?: string;
  categoryId?: string | number;
  categoryIds?: Array<string | number>;
  tagIds?: Array<string | number>;
}

export async function getAdminArticle(id: string | number): Promise<Article> {
  const response = await apiClient.get<Article | { data: Article }>(`/admin/articles/${id}`);
  return (response.data as any).data || response.data;
}

export async function listAdminArticles(page = 1, limit = 100): Promise<Article[]> {
  const response = await apiClient.get<Article[] | { data: Article[] }>('/admin/articles', {
    params: { page, limit, _t: Date.now() },
  });
  const data = (response.data as any).data || response.data;
  return Array.isArray(data) ? data : [];
}

export async function createArticle(data: CreateArticleRequest): Promise<Article> {
  const response = await apiClient.post<Article | { data: Article }>('/admin/articles', data);
  return (response.data as any).data || response.data;
}

export async function updateArticle(id: string | number, data: Partial<Article>): Promise<Article> {
  const response = await apiClient.patch<Article | { data: Article }>(`/admin/articles/${id}`, data);
  return (response.data as any).data || response.data;
}

export async function deleteArticle(id: string | number): Promise<boolean> {
  await apiClient.delete(`/admin/articles/${id}`);
  return true;
}
