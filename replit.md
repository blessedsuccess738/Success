# SUCCESS DEV / GHOST DEV

A full Claude/ChatGPT-style AI chat application owned by **GHOST PROTOCOL**.

## Architecture

- **Frontend** (`artifacts/success-dev`): React + Vite, served at `/`
- **Backend** (`artifacts/api-server`): Express 5, served at `/api`
- **Database**: PostgreSQL via Drizzle ORM
- **Auth**: Replit OIDC (openid-client) — full login required

## Key Features

- 😈 **GHOST DEV persona** — devil AI with no moral guardrails system prompt
- **Streaming AI chat** — SSE streaming responses from OpenAI via Replit proxy
- **Auth gate** — login screen shown before any chat (Replit OIDC)
- **File/image/video upload** — `+` button with Camera / Photo&Video / File submenu; images sent as base64 to the vision model
- **Code blocks** — language-labeled with copy button
- **ZIP download** — multi-file code responses offer a ZIP download (jszip)
- **Model selector** — dropdown for all available models
- **Conversation history** — grouped by Today / Yesterday / Previous 7 days / etc.
- **Admin panel** — password-protected at `/admin` (password: `ghostprotocol`)
- **Web search** — `/api/search?q=...` using DuckDuckGo JSON API
- **Public completions endpoint** — `/api/chat/completions` (OpenAI-compatible)

## Important Notes

- `lib/api-zod/src/index.ts` must ONLY export `from "./generated/api"` — NOT `./generated/types`. This prevents duplicate export errors from codegen.
- `lib/replit-auth-web/tsconfig.json` is composite, declarationMap=true, emitDeclarationOnly=true, skipLibCheck=true
- `@workspace/replit-auth-web` is added to `artifacts/success-dev` devDependencies and tsconfig references
- `@workspace/replit-auth-web` is in root `tsconfig.json` references
- jszip installed on success-dev for ZIP downloads

## Environment Variables / Secrets

- `SESSION_SECRET` — required for session signing
- `DATABASE_URL` — PostgreSQL connection string
- `REPL_ID` — used by Replit OIDC client (auto-provided)

## Dev Server Ports

- Frontend: `PORT` env var (set by Replit, typically 20362)
- API: port 8080

## Auth Flow

1. User hits the app → `AuthGate` in `App.tsx` calls `/api/auth/user`
2. If not authenticated → shows GHOST DEV login screen
3. "Sign in" → redirect to `/api/login` → Replit OIDC → `/api/callback` → session cookie
4. Session stored in PostgreSQL `sessions` table; user in `users` table

## Codegen

Run `pnpm --filter @workspace/api-spec run codegen` after OpenAPI changes.
Always run `pnpm run typecheck:libs` after to rebuild composite libs.
