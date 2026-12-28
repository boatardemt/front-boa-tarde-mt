import { useQuery } from '@tanstack/react-query';
import { listArticles } from '../services/articleService';
import { catalogLimit, publicStories } from '../lib/topics';

export function useNewsCatalog(enabled = true) {
  return useQuery({
    queryKey: ['articles','topic-catalog'],
    queryFn: async () => publicStories(await listArticles(1, catalogLimit)),
    enabled,
    staleTime: 120000,
  });
}
