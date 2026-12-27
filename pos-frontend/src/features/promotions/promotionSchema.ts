import { z } from "zod";
import { DISH_SIZE } from "@/constants/order";
import { DISCOUNT_TYPE, PROMOTION_SCOPE, PROMOTION_TYPE, WEEKDAY } from "@/constants/promotion";
import type { DiscountType, PromotionType } from "@/constants/promotion";
import { toCalendarDay } from "@/shared/lib/date";
import {
  checkField,
  hasMoreThanTwoDecimals,
  omitEmpty,
  optionalNumber,
  optionalTime,
  requiredDate,
  requiredNumber,
  requiredText,
} from "@/shared/ui/form";
import type { Promotion } from "@/types/promotion";

type Mode = "create" | "edit";

const { ORDER_FIXED, ITEM_FIXED, HAPPY_HOUR, FREE_TOPPING } = PROMOTION_TYPE;

const PERCENTAGE_ERROR = "Valid percentage (1-100) is required";

const requiredMoney = (label: string, message: string): z.ZodType<number, string> =>
  requiredNumber(message).pipe(
    z
      .number()
      .gt(0, message)
      .refine((value) => !hasMoreThanTwoDecimals(value), `${label} can have at most 2 decimals`)
  );

const optionalMoney = (label: string): z.ZodType<number | null, string> =>
  optionalNumber().pipe(
    z
      .number()
      .min(0, `${label} cannot be negative`)
      .refine((value) => !hasMoreThanTwoDecimals(value), `${label} can have at most 2 decimals`)
      .nullable()
  );

const optionalLimit = (label: string): z.ZodType<number | null, string> =>
  optionalNumber().pipe(
    z.number().min(1, `${label} must be at least 1`).refine(Number.isInteger, `${label} must be a whole number`).nullable()
  );

/** The three ways to lower a price. Only the one that the type uses is shown and checked. */
const DISCOUNT_SCHEMAS = {
  percentage: requiredNumber(PERCENTAGE_ERROR).pipe(
    z
      .number()
      .min(1, PERCENTAGE_ERROR)
      .max(100, PERCENTAGE_ERROR)
      .refine(Number.isInteger, "Percentage must be a whole number")
  ),
  fixedAmount: requiredMoney("Fixed amount", "Valid fixed amount is required"),
  uniformPrice: requiredMoney("Uniform price", "Valid uniform price is required"),
};

export type DiscountField = keyof typeof DISCOUNT_SCHEMAS;

/** The discount that a promotion needs, or null for a free topping. */
export const getDiscountField = (type: PromotionType, discountType: DiscountType): DiscountField | null => {
  if (type === FREE_TOPPING) return null;
  if (type === HAPPY_HOUR) {
    if (discountType === DISCOUNT_TYPE.UNIFORM_PRICE) return "uniformPrice";
    return discountType === DISCOUNT_TYPE.FIXED_AMOUNT ? "fixedAmount" : "percentage";
  }
  return type === ORDER_FIXED || type === ITEM_FIXED ? "fixedAmount" : "percentage";
};

/** Whether a promotion of this type can be limited to some sizes. */
export const hasSizes = (type: PromotionType): boolean => type === HAPPY_HOUR || type === FREE_TOPPING;

const promotionFields = z.object({
  name: requiredText("Name is required").refine(
    (value) => value.trim().length <= 100,
    "Name must be 100 characters or fewer"
  ),
  code: z.string().refine((value) => value.trim().length <= 20, "Code must be 20 characters or fewer"),
  description: z.string().refine((value) => value.trim().length <= 500, "Description must be 500 characters or fewer"),
  type: z.enum(PROMOTION_TYPE),
  discountType: z.enum(DISCOUNT_TYPE),
  percentage: z.string(),
  fixedAmount: z.string(),
  uniformPrice: z.string(),
  applicableItems: z.enum(PROMOTION_SCOPE),
  specificDishes: z.array(z.string()),
  categories: z.array(z.string()),
  freeToppings: z.array(z.string()),
  applicableSizes: z.array(z.enum(DISH_SIZE)),
  minOrderAmount: optionalMoney("Minimum order amount"),
  maxOrderAmount: optionalMoney("Maximum order amount"),
  usageLimit: optionalLimit("Usage limit"),
  perCustomerLimit: optionalLimit("Per customer limit"),
  daysOfWeek: z.array(z.enum(WEEKDAY)),
  timeSlots: z.array(
    z
      // An empty time is no error: `toPayload` leaves out a slot without both times.
      .object({ start: optionalTime(), end: optionalTime() })
      .superRefine(({ start, end }, context) => {
        if (start && end && start >= end) {
          context.addIssue({ code: "custom", path: ["end"], message: "End time must be after start time" });
        }
      })
  ),
  isActive: z.boolean(),
  startDate: requiredDate("Start date is required"),
  endDate: requiredDate("End date is required"),
  priority: optionalNumber().pipe(z.number().refine(Number.isInteger, "Priority must be a whole number").nullable()),
});

const checkChoices = (values: z.output<typeof promotionFields>, context: z.RefinementCtx): void => {
  const { type, discountType, applicableItems } = values;
  const discountField = getDiscountField(type, discountType);
  if (discountField) checkField(context, discountField, DISCOUNT_SCHEMAS[discountField], values[discountField]);

  const requireChoice = (name: "freeToppings" | "specificDishes" | "categories", message: string): void => {
    if (values[name].length === 0) context.addIssue({ code: "custom", path: [name], message });
  };
  if (type === FREE_TOPPING) requireChoice("freeToppings", "At least one topping must be selected");
  if (applicableItems === PROMOTION_SCOPE.SPECIFIC_DISHES) {
    requireChoice("specificDishes", "At least one dish must be selected");
  }
  if (applicableItems === PROMOTION_SCOPE.CATEGORIES) {
    requireChoice("categories", "At least one category must be selected");
  }
};

