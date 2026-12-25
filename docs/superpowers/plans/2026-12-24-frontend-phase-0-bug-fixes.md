# Frontend Phase 0 Bug Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the five bugs found in the frontend review before any refactoring starts.

**Architecture:** Small, targeted fixes in existing files. Date and payload logic goes into pure functions so it can be tested. Three fixes also need a backend change.

**Tech Stack:** React 18, Vite 6, Vitest 3.2, Express, Mongoose, Zod 4, Jest 30

## Global Constraints

- Node 22 or newer (`pos-backend` requires `>=22`).
- Business timezone is `Asia/Ho_Chi_Minh`.
- Weeks are ISO 8601: Monday start, and Thursday decides the year.
- No TypeScript migration or restructuring in this phase.
- No `any` in `pos-backend/`.
- Do not add lint errors. The current baseline is 68 errors and 9 warnings.

---

### Task 1: ISO week navigation

**Files:**
- Modify: `pos-frontend/package.json`
- Modify: `pos-frontend/src/utils/promotionUtils.test.js:1`
- Modify: `pos-frontend/src/utils/dateUtils.js`
- Modify: `pos-frontend/src/components/schedule/WeekNavigator.jsx`
- Modify: `pos-frontend/src/pages/WeeklySchedule.jsx`
- Modify: `pos-frontend/src/components/schedule/MemberAssignmentModal.jsx`
- Test: `pos-frontend/src/utils/dateUtils.test.js`

**Interfaces:**
- Produces: `getWeekInfo(date): { year, week }`, where `year` is the ISO week year
- Produces: `navigateWeek(year, week, direction): { year, week }` (same signature, corrected result)

- [ ] **Step 1: Install Vitest and add the test script**

```bash
cd pos-frontend && npm install -D vitest@^3.2
```

In `package.json` scripts, add:

```json
"test": "vitest run"
```

- [ ] **Step 2: Move the existing test to Vitest**

In `src/utils/promotionUtils.test.js`, replace line 1:

```js
import { test } from "vitest";
```

- [ ] **Step 3: Write the failing test**

Create `src/utils/dateUtils.test.js`:

```js
import { describe, expect, test } from "vitest";
import { getLocalDateString, getWeekDates, getWeekInfo, navigateWeek } from "./dateUtils";

describe("getWeekInfo", () => {
  test("uses the ISO week year around New Year", () => {
    expect(getWeekInfo(new Date(2026, 11, 28, 12))).toEqual({ year: 2026, week: 53 });
    expect(getWeekInfo(new Date(2027, 0, 1, 12))).toEqual({ year: 2026, week: 53 });
    expect(getWeekInfo(new Date(2027, 0, 4, 12))).toEqual({ year: 2027, week: 1 });
    expect(getWeekInfo(new Date(2025, 11, 29, 12))).toEqual({ year: 2026, week: 1 });
  });
});

describe("navigateWeek", () => {
  test("visits week 53 in both directions", () => {
    expect(navigateWeek(2026, 52, 1)).toEqual({ year: 2026, week: 53 });
    expect(navigateWeek(2026, 53, 1)).toEqual({ year: 2027, week: 1 });
    expect(navigateWeek(2027, 1, -1)).toEqual({ year: 2026, week: 53 });
  });

  test("skips week 53 in 52-week years", () => {
    expect(navigateWeek(2025, 52, 1)).toEqual({ year: 2026, week: 1 });
    expect(navigateWeek(2026, 1, -1)).toEqual({ year: 2025, week: 52 });
  });

  test("week 53 of 2026 covers Dec 28 to Jan 3", () => {
    const dates = getWeekDates(2026, 53).map(getLocalDateString);
    expect(dates[0]).toBe("2026-12-28");
    expect(dates[6]).toBe("2027-01-03");
  });
});
```

- [ ] **Step 4: Run it and confirm it fails**

Run: `npm test`
Expected: FAIL, `getWeekInfo is not a function`. The promotion tests pass.

- [ ] **Step 5: Fix `dateUtils.js`**

Add after `getWeekNumber`:

