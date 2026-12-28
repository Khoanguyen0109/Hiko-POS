# Hiko POS

Multi-store point of sale for a matcha shop: orders, menu, promotions, storage, schedules, salary and training.

- `pos-backend/`: Express 4, Mongoose 8, TypeScript (ESM), Node 22+. Deployed on Railway.
- `pos-frontend/`: React 18, Vite 6, Redux Toolkit with RTK Query, Tailwind 3. An incremental JS-to-TS migration is under way: most domain code is TS/TSX, a handful of older files are still `.js`/`.jsx`. Deployed on Vercel.

There is no root workspace. Run commands inside each package, and use npm.

## Commands

| Task | `pos-backend/` | `pos-frontend/` |
|---|---|---|
| Dev server | `npm run dev` (port 3000) | `npm run dev` (port 5173) |
| Type check | `npx tsc --noEmit` | `npx tsc --noEmit` |
| Lint | none (ESLint is not installed) | `npm run lint` |
| Dead-code scan | n/a | `npm run knip` |
| All tests | `npm test` | `npx vitest run` |
| One test file | `npm test -- tests/voucherRedeem` | `npx vitest run <file>` |
| Build | `npm run build` | `npm run build` |

Before finishing, run the checks for each package you changed. Known failures as of 2026-12-28; do not add new ones:

- Backend: `tests/integration.test.ts` and `tests/rewardApply.integration.test.ts` fail.
- Frontend: lint reports 0 errors and 8 warnings (all pre-existing `@typescript-eslint/no-unsafe-assignment` warnings in `.ts`/`.tsx` files; do not let new ones slip in).

## Backend

- Flow: `routes/` to `controllers/` to `services/` to `models/`. Put business logic in services. `voucherRoute.ts`, `voucherController.ts` and `voucherService.ts` are a good example to copy.
- Mount new routes in `app.ts`.
- Relative imports need the `.js` extension, even for `.ts` files.
- Forward errors with `next(createHttpError(status, message))`. Success responses are `{ success: true, data, message? }`.
- Do not use `any`. Many older files have `@ts-nocheck`; do not add it to new files.
- Tests use in-memory MongoDB, so they need no local database.

### Store scoping and access

- Store-scoped routes use `isVerifiedUser, storeContext`, in that order. `storeContext` checks the `X-Store-Id` header against the user's membership and sets `req.store`.
- Filter store-scoped queries by `req.store._id`. Never trust a store ID from the body or query without checking access.
- Routes that change store data usually add `canManageStore` after `storeContext`; use `isAdmin` for admin-only routes.
- User roles (`Admin`, `Store manager`, `User`) are separate from store roles (`Owner`, `Manager`, `Staff`).
- Some data, such as recipes, is shared across stores on purpose. Check the model before adding a store filter.

### Dates

Business days use `Asia/Ho_Chi_Minh`. Use the helpers in `utils/dateUtils.ts` for day boundaries, not the server's local time.

## Frontend

Domain code lives in `src/features/<domain>/` (for example `features/orders/`, `features/storage/`, `features/schedule/`), each holding its own components, hooks, schemas and `api.js`/`api.ts` RTK Query endpoints. `src/components/` and `src/hooks/` no longer exist.

- `src/app/`: the router (lazy-loaded routes), auth/role guards, providers and the shared layout (header, sidebar, bottom nav, the V2 shell).
- `src/shared/`: generic, cross-domain code — `shared/ui/` (buttons, form fields, modals, etc.) and `shared/hooks/`/`shared/lib/`. A lint rule forbids `src/shared/` from importing anything under `src/features/`; shared code must stay feature-agnostic.
- `src/features/<domain>/`: everything specific to one domain. Add API calls as RTK Query endpoints in that domain's `api.js`/`api.ts` (not in a central `redux/api/endpoints/` folder), with `providesTags` and `invalidatesTags`. Do not add new calls to `src/https/`; it is legacy apart from `axiosWrapper.js`.
- `src/pages/`: a handful of files that have not yet moved into a feature (for example `Auth.jsx`, `SelectStore.jsx`, `NotFound.jsx`) plus some tests. Treat new pages as belonging in `features/`, not here.
- `src/types/index.ts` is the documented entry point for shared domain-model types (re-exports `types/*.ts`).
- `axiosWrapper` attaches the token and `X-Store-Id`. The base query already unwraps `data` from responses.
- Endpoint URLs start with `/api/`, so `VITE_BACKEND_URL` must be the host only, for example `http://localhost:3000`.
- Reuse components from `src/shared/ui/` and `src/shared/hooks/` before creating new ones.
- The V2 mobile UI is on by default, but the old UI is still available through `useV2Ui()`. When changing a screen that branches on it, check both.
- Routes are lazy-loaded (`React.lazy`) except Auth and Home; a failed chunk load reloads the page once, then shows a retry error.

## Safety

- Ask before running anything in `pos-backend/scripts/` or `pos-backend/seeds/`, or any `migrate*` script. They change real data, and `npm run migrate` runs for real unless you use `npm run migrate:dry`.
- Do not assume `MONGODB_URI` in `.env` points to a local database.
- Never print or commit `.env` values. Add new variables to `.env.example` and `config/config.ts`.
- Do not commit, push or deploy unless asked.

## Docs

Specs and plans are in `docs/superpowers/`. Many other files in `docs/` are old implementation notes; trust the code when they disagree.
