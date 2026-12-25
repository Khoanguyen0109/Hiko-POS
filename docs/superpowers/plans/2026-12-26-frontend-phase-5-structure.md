# Frontend Phase 5 Plan: Structure

**Goal:** Domain code lives in `features/<domain>`, routes load on demand, and no page exceeds about 400 lines.

**Starting point:** one script of 2.57 MB holds every page, Chart.js, Tiptap and the QR scanner. Twenty-one pages and components are above 400 lines; `OrderDetail.jsx` has 1511.

## Global Constraints

- Behaviour and look stay the same except for the listed fixes. Before a page is split, tests pin its visible behaviour and its requests where none exist yet.
- Every new or split file is TS/TSX and follows `.cursor/rules/frontend-typescript.mdc`. A file that is only moved stays as it is.
- Splitting a page gives a thin route component, one or more data hooks (`use<Name>.ts`) and section components. Hooks own queries and mutations; sections get props. Do not split a file only to reduce its length: each part needs one clear job.
- Splits, moves and fixes are separate commits. A move commit contains only `git mv` and import changes, so history follows the files.
- Both UI versions (`useV2Ui()`) keep working wherever a screen branches on them.
- Access rules stay as they are: `adminOnly` and `storeManager` routes, and the sections that a role may see.
- Lint reports nothing, and tests, typecheck and build pass after every commit.

### Task 1: Lazy routes and request timeout

`App.jsx`, `pages/index.js`, `constants` (routes), `https/axiosWrapper.ts`.

- [ ] Load every route with `React.lazy` except Auth and Home. The loading state appears inside the layout, so header, sidebar and bottom navigation stay in place.
- [ ] `App.jsx` becomes `app/` (router, guards, providers) in TypeScript, with a typed route table instead of the string-keyed component map.
- [ ] A chunk that fails to load, as happens to open tabs after a deployment, reloads the page once, then shows an error with a retry button. It must never loop.
- [ ] Chart.js, Tiptap and `html5-qrcode` are not in the initial bundle. Load the copilot panel on first use. Record sizes before and after in the report.
- [ ] Add a request timeout to `axiosWrapper`, longer than the slowest legitimate request (AI and exports; check the backend). After a timed-out save the message says that it may have been saved, and the affected data is fetched again.

### Task 2: Small leftovers

- [ ] Pass `timeZone: VIETNAM_TIMEZONE`, through the helpers in `shared/lib/date.ts`, to the dates still shown in browser time: Tickets, AccountSettings, SpendingManager, RedeemReward, Categories, OrderDetail, `ThermalReceiptTemplate`.
- [ ] Dashboard, Storage and OrderDetail use `useAuthRole` instead of the stored user.
- [ ] Pages keep the id of the record being edited and read the record from the query, so a form opened between a save and the refetch does not show old values. The list of pages is in the Phase 4 Task 2 report, under "Review fixes".
- [ ] Add a test for `AllStoresWeekGrid`, and `src/types/index.ts` as the entry for the domain models.
- [ ] Recipe editor: a dish whose sizes were added after its recipe was made can be edited. Each current size gets a section. New sections start with the base lines when the recipe has no sizes yet, and empty otherwise; the user sees that they are not saved yet.

### Task 3: OrderDetail

- [ ] Pin payment, item changes, coupons, happy hour, rewards, printing and cancelling with tests first. This page handles money.
- [ ] Split into a data hook, an edit-state hook and sections.

### Task 4: Dashboard and spending

`Metrics.jsx`, `Dashboard.jsx`, `RedeemRewardDashboard.jsx`, `SpendingManager.jsx`.

- [ ] Compare the numbers and date ranges that each section requests before and after.

### Task 5: Account, storage, schedule and docs

`AccountSettings`, `Storage`, `StorageOverview`, `WeeklySchedule`, `Docs`.

### Task 6: Remaining large files

`Recipes`, `Orders`, `Home`, `ShiftCheckout`, `Members`, `Stores`, `DishBottomSheet`, `DishSelectionModal`, `Bill`, `Sidebar`, `PromotionList`. Leave a file alone, with a reason in the report, when it has one job and is only slightly above 400 lines.

### Task 7: Features

- [ ] Split `opsEndpoints`, `peopleEndpoints`, `catalogEndpoints`, `floorEndpoints` and `trainingEndpoints` by domain into `features/<domain>/api.ts`. Paths, tags and cache behaviour stay the same.
- [ ] Move components, hooks, schemas and domain utilities into `features/<domain>/`, one commit per domain. Domains: `auth`, `account`, `orders` (menu, cart, invoice, print), `tables`, `customers`, `rewards`, `promotions`, `campaigns`, `catalog` (dishes, categories, toppings), `recipes`, `storage`, `spending`, `schedule` (extra work, shift templates), `shift-checkout`, `members`, `stores`, `tickets`, `training`, `docs`, `dashboard` (charts), `copilot`.
- [ ] Shared parts go to `shared/`, the layout (header, sidebar, V2 shell) to `app/`. `components/` and `hooks/` are gone at the end.
- [ ] A feature does not import from the internals of a page. Add a lint rule that keeps `shared/` free of imports from `features/`.

### Task 8: Remove what is unused

- [ ] Scan with `knip`, then confirm each hit by search, including dynamic imports, tests and string references. Remove unused files, exports, types, endpoints, dependencies, Tailwind tokens and assets. A symbol used only in its own file loses its `export`.
- [ ] Only the frontend calls go; the backend routes stay. List routes that no frontend code calls.
- [ ] Compress the 5.5 MB and 1.3 MB background photos if they are still used.
- [ ] Bring `AGENTS.md`, `.cursorrules`, the frontend README and `FEATURE_REVIEW.md` in line with the new structure.

## Done when

- No page exceeds about 400 lines, and no chart, editor or scanner code is in the initial bundle.
- Screenshots of every route match the version before this phase, on desktop and phone.
- The whole-branch review is approved.
