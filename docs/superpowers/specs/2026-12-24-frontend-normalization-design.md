# Frontend Normalization Design

**Status:** Draft, awaiting review
**Scope:** `pos-frontend/`, plus the backend changes that the Phase 0 bug fixes need
**Decision made:** incremental TypeScript. New shared code and every file we refactor becomes TS/TSX. Everything else stays JS until it is touched.

## Goals

1. One validation approach for all forms.
2. One source for each enum, with its labels and select options.
3. One set of form, modal, confirm and notification components.
4. Domain code grouped by feature, with routes loaded on demand.
5. No visual redesign and no API contract changes beyond the listed bug fixes.

## Baseline (measured 2026-12-24)

| Metric | Value |
|---|---|
| JS/JSX files / lines | 249 / ~52,000 |
| Raw inputs outside `components/ui` | 247 |
| Uses of shared `Form*` components | 24 |
| Hardcoded palette hex values | 3,956 |
| Direct `enqueueSnackbar` calls / `window.confirm` calls | 256 / 19 |
| `https/` exports / used outside `https/` | 208 / 10 |
| ESLint | 68 errors, 9 warnings |
| Main JS bundle | 2,416 kB (678 kB gzip) |
| Test files | 1 |

## Packages

| Package | Version | Phase | Purpose |
|---|---|---|---|
| `vitest` | `^3.2` | 0 | Tests. v5 needs Vite 6.4+; the installed Vite is 6.0.7 |
| `typescript` | `^5.9` | 2 | Types. `typescript-eslint` 8 does not support 6.1+ |
| `typescript-eslint` | `^8` | 2 | Linting TS files |
| `zod` | `^4.3` | 2 | Schemas; same major version as the backend |
| `clsx` | `^2.1` | 3 | Conditional classes |
| `tailwind-merge` | `^2.6` | 3 | Class overrides. v3 targets Tailwind 4; the app uses 3 |
| `react-hook-form` | `^7` | 3 | Form state |
| `@hookform/resolvers` | Latest that supports Zod 4 and RHF 7 | 3 | Zod adapter |
| `date-fns`, `date-fns-tz` | `^4.1`, `^3.2` | 2 | Replace handwritten date helpers; same as the backend |

Not adopted: Formik and Yup (overlap with RHF and Zod), React Query (RTK Query is in place), a full UI kit (forces a redesign).

## Target structure

```text
src/
  app/            router, providers, store
  constants/      roles, order, promotion, storage, campaign, routes (TS)
  shared/
    ui/           Button, Modal, Field components, ConfirmProvider
    hooks/        useAuthRole, useNotify, useConfirm
    lib/          cn, date, money, apiError
  features/
    <domain>/     components, schemas, hooks, api
  pages/          thin route components
```

Files move only in Phase 5. Phases 2-4 create new shared code in its final location, so nothing moves twice.

## Conventions

### Enums

Use `as const` objects, not TypeScript `enum`. Values must match the backend models.

```ts
export const USER_ROLE = {
  ADMIN: "Admin",
  STORE_MANAGER: "Store manager",
  USER: "User",
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  [USER_ROLE.ADMIN]: "Admin",
  [USER_ROLE.STORE_MANAGER]: "Store manager",
  [USER_ROLE.USER]: "User",
};
```

`toOptions(labels)` converts a label map to `{ value, label }[]` for selects. Store roles (`Owner`, `Manager`, `Staff`) are a separate enum from user roles.

### Form schemas

Each form has one schema file. Form types come from the schema with `z.input` and `z.output`.

```ts
export const campaignSlotSchema = z
  .object({
    label: z.string().trim().min(1, "Label is required"),
    rewardType: z.enum(CAMPAIGN_REWARD_TYPE),
    discountPercent: z.string(),
    freeDish: z.string(),
    weight: z.coerce.number().min(1, "Weight must be at least 1"),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Valid hex color required"),
  })
  .superRefine((slot, ctx) => {
    if (slot.rewardType === CAMPAIGN_REWARD_TYPE.PERCENTAGE) {
      const percent = Number(slot.discountPercent);
      if (slot.discountPercent === "" || percent < 0 || percent > 100) {
        ctx.addIssue({
          code: "custom",
          path: ["discountPercent"],
          message: "Enter a discount from 0 to 100",
        });
      }
    }
    if (slot.rewardType === CAMPAIGN_REWARD_TYPE.FREE_PRODUCT && !slot.freeDish) {
      ctx.addIssue({ code: "custom", path: ["freeDish"], message: "Free dish is required" });
    }
  });
```

