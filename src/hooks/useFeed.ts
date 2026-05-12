import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getHomeFeed, HomeFeed } from '../services/feedService';
import { useEffect } from 'react';

export function useFeed() {
  const queryClient = useQueryClient();

  const { data: feed, isLoading: loading, error } = useQuery<HomeFeed>({
    queryKey: ['feed'],
    queryFn: async () => {
      const data = await getHomeFeed();
      if (data?.categories && data.categories.length > 0) {
        queryClient.setQueryData(['categories'], data.categories);
      }
      return data;
    },
    retry: 1,
  });

  return {
    feed,
    loading,
    error: error ? 'Erro ao carregar feed' : null,
  };
}
