# Backend SEO Tasks — api.boatardemt.com

Tasks for the Railway backend repo (separate from this frontend repo).
Frontend SEO refactor was completed in this PR; these are the matching
backend-side changes needed to fully fix Google indexing of individual
articles.

Stack: Railway (region `us-east4-eqdc4a`), Cloudflare passthrough for WAF
(no API caching at the edge).

## Priority 1 — Root-cause fixes

### 1. `GET /api/articles/:slug` — return `contentText` plain text

**Problem:** the response field `content` is HTML with entities already
encoded (e.g. `&nbsp;`, `&amp;`). The frontend SSR pipeline calls
`stripTags()` then re-escapes for safe HTML embedding, which produces
`&amp;nbsp;` in the indexed text. Google indexes garbage instead of words.

**Fix:** in addition to `content`, return a sibling `contentText` field
containing plain text (no tags, no entities). The frontend will consume it
directly without needing to strip/decode.

```json
{
  "id": "...",
  "title": "...",
  "content": "<p>HTML body, can keep entities</p>",
  "contentText": "plain text body, no tags, no entities, ready for SSR/OG/RSS"
}
```

Frontend will switch to `article.contentText ?? stripAndDecode(article.content)`
in `middleware.ts:80` and `server.ts:/article/:slug` once this ships.

### 2. `POST` IndexNow on publish (webhook)

**Problem:** new articles are only submitted to IndexNow via an hourly cron
(`scripts/indexnow-submit.mjs`). For a news site, sub-minute latency to Bing
and other IndexNow consumers matters.

**Fix:** when an article status transitions to `published` (insert or
update), fire-and-forget:

```ts
async function pingIndexNow(slug: string) {
  const url = `https://www.boatardemt.com/article/${slug}`;
  const key = process.env.INDEXNOW_KEY!;
  await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      host: 'www.boatardemt.com',
      key,
      keyLocation: `https://www.boatardemt.com/${key}.txt`,
      urlList: [url],
    }),
  }).catch(err => console.error('IndexNow ping failed', err));
}
```

Do not block the publish request on this call.

## Priority 2 — Performance and scale

### 3. `GET /api/sitemap/articles?page=N&limit=1000` — paginate

**Problem:** today the endpoint returns all articles in one payload. Will
become a bottleneck past ~10k articles.

**Fix:** add `page` and `limit` query params. Response shape:

```json
{
  "data": [{ "slug": "...", "publishedAt": "...", "updatedAt": "..." }],
  "total": 12345,
  "page": 1,
  "totalPages": 13
}
```

Frontend `middleware.ts:buildSitemap` will iterate pages and emit a sitemap
index when `totalPages > 1`.

### 4. `GET /api/articles/recent?since=ISO_DATE` — incremental fetch

**Problem:** the news sitemap (last 48h) and IndexNow batch both fetch
the full last-100 articles list and filter client-side. Wasteful at scale.

**Fix:** new endpoint that returns only articles with
`publishedAt >= since`, sorted desc by `publishedAt`. Cap at 100 results.

### 5. Cache headers on `GET /api/articles/:slug`

**Problem:** the article endpoint does not set cache headers, so the Vercel
edge cannot short-circuit repeated hits.

**Fix:** add per-article cache headers:

```
Cache-Control: public, s-maxage=60, stale-while-revalidate=30
ETag: "<hash-of-updatedAt>"
Last-Modified: <updatedAt as HTTP date>
```

Respect `If-None-Match` / `If-Modified-Since` and return `304 Not Modified`
when applicable.

## Priority 3 — Google News + reach

### 6. `GET /api/feed.rss` — RSS 2.0 feed

**Why:** Google News Publisher Center accepts RSS in addition to news
sitemap. Some aggregators only consume RSS. Existing `/api/feed` returns
JSON only.

**Spec:** RSS 2.0 with full item content. Include `<media:content>` for
cover image (extension `xmlns:media="http://search.yahoo.com/mrss/"`).

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Boa Tarde MT</title>
    <link>https://www.boatardemt.com</link>
    <description>Portal de notícias de Mato Grosso</description>
    <language>pt-BR</language>
    <lastBuildDate><!-- now in RFC822 --></lastBuildDate>
    <item>
      <title>Article title</title>
      <link>https://www.boatardemt.com/article/slug</link>
      <pubDate><!-- publishedAt RFC822 --></pubDate>
      <description><!-- excerpt or contentText slice --></description>
      <guid isPermaLink="true">https://www.boatardemt.com/article/slug</guid>
      <media:content url="https://images.boatardemt.com/..." medium="image"/>
    </item>
  </channel>
</rss>
```

