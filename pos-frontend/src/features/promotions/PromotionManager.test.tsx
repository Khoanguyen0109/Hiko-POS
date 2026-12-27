// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { makePartial } from "@/shared/ui/form/partialInput.testUtils";
import PromotionManager from "./PromotionManager";

const { addPromotion, updatePromotion, enqueueSnackbar, promotion, list } = vi.hoisted(() => {
  const saved = {
    _id: "promotion-1",
    name: "Weekend",
    description: "Every weekend",
    code: "WEEKEND20",
    type: "order_percentage",
    discount: { percentage: 20 } as Record<string, number>,
    discountType: "percentage",
    applicableItems: "all_order",
    specificDishes: [] as { _id: string; name: string }[],
    categories: [] as { _id: string; name: string }[],
    freeToppings: [] as { _id: string; name: string }[],
    applicableSizes: [] as string[],
    conditions: {
      minOrderAmount: 50000,
      maxOrderAmount: 900000,
      timeSlots: [{ _id: "slot-1", start: "08:00", end: "10:30" }],
      daysOfWeek: ["saturday", "sunday"],
      usageLimit: 100,
      perCustomerLimit: 2,
    },
    isActive: true,
    // 07:00 in Vietnam, as the backend stores a day; the end is the last moment of a day there.
    startDate: "2027-01-01T00:00:00.000Z",
    endDate: "2027-01-31T16:59:59.999Z",
    usageCount: 0,
    priority: 3,
  };
  return {
    addPromotion: vi.fn(),
    updatePromotion: vi.fn(),
    enqueueSnackbar: vi.fn(),
    promotion: saved,
    list: { data: [saved] },
  };
});

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/shared/hooks/useConfirm", () => ({ useConfirm: () => vi.fn() }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetPromotionsQuery: () => ({ data: list, isLoading: false }),
  useAddPromotionMutation: () => [addPromotion],
  useUpdatePromotionMutation: () => [updatePromotion],
  useDeletePromotionMutation: () => [vi.fn()],
  useTogglePromotionStatusMutation: () => [vi.fn()],
  useGetPromotionAnalyticsQuery: () => ({}),
  useGetDishesQuery: () => ({
    data: [
      { _id: "dish-1", name: "Latte", price: 45000 },
      { _id: "dish-2", name: "Tea" },
    ],
  }),
  useGetCategoriesQuery: () => ({ data: [{ _id: "category-1", name: "Matcha" }] }),
  useGetToppingsQuery: () => ({
    data: [{ _id: "topping-1", name: "Pearls", category: "Extras", price: 5000 }],
  }),
}));

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const control = (label: string): Control => {
  const element = [...screen.getByRole("dialog").querySelectorAll("label")].find(
    ({ textContent }) => textContent?.replace(/\s*\*$/, "") === label
  );
  const input = element?.parentElement?.querySelector<Control>("input, select, textarea");
  if (!input) throw new Error(`No input for ${label}`);
  return input;
};

const type = (label: string, value: string): void => {
  fireEvent.change(control(label), { target: { value } });
};

const check = (name: string | RegExp): void => {
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("checkbox", { name }));
};

const timeInputs = (): HTMLInputElement[] => [
  ...screen.getByRole("dialog").querySelectorAll<HTMLInputElement>('input[type="time"]'),
];

const typeTime = (index: number, value: string): void => {
  fireEvent.change(timeInputs()[index], { target: { value } });
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^(Create|Update) Promotion$/ }));
  });
};

const openCreate = (): void => {
  render(<PromotionManager />);
  fireEvent.click(screen.getByRole("button", { name: "New Promotion" }));
};

const openEdit = (changes: Partial<typeof promotion> = {}): void => {
  list.data = [{ ...promotion, ...changes }];
  render(<PromotionManager />);
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
};

/** Fills what every new promotion needs besides its discount. */
const openFilledCreate = (): void => {
  openCreate();
  type("Promotion Name", "Tet");
  type("Start Date", "2027-02-01");
  type("End Date", "2027-02-10");
};

const createdBase = {
  name: "Tet",
  discountType: "percentage",
  applicableItems: "all_order",
  conditions: { timeSlots: [], daysOfWeek: [] },
  isActive: true,
  startDate: "2027-02-01",
  endDate: "2027-02-10",
  priority: 0,
};

const savedPromotion = {
  promotionId: "promotion-1",
  name: "Weekend",
  description: "Every weekend",
  code: "WEEKEND20",
  type: "order_percentage",
  discount: { percentage: 20 },
  discountType: "percentage",
  applicableItems: "all_order",
  conditions: {
    minOrderAmount: 50000,
    maxOrderAmount: 900000,
    timeSlots: [{ start: "08:00", end: "10:30" }],
    daysOfWeek: ["saturday", "sunday"],
    usageLimit: 100,
    perCustomerLimit: 2,
  },
  isActive: true,
  startDate: "2027-01-01",
  endDate: "2027-01-31",
  priority: 3,
};

