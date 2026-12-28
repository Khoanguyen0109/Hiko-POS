# Hiko POS — Frontend

Point-of-sale web app for a multi-store matcha shop: orders, menu, promotions, storage, schedules, salary and training.

React 18 + Vite 6, Redux Toolkit with RTK Query, Tailwind CSS 3. An incremental JavaScript-to-TypeScript migration is under way.

## Getting started

```sh
npm install
npm run dev      # http://localhost:5173
```

`VITE_BACKEND_URL` must point at the backend host only (e.g. `http://localhost:3000`); endpoint paths already start with `/api/`.

## Structure

- `src/app/` — router (lazy-loaded routes), auth/role guards, providers, and the shared layout (header, sidebar, bottom nav, the V2 shell).
- `src/features/<domain>/` — domain code: components, hooks, schemas and RTK Query `api.js`/`api.ts` endpoints, one folder per domain (`orders`, `storage`, `schedule`, `promotions`, `recipes`, `catalog`, `stores`, `training`, etc.). This is where new screens and endpoints go.
- `src/shared/` — generic, cross-domain UI (`shared/ui/`), hooks (`shared/hooks/`) and utilities (`shared/lib/`). An ESLint rule forbids `shared/` from importing anything under `features/`.
- `src/pages/` — a small number of files not yet moved into a feature.
- `src/types/` — domain-model TypeScript types; `src/types/index.ts` re-exports them as a single entry point.
- `src/redux/` — the Redux store, the shared RTK Query `baseApi`, and slices that aren't RTK Query (e.g. cart/draft state).
- `src/https/` — legacy axios helpers; only `axiosWrapper.js` (token + `X-Store-Id` injection) is still current. New API calls go in a feature's `api.js`/`api.ts`, not here.

## Commands

| Task | Command |
|---|---|
| Dev server | `npm run dev` |
| Build | `npm run build` |
| Preview build | `npm run preview` |
| Lint | `npm run lint` |
| Type check | `npx tsc --noEmit` |
| Tests | `npx vitest run` |
| One test file | `npx vitest run <file>` |
| Dead-code scan | `npm run knip` |

See the repo-root `AGENTS.md` for the fuller set of conventions (store scoping, RTK Query tagging, the V2 UI toggle, dates/timezones, etc.).