Cap at 50 most recent articles. Set `Cache-Control: public, s-maxage=300`.

After deploy, frontend will add:
```html
<link rel="alternate" type="application/rss+xml" title="Boa Tarde MT" href="/api/feed.rss"/>
```
in `index.html` and submit the URL to Google News Publisher Center.

### 9. Article `tags` — persist and return keyword list

**Problem:** the admin form now sends `tags` (array of strings) on article
create/update, and the SSR layer already consumes `article.tags` to build
`<meta name="news_keywords">` and the JSON-LD `keywords` field — both signals
for Google News topic matching. Today the API returns `tags: null` for every
article, so news_keywords ends up with only the category name (1 term instead
of 5-9 rich terms: people, places, entities).

**Fix:**

1. Accept `tags` on `POST /api/articles` and `PUT/PATCH /api/articles/:id`:
   ```json
   { "title": "...", "tags": ["AL-MT", "Cuiabá", "empréstimos fraudulentos", "Assembleia Legislativa"] }
   ```
2. Persist per article (JSON column or join table — implementer's choice;
   frontend only needs read/write round-trip).
3. Return `tags` as an array of strings in:
   - `GET /api/articles/:slug` (used by SSR — the critical one)
   - `GET /api/admin/articles/:id` (used by the admin edit form to re-populate the field)
4. Validation: max 15 tags, each 1-60 chars, trim whitespace, drop empties.
   No HTML. Reject silently (filter) rather than 422 — tags are best-effort.
5. `imageCaption`: confirm it persists on create/update too — the admin form
   now sends it (it existed in responses but every article has it empty,
   suggesting the write path may have been dropping it).

**Acceptance:**
```bash
# create/update with tags, then:
curl -s https://api.boatardemt.com/api/articles/<slug> | jq '.tags // .data.tags'
# expect: ["AL-MT","Cuiabá",...]
curl -s https://api.boatardemt.com/api/articles/<slug> | jq '.imageCaption // .data.imageCaption'
# expect: non-empty when set in the admin form
```

Frontend is already live: once this ships, published articles get
`news_keywords` + JSON-LD `keywords` automatically, no frontend change needed.

### 10. Perfil de autor — preencher `bio`, `expertise` e `sameAs`

**Problem:** `GET /api/authors/:slug` já retorna os campos, mas todos vazios:

```json
"bio": "", "expertise": [], "sameAs": []
```

O frontend agora renderiza `/autor/:slug` via SSR com schema `ProfilePage` + `Person`
(`authorMeta()` no `middleware.ts`), e essa URL é o `author.url` de todo JSON-LD
`NewsArticle` do site. Com os campos vazios o schema fica estruturalmente correto
mas sem sinal de autoridade — que é justamente o que Google News e E-E-A-T pesam.

**Fix:** expor os campos no admin (form de autor) e persistir:

- `bio` — 1-3 frases, quem é e o que cobre. Vira a `<meta name="description">` e o
  `Person.description`.
- `expertise` — array de strings (ex.: `["política de Mato Grosso", "segurança pública"]`).
  Vira `Person.knowsAbout`.
- `sameAs` — array de URLs de perfis oficiais (LinkedIn, X, Instagram, página da
  redação). Vira `Person.sameAs` — é o principal sinal de desambiguação de entidade
  pro Google.

