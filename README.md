# Boa Tarde MT — Frontend

Portal  de notícias de Mato Grosso. React 19 + TypeScript + Vite + Tailwind CSS 4. 
  
---
  
## Sta ck

| Camada | Tecnologia |
|--------|-----------|
| UI | React 19 + TypeScript |
| Estilo | Tailwind CSS 4 (`@theme` CSS vars) |
| Roteamento | React Router v7 |
| Data fetching | Ta nStack React Query v5 |
| HTTP | Axios | 
| Animações | Motion  (Framer) |
| SEO | react -helmet-async + SSR próprio (Vercel Edge Middleware) |
| Analytics | Vercel Analytics + Google Analytics 4 |
| Deploy | Vercel |

---

## Pré-requisitos

- Node.js 20+
- Backend Go rodando (ver repositório do servidor)

---

## Instalação local

```bash
npm install
cp .env.example .env.local
# edite .env.local com seus valores
npm run dev
```

---

## Variáveis de ambiente

Copie `.env.example` e preencha:

| Variável | Descrição |
|----------|-----------|
| `VITE_API_URL` | URL base do backend Go (ex: `http://localhost:8080`) |
| `VITE_SITE_URL` | URL pública do site (ex: `https://www.boatardemt.com`) |
| `VITE_SITE_NAME` | Nome do site exibido em títulos |
| `VITE_CONTACT_EMAIL` | E-mail de contato exibido nas páginas legais |
| `VITE_CONTACT_WHATSAPP` | WhatsApp de contato (somente dígitos) |
| `VITE_GA_ID` | Google Analytics 4 Measurement ID (ex: `G-XXXXXXXXXX`) |
| `VITE_DEFAULT_IMAGE` | Logo quadrado (UI: Navbar/Footer) |
| `VITE_DEFAULT_OG_IMAGE` | Banner paisagem (compartilhamento social, fallback `/og-banner.png`) |
| `INDEXNOW_KEY` | Chave do IndexNow (Bing/Yandex/Seznam), usada só no CI |

---

## Scripts

```bash
npm run dev      # servidor de desenvolvimento (Express + Vite, server.ts)
npm run build    # build de produção (dist/)
npm run preview  # preview do build local
npm run lint     # type-check TypeScript
npm run indexnow # submete URLs recentes ao IndexNow manualmente
```

---

## Deploy (Vercel)

1. Conecte o repositório na Vercel
2. Configure as variáveis de ambiente no painel (Settings → Environment Variables)
3. `vercel.json` configura os rewrites (SPA routing, proxy `/api/*` e `/feed.rss` para o backend)
4. `middleware.ts` roda como Vercel Edge Middleware — é o que gera o SSR de artigos/home/listagens em produção (`server.ts` é só o servidor de desenvolvimento local)

O backend Go precisa ter CORS liberado para o domínio Vercel.

---

## Estrutura principal

```
src/
  components/     # Navbar, Footer, NewsCard, NewsCarousel, widgets...
  pages/          # Home, ArticleDetail, CategoryPage, Admin*, páginas legais
  services/       # API calls (articles, listings, auth, feed...)
  lib/            # store (React Query hooks), AuthContext, queryClient
  hooks/          # useFeed, useContentVersion (SSE)
  types.ts        # interfaces globais (Article, Listing, Category...)
middleware.ts     # Vercel Edge Middleware — SSR de produção (meta tags, JSON-LD, sitemaps, cache)
server.ts         # Servidor de desenvolvimento local (Express + Vite) — espelha o middleware
scripts/
  indexnow-submit.mjs   # roda no CI (push + hourly) e localmente via `npm run indexnow`
```

---

## Funcionalidades

- Home configurável via painel admin (seções, ordem, categorias)
- Hero carousel com artigos em destaque
- Seção de anúncios/classifieds com página pública por anúncio
- Painel admin: artigos, categorias, anúncios, layout da home
- SSE para atualização automática de conteúdo em tempo real
- SEO completo: Open Graph, Twitter Card, JSON-LD (NewsArticle, VideoObject, BreadcrumbList, WebSite/SearchAction)
- Google Shopping schema nos anúncios de venda
- Páginas LGPD: Privacidade, Termos, Contato, Conselho Editorial

---

## SEO

### Schema.org / structured data

Injetado via SSR em `middleware.ts` (produção) e `server.ts` (dev), não só client-side — bots de busca e link-preview recebem o HTML já com os metadados, sem precisar rodar JS.

