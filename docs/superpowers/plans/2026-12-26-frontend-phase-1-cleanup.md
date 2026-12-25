# Frontend Phase 1 Cleanup Plan

**Goal:** Remove unreachable code and demo data, and bring ESLint to zero, before new shared code is added.

## Global Constraints

- No behaviour or visual changes.
- An export counts as unused only after a search of `src/` for its name shows no caller, including dynamic use and re-exports.
- Unused RTK Query hooks stay: they document the API surface and cost almost nothing.
- `yarn.lock` stays and is kept in sync with `package-lock.json`, because the lockfile Vercel installs from could not be confirmed.

### Task 1: Remove unreachable code

**Files:**
- Delete: `src/components/dashboard/Modal.jsx`, `src/components/dashboard/RecentOrders.jsx`, `src/components/home/Greetings.jsx`, `src/components/home/PopularDishes.jsx`, `src/components/menu/CategoryCard.jsx`, `src/components/menu/ToppingSelectionModal.jsx`, `src/components/storage/StoreApplicabilitySelect.jsx`, `src/components/spending/index.js`, `src/https/docsApi.js`, `src/https/shiftCheckoutApi.js`
- Modify: `src/constants/index.js`, `src/https/*.js`, `src/utils/*.js`, `package.json`

- [ ] Delete the files above after confirming that nothing imports them.
- [ ] In `constants/index.js`, remove the demo data: `popularDishes`, `tables`, `startersItem`, `mainCourse`, `beverages`, `soups`, `desserts`, `pizzas`, `alcoholicDrinks`, `salads`, `menus`, `metricsData`, `itemsData`, `orders`, with the imports only they use. Local variables with the same names in pages are unrelated.
- [ ] Delete images under `src/assets/` and `public/` that nothing references. Search `src/`, `index.html` and `pos-backend/` first. Keep `hyderabadibiryani.jpg` (the default dish image), `hiko-matcha-logo.png`, `logo.png` and `restaurant-img.jpg`. Keep every file in `public/` that may be linked from outside the app (QR images, logos, favicon); list doubtful ones in the report instead of deleting them.
- [ ] In `https/`, remove every export that has no caller outside `https/`. Keep `axiosWrapper`, `login`, `register`, `getUserData`, `logout`, `validateVoucher`, `redeemVoucher`, `getCustomerRewards`, `getMonthlySalary`, `getMyTickets`. Delete files left empty.
- [ ] Remove unused exports from `src/utils/dateUtils.js` and `src/utils/index.js` (`toISODateString`, `isToday`, `isPast`, `formatTime`, `calculateDuration`, `timeRangesOverlap`, `formatDateForInput`, `isSameDay`).
- [ ] Remove the unused dependency `react-big-calendar`, updating both lockfiles.
- [ ] Run `npx --yes knip@5 --include files,dependencies --no-exit-code`: it should list nothing.
- [ ] Run tests, lint and build. Commit: `refactor(frontend): remove unreachable code and demo data`.

### Task 2: ESLint to zero

- [ ] Fix every remaining ESLint error and warning.
- [ ] Add PropTypes to the components that lack them (`PromotionMetrics`, `SalaryMetrics`, `StorageAnalytics`, `ExtraWorkModal`, `DishSelectionModal`, `PromotionList`), based on how each prop is used.
- [ ] For `react-hooks/exhaustive-deps`, fix the cause (memoize or move the value). Do not disable the rule. Check that each effect still runs at the same moments.
- [ ] For `react-refresh/only-export-components`, move the constants or hooks to their own files.
- [ ] No `eslint-disable` comments.
- [ ] `npm run lint` reports nothing; tests and build pass. Commit: `chore(frontend): fix all lint errors`.
