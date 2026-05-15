import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCategories } from '../lib/store';
import { searchArticles } from '../services/articleService';
import { normalizeArticles } from '../lib/articleAdapter';
import { NormalizedArticle } from '../types';
import toast from 'react-hot-toast';

export default function SearchPage() {
  const { categories } = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(() => urlQ);
  const [debouncedQuery, setDebouncedQuery] = useState(() => urlQ);
  const [results, setResults] = useState<NormalizedArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [period, setPeriod] = useState('Qualquer período');

  // Sync from URL when Navbar navigates to /search while page is already mounted
  useEffect(() => {
    if (urlQ !== query) setQuery(urlQ);
  }, [urlQ]);

  // Sync query to URL
  useEffect(() => {
    if (query.trim()) {
      setSearchParams({ q: query.trim() }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }, [query]);

  // Debounce 500ms
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedQuery(query);
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [query]);

  // Buscar quando debounced query mudar
  useEffect(() => {
    if (debouncedQuery.trim().length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();

    const fetchResults = async () => {
      setLoading(true);
      try {
        const data = await searchArticles(debouncedQuery, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setResults(normalizeArticles(data));
        }
      } catch (err: any) {
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
        if (err.response?.status !== 429) {
          toast.error('Erro ao buscar artigos');
        }
        if (!controller.signal.aborted) {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchResults();
    
    return () => controller.abort();
  }, [debouncedQuery]);

  // Filtros locais (categoria + período) sobre os resultados da API
  const filteredResults = useMemo(() => {
    let filtered = results;

    if (selectedCategories.length > 0) {
      filtered = filtered.filter((a) =>
        a.categories.some((c) => selectedCategories.includes(c.name))
      );
    }

    if (period !== 'Qualquer período') {
      const now = Date.now();
      filtered = filtered.filter((a) => {
        const diffHours = (now - a.publishedAt.getTime()) / (1000 * 60 * 60);
        if (period === 'Últimas 24 horas') return diffHours <= 24;
        if (period === 'Última semana') return diffHours <= 24 * 7;
        if (period === 'Último mês') return diffHours <= 24 * 30;
        return true;
      });
    }

    return filtered;
  }, [results, selectedCategories, period]);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  return (
    <div className="flex flex-col gap-8 lg:flex-row">
      <aside className="w-full shrink-0 lg:w-64">
        <div className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-6 shadow-sm">
          <h3 className="text-lg font-bold">Filtros</h3>

          <div>
            <label className="mb-2 block text-xs font-medium text-secondary">
              Período
            </label>
            <select
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option>Qualquer período</option>
              <option>Últimas 24 horas</option>
              <option>Última semana</option>
              <option>Último mês</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-secondary">
              Categoria
            </label>
            <div className="flex flex-col gap-2">
              {categories.map((cat) => (
                <label
                  key={cat.id}
                  className="flex items-center gap-2 text-sm text-secondary cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedCategories.includes(cat.name)}
                    onChange={() => toggleCategory(cat.name)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                  />
                  {cat.name}
                </label>
              ))}
            </div>
          </div>

          <button
            onClick={() => {
              setSelectedCategories([]);
              setPeriod('Qualquer período');
              setQuery('');
            }}
            className="w-full rounded-md border border-border bg-surface-container py-2 text-sm font-medium hover:bg-border transition-colors"
          >
            Limpar Filtros
          </button>
        </div>
      </aside>

      <main className="flex flex-1 flex-col gap-6">
        <div className="rounded-lg border border-border bg-surface p-6 shadow-sm">
          <div className="relative mb-2">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-secondary" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar notícias..."
              className="h-12 w-full rounded-full border border-border bg-background pl-12 pr-6 text-sm focus:border-primary focus:outline-none"
              autoFocus
            />
          </div>
          <p className="text-xs text-secondary">
            {loading
              ? 'Buscando...'
              : `Exibindo ${filteredResults.length} resultados${
                  debouncedQuery ? ` para "${debouncedQuery}"` : ''
                }`}
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {loading && filteredResults.length === 0 && (
            <div className="py-12 text-center text-secondary">Buscando...</div>
          )}

          {!loading && filteredResults.length === 0 && debouncedQuery && (
            <div className="py-12 border border-border rounded-lg bg-surface text-center">
              <p className="text-secondary text-lg">Nenhum resultado encontrado.</p>
            </div>
          )}

          {!loading && !debouncedQuery && (
            <div className="py-12 border border-border rounded-lg bg-surface text-center">
              <p className="text-secondary text-lg">
                Digite algo para começar a busca
              </p>
            </div>
          )}

          {filteredResults.map((article) => (
            <article
              key={article.id}
              className="rounded-lg border border-border bg-surface p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex gap-6">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-2 text-xs text-secondary">
                    <span>{article.primaryCategory.name}</span>
                    <span>|</span>
                    <span>{article.formattedDate}</span>
                  </div>
                  <Link
                    to={`/article/${article.slug}`}
                    className="mb-2 block text-xl font-bold text-primary hover:underline cursor-pointer"
                  >
                    {article.title}
                  </Link>
                  <p className="line-clamp-3 text-sm leading-relaxed text-secondary">
                    {article.excerpt}
                  </p>
                  <div className="mt-4 flex gap-2 flex-wrap">
                    {article.categories.map((c) => (
                      <span
                        key={c.id}
                        className="rounded border border-border bg-surface-container px-2 py-0.5 text-[10px] text-secondary"
                      >
                        {c.name}
                      </span>
                    ))}
                  </div>
                </div>
                {article.image && (
                  <img
                    src={article.image}
                    alt={article.title}
                    loading="lazy"
                    className="hidden h-32 w-32 shrink-0 rounded-md object-cover border border-border sm:block"
                  />
                )}
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