- **`NewsArticle`** em toda página de artigo — headline, datas, autor, publisher (`NewsMediaOrganization`), `articleSection`, `keywords` (categorias + tags), `wordCount`, `speakable`.
- **`VideoObject`** quando o corpo do artigo embute um vídeo do YouTube (`extractYouTubeId`) — necessário pro iframe sobreviver à sanitização de HTML (`ARTICLE_BODY_TAGS` inclui `iframe` com allowlist de host).
- **`BreadcrumbList`** (Início → Categoria → Artigo).
- **`WebSite` + `SearchAction`** na home — habilita a sitelinks search box do Google.
- **`ImageObject`** com `width`/`height` reais (ver seção abaixo) em vez de valor fixo.
- **`ProfilePage` + `Person`** em `/autor/:slug` (`authorMeta()`) — `name`, `url`, `image`, `sameAs`, `knowsAbout` (expertise), `worksFor` apontando pra Organization.
- **`CollectionPage` + `ItemList`** nas listagens (`/category/*`, `/all`, `/latest`) — declara que a página *é* uma lista de artigos, com os itens ordenados, em vez de deixar o bot inferir do `<ul>`.

### Página de autor (`/autor/:slug`)

A rota não estava no `config.matcher`, então servia o shell da SPA com o título genérico do site — apesar de estar no `sitemap.xml` e ser o `author.url` de **todo** JSON-LD `NewsArticle`. Identidade de autor pesa em E-E-A-T e Google News, então `authorMeta()` renderiza SSR pra todo mundo (mesmo padrão do `articleMeta()`: tags `data-ssr="1"` que o `main.tsx` remove antes do Helmet montar).

Consome `GET /api/authors/{slug}` → `{ author: { name, avatar, bio, expertise, sameAs }, articles, total }`.

> **Dependência de dados**: hoje a API devolve `bio: ""`, `expertise: []` e `sameAs: []` — o schema fica estruturalmente correto mas magro. O ganho real de E-E-A-T só vem quando esses campos forem preenchidos no admin (ver `BACKEND-SEO-TASKS.md`). O código já os consome assim que existirem, sem alteração.

### Capa de artigo: faixa de 870px/1200px (`checkCoverImage`)

O Google só exibe a notícia com **imagem grande** no Top Stories / Discover quando a capa tem pelo menos **1200px de largura** — é o que o `max-image-preview:large` do site habilita. Medição em produção encontrou **11 das 15 matérias mais recentes abaixo disso**, sendo `438×292` o caso dominante (7 ocorrências): tamanho de miniatura, sinal de imagem salva do thumbnail de outro site em vez do arquivo original.

Não é corrigível na saída — a CDN **não faz upscale**:

```
original:  438x292
?w=1200:   438x292   ← inalterado
```

Rejeitar tudo abaixo de 1200px seria rígido demais para o quase-acerto — nos dados reais há duas matérias em `1199×800` (um pixel do limite) e uma em `870×770`. Mas ampliar sem limite também não serve: `438×292` → 1200px é 2,7x linear (~7,5x em área), passa na checagem de pixel e sai borrada no carrossel, trocando *"não aparece"* por *"aparece feio"* — e o que decide o clique ali é a nitidez ao lado da foto do concorrente.

Daí a regra de faixa, espelhada entre front e backend:

| Largura | Comportamento |
|---|---|
| ≥ 1200px | ideal, sobe como está |
| 870–1199px | sobe com aviso; o backend amplia para 1200px (fator ≤ 1,38x) |
| < 870px | **rejeitado**, com mensagem explicando por que ampliar não resolve e onde achar o original |

`checkCoverImage()` (`src/lib/uploadImage.ts`) lê a dimensão via `createImageBitmap` antes do upload e acumula os avisos aplicáveis (ampliação + proporção quase quadrada, já que o Google prefere paisagem).

Aplicado **só à capa de artigo** (`AdminDashboard`) — avatar, banner e foto de classificado têm outros requisitos e continuam livres. Se a dimensão não puder ser lida, libera: melhor publicar do que travar a redação por causa do validador.

Os limiares (`COVER_MIN_WIDTH = 870`, `COVER_IDEAL_WIDTH = 1200`) precisam ficar iguais aos do servidor — tasks **11** (rejeitar) e **12** (ampliar) no `BACKEND-SEO-TASKS.md`.

### Listagens renderizam para todos (fim do dynamic rendering)

`listingMeta()` fazia `if (!isCrawler) return next()` — o bot recebia HTML pronto e o usuário real recebia a SPA vazia. Medido: `/category/automobilismo` entregava **18 links de artigo para o bot e 0 para o humano**.

Além de o Google ter descontinuado dynamic rendering como recomendação em 2022, isso significava que a camada de links internos que distribui autoridade para as matérias **só existia para o crawler** — e sumiria por inteiro se a detecção de user-agent falhasse.

