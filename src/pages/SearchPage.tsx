import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCategories } from '../lib/store';
import { searchArticles } from '../services/articleService';
import { normalizeArticles } from '../lib/articleAdapter';
import { NormalizedArticle } from '../types';
import { useRef } from 'react';

export default function SearchPage() {
  const { categories } = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(() => urlQ);
  const [debouncedQuery, setDebouncedQuery] = useState(() => urlQ);
  const [results, setResults] = useState<NormalizedArticle[]>([]);
  const [loading, setLoading] = useState(urlQ.trim().length >= 2);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [period, setPeriod] = useState('Qualquer período');

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, expand] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const active = selectedCategories.length + Number(period !== 'Qualquer período');
  function closeFilters() {
    expand(false);
    filterButton.current?.focus();
  }
  function clearFilters() {
    setSelectedCategories([]);
    setPeriod('Qualquer período');
    closeFilters();
  }

  // Sync from URL when Navbar navigates to /search while page is already mounted
  useEffect(() => {
    if (urlQ !== query) setQuery(urlQ);
  }, [urlQ]);

  // Debounce 500ms
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedQuery(query);
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [query]);

  // Buscar quando debounced query mudar
  useEffect(() => {
    setFailed(false);
    setLoading(false);
    if (debouncedQuery.trim().length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();

    const fetchResults = async () => {
      setLoading(true);
      setResults([]);
      try {
        const data = await searchArticles(debouncedQuery, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setResults(normalizeArticles(data));
        }
      } catch (err: any) {
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
        if (!controller.signal.aborted) setFailed(true);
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
  }, [debouncedQuery, attempt]);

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
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold mb-4">Buscar notícias</h1>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-4 size-4 text-secondary" />
          <input type="search" value={query} aria-label="Buscar notícias" placeholder="Assunto ou cidade"
            className="w-full h-12 rounded-lg bg-white pl-10 pr-2 border border-border"
            autoFocus={!urlQ} onChange={e => {
              const term = e.target.value;
              setQuery(term);
              setSearchParams(term ? { q: term } : {}, { replace: true });
            }} />
        </div>
        <button ref={filterButton} aria-expanded={expanded} aria-controls="filters" onClick={() => expand(!expanded)}
          className="min-h-12 px-3 text-sm text-primary rounded-lg border border-border bg-white font-semibold">
          Filtros{active ? ` (${active})` : ''}
        </button>
      </div>
      <aside hidden={!expanded} id="filters" onKeyDown={e => { if (e.key === 'Escape') closeFilters(); }}>
        <div className="mt-4 flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
          <p className="text-sm text-secondary">Filtrar as notícias desta lista</p>
          <div>
            <label htmlFor="period" className="mb-2 block text-sm font-medium text-secondary">
              Período
            </label>
            <select id="period"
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
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {categories.map((cat) => (
                <label
                  key={cat.id}
                  className="flex items-center gap-2 min-h-10 text-sm text-secondary cursor-pointer [overflow-wrap:anywhere]"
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

          <div className="flex gap-4">
            <button onClick={closeFilters} className="rounded-lg px-4 py-3 bg-primary text-white">Ver resultados</button>
            <button onClick={clearFilters} className="text-primary">Limpar filtros</button>
          </div>
        </div>
      </aside>
      <div className="py-5 text-secondary text-sm" role="status">
        {query.trim().length < 2 ? (query.length ? 'Digite pelo menos duas letras' : 'Pesquise por assunto, pessoa ou município')
          : loading || query !== debouncedQuery ? 'Buscando notícias…'
          : failed ? <>Não foi possível consultar as notícias. <button className="text-primary underline" onClick={() => setAttempt(a => a + 1)}>Tentar novamente</button></>
          : !filteredResults.length ? (results.length ? <>Nenhuma notícia com estes filtros. <button className="text-primary underline" onClick={clearFilters}>Limpar filtros</button></> : 'Nenhuma notícia encontrada. Tente outro termo.')
          : `${filteredResults.length} de ${results.length} nesta lista · “${debouncedQuery}”`}
      </div>
      <div className="divide-y divide-border">
          {query === debouncedQuery && filteredResults.map((article) => (
            <article
              key={article.id}
              className="py-5"
            >
              <div className="flex gap-6">
                <div className="flex-1 min-w-0">
                  <div className="mb-2 flex items-center gap-2 text-xs text-secondary">
                    <span>{article.primaryCategory.name}</span>
                    <span>|</span>
                    <span>{article.formattedDate}</span>
                  </div>
                  <Link
                    to={`/article/${article.slug}`}
                    className="mb-2 block text-xl font-semibold text-primary hover:underline cursor-pointer"
                  >
                    {article.title}
                  </Link>
                  <p className="line-clamp-3 text-sm leading-relaxed text-secondary">
                    {article.excerpt}
                  </p>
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

    </div>
  );
}