**Acceptance:**
```bash
curl -s https://api.boatardemt.com/api/authors/luizao | jq '.author | {bio, expertise, sameAs}'
# esperado: bio não-vazia, expertise e sameAs com pelo menos 1 item
```

Nenhuma mudança de frontend é necessária depois disso — o `authorMeta()` já lê os
três campos e só os inclui no schema quando não estão vazios.

### 11. `POST /api/admin/upload` — rejeitar capa de artigo com menos de 1200px

**Problem:** medido em produção, **11 das 15 matérias mais recentes têm capa abaixo
de 1200px de largura** — o mínimo que o Google exige para exibir a notícia com
imagem grande no Top Stories / Discover. Distribuição:

```
438x292  → 7 ocorrências (tamanho de miniatura)
1199x800 → 2 ocorrências (um pixel abaixo do limite)
600x318  → 1
870x770  → 1
1200x800 / 1200x659 → 4 (únicas aprovadas)
```

Isso é a causa principal de as notícias não ganharem destaque na aba Notícias.
Não dá para corrigir na saída: a CDN **não faz upscale** (`?w=1200` numa imagem
de 438px devolve 438px), então o `og:image` sai pequeno mesmo com o parâmetro.

**Já mitigado no frontend:** `checkCoverImage()` (`src/lib/uploadImage.ts`) bloqueia
o upload no formulário de artigo do admin e explica o motivo ao editor. Isso pega
o caso dominante na origem, mas validação de cliente é conveniência — quem chamar
a API direto continua passando.

**Fix:** validar no servidor, no endpoint de upload:

- Ler a dimensão da imagem recebida e **rejeitar com 422** quando `width < 1200`,
  com mensagem acionável (não um erro genérico):
  ```json
  { "error": "cover_image_too_small", "width": 438, "minWidth": 1200,
    "message": "Imagem tem 438px de largura; o mínimo para destaque no Google é 1200px." }
  ```
- Aplicar **apenas** à capa de artigo. Avatar, banner e foto de classificado têm
  outros requisitos e não devem ser bloqueados por esta regra — hoje todos passam
  pelo mesmo endpoint, então provavelmente é preciso um parâmetro de contexto
  (ex.: `?purpose=cover`) ou um endpoint dedicado.

**Acceptance:**
```bash
# imagem 438x292 como capa -> 422
curl -s -X POST -H "Authorization: Bearer $TOKEN" \
  -F "file=@thumb-438.webp" "https://api.boatardemt.com/api/admin/upload?purpose=cover" | jq .

# imagem 1200x800 -> 200 com url
```

**Investigar junto:** de onde vêm os `1199x800`. O frontend não redimensiona (o
upload é pass-through), então há um resize com off-by-one em algum ponto do fluxo
de edição — vale achar e corrigir para 1200, senão o validador vai rejeitar
imagens que o próprio processo produziu.

### 12. Upload de capa — ampliar automaticamente entre 870px e 1199px

**Problem:** a task 11 rejeita tudo abaixo de 1200px, mas isso é rígido demais para
o caso de quase-acerto. Nos dados reais de produção há duas matérias em `1199x800`
— **um pixel** abaixo do limite — e uma em `870x770`. Rejeitar essas obriga a
redação a reprocessar imagem que já está boa.

Ampliar, porém, só vale quando o fator é pequeno. Ampliar `438x292` para 1200px é
2,7x linear (~7,5x em área): passa na checagem de pixel mas sai borrado, e no
carrossel do Top Stories a foto compete lado a lado com a do concorrente — perde
o clique, que é a métrica que de fato importa.

**Fix:** regra de faixa no `POST /api/admin/upload` quando `purpose=cover`:

| Largura recebida | Ação |
|---|---|
| `>= 1200px` | aceita como está |
| `870px .. 1199px` | **amplia para 1200px de largura** (mantendo proporção) e salva a versão ampliada |
| `< 870px` | **rejeita com 422** (mensagem da task 11) |

Detalhes de implementação:

- Usar reamostragem de qualidade (Lanczos ou bicúbica) — não vizinho mais próximo.
  Em Go, `golang.org/x/image/draw` com `draw.CatmullRom` resolve.