/** The sent update without the null and [] that clear a field: the first form left those out. */
const sentUpdate = (): unknown => {
  expect(updatePromotion).toHaveBeenCalledOnce();
  const { specificDishes, categories, ...payload } = updatePromotion.mock.calls[0][0] as Record<string, unknown>;
  const lists = Object.entries({ specificDishes, categories }).filter(([, ids]) => (ids as string[] | undefined)?.length);
  return JSON.parse(
    JSON.stringify({ ...payload, ...Object.fromEntries(lists) }, (_key, value: unknown) => value ?? undefined)
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  list.data = [promotion];
  addPromotion.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updatePromotion.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test.each([
  ["order_percentage", "Discount Value", "10", { percentage: 10 }],
  ["order_fixed", "Discount Value", "5000.5", { fixedAmount: 5000.5 }],
  ["item_percentage", "Discount Value", "100", { percentage: 100 }],
  ["item_fixed", "Discount Value", "0.01", { fixedAmount: 0.01 }],
])("creates a promotion of type %s", async (promotionType, label, value, discount) => {
  openFilledCreate();
  type("Promotion Type", promotionType);
  type(label, value);
  await save();
  expect(addPromotion).toHaveBeenCalledExactlyOnceWith({ ...createdBase, type: promotionType, discount });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Promotion created successfully!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test.each([
  ["percentage", "Discount Value", "25", { percentage: 25 }],
  ["fixed_amount", "Discount Value", "10000", { fixedAmount: 10000 }],
  ["uniform_price", "Uniform Price", "35000", { uniformPrice: 35000 }],
])("creates a happy hour with discount type %s", async (discountType, label, value, discount) => {
  openFilledCreate();
  type("Promotion Type", "happy_hour");
  type("Discount Type", discountType);
  type(label, value);
  await save();
  expect(addPromotion).toHaveBeenCalledExactlyOnceWith({
    ...createdBase,
    type: "happy_hour",
    discountType,
    discount,
    applicableSizes: [],
  });
});

test("creates a free topping, without a discount", async () => {
  openFilledCreate();
  type("Promotion Type", "free_topping");
  check("Pearls (Extras) - 5000₫");
  check("Large");
  await save();
  expect(addPromotion).toHaveBeenCalledExactlyOnceWith({
    ...createdBase,
    discountType: undefined,
    type: "free_topping",
    freeToppings: ["topping-1"],
    applicableSizes: ["Large"],
  });
});

test("creates a promotion with every field", async () => {
  openFilledCreate();
  type("Promotion Code", " tet27 ");
  type("Description", " New year ");
  type("Promotion Type", "happy_hour");
  type("Discount Value", "15");
  check("Medium");
  type("Apply To", "specific_dishes");
  check("Latte - 45000₫");
  check("Tea - No price");
  type("Minimum Order Amount (₫)", "10000.5");
  type("Maximum Order Amount (₫)", "500000");
  type("Usage Limit", "50");
  type("Per Customer Limit", "1");
  check("Tue");
  check("Mon");
  fireEvent.click(screen.getByRole("button", { name: "+ Add Time Slot" }));
  typeTime(0, "15:00");
  typeTime(1, "17:00");
  check("Active");
  type("Priority (higher = applied first)", "-2");
  await save();
  expect(addPromotion).toHaveBeenCalledExactlyOnceWith({
    ...createdBase,
    code: "TET27",
    description: "New year",
    type: "happy_hour",
    discount: { percentage: 15 },
    applicableSizes: ["Medium"],
    applicableItems: "specific_dishes",
    specificDishes: ["dish-1", "dish-2"],
    conditions: {
      minOrderAmount: 10000.5,
      maxOrderAmount: 500000,
      usageLimit: 50,
      perCustomerLimit: 1,
      daysOfWeek: ["tuesday", "monday"],
      timeSlots: [{ start: "15:00", end: "17:00" }],
    },
    isActive: false,
    priority: -2,
  });
});

test.each([
  ["order_percentage", {}, {}],
  ["order_fixed", { discount: { fixedAmount: 5000 } }, { discount: { fixedAmount: 5000 } }],
  [
    "item_percentage",
    { applicableItems: "categories", categories: [{ _id: "category-1", name: "Matcha" }] },
    { applicableItems: "categories", categories: ["category-1"] },
  ],
  [
    "item_fixed",
    {
      discount: { fixedAmount: 5000 },
      applicableItems: "specific_dishes",
      specificDishes: [{ _id: "dish-2", name: "Tea" }],
    },
    { discount: { fixedAmount: 5000 }, applicableItems: "specific_dishes", specificDishes: ["dish-2"] },
  ],
  [
    "happy_hour",
    { discountType: "uniform_price", discount: { uniformPrice: 35000 }, applicableSizes: ["Large"] },
    { discountType: "uniform_price", discount: { uniformPrice: 35000 }, applicableSizes: ["Large"] },
  ],
  [
    "free_topping",
    { freeToppings: [{ _id: "topping-1", name: "Pearls" }] },
    { discountType: undefined, freeToppings: ["topping-1"], applicableSizes: [] },
  ],
])("saves an unchanged promotion of type %s with the same values and days", async (promotionType, record, sent) => {
  openEdit({ type: promotionType, ...record });
  await save();
  expect(sentUpdate()).toEqual({ ...savedPromotion, type: promotionType, ...sent });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Promotion updated successfully!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("remembers and sends the values of the types and scopes chosen before", async () => {
  openFilledCreate();
  type("Discount Value", "10");
  type("Apply To", "categories");
  check("Matcha");
  type("Promotion Type", "free_topping");
  check("Pearls (Extras) - 5000₫");
  check("Large");
  type("Promotion Type", "order_fixed");
  type("Discount Value", "5000");
  type("Apply To", "all_order");

  type("Promotion Type", "order_percentage");
  expect(control("Discount Value").value).toBe("10");
  type("Promotion Type", "free_topping");
  expect(within(screen.getByRole("dialog")).getByRole<HTMLInputElement>("checkbox", { name: "Large" }).checked).toBe(true);
  type("Promotion Type", "order_fixed");
  expect(control("Discount Value").value).toBe("5000");
  await save();
  expect(addPromotion).toHaveBeenCalledExactlyOnceWith({
    ...createdBase,
    type: "order_fixed",
    discount: { percentage: 10, fixedAmount: 5000 },
    categories: ["category-1"],
  });
});

test.each([
  ["order_percentage", "Promotion Name", " "],
  ["order_percentage", "Start Date", ""],
  ["order_percentage", "End Date", ""],
  ["order_percentage", "End Date", "2026-12-31"],
  ["order_percentage", "Discount Value", ""],
  ["order_percentage", "Discount Value", "0"],
  ["order_percentage", "Discount Value", "0.5"],
  ["order_percentage", "Discount Value", "12.5"],
  ["order_percentage", "Discount Value", "101"],
  ["item_percentage", "Discount Value", "-1"],
  ["order_fixed", "Discount Value", "0"],
  ["order_fixed", "Discount Value", "-1"],
  ["item_fixed", "Discount Value", "10.005"],
  ["happy_hour", "Discount Value", "101"],
  ["order_percentage", "Minimum Order Amount (₫)", "-1"],
  ["order_percentage", "Maximum Order Amount (₫)", "0.001"],
  ["order_percentage", "Usage Limit", "-1"],
  ["order_percentage", "Per Customer Limit", "-1"],
])("%s refuses %s %j", async (promotionType, label, value) => {
  openEdit({ type: promotionType, discount: { percentage: 20, fixedAmount: 5000 } });
  type(label, value);
  await save();
  expect(updatePromotion).not.toHaveBeenCalled();
});

test.each([
  ["specific_dishes", "At least one dish must be selected"],
  ["categories", "At least one category must be selected"],
])("refuses the scope %s without a choice", async (scope, message) => {
  openEdit();
  type("Apply To", scope);
  await save();
  expect(updatePromotion).not.toHaveBeenCalled();
  expect(screen.getByText(message)).toBeTruthy();
  expect(screen.getByText("Please fix the highlighted fields before saving")).toBeTruthy();
});

test("refuses a free topping without toppings", async () => {
  openEdit({ type: "free_topping" });
  await save();
  expect(updatePromotion).not.toHaveBeenCalled();
  expect(screen.getByText("At least one topping must be selected")).toBeTruthy();
});

test("refuses a time slot that ends before or when it starts, and leaves out one without both times", async () => {
  openEdit();
  typeTime(1, "08:00");
  await save();
  expect(updatePromotion).not.toHaveBeenCalled();
  expect(screen.getByText("End time must be after start time")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "+ Add Time Slot" }));
  typeTime(1, "09:00");
  typeTime(2, "12:00");
  await save();
  expect(sentUpdate()).toEqual({
    ...savedPromotion,
    conditions: { ...savedPromotion.conditions, timeSlots: [{ start: "08:00", end: "09:00" }] },
  });
});

test("removing a time slot keeps the others", async () => {
  openEdit();
  fireEvent.click(screen.getByRole("button", { name: "+ Add Time Slot" }));
  typeTime(2, "14:00");
  typeTime(3, "16:00");
  fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
  expect(timeInputs().map(({ value }) => value)).toEqual(["14:00", "16:00"]);
  await save();
  expect(sentUpdate()).toEqual({
    ...savedPromotion,
    conditions: { ...savedPromotion.conditions, timeSlots: [{ start: "14:00", end: "16:00" }] },
  });
});

test("an empty priority is saved as 0", async () => {
  openEdit();
  type("Priority (higher = applied first)", "");
  await save();
  expect(sentUpdate()).toEqual({ ...savedPromotion, priority: 0 });
});

test("an existing promotion can start and end on the same day", async () => {
  openEdit();
  type("End Date", "2027-01-01");
  await save();
  expect(sentUpdate()).toEqual({ ...savedPromotion, endDate: "2027-01-01" });
});

test("keeps the form open when saving fails", async () => {
  updatePromotion.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Promotion code already exists" } }) });
  openEdit();
  type("Promotion Name", "Typed");
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Promotion code already exists", { variant: "error" });
  expect(control("Promotion Name").value).toBe("Typed");
});

test("shows the errors of another type once it is chosen after a failed save, and hides the old ones", async () => {
  openFilledCreate();
  await save();
  expect(screen.getByText("Valid percentage (1-100) is required")).toBeTruthy();
  await act(async () => type("Promotion Type", "free_topping"));
  expect(screen.queryByText("Valid percentage (1-100) is required")).toBeNull();
  expect(screen.getByText("At least one topping must be selected")).toBeTruthy();
  await act(async () => check("Pearls (Extras) - 5000₫"));
  expect(screen.queryByRole("alert")).toBeNull();
  await save();
  expect(addPromotion).toHaveBeenCalledOnce();
});

test("refuses a new promotion of a single day, which the backend does not accept", async () => {
  openFilledCreate();
  type("Discount Value", "10");
  type("End Date", "2027-02-01");
  await save();
  expect(addPromotion).not.toHaveBeenCalled();
  expect(screen.getByText("End date must be after start date")).toBeTruthy();
  await act(async () => type("Start Date", "2027-01-31"));
  expect(screen.queryByText("End date must be after start date")).toBeNull();
});

test("clears the optional fields of a promotion", async () => {
  openEdit();
  for (const label of [
    "Promotion Code",
    "Description",
    "Minimum Order Amount (₫)",
    "Maximum Order Amount (₫)",
    "Usage Limit",
    "Per Customer Limit",
  ]) {
    type(label, "");
  }
  check("Sat");
  check("Sun");
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await save();
  expect(updatePromotion).toHaveBeenCalledExactlyOnceWith({
    ...savedPromotion,
    code: "",
    description: "",
    discount: { percentage: 20, fixedAmount: null, uniformPrice: null },
    specificDishes: [],
    categories: [],
    conditions: {
      minOrderAmount: 0,
      maxOrderAmount: null,
      usageLimit: null,
      perCustomerLimit: null,
      daysOfWeek: [],
      timeSlots: [],
    },
  });
});

test("refuses partly erased dates and times instead of dropping them", async () => {
  openEdit();
  makePartial(control("End Date") as HTMLInputElement);
  makePartial(timeInputs()[1]);
  await save();
  expect(updatePromotion).not.toHaveBeenCalled();
  expect(screen.getByText("Enter a valid date")).toBeTruthy();
  expect(screen.getByText("Enter a valid time")).toBeTruthy();
});

test("removing a wrong time slot removes its error and keeps the focus in the list", async () => {
  openEdit();
  fireEvent.click(screen.getByRole("button", { name: "+ Add Time Slot" }));
  typeTime(1, "07:00");
  await save();
  expect(screen.getByText("End time must be after start time")).toBeTruthy();
  const remove = async (): Promise<void> => {
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    });
  };
  await remove();
  expect(screen.queryByText("End time must be after start time")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove" }));
  await remove();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "+ Add Time Slot" }));
});

test("a late save does not close another promotion", async () => {
  let finish = (): void => undefined;
  updatePromotion.mockReturnValue({ unwrap: () => new Promise<void>((resolve) => (finish = resolve)) });
  openEdit();
  await save();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByRole("button", { name: "New Promotion" }));
  type("Promotion Name", "Tet");
  await act(async () => finish());
  expect(control("Promotion Name").value).toBe("Tet");
});

test("shows why saving failed above the fields", async () => {
  updatePromotion.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Promotion code already exists" } }) });
  openEdit();
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Promotion code already exists");
});
