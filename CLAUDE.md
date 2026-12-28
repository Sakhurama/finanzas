# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — start the Vite dev server with HMR
- `npm run build` — production build to `dist/`
- `npm run preview` — serve the production build locally
- `npm run lint` — run ESLint over the repo

There is no test runner configured in this project.

Note: the `/api` serverless functions only run under the Vercel platform (`vercel dev` or a deployment), not under `npm run dev`. The AI advisor and the WhatsApp webhook will fail locally unless the API routes are served by Vercel.

## Architecture

Single-page React 19 app (Vite + Tailwind CSS v4) for personal finance tracking, written in Spanish. Backend is Supabase (auth + Postgres); a thin Vercel serverless function proxies Google Gemini.

### Data flow & layers

- **Auth gate** — `src/App.jsx` holds the Supabase `session` in state, subscribes to `onAuthStateChange`, and drives routing. `/login` is public; `/dashboard` is wrapped by `src/components/ProtectedRoute.jsx` (redirects to `/login` when `session` is null). Unknown routes redirect based on session presence.
- **Supabase client** — `src/supabaseClient.jsx` is the single shared client, configured from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Dashboard** (`src/pages/Dashboard.jsx`) is the core stateful container. It owns all income/debt/expense state, performs all Supabase reads/writes inline, computes derived metrics with `useMemo(calcularResumen)`, and passes data + handlers down to presentational `Tarjeta*` / `Gestor*` components in `src/components/`. It also subscribes to Supabase Realtime (INSERT/UPDATE of `gasto_diario` rows for the user, DELETE by id) and reloads daily expenses + the WhatsApp link on `visibilitychange`.
- **Shared financial math** — `src/utils/finanzas.js` (`calcularResumen`, `inicioMesBogota`, `inicioSemanaBogota`, `inicioVentanaGastos`) is used by BOTH the Dashboard and the WhatsApp webhook, so replies match the UI. It must stay pure JS loadable by Node: no imports without `.js`, no JSX, no `import.meta.env`.
  - `freeMoney` = active incomes − active fixed (`deuda`) − `gasto_variable` − active `deuda_real` (the monthly *plan*). Suggested savings (20%, can be disabled) and the weekly budget (`(freeMoney − savings) / 4`) derive from the plan.
  - `disponibleMes = freeMoney − gastadoMes` and `disponibleSemana = weeklyBudget − gastadoSemana`, where those sums are `gasto_diario` rows since the 1st of the month / since Monday 00:00 Bogotá time (fixed UTC−5).

### Database

Financial records live in `finanzas_personales`: `id`, `user_id`, `concepto`, `monto`, `tipo` (`'ingreso'`, `'deuda'` = fixed expense, `'gasto_variable'`, `'deuda_real'`, `'gasto_diario'`), `activo` (inactive rows don't count), `origen` (`'web'` | `'whatsapp'`), `created_at`. The Dashboard loads non-daily rows in one query and `gasto_diario` rows only from `inicioVentanaGastos` (older ones are history). Other tables: `preferencias_usuario` (debt threshold, `ahorro_activo`), `viajes` / `viajes_gastos` (trip planner), `whatsapp_vinculos` (phone/BSUID ↔ user, plus a pending link code; clients can only SELECT/DELETE their own row), `whatsapp_mensajes` (processed WhatsApp message ids, for webhook idempotency; no client access). RPCs: `generar_codigo_whatsapp()` (authenticated, security definer) and `vincular_whatsapp(...)` (service_role only). Row Level Security is the enforcement boundary for the client; migrations are applied through the Supabase MCP (there is no local migrations folder).

### WhatsApp expenses

`api/whatsapp.js` is a WhatsApp Cloud API (Meta) webhook using Web-style `GET`/`POST(request)` exports (needed to read the raw body). GET answers Meta's `hub.verify_token` handshake; POST verifies `X-Hub-Signature-256`, claims each message id in `whatsapp_mensajes` (duplicates are skipped), resolves the user by BSUID then phone, and handles `vincular <código>`, `ayuda`, `saldo`, `deshacer`, or an expense like `2500 café` (parsed by `api/_lib/parsear.js`), inserting a `gasto_diario` row with `origen = 'whatsapp'` and replying with the balances. It uses the service-role client in `api/_lib/supabaseAdmin.js`, so every query must filter by the resolved `user_id`. Helpers under `api/_lib/` are not exposed as routes (underscore prefix). Users link their number from `TarjetaWhatsapp` (code + `wa.me` link).

### AI advisor

`src/components/TarjetaAsesorIA.jsx` triggers `generateAdvice()` in `Dashboard.jsx`, which POSTs a Gemini-format payload (`contents` + `systemInstruction`) to `/api/getAdvice` with exponential-backoff retry. `api/getAdvice.js` (Vercel serverless) reads `GEMINI_API_KEY` from the server environment and proxies to the Gemini `gemini-2.5-flash-lite` endpoint — the key is never exposed to the browser. The system prompt instructs Gemini to act as a Spanish-language financial advisor returning bulleted advice.

## Conventions

- Code, comments, and UI strings are in **Spanish**. Match this when editing.
- Components are split into stateless presentational pieces (`Tarjeta*` = cards, `Gestor*` = list/form managers) that receive state and handlers as props from `Dashboard.jsx`. Keep business logic and data access in `Dashboard.jsx`, not in these components.
- Currency is formatted via `Intl.NumberFormat('es-CO', { currency: 'COP' })` (`formatCurrency` in `src/utils/format.js`).
- Styling is Tailwind utility classes only (Tailwind v4 via `@tailwindcss/vite`); there is no separate component CSS.

## Environment & deployment

- Env vars live in `.env.local` (gitignored). Client vars must be prefixed `VITE_`; `GEMINI_API_KEY` is server-only and set in Vercel project settings.
- WhatsApp: server-only `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_TOKEN` (System User token), `WHATSAPP_PHONE_NUMBER_ID`, `SUPABASE_SERVICE_ROLE_KEY` (never prefix these with `VITE_`); client `VITE_WHATSAPP_NUMERO` (the bot's number, digits only, for `wa.me` links). The Meta webhook must point at the production domain (`/api/whatsapp`, field `messages`): preview deployments sit behind Vercel Deployment Protection.
- Deployed on Vercel. `vercel.json` rewrites all non-`/api`, non-asset paths to `/index.html` so the React Router SPA handles deep links (fixes 404s on refresh).
- Google OAuth redirects to `window.location.origin`; ensure that origin is whitelisted in Supabase auth settings for each deployment URL.
