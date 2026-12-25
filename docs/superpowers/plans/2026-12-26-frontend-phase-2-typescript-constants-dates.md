# Frontend Phase 2 Plan: TypeScript, Constants and Dates

**Goal:** Add TypeScript alongside the existing JavaScript, give each enum and label map one home, and merge the date helpers.

## Global Constraints

- New files are `.ts` or `.tsx`. Existing files stay JavaScript unless a task converts them.
- Follow `.cursor/rules/frontend-typescript.mdc`: no `any`, an explicit props interface for every component, no `React.FC`, domain models in `src/types/`, annotated parameters and return types, `PayloadAction<T>` in slices.
- Enums are `as const` objects with a same-named value type and a `Record` label map, not TypeScript `enum`. Values must equal the backend model's values exactly.
- Displayed text does not change unless a task says so.
- Lint reports zero errors, and tests, `npm run typecheck` and the build pass after every task.

### Task 1: TypeScript setup

**Files:** `package.json`, `tsconfig.json`, `vite.config.js`, `eslint.config.js`, `src/vite-env.d.ts`, `README.md`

- [ ] Install dev dependencies `typescript@^5.9` and `typescript-eslint@^8`.
- [ ] `tsconfig.json`: `strict`, `allowJs: true`, `checkJs: false`, `noEmit`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `isolatedModules`, `skipLibCheck`, `include: ["src"]`, and the path alias `@/*` to `src/*`. Add the same alias to `vite.config.js` so that Vite and Vitest resolve it.
- [ ] Add the script `"typecheck": "tsc --noEmit"`.
- [ ] Extend `eslint.config.js` with a `**/*.{ts,tsx}` block: the React, hooks and refresh rules used for JS, plus `@typescript-eslint/no-explicit-any: "error"` and `@typescript-eslint/explicit-function-return-type: ["warn", { allowExpressions: true }]`. Turn off `react/prop-types` and `no-undef` for TS files. The rule file also asks for `no-unsafe-assignment` and `no-unsafe-member-access` as warnings; these need type-aware linting, so enable them for TS files only.
- [ ] Prove the setup with the first typed module: `src/types/user.ts` and `src/types/store.ts` (fields as the backend returns them), and `src/redux/hooks.ts` with `useAppDispatch` and `useAppSelector` as in the rule file. Export `RootState` and `AppDispatch` by converting `src/redux/store.js` to `store.ts`.
- [ ] Add the frontend `test`, `lint` and `typecheck` commands to the root `README.md`.
- [ ] Commit: `build(frontend): add TypeScript alongside JavaScript`.

### Task 2: Roles and `useAuthRole`

**Files:** create `src/constants/roles.ts`, `src/shared/hooks/useAuthRole.ts`; modify the callers

**Interfaces:**
- `USER_ROLE = { ADMIN: "Admin", STORE_MANAGER: "Store manager", USER: "User" }`, `UserRole`, `USER_ROLE_LABEL`
- `STORE_ROLE = { OWNER: "Owner", MANAGER: "Manager", STAFF: "Staff" }`, `StoreRole`, `STORE_ROLE_LABEL`
- `isAdminRole(role)`, `canManageStore(role)`, `canManageTickets(role, storeRole)` (keeps the current rule in `Tickets.jsx`, `Sidebar.jsx`, `MoreMenuSheet.jsx`)
- `useAuthRole(): { role, storeRole, isAdmin, canManageStore }`

- [ ] Write tests for the role helpers and for `useAuthRole` (rendered with a real store).
- [ ] Move `userRoles` and `canManageStore` out of `constants/index.js` and update every import. No re-export shim.
- [ ] Replace `role === "Admin"` and the other role string literals found by `rg "[\"'](Admin|Store manager|Owner|Manager|Staff)[\"']" src`. Text shown to users that happens to match, such as a menu label, stays.
- [ ] Commit: `refactor(frontend): single source for roles`.

### Task 3: Domain enums

**Files:** create `src/shared/lib/options.ts`, `src/constants/{order,promotion,storage,campaign,spending,schedule}.ts`; modify the callers