- Manter a proporção original; **não** recortar para 16:9 automaticamente. Corte
  automático já cortou rosto/legenda em foto de política mais de uma vez em
  redação — o alerta de proporção fica no front, a decisão é do editor.
- Preservar o formato de saída (WebP) e uma qualidade alta (>= 85) — ampliar e
  depois comprimir agressivo anula o ganho.
- Registrar em log quando ampliar, com dimensão de origem e destino, para dar
  visibilidade de quantas capas estão chegando fora do ideal.

**Já alinhado no frontend:** `checkCoverImage()` (`src/lib/uploadImage.ts`) usa os
mesmos limiares — `COVER_MIN_WIDTH = 870` (rejeita abaixo) e
`COVER_IDEAL_WIDTH = 1200`. Entre 870 e 1199 o editor sobe normalmente e recebe um
aviso de que a imagem será ampliada, sugerindo o original quando existir. Se os
limiares mudarem no servidor, mudar nas duas pontas.

**Acceptance:**
```bash
# 1199x800 -> 200, e a URL retornada deve servir imagem com 1200px de largura
curl -s -X POST -H "Authorization: Bearer $TOKEN" \
  -F "file=@foto-1199.webp" "https://api.boatardemt.com/api/admin/upload?purpose=cover" | jq -r .url \
  | xargs -I{} sh -c 'curl -s "{}" | file -'
# esperado: 1200x801 (ou proporcional)

# 438x292 -> 422 com cover_image_too_small
# 1600x900 -> 200, inalterada (1600x900)
```

**Ordem:** implementar junto da task 11 — são a mesma rota e a mesma decisão, só
que 11 é o "rejeita" e 12 é o "conserta o que dá para consertar".

## Priority 4 — Cleanup

### 7. Remove `ngrok-skip-browser-warning` from CORS allow-headers

`access-control-allow-headers` currently includes `ngrok-skip-browser-warning`.
Stack is Railway, ngrok was decommissioned. Header is harmless but
misleading. Remove from the CORS response middleware.

### 8. Slug stability

Confirm slugs are immutable after first publish. If an editor renames an
article title, the slug must NOT change (causes 404 on existing indexed URL).

If slug rename is allowed by product, add:
- Table `article_slug_history (old_slug PK, current_slug, created_at)`.
- On `GET /api/articles/:slug` 404, check the table. If a current slug
  exists, return `301 Moved Permanently` with `Location: /api/articles/{current_slug}`
  (and frontend middleware should mirror this for `/article/{slug}` paths).

## Acceptance checks

Once each task ships, validate from the frontend repo with:

```bash
# Task 1 — contentText
curl -s https://api.boatardemt.com/api/articles/<slug> | jq '.contentText // .data.contentText'

# Task 3 — pagination
curl -s 'https://api.boatardemt.com/api/sitemap/articles?page=1&limit=10' | jq '.totalPages'

# Task 4 — recent
curl -s 'https://api.boatardemt.com/api/articles/recent?since=2026-05-23T00:00:00Z' | jq '.data | length'

# Task 5 — cache headers
curl -I https://api.boatardemt.com/api/articles/<slug> | grep -E '^(Cache-Control|ETag|Last-Modified):'

# Task 6 — RSS
curl -I https://api.boatardemt.com/api/feed.rss
curl -s https://api.boatardemt.com/api/feed.rss | head -30

# Task 7 — CORS cleanup
curl -I -X OPTIONS https://api.boatardemt.com/api/articles | grep -i access-control-allow-headers
```

## After backend ships

The frontend repo owner will:

1. Pull this list of acceptance checks and confirm each.
2. Swap `middleware.ts:80` and `server.ts` SSR body to consume
   `article.contentText` when present.
3. Add the RSS `<link rel="alternate">` to `index.html`.
4. Add the slug history redirect in `articleMeta()` if Task 8B was needed.
5. Submit the RSS feed URL to Google News Publisher Center.
6. Run the full post-deploy verification suite against production.