/** The backend accepts a single day in an update, but not for a new promotion. */
export const promotionSchemas = {
  create: promotionFields.superRefine(checkChoices).superRefine(({ startDate, endDate }, context) => {
    if (startDate && endDate && endDate <= startDate) {
      context.addIssue({ code: "custom", path: ["endDate"], message: "End date must be after start date" });
    }
  }),
  edit: promotionFields.superRefine(checkChoices).superRefine(({ startDate, endDate }, context) => {
    if (startDate && endDate && endDate < startDate) {
      context.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after start date" });
    }
  }),
};

export type PromotionFormInput = z.input<typeof promotionSchemas.edit>;
export type PromotionFormValues = z.output<typeof promotionSchemas.edit>;

const toText = (value: number | null | undefined): string => (value == null ? "" : String(value));

const toIds = (records: readonly { _id: string }[] | undefined): string[] => (records ?? []).map(({ _id }) => _id);

export const toFormValues = (promotion: Promotion | null): PromotionFormInput => ({
  name: promotion?.name ?? "",
  code: promotion?.code ?? "",
  description: promotion?.description ?? "",
  type: promotion?.type ?? PROMOTION_TYPE.ORDER_PERCENTAGE,
  discountType: promotion?.discountType ?? DISCOUNT_TYPE.PERCENTAGE,
  percentage: toText(promotion?.discount?.percentage),
  fixedAmount: toText(promotion?.discount?.fixedAmount),
  uniformPrice: toText(promotion?.discount?.uniformPrice),
  applicableItems: promotion?.applicableItems ?? PROMOTION_SCOPE.ALL_ORDER,
  specificDishes: toIds(promotion?.specificDishes),
  categories: toIds(promotion?.categories),
  freeToppings: toIds(promotion?.freeToppings),
  applicableSizes: promotion?.applicableSizes ?? [],
  minOrderAmount: toText(promotion?.conditions.minOrderAmount),
  maxOrderAmount: toText(promotion?.conditions.maxOrderAmount),
  usageLimit: toText(promotion?.conditions.usageLimit),
  perCustomerLimit: toText(promotion?.conditions.perCustomerLimit),
  daysOfWeek: promotion?.conditions.daysOfWeek ?? [],
  // The backend also stores times such as "9:00", which a time input cannot show.
  timeSlots: (promotion?.conditions.timeSlots ?? []).map(({ start, end }) => ({
    start: start?.padStart(5, "0") ?? "",
    end: end?.padStart(5, "0") ?? "",
  })),
  isActive: promotion?.isActive ?? true,
  startDate: toCalendarDay(promotion?.startDate),
  endDate: toCalendarDay(promotion?.endDate),
  priority: String(promotion?.priority ?? 0),
});

/**
 * The amounts of all three kinds, because the backend keeps those of other types too. A hidden one
 * that is invalid is left out: its error would have no field.
 */
const toDiscount = (values: PromotionFormValues): Partial<Record<DiscountField, number | null>> => {
  const discount: Partial<Record<DiscountField, number | null>> = {};
  for (const field of ["percentage", "fixedAmount", "uniformPrice"] as const) {
    const result = DISCOUNT_SCHEMAS[field].safeParse(values[field]);
    if (values[field] === "") discount[field] = null;
    else if (result.success) discount[field] = result.data;
  }
  return discount;
};

/** The request body. An update clears an amount with null, a text with "" and a list with []. */
export const toPayload = (values: PromotionFormValues, mode: Mode): Record<string, unknown> => {
  const { type } = values;
  const withoutEmpty = <Values extends object>(fields: Values): Partial<Values> =>
    mode === "create" ? omitEmpty(fields) : fields;
  const withoutEmptyList = (ids: string[]): string[] | undefined =>
    mode === "create" && ids.length === 0 ? undefined : ids;
  const discount = withoutEmpty(toDiscount(values));

  return {
    name: values.name,
    ...withoutEmpty({ code: values.code.trim(), description: values.description.trim() }),
    type,
    ...(type !== FREE_TOPPING && { discountType: values.discountType }),
    ...((type !== FREE_TOPPING || Object.keys(discount).length > 0) && { discount }),
    applicableItems: values.applicableItems,
    specificDishes: withoutEmptyList(values.specificDishes),
    categories: withoutEmptyList(values.categories),
    ...(type === FREE_TOPPING && { freeToppings: values.freeToppings }),
    ...(hasSizes(type) && { applicableSizes: values.applicableSizes }),
    conditions: {
      ...withoutEmpty({
        // The backend stores "no minimum" as 0.
        minOrderAmount: values.minOrderAmount ?? (mode === "edit" ? 0 : null),
        maxOrderAmount: values.maxOrderAmount,
        usageLimit: values.usageLimit,
        perCustomerLimit: values.perCustomerLimit,
      }),
      daysOfWeek: values.daysOfWeek,
      timeSlots: values.timeSlots.filter(({ start, end }) => start && end),
    },
    isActive: values.isActive,
    startDate: values.startDate,
    endDate: values.endDate,
    priority: values.priority ?? 0,
  };
};
