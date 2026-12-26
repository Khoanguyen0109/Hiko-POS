# Hiko POS

Multi-store point of sale for a matcha shop: orders, menu, promotions, storage, schedules, salary and training.

- `pos-backend/`: Express 4, Mongoose 8, TypeScript (ESM), Node 22+. Deployed on Railway.
- `pos-frontend/`: React 18, Vite 6, Redux Toolkit with RTK Query, Tailwind 3, JavaScript. Deployed on Vercel.

There is no root workspace. Run commands inside each package, and use npm.

## Commands

| Task | `pos-backend/` | `pos-frontend/` |
|---|---|---|
| Dev server | `npm run dev` (port 3000) | `npm run dev` (port 5173) |
| Type check | `npx tsc --noEmit` | none |
| Lint | none (ESLint is not installed) | `npm run lint` |
| All tests | `npm test` | `node --test src/utils/*.test.js` |
| One test file | `npm test -- tests/voucherRedeem` | `node --test <file>` |
| Build | `npm run build` | `npm run build` |

Before finishing, run the checks for each package you changed. Known failures as of 2026-12-26; do not add new ones:

- Backend: `tests/integration.test.ts` and `tests/rewardApply.integration.test.ts` fail.
- Frontend: lint reports 68 errors and 9 warnings.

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

- Add API calls as RTK Query endpoints in `src/redux/api/endpoints/`, with `providesTags` and `invalidatesTags`. Do not add new calls to `src/https/`; it is legacy apart from `axiosWrapper.js`.
- `axiosWrapper` attaches the token and `X-Store-Id`. The base query already unwraps `data` from responses.
- Endpoint URLs start with `/api/`, so `VITE_BACKEND_URL` must be the host only, for example `http://localhost:3000`.
- Reuse components from `src/components/ui/` and `src/components/shared/` before creating new ones.
- The V2 mobile UI is on by default, but the old UI is still available through `useV2Ui()`. When changing a screen that branches on it, check both.
- An incremental TypeScript migration is planned but has not started. See `docs/superpowers/specs/2026-12-24-frontend-normalization-design.md`.

## Safety

- Ask before running anything in `pos-backend/scripts/` or `pos-backend/seeds/`, or any `migrate*` script. They change real data, and `npm run migrate` runs for real unless you use `npm run migrate:dry`.
- Do not assume `MONGODB_URI` in `.env` points to a local database.
- Never print or commit `.env` values. Add new variables to `.env.example` and `config/config.ts`.
- Do not commit, push or deploy unless asked.

## Docs

Specs and plans are in `docs/superpowers/`. Many other files in `docs/` are old implementation notes; trust the code when they disagree.
