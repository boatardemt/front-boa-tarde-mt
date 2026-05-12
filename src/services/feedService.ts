import apiClient from './api';
import { FeedItem, Category } from '../types';

export interface HomeFeed {
  heroArticle: FeedItem | null;
  breakingNews: FeedItem[];
  carousels: {
    tecnologiaNegocios: FeedItem[];
    mundoPolitica: FeedItem[];
    cienciaCultura: FeedItem[];
  };
  categories: Category[];
}

export async function getHomeFeed(): Promise<HomeFeed> {
  try {
    const response = await apiClient.get<HomeFeed>('/feed', { params: { _t: Date.now() } });
    return response.data;
  } catch (error) {
    console.error('Erro ao buscar feed:', error);
    throw error;
  }
}