```js
// ISO week number with its ISO week year (Jan 1 can belong to the previous year)
export const getWeekInfo = (date = new Date()) => {
    const thursday = new Date(date);
    thursday.setHours(0, 0, 0, 0);
    thursday.setDate(thursday.getDate() + 4 - (thursday.getDay() || 7));
    return { year: thursday.getFullYear(), week: getWeekNumber(date) };
};
```

Replace `getCurrentWeekInfo` and `navigateWeek`:

```js
// Get current ISO year and week
export const getCurrentWeekInfo = () => getWeekInfo(new Date());

// Navigate to next/previous week
export const navigateWeek = (year, week, direction) => {
    const monday = new Date(getWeekDates(year, week)[0]);
    monday.setDate(monday.getDate() + direction * 7);
    return getWeekInfo(monday);
};
```

- [ ] **Step 6: Run the tests**

Run: `npm test`
Expected: PASS

- [ ] **Step 7: Use it in `WeekNavigator.jsx`**

Import `navigateWeek` from `../../utils/dateUtils`, then replace `handlePrevious` and `handleNext`:

```jsx
  const handleNavigate = (direction) => {
    const target = navigateWeek(year, week, direction);
    onWeekChange(target.year, target.week);
  };

  const handlePrevious = () => handleNavigate(-1);
  const handleNext = () => handleNavigate(1);
```

- [ ] **Step 8: Save new schedules under the ISO year**

Both callers currently pair the calendar year with the ISO week, so a shift on Jan 1, 2027 is saved as 2027 week 53 and does not appear in 2026 week 53.

In `WeeklySchedule.jsx`, replace `getWeekNumber` with `getWeekInfo` in the import, and change the new-schedule branch:

```jsx
      const { year, week } = getWeekInfo(new Date(date));
      setSelectedSchedule({
        date: formatDate(date, "iso"),
        assignedMembers: [],
        year,
        weekNumber: week,
      });
```

In `MemberAssignmentModal.jsx`, make the same import change and replace the create branch:

```jsx
        const weekInfo = getWeekInfo(new Date(schedule.date));
        await createSchedule({
          date: getLocalDateString(schedule.date),
          shiftTemplateId: typeof shiftTemplate === "object" ? shiftTemplate._id : shiftTemplate,
          memberIds: selectedMembers,
          year: schedule.year || weekInfo.year,
          weekNumber: schedule.weekNumber || weekInfo.week,
          storeId: targetStore?._id,
        }).unwrap();
```

- [ ] **Step 9: Verify in the app**

Run `npm run build`, then open Schedules. From week 52 of 2026, Next must show week 53 (Dec 28 - Jan 3), then week 1 of 2027. Assign a member on Jan 1, reload, and confirm the shift is still shown.

- [ ] **Step 10: Commit**

```bash
git add pos-frontend/package.json pos-frontend/package-lock.json pos-frontend/src
git commit -m "fix(schedule): support 53-week ISO years"
```

**Existing data:** schedules already saved for days whose ISO year differs from the calendar year (for example Dec 29-31, 2025) keep the wrong `year`. Count them before deciding whether a repair script is needed.

---

### Task 2: Campaign dates cover full Vietnam days

**Files:**
- Create: `pos-backend/utils/campaignDates.ts`
- Modify: `pos-backend/services/campaignService.ts`
- Modify: `pos-frontend/src/components/campaign/CampaignForm.jsx`
- Test: `pos-backend/tests/campaignDates.test.ts`

**Interfaces:**
- Produces: `parseCampaignDate(value, boundary: "start" | "end"): Date | undefined`

Deploy the backend and frontend together. The new start dates fall on the previous UTC day, so the old form would display them one day early.

- [ ] **Step 1: Write the failing test**

Create `pos-backend/tests/campaignDates.test.ts`:

