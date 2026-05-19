# Backend Tasks — Verificação após commits SEO + RBAC

Commits relacionados:
- `d4dfc56` feat: expand sitemap, harden CSP/HSTS, fix mobile overflow, improve Lighthouse
- `4447e47` feat: add role-based permissions for admin dashboard

Para cada item: marcar `[x]` se já existe no backend Go, `[ ]` se precisa implementar.

---

## 1. RBAC — Permissões por Papel

### 1.1 GET `/api/config` — retornar `rolesConfig`

Frontend (`src/pages/AdminDashboard.tsx:109`) lê `rawConfig.rolesConfig` (string JSON) via `useConfig()` → `GET /api/config`.

- [ ] Endpoint retorna campo `rolesConfig` no objeto config (string JSON, opcional).
- Formato esperado:
  ```json
  {
    "author": ["news"],
    "editor": ["news", "categories"]
  }
  ```
- Features válidas: `news`, `categories`, `layout`, `listings`, `users`.
- Se ausente/null, frontend cai em `DEFAULT_ROLE_PERMISSIONS` (sem quebra).

### 1.2 PATCH `/api/admin/config` — aceitar `rolesConfig`

Frontend (`src/pages/AdminDashboard.tsx:123`):
```ts
apiClient.patch('/admin/config', { rolesConfig: JSON.stringify(perms) });
```

- [ ] Endpoint aceita body `{ rolesConfig: string }` e persiste.
- [ ] Apenas role `admin` pode escrever esse campo (RBAC server-side, não confiar no frontend).
- [ ] Validação: deve ser JSON válido; chaves apenas `author`/`editor` (admin é sempre full e não armazenado).
- [ ] Retorno: config atualizado (frontend invalida `['config']` após sucesso).

### 1.3 Enforcement server-side

Frontend só esconde UI. **Backend precisa rejeitar requisições não autorizadas.**

- [ ] Rotas `/api/admin/categories/*` → exigem `editor` ou `admin` (se `editor` tiver `categories` permitido).
- [ ] Rotas `/api/admin/articles/*` → exigem `news` para o papel.
- [ ] Rotas `/api/admin/listings/*` → exigem `listings`.
- [ ] Rotas `/api/admin/users/*` → exigem `users` (ou apenas admin).
- [ ] Rota `/api/admin/config` (Home Layout) → exige `layout`.
- [ ] Decisão de gate: ler `rolesConfig` do storage + papel do JWT.
- [ ] 403 com `{ error: "forbidden" }` quando papel não tem feature.

---

## 2. Sitemap dinâmico (server.ts faz fetch)

Frontend Express (`server.ts`) consulta backend para gerar `/sitemap.xml` e `/sitemap-news.xml`.

### 2.1 GET `/api/articles?limit=1000&status=published`

- [x] Já existe (`listArticles` em uso na Home).
- [ ] Confirmar que aceita `limit` até 1000 sem paginar.
- [ ] Cada artigo deve incluir: `id`, `slug`, `title`, `publishedAt` (ISO 8601), `createdAt`, `updatedAt`.
- [ ] Filtro `status=published` deve excluir drafts.

### 2.2 GET `/api/categories`

- [x] Já existe.
- [ ] Cada categoria deve incluir `slug` (usado em `/category/{slug}`).

### 2.3 Campo `publishedAt` em artigos

- [ ] Garantir ISO 8601 com timezone (ex: `2026-05-19T10:30:00Z`) — Google News exige.
- [ ] Sitemap news só lista artigos com `publishedAt` nas últimas 48h.

---

## 3. CSP — domínios externos

Frontend (`vercel.json`) liberou em CSP:
- `static.cloudflareinsights.com` (CF beacon)
- `googletagmanager.com` (GA)

Sem mudança backend, mas:

- [ ] Se backend serve HTML (SSR/index.html), garantir mesmos headers CSP (caso não use Vercel).

---

## 4. HSTS — sem ação backend

`Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` aplicado via Vercel. Backend Go já em HTTPS atrás de proxy — OK.

- [ ] Confirmar que `api.boatardemt.com` também serve HSTS (ou herda do proxy/CDN).

---

## 5. Google Analytics

Frontend (`src/App.tsx:142`) injeta `gtag.js` se `VITE_GA_ID` setado E cookie aceito.

- [ ] Sem ação backend. Apenas configurar `VITE_GA_ID=G-XXXXXXXXXX` no Vercel.

---

## 6. SEO / robots / sitemap-news

Sem dependência backend além do que já listado em (2).

- [ ] Após deploy, submeter no Google Search Console:
  - `https://www.boatardemt.com/sitemap.xml`
  - `https://www.boatardemt.com/sitemap-news.xml`

---

## Resumo — o que provavelmente precisa implementar

| Prioridade | Item | Estimativa |
|---|---|---|
| **Alta** | 1.1 retornar `rolesConfig` no `/api/config` | trivial — adicionar campo string |
| **Alta** | 1.2 aceitar `rolesConfig` em `PATCH /admin/config` | trivial — campo string + validação JSON |
| **Crítica** | 1.3 enforcement RBAC server-side nas rotas admin | médio — middleware que lê `rolesConfig` + role do JWT |
| Baixa | 2.1 confirmar `limit=1000` em `/api/articles` | verificação |
| Baixa | 2.3 `publishedAt` ISO 8601 com timezone | verificação |

**Bloqueador**: sem 1.3, frontend mostra/esconde UI mas autor/editor mal-intencionado bate na API direto e escala privilégios. RBAC só client-side = sem segurança real.
