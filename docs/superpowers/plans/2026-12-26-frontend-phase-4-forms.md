# Frontend Phase 4 Plan: Forms

**Goal:** Every form uses React Hook Form, a Zod schema and the shared fields. No handwritten `validate()` or `setErrors` remains.

## Global Constraints

- Behaviour and look stay the same except for the listed mismatches. The request payload for the same input must be identical before and after; prove it with a payload test written against the old code first, where the old code allows it.
- Each converted form consists of the component as `.tsx`, `<name>Schema.ts` (schema, form types, default values, `toFormValues(record)` and `toPayload(values, mode)`) and `<name>Schema.test.ts`. `VendorModal` is the reference.
- Schema tests cover one valid payload, each conditional rule, each limit, and clearing each optional field on edit.
- On create, omit empty optional fields. On update, send cleared fields in the form the endpoint accepts. Check the controller or validator in `pos-backend/`; if the backend cannot clear a field, fix the backend in its own commit with a test.
- Frontend limits must not be stricter than today's form or looser than the backend.
- `useFieldArray` for repeated rows, with `field.id` as the key.
- Types follow `.cursor/rules/frontend-typescript.mdc`, and domain models go in `src/types/`. Use `useNotify` and `useConfirm`.
- One form per commit: `refactor(<domain>): convert the <name> form`. Bug fixes get their own commit.
- Lint reports nothing, and tests, typecheck and build pass after every commit.

### Task 1: Accounts and suppliers

Login, Register, `MemberModal`, `StoreAssignmentModal`, `SupplierModal` (replaces `utils/supplierPayload.js`).

- [ ] Settle the member email mismatch: the form treats email as optional, but the create endpoint requires it. Match what the member model and controller need, and show the rule in the form.

### Task 2: Simple modals

Spending `CategoryModal`, `SpendingModal`, `TicketModal`, `ShiftTemplateModal`, dish `CategoryModal`, `ToppingCategoryModal`, `CreateNodeModal`, `RenameNodeModal`.

- [ ] `SpendingModal` must send cleared fields on update, and its default date must be today each time it opens for a new expense.

### Task 3: Campaign and reward programs

`CampaignForm` with `WheelSlotEditor`, and the form in `RewardPrograms`.

- [ ] Show errors for each wheel slot, which the form never displayed.
- [ ] Clearing a campaign start or end date must save. The service probably needs an explicit `$unset`.
- [ ] Test the creation of a campaign that starts and ends on the same day at the service level.

### Task 4: Promotion

`PromotionForm`.

- [ ] Fix the promotion list paging: `PromotionManager` must pass `limit`, `totalCount`, `hasPrev` and `hasNext`.

### Task 5: Storage

`ImportModal`, `ExportModal`, `StorageItemModal`, `RelatedStoreSelect`.

### Task 6: Stores, dishes and schedule

`StoreModal`, `DishModal`, `ExtraWorkModal`, `MemberAssignmentModal`, the topping form in `Toppings.jsx`, `ShiftCheckInModal`, `ShiftCheckoutModal`, and the forms in `AccountSettings`.

### Task 7: Recipes

Merge `RecipeModal` and `ToppingRecipeModal` into one `RecipeEditor`.

- [ ] Pin the payloads and cost figures of both old modals with tests first.
- [ ] Search for remaining handwritten form state: `rg "setErrors|validateForm|const validate" src` must list nothing. Convert what is left, or list it with a reason (for example the order screen, which is not a form).