```ts
import { describe, expect, test } from "@jest/globals";
import { parseCampaignDate } from "../utils/campaignDates.js";

describe("parseCampaignDate", () => {
  test("starts at midnight in Vietnam", () => {
    expect(parseCampaignDate("2026-12-31", "start")?.toISOString()).toBe(
      "2026-12-30T17:00:00.000Z"
    );
  });

  test("ends at the last millisecond of the day in Vietnam", () => {
    expect(parseCampaignDate("2026-12-31", "end")?.toISOString()).toBe(
      "2026-12-31T16:59:59.999Z"
    );
  });

  test("keeps exact timestamps", () => {
    const timestamp = "2026-12-31T03:00:00.000Z";
    expect(parseCampaignDate(timestamp, "end")?.toISOString()).toBe(timestamp);
  });

  test("handles empty and invalid values", () => {
    expect(parseCampaignDate("", "start")).toBeUndefined();
    expect(parseCampaignDate(null, "end")).toBeUndefined();
    expect(() => parseCampaignDate("nope", "start")).toThrow("Invalid date value");
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd pos-backend && npm test -- campaignDates`
Expected: FAIL, cannot find module `../utils/campaignDates.js`

- [ ] **Step 3: Implement**

Create `pos-backend/utils/campaignDates.ts`:

```ts
import createHttpError from "http-errors";
import { getEndOfDayVietnam, getStartOfDayVietnam } from "./dateUtils.js";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Date-only input covers the full Vietnam day; exact timestamps are kept. */
export function parseCampaignDate(
  value: Date | string | null | undefined,
  boundary: "start" | "end"
): Date | undefined {
  if (value == null || value === "") return undefined;

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw createHttpError(400, "Invalid date value");
  }

  if (typeof value === "string" && DATE_ONLY_PATTERN.test(value)) {
    return boundary === "start" ? getStartOfDayVietnam(date) : getEndOfDayVietnam(date);
  }
  return date;
}
```

In `campaignService.ts`, delete `parseOptionalDate`, import `parseCampaignDate` from `../utils/campaignDates.js`, and replace the four calls:

- `parseOptionalDate(data.startDate)` becomes `parseCampaignDate(data.startDate, "start")`
- `parseOptionalDate(data.endDate)` becomes `parseCampaignDate(data.endDate, "end")`

- [ ] **Step 4: Run the tests and build**

Run: `npm test -- campaign && npm run build`
Expected: PASS, and `tsc` reports no errors

- [ ] **Step 5: Read dates in Vietnam time in `CampaignForm.jsx`**

Add the import:

```jsx
import { formatDateForInputVietnam } from "../../utils/dateUtils";
```

Replace the two date fields in the edit effect:

```jsx
        startDate: formatDateForInputVietnam(campaign.startDate),
        endDate: formatDateForInputVietnam(campaign.endDate),
```

- [ ] **Step 6: Verify in the app**

Create a campaign that starts and ends today. It must save (this returned an error before) and show the same dates when reopened.

- [ ] **Step 7: Commit**

```bash
git add pos-backend/utils/campaignDates.ts pos-backend/services/campaignService.ts pos-backend/tests/campaignDates.test.ts pos-frontend/src/components/campaign/CampaignForm.jsx
git commit -m "fix(campaign): use full Vietnam days for campaign dates"
```

**Existing data:** saved campaigns still end at 7:00 AM until someone reopens and saves them. Vouchers already issued keep their original expiry.

---

### Task 3: Default dates use Vietnam time

**Files:**
- Modify: `pos-frontend/src/components/spending/SpendingModal.jsx`
- Modify: `pos-frontend/src/components/promotion/PromotionAnalytics.jsx`
- Test: `pos-frontend/src/utils/dateUtils.test.js`

**Interfaces:**
- Consumes: `getTodayDateVietnam()`, `formatDateForInputVietnam(date)` and `getDateRangeByPeriodVietnam(period)` from `utils/dateUtils`

- [ ] **Step 1: Add a test for the early-morning case**

In `dateUtils.test.js`, change the Vitest import to `import { afterEach, describe, expect, test, vi } from "vitest";`, add `getTodayDateVietnam` to the `./dateUtils` import, and append:

