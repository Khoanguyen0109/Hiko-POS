import { describe, expect, test } from "vitest";
import { VENDOR } from "@/constants/order";
import { DISCOUNT_TYPE, PROMOTION_SCOPE, PROMOTION_TYPE } from "@/constants/promotion";
import type { CartItem } from "@/types/order";
import type { Promotion } from "@/types/promotion";
import cartReducer, {
  addItems,
  applyCoupon,
  calculatePricing,
  getAppliedCoupon,
  getDiscount,
  getSubtotal,
  getTotalPrice,
  removeAllItems,
  removeCoupon,
  removeItem,
  setThirdPartyVendor,
  updateItemQuantity,
} from "./cartSlice";

type CartState = ReturnType<typeof cartReducer>;
type CartAction = Parameters<typeof cartReducer>[1];

const EMPTY_CART = {
  items: [],
  thirdPartyVendor: VENDOR.NONE,
  appliedCoupon: null,
  pricing: { subtotal: 0, discount: 0, total: 0 },
};

const run = (...actions: CartAction[]): CartState =>
  actions.reduce<CartState>((state, action) => cartReducer(state, action), cartReducer(undefined, { type: "init" }));

const makeItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: "tea-Medium-1",
  dishId: "tea",
  name: "Tea (Medium)",
  pricePerQuantity: 30000,
  quantity: 1,
  price: 30000,
  category: "Drinks",
  image: "tea.png",
  variant: { size: "Medium", price: 30000, cost: 8000 },
  toppings: null,
  note: null,
  ...overrides,
});

/** Two cups at 30000 each, both with one 5000 pearl topping. */
const teaWithPearls = (): CartItem =>
  makeItem({
    id: "tea-Medium-2",
    pricePerQuantity: 35000,
    quantity: 2,
    price: 70000,
    toppings: [{ toppingId: "pearl", name: "Pearl", price: 5000, quantity: 1, totalPrice: 5000 }],
  });

const makeCoupon = (overrides: Partial<Promotion>): Promotion => ({
  _id: "promo-1",
  store: "store-1",
  name: "Promo",
  type: PROMOTION_TYPE.ORDER_PERCENTAGE,
  discount: {},
  applicableItems: PROMOTION_SCOPE.ALL_ORDER,
  specificDishes: [],
  categories: [],
  freeToppings: [],
  applicableSizes: [],
  conditions: { minOrderAmount: 0, timeSlots: [], daysOfWeek: [] },
  isActive: true,
  startDate: "2026-12-01T00:00:00.000Z",
  endDate: "2026-12-31T00:00:00.000Z",
  usageCount: 0,
  priority: 0,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...overrides,
});

const happyHour = (overrides: Partial<Promotion> = {}): Promotion =>
  makeCoupon({
    type: PROMOTION_TYPE.HAPPY_HOUR,
    discountType: DISCOUNT_TYPE.PERCENTAGE,
    discount: { percentage: 10 },
    ...overrides,
  });

describe("adding items", () => {
  test("starts empty", () => {
    expect(run()).toEqual(EMPTY_CART);
  });

  test("adds a line and prices the cart", () => {
    const state = run(addItems(makeItem()));

    expect(state.items).toEqual([makeItem()]);
    expect(state.pricing).toEqual({ subtotal: 30000, discount: 0, total: 30000 });
  });

  test("keeps the same dish with the same options as two separate lines", () => {
    const state = run(addItems(makeItem({ id: "tea-Medium-1" })), addItems(makeItem({ id: "tea-Medium-9" })));

    expect(state.items.map(({ id, quantity }) => ({ id, quantity }))).toEqual([
      { id: "tea-Medium-1", quantity: 1 },
      { id: "tea-Medium-9", quantity: 1 },
    ]);
    expect(state.pricing.total).toBe(60000);
  });

  test("keeps the same dish with different size and toppings at its own price", () => {
    const large = makeItem({
      id: "tea-Large-3",
      name: "Tea (Large)",
      pricePerQuantity: 40000,
      price: 40000,
      variant: { size: "Large", price: 40000, cost: 10000 },
    });
    const state = run(addItems(makeItem()), addItems(large), addItems(teaWithPearls()));

    expect(state.items.map(({ price }) => price)).toEqual([30000, 40000, 70000]);
    expect(state.items[2].toppings).toEqual(teaWithPearls().toppings);
    expect(state.pricing.total).toBe(140000);
  });

  test("adds a topping sold on its own", () => {
    const topping: CartItem = {
      id: "topping-pearl-1",
      itemType: "topping",
      toppingId: "pearl",
      name: "Pearl",
      pricePerQuantity: 5000,
      quantity: 2,
      price: 10000,
      category: "Topping",
      image: null,
      variant: null,
      toppings: null,
      note: null,
    };

    const state = run(addItems(topping));

    expect(state.items).toEqual([topping]);
    expect(state.pricing.total).toBe(10000);
  });

  test("prices a line without a price from its unit price", () => {
    expect(run(addItems(makeItem({ price: 0, quantity: 3 }))).pricing.subtotal).toBe(90000);
  });
});