**Interfaces:**
- `toOptions(labels: Record<Value, string>): { value: Value; label: string }[]`, in label-map order
- `order.ts`: `ORDER_STATUS`, `PAYMENT_METHOD` (`Cash`, `Banking`, `Card`), `VENDOR` (`None`, `Shopee`, `Grab`, `BeFood`, `XanhSM`), `DISH_SIZE` (`Small`, `Medium`, `Large`, `Extra Large`, `Regular`)
- `promotion.ts`: `PROMOTION_TYPE`, `DISCOUNT_TYPE`, `PROMOTION_SCOPE`, `WEEKDAY`
- `storage.ts`: `STORAGE_UNIT`, `CONTENT_UNIT`, `IMPORT_SOURCE`, `EXPORT_REASON`, `STORAGE_RECORD_STATUS`
- `campaign.ts`: `CAMPAIGN_REWARD_TYPE` (`free_product`), `REWARD_PROGRAM_TYPE` (`free_dish`), `VOUCHER_STATUS`
- `spending.ts`: `SPENDING_PAYMENT_STATUS`, `SPENDING_PAYMENT_METHOD`
- `schedule.ts`: `EXTRA_WORK_TYPE`

- [ ] Read each value from the matching `pos-backend/models/*.ts` file. Write tests that pin the values and check that every value has a label.
- [ ] Replace the duplicated maps, option arrays and literals in the callers. Known duplicates: `IMPORT_SOURCE_LABELS` and `EXPORT_REASON_LABELS` (`Storage.jsx`, `VarianceMovements.jsx`, `storageXlsExport.js`, `ImportModal.jsx`, `ExportModal.jsx`), dish sizes (`DishModal.jsx`, `PromotionForm.jsx`), units (`StorageItemModal.jsx`, `recipeCost.js`), `SCHEDULE_VIEW_MODES` (`WeeklySchedule.jsx`, `ScheduleViewSwitcher.jsx`).
- [ ] If two copies disagree in wording, keep each screen's current text and list the disagreement in the report.
- [ ] Record in the report every place where the frontend uses a value the backend does not accept.
- [ ] Commit: `refactor(frontend): single source for domain enums`.

### Task 4: Date module

**Files:** create `src/shared/lib/date.ts`, `src/shared/lib/money.ts` and tests; delete `src/utils/dateUtils.js` and its test; modify `src/utils/index.js` and the callers

- [ ] Install `date-fns@^4.1` and `date-fns-tz@^3.2`.
- [ ] Before changing anything, write tests that pin the current output of every date helper in use, under `TZ=Asia/Ho_Chi_Minh`.
- [ ] Build `date.ts` on `date-fns` and `date-fns-tz`. `VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh"`. Results must not depend on the device timezone, so run the same tests under `Asia/Tokyo` and `America/New_York`. Use `getISOWeek` and `getISOWeekYear` for weeks.
- [ ] Resolve the two different `formatDate` functions by giving them distinct names.
- [ ] Move `formatVND` and `formatPriceK` to `money.ts`.
- [ ] Update every caller; leave no shim. Fix these known device-timezone bugs on the way: `CampaignList.jsx` dates, and `RevenueTrendChart.jsx`, which converts to Vietnam time twice (lines 33-34, 66, 77 and 95-96).
- [ ] Commit: `refactor(frontend): merge date helpers into one module`.

### Task 5: Typed slices

Added after the Task 1 review: TypeScript callers cannot pass arguments to the untyped thunks, which would block the Login and Register forms in Phase 4.

**Files:** convert `src/redux/slices/*.js` to `.ts`; modify `src/redux/store.ts`

- [ ] Before converting, write tests for the cart reducers that calculate or change items (add, update quantity, remove, toppings, clear) and the user and store slices, pinning current behaviour.
- [ ] Convert the six slices with explicit initial state types, `PayloadAction<T>`, and explicit `createAsyncThunk` generics.
- [ ] Replace the hand-written state interfaces and casts in `store.ts` with types that come from the slices.
- [ ] Remove the dead `state.paymentMethod = "Cash"` assignment in `removeAllItems` after confirming that nothing reads it.
- [ ] Commit: `refactor(frontend): type the Redux slices`.
