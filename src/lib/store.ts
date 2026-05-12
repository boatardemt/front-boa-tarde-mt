import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { listArticles } from '../services/articleService';
import { listCategories } from '../services/categoryService';
import { Article, Category } from '../types';

export function useArticles() {
  const queryClient = useQueryClient();

  const { data, isLoading: loading, error } = useQuery({
    queryKey: ['articles'],
    queryFn: () => listArticles(1, 50, 'published'),
  });

  const refetch = useCallback(() => queryClient.invalidateQueries({ queryKey: ['articles'] }), [queryClient]);
  const setArticles = useCallback((newArticles: Article[]) => queryClient.setQueryData(['articles'], newArticles), [queryClient]);

  return {
    articles: data || [],
    loading,
    error,
    refetch,
    setArticles,
  };
}

export function useCategories() {
  const queryClient = useQueryClient();

  const { data, isLoading: loading, error } = useQuery({
    queryKey: ['categories'],
    queryFn: () => listCategories(),
  });

  const refetch = useCallback(() => queryClient.invalidateQueries({ queryKey: ['categories'] }), [queryClient]);
  const setCategories = useCallback((newCats: Category[]) => queryClient.setQueryData(['categories'], newCats), [queryClient]);

  return {
    categories: data || [],
    loading,
    error,
    refetch,
    setCategories,
  };
}

// Hook utilitário para invalidar cache após mutations
export function useInvalidateData() {
  const queryClient = useQueryClient();
  
  const invalidateArticles = useCallback(() => queryClient.invalidateQueries({ queryKey: ['articles'] }), [queryClient]);
  const invalidateCategories = useCallback(() => queryClient.invalidateQueries({ queryKey: ['categories'] }), [queryClient]);
  const invalidateFeed = useCallback(() => queryClient.invalidateQueries({ queryKey: ['feed'] }), [queryClient]);
  const invalidateAll = useCallback(() => queryClient.invalidateQueries(), [queryClient]);

  return {
    invalidateArticles,
    invalidateCategories,
    invalidateFeed,
    invalidateAll,
  };
}
