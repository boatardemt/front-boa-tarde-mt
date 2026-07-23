// WebMCP (https://webmachinelearning.github.io/webmcp/) — exposes a few
// read-only site actions to in-browser AI agents via navigator.modelContext.
// Everything here is a thin wrapper over the same public read API the app
// already uses (see src/services). Feature-detected and fully guarded so a
// browser without WebMCP support is completely unaffected.

const rawApiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const API_BASE = rawApiUrl.startsWith('http') ? `${rawApiUrl}/api` : '/api';

const SITE_URL =
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'https://www.boatardemt.com';

type ToolResult = { content: Array<{ type: 'text'; text: string }> };

function textResult(text: string): ToolResult {
  return { content: [{ type: 'text', text }] };
}

async function getJSON(url: string): Promise<any> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

function asArray(data: any): any[] {
  if (Array.isArray(data)) return data;
  return data?.data || data?.articles || [];
}

function summarizeArticles(list: any[], limit: number): string {
  const items = list.slice(0, limit).map((a: any) => {
    const url = `${SITE_URL}/article/${a.slug || a.id}`;
    const date = (a.publishedAt || a.createdAt || '').split('T')[0];
    const excerpt = a.excerpt ? ` — ${a.excerpt}` : '';
    return `- ${a.title}${date ? ` (${date})` : ''}: ${url}${excerpt}`;
  });
  return items.length ? items.join('\n') : 'Nenhum resultado encontrado.';
}

const tools = [
  {
    name: 'search_news',
    description:
      'Busca notícias no portal Boa Tarde MT (Mato Grosso, Brasil) por palavra-chave. Retorna títulos, datas e links canônicos dos artigos.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Termo de busca (português)' },
        limit: { type: 'number', description: 'Máximo de resultados (padrão 10)', default: 10 },
      },
      required: ['query'],
    },
    async execute(args: { query?: string; limit?: number }): Promise<ToolResult> {
      const query = (args?.query || '').trim();
      if (!query) return textResult('Informe um termo de busca.');
      const limit = Math.min(Math.max(Number(args?.limit) || 10, 1), 25);
      try {
        const data = await getJSON(`${API_BASE}/articles/search?q=${encodeURIComponent(query)}`);
        return textResult(summarizeArticles(asArray(data), limit));
      } catch (err) {
        return textResult(`Erro ao buscar: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  },
  {
    name: 'get_latest_news',
    description:
      'Retorna as últimas manchetes publicadas no Boa Tarde MT, com títulos e links canônicos.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Máximo de manchetes (padrão 10)', default: 10 },
      },
    },
    async execute(args: { limit?: number }): Promise<ToolResult> {
      const limit = Math.min(Math.max(Number(args?.limit) || 10, 1), 30);
      try {
        const data = await getJSON(`${API_BASE}/articles?limit=${limit}&status=published`);
        return textResult(summarizeArticles(asArray(data), limit));
      } catch (err) {
        return textResult(`Erro ao carregar manchetes: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  },
  {
    name: 'get_article',
    description:
      'Retorna o conteúdo de um artigo do Boa Tarde MT a partir do seu slug (o trecho final da URL /article/{slug}).',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Slug do artigo, ex.: "prefeitura-anuncia-obras"' },
      },
      required: ['slug'],
    },
    async execute(args: { slug?: string }): Promise<ToolResult> {
      const slug = (args?.slug || '').trim().replace(/^\/?article\//, '');
      if (!slug) return textResult('Informe o slug do artigo.');
      try {
        const data = await getJSON(`${API_BASE}/articles/${encodeURIComponent(slug)}`);
        const a = data?.data ?? data;
        if (!a?.title) return textResult('Artigo não encontrado.');
        const body = (a.contentText || a.content || '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 4000);
        const url = `${SITE_URL}/article/${a.slug || slug}`;
        return textResult(`# ${a.title}\n\n${a.excerpt || ''}\n\n${body}\n\nFonte: ${url}`);
      } catch (err) {
        return textResult(`Erro ao carregar artigo: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  },
];

export function registerWebMCP(): void {
  try {
    const modelContext = (navigator as any)?.modelContext;
    if (!modelContext || typeof modelContext.provideContext !== 'function') return;
    modelContext.provideContext({ tools });
  } catch {
    // WebMCP is an experimental API; never let a shape mismatch break the app.
  }
}
