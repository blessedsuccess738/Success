# SUCCESS DEV — AI Chat Application by GHOST PROTOCOL

## Overview
A full Claude-style AI chat application with streaming responses, admin panel, multiple AI models, and a public OpenAI-compatible REST API.

## Architecture

### Monorepo Structure
```
artifacts/
  success-dev/     → React+Vite frontend at /
  api-server/      → Express 5 API backend at /api
lib/
  api-spec/        → OpenAPI spec (source of truth)
  api-zod/         → Zod schemas (generated from spec)
  api-client-react/→ React Query hooks (generated from spec)
  db/              → Drizzle ORM schema + migrations
  integrations-openai-ai-server/ → AI integration server helpers
  integrations-openai-ai-react/  → AI integration react helpers
```

### Key Technologies
- **Frontend**: React 18, Vite, Tailwind CSS v4, shadcn/ui, Wouter routing, TanStack Query, Recharts
- **Backend**: Express 5, Drizzle ORM, PostgreSQL, Pino logging, Zod validation
- **AI**: Replit OpenAI integration proxy (`AI_INTEGRATIONS_OPENAI_*`)
- **API Spec**: OpenAPI 3.0.3 → codegen via Orval

## Features

### Chat Interface (`/`)
- Full streaming chat with SSE
- Conversation sidebar with history
- Model selector (SUCCESS DEV Ultra / Pro / Fast)
- Code block rendering with syntax highlighting
- Copy message support
- Auto-scroll to latest message

### Admin Panel (`/admin`, `/admin/api-keys`, `/admin/stats`)
- Password-gated (password: `ghostprotocol`)
- Dashboard with usage stats
- API key management (create / delete / view prefix)
- Usage charts: daily messages (bar), model distribution (pie)

### Public API (OpenAI-compatible)
- `POST /api/chat/completions` — OpenAI-compatible endpoint
- Requires `Authorization: Bearer <api-key>` header
- Supports streaming with `"stream": true`
- API keys managed via admin panel

## Database Schema (PostgreSQL via Drizzle)
- `conversations` — id, title, model, sessionId, createdAt, updatedAt
- `messages` — id, conversationId, role, content, attachmentUrl, attachmentType, tokensUsed, createdAt
- `api_keys` — id, name, keyPrefix, secretKey (hashed), isActive, createdAt

## API Endpoints
- `GET /api/models` — list available models
- `GET /api/conversations` — list conversations
- `POST /api/conversations` — create conversation
- `GET /api/conversations/:id` — get conversation + messages
- `DELETE /api/conversations/:id` — delete conversation
- `POST /api/conversations/:id/messages` — send message (streaming SSE)
- `GET /api/usage` — usage summary
- `GET /api/admin/stats` — admin stats
- `GET /api/api-keys` — list API keys
- `POST /api/api-keys` — create API key
- `DELETE /api/api-keys/:id` — delete API key
- `POST /api/chat/completions` — OpenAI-compatible completions

## Important Notes
- `lib/api-zod/src/index.ts` must only re-export from `./generated/api` (not `./generated/types`) — codegen regenerates both files with overlapping names, causing duplicate export errors
- Both AI integration libs need `skipLibCheck: true` in their tsconfig
- Streaming uses raw `fetch()` with ReadableStream, NOT the generated hooks
- Admin auth is session-based (sessionStorage key `admin_auth`)
- Dark mode is applied globally via `document.documentElement.classList.add("dark")` in main.tsx

## Environment Secrets
- `SESSION_SECRET` — server session secret
- `AI_INTEGRATIONS_OPENAI_BASE_URL` — Replit AI proxy base URL
- `AI_INTEGRATIONS_OPENAI_API_KEY` — Replit AI proxy key
- `DATABASE_URL` — PostgreSQL connection string
