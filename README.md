# B oa Ta rde M T — F ro         nt  end  

Portal de n o t í c i a s de  M  t o  G r o s s o . React 19 + Typ eS cr ipt + V  i t e + Tail wind C SS 4.

---

##  Sta  k 

| C a m a d a | T e c  n  o l o g i a | 
|--------|-----------|
| UI | Reac  t  19 + T y p e  c r i p t  |
| Estilo |  Ta  il   wi nd CSS  4 ( `@theme` CSS  vars) |
|   mento | Re   act R out  er v7 |
| Data f etch  ing | Tan St ack R e act Query v5 |
| HTTP | Axios  | 
| Anima ções | Mot ion ( Fra mer) |
| SEO | react -he lmet  - async |
| Analytics | V e r c e l Anal y t i c s + Google Analytics 4 |
| Deploy | Vercel |

---

## Pré-requisitos

- Node.js 20+
- Backend Go rodando (ver repositório do servidor )

---

## Inst alaçã           o local

```bas h
npm install
cp .env.example .env.local
# edite .env.loc al com  seus valores
npm run dev
```

---

## Variáveis de ambiente

Copie `.env.example` e pree ncha:

| Variável | Descrição |
|----------|-----------|
| `VITE_API_URL` | URL base do backend Go (ex: `http://localhost:8080`) |
| `VITE_SITE_URL` | URL pública do site (ex: `https://www.boatardemt.com`) |
| `VITE_SITE_NAME` | Nome do si te exibido em títulos |
| `VITE_CONTACT_EMAIL` | E-mail de contato exibido nas páginas legais |
| `VITE_CONTACT_WHATSAPP` |  Whats App de contato (somente dígitos) |
| `VITE_GA_ID` | Google Analytics 4 Measurement ID (ex: `G-XXXXXXXXXX`) |

---

## Scripts

```bash
npm run dev      # servidor de desenvolvimento
npm run build    # build de produção (dist/)
npm run preview  # preview do build local
npm run lint     # type-check TypeScript
```

---

## Deploy (Vercel) 

1. Conecte o repositório na Vercel
2. Configure as variáveis de ambiente no painel (Settings → Environment Variables)
3. O `vercel.json` já configura o rewrite para SPA routing

O backend Go precisa ter C O RS liberado para o domínio Vercel.

---

## Estrutura pr i ncip al

```
src/
  components/     # Navbar, Footer, NewsCard, NewsCarousel, widgets...
  pages/          # Home, ArticleDetail, CategoryPage, Admin*, páginas legais
  services/       # API calls (articles, listings, auth, feed...)
  lib/            # store (Reac t Query hooks), AuthContext, queryClient
  hooks/          # useFeed, useContentVersion (SSE)
  types.ts        # interfaces globais (Article, Listing, Category...)
```

---

## Funcionalidades

-   H  o  m  e   c o n f i g u r á v e l v i a p a i n e l a d m i n (seções, ordem, categorias)
- Hero carousel com artigos em destaque
- Seção de anúncios/classifieds com página pública por anúncio
- Painel admin: artigos, categorias, anúncios, layout da home
- SSE para atualização automática de conteúdo em tempo real
- SEO completo: Open Graph, Twitter Card, JSON-LD (NewsArticle, Product)
- Google Shopping schema nos anúncios de venda
- Páginas LGPD: Privacidade, Termos, Contato, Conselho Editorial