describe("changing quantity", () => {
  test("stores the given quantity and price on the matching line only", () => {
    const state = run(
      addItems(makeItem()),
      addItems(teaWithPearls()),
      updateItemQuantity({ id: "tea-Medium-2", quantity: 3, price: 105000 })
    );

    expect(state.items.map(({ quantity, price }) => ({ quantity, price }))).toEqual([
      { quantity: 1, price: 30000 },
      { quantity: 3, price: 105000 },
    ]);
    expect(state.pricing.total).toBe(135000);
  });

  test("trusts the caller's price even when it does not match the quantity", () => {
    const state = run(addItems(makeItem()), updateItemQuantity({ id: "tea-Medium-1", quantity: 2, price: 1000 }));

    expect(state.pricing.total).toBe(1000);
  });

  test("ignores an unknown id", () => {
    const state = run(addItems(makeItem()), updateItemQuantity({ id: "missing", quantity: 5, price: 1 }));

    expect(state.items).toEqual([makeItem()]);
    expect(state.pricing.total).toBe(30000);
  });

  test("changes only the first line when two lines share an id", () => {
    const state = run(
      addItems(makeItem()),
      addItems(makeItem()),
      updateItemQuantity({ id: "tea-Medium-1", quantity: 2, price: 60000 })
    );

    expect(state.items.map(({ quantity }) => quantity)).toEqual([2, 1]);
  });

  test("rescales the original price and keeps the discount in step while a happy hour runs", () => {
    const state = run(
      addItems(makeItem()),
      applyCoupon(happyHour()),
      updateItemQuantity({ id: "tea-Medium-1", quantity: 2, price: 54000 })
    );

    expect(state.items[0]).toMatchObject({
      quantity: 2,
      originalPricePerQuantity: 30000,
      originalPrice: 60000,
      pricePerQuantity: 27000,
      price: 54000,
    });
    expect(state.pricing).toEqual({ subtotal: 60000, discount: 6000, total: 54000 });
  });
});

describe("removing and clearing", () => {
  test("removes the line and reprices", () => {
    const state = run(addItems(makeItem()), addItems(teaWithPearls()), removeItem("tea-Medium-1"));

    expect(state.items.map(({ id }) => id)).toEqual(["tea-Medium-2"]);
    expect(state.pricing.total).toBe(70000);
  });

  test("ignores an unknown id", () => {
    expect(run(addItems(makeItem()), removeItem("missing")).items).toHaveLength(1);
  });

  test("removes every line that shares the id", () => {
    expect(run(addItems(makeItem()), addItems(makeItem()), removeItem("tea-Medium-1")).items).toEqual([]);
  });

  test("keeps the coupon when the last line goes", () => {
    const coupon = happyHour();
    const state = run(addItems(makeItem()), applyCoupon(coupon), removeItem("tea-Medium-1"));

    expect(state.appliedCoupon).toEqual(coupon);
    expect(state.pricing).toEqual({ subtotal: 0, discount: 0, total: 0 });
  });

  test("clearing resets the whole cart", () => {
    const state = run(
      addItems(teaWithPearls()),
      setThirdPartyVendor(VENDOR.GRAB),
      applyCoupon(happyHour()),
      removeAllItems()
    );

    expect(state).toEqual(EMPTY_CART);
  });
});

