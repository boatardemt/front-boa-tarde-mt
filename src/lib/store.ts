import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { listArticles, listAdminArticles } from '../services/articleService';
import { listCategories } from '../services/categoryService';
import { listListings, listAdminListings } from '../services/listingService';
import { Article, Category, Listing } from '../types';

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

export function useAdminArticles() {
  const queryClient = useQueryClient();

  const { data, isLoading: loading, error } = useQuery({
    queryKey: ['admin-articles'],
    queryFn: () => listAdminArticles(1, 100),
  });

  const refetch = useCallback(() => queryClient.invalidateQueries({ queryKey: ['admin-articles'] }), [queryClient]);
  const setArticles = useCallback((newArticles: Article[]) => queryClient.setQueryData(['admin-articles'], newArticles), [queryClient]);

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

export function useListings() {
  const queryClient = useQueryClient();
  const { data, isLoading: loading, error } = useQuery({
    queryKey: ['listings'],
    queryFn: () => listListings(),
  });
  const refetch = useCallback(() => queryClient.invalidateQueries({ queryKey: ['listings'] }), [queryClient]);
  return { listings: (data || []) as Listing[], loading, error, refetch };
}

export function useAdminListings() {
  const queryClient = useQueryClient();
  const { data, isLoading: loading, error } = useQuery({
    queryKey: ['admin-listings'],
    queryFn: () => listAdminListings(),
  });
  const refetch = useCallback(() => queryClient.invalidateQueries({ queryKey: ['admin-listings'] }), [queryClient]);
  return { listings: (data || []) as Listing[], loading, error, refetch };
}

// Hook utilitário para invalidar cache após mutations
export function useInvalidateData() {
  const queryClient = useQueryClient();
  
  const invalidateArticles = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['articles'] });
    queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
  }, [queryClient]);
  const invalidateCategories = useCallback(() => queryClient.invalidateQueries({ queryKey: ['categories'] }), [queryClient]);
  const invalidateFeed = useCallback(() => queryClient.invalidateQueries({ queryKey: ['feed'] }), [queryClient]);
  const invalidateListings = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['listings'] });
    queryClient.invalidateQueries({ queryKey: ['admin-listings'] });
  }, [queryClient]);
  const invalidateAll = useCallback(() => queryClient.invalidateQueries(), [queryClient]);

  return {
    invalidateArticles,
    invalidateCategories,
    invalidateFeed,
    invalidateListings,
    invalidateAll,
  };
}
