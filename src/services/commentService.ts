import apiClient from './api';

export interface ArticleComment {
  id: number;
  name: string;
  body: string;
  createdAt: string;
}

export interface AdminComment extends ArticleComment {
  postId: number;
  articleSlug: string;
  articleTitle: string;
  email: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface CommentPage<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export async function listArticleComments(slug: string, page = 1): Promise<CommentPage<ArticleComment>> {
  const { data } = await apiClient.get<CommentPage<ArticleComment>>(`/article-comments/${encodeURIComponent(slug)}`, { params: { page, limit: 20 } });
  return data;
}

export async function createArticleComment(slug: string, input: { name: string; email: string; body: string; website: string; antiBotToken: string }): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>(`/article-comments/${encodeURIComponent(slug)}`, input);
  return data;
}

export async function listAdminComments(status: 'pending' | 'approved' | 'rejected' | 'all', page = 1): Promise<CommentPage<AdminComment>> {
  const { data } = await apiClient.get<CommentPage<AdminComment>>('/admin/comments', { params: { status, page, limit: 30, _t: Date.now() } });
  return data;
}

export async function updateAdminComment(id: number, status: 'approved' | 'rejected'): Promise<void> {
  await apiClient.patch(`/admin/comments/${id}`, { status });
}

export async function deleteAdminComment(id: number): Promise<void> {
  await apiClient.delete(`/admin/comments/${id}`);
}