Dynamic rows use `useFieldArray` with `field.id` as the React key. `WheelSlotEditor` currently uses the array index and never displays its per-slot errors; the new version fixes both.

### Form components

- `TextField`, `NumberField`, `SelectField`, `TextareaField`, `DateField`, `CheckboxField` take `name`, `label` and native input props.
- They read `control` from `FormProvider`, link the label to the input, and show the field error.
- `FormSheet` wraps `BottomSheet` with the form, the Cancel/Save footer and the loading state.

### Updates and empty fields

On create, omit empty optional fields. On update, send cleared fields as an empty string or `null`, whichever the endpoint accepts. Do not strip empty values from updates.

### Feedback

- `useNotify()` returns `success`, `error`, `info` and `warning`. `error` accepts an RTK Query error and extracts the message.
- `useConfirm()` returns a promise, so `if (!window.confirm(...)) return;` becomes `if (!(await confirm({ ... }))) return;`.

## Phases

Each phase is shippable alone and must leave lint, tests and the build passing. Until Phase 1 is done, the lint requirement is "no new errors".

### Phase 0: Bug fixes

Detailed in `docs/superpowers/plans/2026-12-24-frontend-phase-0-bug-fixes.md`.

### Phase 1: Cleanup

- Remove demo data and its images from `constants/index.js`.
- Remove unused `https/` exports. Keep the 10 in use until their callers move to RTK Query.
- Delete unreachable files: `dashboard/Modal`, `dashboard/RecentOrders`, `home/Greetings`, `home/PopularDishes`, `menu/CategoryCard`, `menu/ToppingSelectionModal`, `storage/StoreApplicabilitySelect`, `spending/index.js`, `https/docsApi.js`, `https/shiftCheckoutApi.js`.
- Fix all remaining ESLint errors and warnings.
- Keep `package-lock.json` and delete `yarn.lock`, after checking which one Vercel installs from.

**Done when:** `npm run lint` reports nothing.

### Phase 2: TypeScript, constants and dates

- Add `tsconfig.json` with `strict`, `allowJs: true`, `checkJs: false` and `noEmit`; add a `typecheck` script and TS linting.
- Create the constants modules and replace duplicated literals: dish sizes, storage units, import sources, export reasons, promotion types, order status, payment methods, vendors, reward types.
- Reward types stay separate: campaigns use `free_product`; reward programs use `free_dish`.
- Add `useAuthRole()` returning `{ role, isAdmin, canManageStore }`.
- Merge `utils/index.js` and `utils/dateUtils.js` date helpers into `shared/lib/date.ts`. Today both export a different `formatDate`.

**Done when:** no enum literal or label map is defined in two places.

### Phase 3: Shared UI

- Map the color tokens into Tailwind (`surface`, `surface-raised`, `line`, `content`, `content-muted`) with the same hex values, then replace hardcoded colors file by file.
- Build the field components, `FormSheet`, `useNotify` and `useConfirm`.

**Done when:** all shared components are in use on at least one screen and there are no `window.confirm` calls.

### Phase 4: Forms

Order, simplest first:

1. Login, Register, Member, Supplier
2. Vendor, Spending category, Spending, Ticket, Shift template
3. Campaign with `WheelSlotEditor`
4. Promotion
5. Import, Export, Storage item
6. Store, Dish, Extra work, Topping
7. Recipe and Topping recipe, merged into one `RecipeEditor`

Known mismatches to settle during this phase:

- Member email is optional in the form but required by the create endpoint.
- Clearing a campaign date is not sent to the API.
- `SpendingModal` drops cleared fields on update, like the supplier bug.

**Done when:** no form uses handwritten `validate()` or `setErrors`.

### Phase 5: Structure

- Move code into `features/<domain>`.
- Lazy-load every route except Auth and Home.
- Split `OrderDetail`, `Metrics`, `AccountSettings` and `SpendingManager` into a data hook plus section components.

**Done when:** no page exceeds about 400 lines and chart code is not in the initial bundle.

## Testing

- Unit tests for schemas, constants helpers, dates and payload builders.
- Every converted form gets a schema test for one valid payload and each conditional rule.
- Manual check after each phase: login, create order, checkout, schedule edit, storage import.

## Risks

| Risk | Mitigation |
|---|---|
| Behavior changes hidden in form rewrites | Convert one form per commit; compare the request payload before and after |
| Styling drift | Tokens keep the exact current hex values |
| Large file moves conflicting with feature work | Phase 5 last, one domain per PR |