describe("coupons", () => {
  test.each([
    { name: "a percentage", type: PROMOTION_TYPE.ORDER_PERCENTAGE, discount: { percentage: 10 }, expected: 7000 },
    { name: "a fixed amount", type: PROMOTION_TYPE.ORDER_FIXED, discount: { fixedAmount: 20000 }, expected: 20000 },
    { name: "at most the subtotal", type: PROMOTION_TYPE.ORDER_FIXED, discount: { fixedAmount: 90000 }, expected: 70000 },
  ])("takes $name off the order and leaves line prices alone", ({ type, discount, expected }) => {
    const state = run(addItems(teaWithPearls()), applyCoupon(makeCoupon({ type, discount })));

    expect(state.items).toEqual([teaWithPearls()]);
    expect(state.pricing).toEqual({ subtotal: 70000, discount: expected, total: 70000 - expected });
  });

  test("does not check the coupon's minimum order", () => {
    const coupon = makeCoupon({
      discount: { percentage: 10 },
      conditions: { minOrderAmount: 500000, timeSlots: [], daysOfWeek: [] },
    });

    expect(run(addItems(makeItem()), applyCoupon(coupon)).pricing.discount).toBe(3000);
  });

  test.each([
    { name: "percentage", discountType: DISCOUNT_TYPE.PERCENTAGE, discount: { percentage: 10 }, expected: 6000 },
    { name: "fixed amount per cup", discountType: DISCOUNT_TYPE.FIXED_AMOUNT, discount: { fixedAmount: 4000 }, expected: 8000 },
    { name: "uniform price per cup", discountType: DISCOUNT_TYPE.UNIFORM_PRICE, discount: { uniformPrice: 20000 }, expected: 20000 },
  ])("happy hour $name discounts the dish but not its toppings", ({ discountType, discount, expected }) => {
    const state = run(addItems(teaWithPearls()), applyCoupon(happyHour({ discountType, discount })));

    expect(state.items[0]).toMatchObject({
      originalPrice: 70000,
      originalPricePerQuantity: 35000,
      price: 70000 - expected,
      pricePerQuantity: (70000 - expected) / 2,
    });
    expect(state.pricing).toEqual({ subtotal: 70000, discount: expected, total: 70000 - expected });
  });

  test("happy hour discounts a line added after it", () => {
    const state = run(applyCoupon(happyHour()), addItems(makeItem()));

    expect(state.items[0]).toMatchObject({ originalPrice: 30000, price: 27000, pricePerQuantity: 27000 });
    expect(state.pricing.total).toBe(27000);
  });

  test("happy hour writes the discounted price onto the object passed to addItems", () => {
    const item = makeItem();

    run(applyCoupon(happyHour()), addItems(item));

    expect(item).toMatchObject({ originalPrice: 30000, originalPricePerQuantity: 30000, price: 27000 });
  });

  test("happy hour skips dishes and sizes it does not cover", () => {
    const coupon = happyHour({
      applicableItems: PROMOTION_SCOPE.SPECIFIC_DISHES,
      specificDishes: [{ _id: "tea", name: "Tea", price: 30000 }],
      applicableSizes: ["Large"],
    });
    const state = run(
      addItems(makeItem()),
      addItems(makeItem({ id: "coffee", dishId: "coffee", variant: { size: "Large", price: 30000 } })),
      addItems(makeItem({ id: "large", variant: { size: "Large", price: 30000 } })),
      applyCoupon(coupon)
    );

    expect(state.items.map(({ price }) => price)).toEqual([30000, 30000, 27000]);
    expect(state.pricing.discount).toBe(3000);
  });

  test.each([
    { type: PROMOTION_TYPE.ITEM_PERCENTAGE, discount: { percentage: 50 }, expected: 30000 },
    { type: PROMOTION_TYPE.ITEM_FIXED, discount: { fixedAmount: 10000 }, expected: 20000 },
  ])("$type lowers the line price", ({ type, discount, expected }) => {
    const state = run(addItems(teaWithPearls()), applyCoupon(makeCoupon({ type, discount })));

    expect(state.items[0].price).toBe(70000 - expected);
    expect(state.pricing).toEqual({ subtotal: 70000, discount: expected, total: 70000 - expected });
  });

  test("free topping waives the topping on every cup and leaves the line price alone", () => {
    const coupon = makeCoupon({
      type: PROMOTION_TYPE.FREE_TOPPING,
      freeToppings: [{ _id: "pearl", name: "Pearl", price: 5000, category: "Pearls" }],
    });
    const state = run(addItems(teaWithPearls()), applyCoupon(coupon));

    expect(state.items[0].price).toBe(70000);
    expect(state.pricing).toEqual({ subtotal: 70000, discount: 10000, total: 60000 });
  });

  test("replacing a happy hour starts again from the original prices", () => {
    const state = run(
      addItems(makeItem()),
      applyCoupon(happyHour()),
      applyCoupon(makeCoupon({ type: PROMOTION_TYPE.ITEM_FIXED, discount: { fixedAmount: 5000 } }))
    );

    expect(state.items[0].price).toBe(25000);
    expect(state.pricing).toEqual({ subtotal: 30000, discount: 5000, total: 25000 });
  });

  test("removing the coupon restores prices, including after a quantity change", () => {
    const state = run(
      addItems(makeItem()),
      applyCoupon(happyHour()),
      updateItemQuantity({ id: "tea-Medium-1", quantity: 2, price: 54000 }),
      removeCoupon()
    );

    expect(state.appliedCoupon).toBeNull();
    expect(state.items[0]).toMatchObject({ pricePerQuantity: 30000, price: 60000 });
    expect(state.pricing).toEqual({ subtotal: 60000, discount: 0, total: 60000 });
  });

  test("repricing again changes nothing", () => {
    const state = run(addItems(teaWithPearls()), applyCoupon(happyHour()));

    expect(cartReducer(state, calculatePricing())).toEqual(state);
  });
});

describe("selectors", () => {
  test("read the calculated pricing", () => {
    const coupon = happyHour();
    const cart = run(addItems(makeItem()), applyCoupon(coupon));

    expect(getSubtotal({ cart })).toBe(30000);
    expect(getDiscount({ cart })).toBe(3000);
    expect(getTotalPrice({ cart })).toBe(27000);
    expect(getAppliedCoupon({ cart })).toEqual(coupon);
  });

  test("fall back to unit prices when nothing has been calculated", () => {
    const cart: CartState = { ...run(), items: [makeItem({ quantity: 2, price: 1 })] };

    expect(getTotalPrice({ cart })).toBe(60000);
    expect(getSubtotal({ cart })).toBe(60000);
  });

  test("keep a total of zero when a coupon covers the whole order", () => {
    const coupon = makeCoupon({ type: PROMOTION_TYPE.ORDER_FIXED, discount: { fixedAmount: 90000 } });

    expect(getTotalPrice({ cart: run(addItems(makeItem()), applyCoupon(coupon)) })).toBe(0);
  });
});