```js
describe("getTodayDateVietnam", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("returns the Vietnam date before 7:00 AM", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T18:00:00.000Z")); // 01:00 on Dec 25 in Vietnam
    expect(getTodayDateVietnam()).toBe("2026-12-25");
  });
});
```

Run: `npm test`
Expected: PASS. The helper is already correct; the callers do not use it.

- [ ] **Step 2: Fix `SpendingModal.jsx`**

Add the import:

```jsx
import { formatDateForInputVietnam, getTodayDateVietnam } from "../../utils/dateUtils";
```

Replace each `new Date().toISOString().split('T')[0]` used on its own (initial data, create reset, after submit) with `getTodayDateVietnam()`. Replace the edit value with:

```jsx
        paymentDate: formatDateForInputVietnam(spending.paymentDate) || getTodayDateVietnam(),
```

- [ ] **Step 3: Fix `PromotionAnalytics.jsx`**

Add the import:

```jsx
import { getDateRangeByPeriodVietnam } from '../../utils/dateUtils';
```

Replace the `dateRange` state:

```jsx
  const [dateRange, setDateRange] = useState(() => {
    const { start, end } = getDateRangeByPeriodVietnam('last30days');
    return { startDate: start, endDate: end };
  });
```

The default range becomes 30 days including today. It was 31.

- [ ] **Step 4: Verify and commit**

Run: `rg "toISOString\(\)\.split" src`
Expected: no matches

Run: `npm test && npm run build`
Expected: PASS

```bash
git add pos-frontend/src
git commit -m "fix(dates): default form dates to Vietnam time"
```

---

### Task 4: Clearing supplier fields

**Files:**
- Create: `pos-frontend/src/utils/supplierPayload.js`
- Modify: `pos-frontend/src/components/storage/SupplierModal.jsx`
- Modify: `pos-backend/controllers/supplierController.ts:220-249`
- Test: `pos-frontend/src/utils/supplierPayload.test.js`
- Test: `pos-backend/tests/supplierUpdate.integration.test.ts`

**Interfaces:**
- Produces: `buildSupplierPayload(formData, mode)`

The backend change must ship first. When a code or tax ID is cleared, the duplicate check looks up an `undefined` value, which can match any other supplier that has none and return "already exists".

- [ ] **Step 1: Write the backend test**

Create `pos-backend/tests/supplierUpdate.integration.test.ts`:

