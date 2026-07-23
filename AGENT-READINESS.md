# Agent Readiness — Boa Tarde MT

Tracks the AI-agent discovery features from the isitagentready.com audit.
Production runs on Vercel: `middleware.ts` (edge) is authoritative; `server.ts`
mirrors it for local dev. Static discovery files live in `public/`.

## Implemented

| Feature | Where | Notes |
| --- | --- | --- |
| **Link headers (RFC 8288)** | `middleware.ts` `HOME_HEADERS` (+ `server.ts`) | Homepage emits `Link:` advertising the API catalog, sitemap, RSS feed and `llms.txt`. |
| **Content Signals** | `public/robots.txt` | `Content-Signal: search=yes, ai-input=yes, ai-train=no` in the `*` group — welcomes cited AI answers and search, opts out of model training. |
| **API Catalog (RFC 9727 / 9264)** | `public/.well-known/api-catalog` | `application/linkset+json` linkset pointing to the OpenAPI spec (`service-desc`), `llms.txt` (`service-doc`), RSS and sitemap. Content-Type + CORS set in `vercel.json`. |
| **OpenAPI spec** | `public/.well-known/openapi.json` | OpenAPI 3.1 describing the real public read endpoints (`/feed`, `/articles`, `/articles/search`, `/articles/{slug}`, `/articles/recent`, `/categories`, `/feed.rss`). |
| **Markdown for Agents** | `middleware.ts` (`homeMarkdown`, `articleMarkdown`) + `server.ts` | `Accept: text/markdown` on `/` and `/article/*` returns `text/markdown` with an `x-markdown-tokens` hint. Browsers never send this header, so humans always get HTML (no cloaking). `Vary: User-Agent, Accept`. |
| **WebMCP** | `src/lib/webmcp.ts`, wired in `src/main.tsx` | Registers read-only tools (`search_news`, `get_latest_news`, `get_article`) via `navigator.modelContext.provideContext()`, backed by the same public API. Feature-detected — a no-op where WebMCP is unsupported. |

## Deferred — require infrastructure this repo cannot provision

These were intentionally **not** faked. Publishing discovery metadata for
servers that don't exist would mislead agents and is worse than absence.

### DNS for AI Discovery (DNS-AID)
Requires SVCB/HTTPS records under `_agents.boatardemt.com` plus DNSSEC signing —
DNS-zone work, not application code. When ready, publish e.g.:

```
_index._agents.boatardemt.com. 3600 IN HTTPS 1 . alpn="h2" ( ... endpoint params ... )
```
and enable DNSSEC on the zone. Point an entry at the API catalog above.

### OAuth / OIDC discovery, OAuth Protected Resource, `auth.md`
The public content API is **unauthenticated** (open read access) and the site
runs **no OAuth/OIDC authorization server** for third-party agents (admin login
is first-party and internal). Publishing `/.well-known/openid-configuration`,
`/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`
or `/auth.md` would advertise endpoints that don't exist. Revisit only if/when a
real agent-facing OAuth server is stood up.

### MCP Server Card
No MCP server is currently hosted for this site. `/.well-known/mcp/server-card.json`
should be added only once a real MCP transport endpoint exists — the card must
point at a working server, not a placeholder.

### Agent Skills discovery index
`/.well-known/agent-skills/index.json` should list real, published skills. The
site has none to offer today; an empty or fabricated index adds no value. Add
the index when concrete skills are packaged.
