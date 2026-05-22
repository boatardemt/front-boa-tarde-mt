import apiClient from './api';

export interface AuthorProfile {
  id: number;
  slug: string;
  name: string;
  avatar?: string;
  bio?: string;
  expertise?: string[];
  sameAs?: string[];
  createdAt?: string;
}

export interface AuthorResponse {
  author: AuthorProfile;
  articles: any[];
  total: number;
  page: number;
  limit: number;
}

export async function getAuthorBySlug(slug: string): Promise<AuthorResponse> {
  const response = await apiClient.get<AuthorResponse | { data: AuthorResponse }>(`/authors/${slug}`);
  return (response.data as any).data ?? response.data;
}