```ts
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import mongoose from "mongoose";
import { updateSupplier } from "../controllers/supplierController.js";
import Supplier from "../models/supplierModel.js";

describe("updateSupplier", () => {
  beforeEach(async () => {
    await Supplier.deleteMany({});
  });

  test("clears optional fields when another supplier has none", async () => {
    const store = new mongoose.Types.ObjectId();
    await Supplier.create({ store, name: "No code supplier" });
    const supplier = await Supplier.create({
      store,
      name: "Matcha supplier",
      code: "MATCHA-1",
      taxId: "123",
      phone: "0912345678",
    });

    const req = {
      params: { id: String(supplier._id) },
      body: { code: "", taxId: "", phone: "" },
      store: { _id: store },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await updateSupplier(req, res, next);

    expect(next).not.toHaveBeenCalled();
    const updated = await Supplier.findById(supplier._id).lean();
    expect(updated?.code).toBeUndefined();
    expect(updated?.taxId).toBeUndefined();
    expect(updated?.phone).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run it**

Run: `cd pos-backend && npm test -- supplierUpdate`
Expected: FAIL, `next` was called with "Supplier with this code already exists"

- [ ] **Step 3: Check duplicates only for real values**

In `updateSupplier`:

```ts
            if (codeValue !== supplier.code) {
                const existingCode = codeValue && await Supplier.findOne({
                    code: codeValue,
                    _id: { $ne: id },
                    store: req.store._id
                });
```

```ts
            if (taxIdValue !== supplier.taxId) {
                const existingTaxId = taxIdValue && await Supplier.findOne({
                    taxId: taxIdValue,
                    _id: { $ne: id },
                    store: req.store._id
                });
```

Run: `npm test -- supplierUpdate && npm run build`
Expected: PASS

- [ ] **Step 4: Write the frontend test**

Create `pos-frontend/src/utils/supplierPayload.test.js`:

```js
import { expect, test } from "vitest";
import { buildSupplierPayload } from "./supplierPayload";

const formData = { name: "Matcha supplier", phone: "", email: "", isActive: false };

test("create omits empty fields", () => {
  expect(buildSupplierPayload(formData, "create")).toEqual({
    name: "Matcha supplier",
    isActive: false,
  });
});

test("edit keeps empty fields so they can be cleared", () => {
  expect(buildSupplierPayload(formData, "edit")).toEqual(formData);
});
```

Run: `cd pos-frontend && npm test`
Expected: FAIL, cannot resolve `./supplierPayload`

- [ ] **Step 5: Implement and use it**

Create `pos-frontend/src/utils/supplierPayload.js`:

```js
// Edits keep empty strings: the API reads them as "clear this field".
export const buildSupplierPayload = (formData, mode) => {
  if (mode !== "create") return { ...formData };
  return Object.fromEntries(
    Object.entries(formData).filter(([, value]) => value !== "" && value !== null)
  );
};
```

In `SupplierModal.jsx`, import it from `../../utils/supplierPayload` and replace the `submitData` copy and the `Object.keys(...).forEach` block with:

```jsx
      const submitData = buildSupplierPayload(formData, mode);
```

- [ ] **Step 6: Verify and commit**

Run: `npm test && npm run build`
Expected: PASS. In the app, clear a supplier's phone, save, reload, and confirm it is empty.

```bash
git add pos-backend/controllers/supplierController.ts pos-backend/tests/supplierUpdate.integration.test.ts pos-frontend/src
git commit -m "fix(supplier): allow clearing optional fields"
```

---

### Task 5: Public sign-up creates only `User` accounts

**Files:**
- Modify: `pos-backend/validators/userValidator.ts`
- Modify: `pos-frontend/src/components/auth/Register.jsx`
- Test: `pos-backend/tests/registerValidator.test.ts`

**Before deploying:** confirm at least one Admin account exists, and review current Admin accounts for unknown users. On a new, empty database, the first Admin must then be created directly in the database.

- [ ] **Step 1: Write the failing test**

Create `pos-backend/tests/registerValidator.test.ts`:

```ts
import { describe, expect, test } from "@jest/globals";
import { registerSchema } from "../validators/userValidator.js";

const payload = { name: "Linh", phone: "0912345678", password: "secret1" };

describe("registerSchema", () => {
  test("accepts the User role", () => {
    expect(registerSchema.safeParse({ ...payload, role: "User" }).success).toBe(true);
  });

  test.each(["Admin", "Store manager", "Waiter"])("rejects the %s role", (role) => {
    expect(registerSchema.safeParse({ ...payload, role }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd pos-backend && npm test -- registerValidator`
Expected: FAIL on the Admin case

- [ ] **Step 3: Restrict the schema**

In `registerSchema`, replace the `role` field:

```ts
  role: z.literal(userRoles.USER, { message: `Role must be ${userRoles.USER}` }),
```

Run: `npm test -- registerValidator && npm run build`
Expected: PASS

- [ ] **Step 4: Remove the role picker from `Register.jsx`**

- Import `userRoles` from `../../constants`.
- Set `role: userRoles.USER` in the initial state and in the reset after success.
- Delete `handleRoleSelection` and the "Choose your role" block.

- [ ] **Step 5: Verify and commit**

Run: `cd ../pos-frontend && npm test && npm run build`
Expected: PASS. In the app, sign up and confirm the new account has the `User` role. Admins can still set roles from Members.

```bash
git add pos-backend/validators/userValidator.ts pos-backend/tests/registerValidator.test.ts pos-frontend/src/components/auth/Register.jsx
git commit -m "fix(auth): restrict public sign-up to the User role"
```

---

## Final check

- [ ] `cd pos-backend && npm test && npm run build`
- [ ] `cd pos-frontend && npm test && npm run build`
- [ ] `cd pos-frontend && npm run lint` reports no more than 68 errors and 9 warnings