Agora segue o mesmo padrão do `articleMeta()`: o HTML é costurado no shell (`index.html`) e servido igual para todos, com `data-ssr="1"` para o `main.tsx` limpar antes do Helmet montar. A chave do `withCache` voltou a ser única (`listing:{path}`), sem a variante `bot|human`.

### Robustez de URL (`safeDecode`)

`decodeURIComponent` lança `URIError` em escape malformado. Sem proteção, isso derrubava a invocação inteira do Edge Middleware e a origem respondia **5xx** — o pior sinal possível pra crawl health (Google reduz a taxa de rastreamento em resposta a 5xx repetido).

O caso alcançável é o escape **sintaticamente válido mas com UTF-8 inválido**, tipo `%C3%28`: passa pela validação do proxy, chega no middleware, e `decodeURIComponent` lança. Verificado em produção depois do fix:

```
/article/%C3%28  -> 404  (x-vercel-id presente: chegou na origem e tratou)
```

`safeDecode()` cai de volta pro valor cru, que não casa com nenhum artigo real e segue pro caminho normal de 404. Usado em todos os pontos de decode do `middleware.ts` (artigo, categoria, listing, markdown, `titleCaseSlug`) e espelhado no `server.ts`.

> Nota: `/article/teste%` (um `%` solto) devolve **520**, mas isso **não** é o app — o Cloudflare rejeita o request-target malformado antes de encaminhar (a resposta não tem `x-vercel-id`, ou seja, nunca chega no Vercel). Não é corrigível daqui e não é sintoma do mesmo bug.

### Dimensão real de imagem (`fetchImageDimensions`)

A API de artigos não retorna a dimensão da imagem de capa, e os uploads variam muito de tamanho nativo (visto em produção: de 438×292 até 1600×1280). Declarar um valor fixo (`1280×720`) no `og:image:width`/`height` e no `ImageObject` do JSON-LD era uma mentira que não batia com o arquivo real — pior sinal pra Bing/Google decidirem mostrar o card grande do que simplesmente não declarar nada.

Fix: lê os bytes do header do arquivo WebP (RIFF/VP8/VP8L/VP8X) direto da CDN de imagem, com cache em memória e timeout de 1.5s. Funciona em Edge Runtime (sem libs nativas tipo `sharp`, que não roda em Vercel Edge). Baixa o arquivo completo em vez de usar `Range` request — testado que `Range` funciona local mas retorna vazio quando rodado no Edge do Vercel contra esse CDN específico (suspeita de comportamento do Cloudflare em frente do CDN com requests parciais vindas de IP de datacenter).

### IndexNow

- `public/<key>.txt` + `scripts/indexnow-submit.mjs` — submete URLs recentes (artigos + páginas estáticas) pro endpoint do IndexNow (Bing, Yandex, Seznam).
- Roda via GitHub Actions (`.github/workflows/indexnow.yml`): a cada push na `main` e de hora em hora via cron.
- Key hardcoded como fallback no script; `INDEXNOW_KEY` como env var tem prioridade.

### Sitemaps

- `/sitemap.xml` — todas as páginas (estáticas + categorias + artigos, com `image:image`).
- `/sitemap-news.xml` — só artigos das últimas 48h, formato Google News (`news:news`).
- Ambos servidos dinamicamente pelo `middleware.ts` (`buildSitemap()` / `buildNewsSitemap()`).
- Slug de categoria passa por `encodeURIComponent` — 9 das 21 categorias têm acento (`eleições`, `notícias`, `política`…) e o protocolo de sitemaps exige a URL percent-encoded. Sem isso o XML saía com acento cru e era tecnicamente inválido, mesmo a página encoded respondendo 200.

---

## Cache

Duas camadas independentes, cada uma cobrindo um ponto cego da outra:

### 1. Vercel Runtime Cache (`middleware.ts`)

Edge Middleware do Vercel roda **antes** da camada de cache da CDN da própria Vercel — uma `Response` retornada por ele nunca é cacheada automaticamente pelo `Cache-Control`, mesmo que o header esteja certo. Confirmado ao vivo via `vercel logs`: toda request repetida gerava invocação nova + chamada nova na API, sem nenhum `x-vercel-cache` no header.

Fix: wrapper `withCache()` usando `@vercel/functions` `getCache()` (KV regional, *é* compartilhado entre invocações de middleware). Envolve as rotas que fazem fetch na API:

| Rota | Chave de cache | TTL |
|------|----------------|-----|
| `/` | `home` | 120s |
| `/article/:slug` | `article:{pathname}` | 300s |
| `/all`, `/latest`, `/category/:slug` | `listing:{pathname}:{bot\|human}` | 120s |
| `/sitemap.xml` | `sitemap:xml` | 3600s |
| `/sitemap-news.xml` | `sitemap:news` | 60s |

Cuidados importantes:
- **Nunca cacheia `next()`** — `listingMeta` retorna HTML renderizado só pra bot e `next()` (passthrough) pra usuário comum; cachear os dois sob a mesma chave deixaria quem batesse primeiro decidir o que todo mundo recebe pelo TTL inteiro (podendo fazer o Googlebot receber o shell vazio da SPA). Detecta pelo header `x-middleware-next` que o `next()` carrega e exclui do cache.
- **Chave de listing separada por bot/humano** — mesmo motivo, evita cruzar as duas respostas diferentes sob a mesma chave.
- Só cacheia resposta com `status === 200`.

### 2. Cloudflare Cache Rules

Segunda camada, mais perto do usuário (edge da Cloudflare, na frente da Vercel) — reduz não só a carga na API como o número de invocações do Edge Middleware da Vercel em si.

**Regra `cache-html-safe-routes`** (zona `www.boatardemt.com`):
```
(http.request.uri.path eq "/") or starts_with(http.request.uri.path, "/article/") or (http.request.uri.path in {"/sitemap.xml" "/sitemap-news.xml"})
```
- Cache eligibility: Eligible for cache
- Edge/Browser TTL: respeita o `Cache-Control` que o próprio código já manda (sem TTL fixo duplicado — uma fonte de verdade só)
- Vary: default (**não** respeita o header `Vary: User-Agent` que `articleMeta` manda — o conteúdo é idêntico pra bot e humano nessas rotas, respeitar Vary só fragmentaria o cache à toa)

Escopo deliberadamente **não** inclui `/category/*`, `/all`, `/latest`, `/about` etc. — essas rotas variam por UA (bot recebe HTML renderizado, humano recebe `next()`), e cache por URL só nesse nível arriscaria a Cloudflare "aprender" a resposta errada pra cada tipo de visitante. Ficam só na camada 1 (Vercel Runtime Cache), que já separa por chave bot/humano.

**Regra `cache-api-feed`** (zona `api.boatardemt.com`):
```
(http.host eq "api.boatardemt.com") and (http.request.uri.path eq "/api/feed")
```
- Edge TTL: "Ignore cache-control header and use this TTL" → **20s** (o backend não manda `Cache-Control` nenhum nesse endpoint)
- Status code TTL: 200 apenas (evita cachear erro/redirect)
- Browser TTL: Bypass (não deixa o navegador reter local)

Motivo: o front busca `/feed` client-side a cada reload da home (`useFeed()`, sem `staleTime`, direto em `VITE_API_URL` = `api.boatardemt.com`, **fora** do proxy `www.boatardemt.com/api/*` e fora da camada 1). Sem essa regra, cada reload de página no navegador batia direto no Railway sem nenhuma proteção.

Imagens (`images.boatardemt.com/*.webp`) já cacheiam sozinhas via comportamento padrão da Cloudflare pra extensão estática — não precisou de regra dedicada.

---

## Segurança

### Rate Limiting (Cloudflare)

Regra `rate-limit-general`, plano Free (sem Bot Management/Advanced Rate Limiting — `http.user_agent` e `cf.client.bot_management.verified_bot` não estão disponíveis nesse tier):

```
(http.host eq "www.boatardemt.com" or http.host eq "api.boatardemt.com" or http.host eq "images.boatardemt.com")
```
- With the same characteristics: IP
- When rate exceeds: 200 requests / 10s
- Action: Block, 10s

**Atenção**: a contagem é por IP **globalmente através dos 3 hosts** (não por IP+host separado) — uma rajada em `api.boatardemt.com` consome a mesma cota que bloqueia `www.boatardemt.com` e `images.boatardemt.com` pro mesmo IP. Testado e confirmado em produção (burst de 250 requests paralelas → ~200 passam, resto recebe `429`).

Sem exclusão de bot verificado (recurso pago), o limiar de 200/10s foi calibrado propositalmente folgado — Googlebot/Bingbot pacing normal fica muito abaixo disso pra um site desse porte, então na prática não são afetados mesmo sem allowlist explícita.

---

## Backend (tarefas pendentes, repo separado)

Ver `BACKEND-SEO-TASKS.md` — inclui itens já shippados (`contentText`, `tags`, RSS feed, cache headers) e pendentes (webhook de IndexNow no publish, padronização de dimensão de upload de imagem de capa).
