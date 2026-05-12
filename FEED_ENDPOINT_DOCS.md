# 📄 FEED_ENDPOINT_DOCS.md

## 📍 URL e Como Chamar
### `/api/feed`

## ✅ Resposta 200 OK (Sucesso)

### 🎯 Hero Article (Destaque)
O objeto `heroArticle` contém o artigo em destaque para o topo da página.

### 📰 Breaking News (Últimas)
Array de artigos recentes para a barra lateral ou seção de "Recentes".

### 🎠 Carousels (3 seções)
- `tecnologiaNegocios`: Artigos de tecnologia e negócios.
- `mundoPolitica`: Artigos de mundo e política.
- `cienciaCultura`: Artigos de ciência e cultura.

### 🏷️ Categories (Menu)
Lista de categorias para o menu de navegação.

## 🧠 Lógica de Composição (Backend)
O endpoint agrega dados de múltiplas fontes para reduzir o número de requests do frontend.

## ⚡ Performance & Cache
Utiliza cache no localStorage via hook `useFeed()` para carregamento instantâneo.

## 🎬 Hook React Completo
O hook `useFeed()` gerencia o estado de carregamento, erros e cache.
