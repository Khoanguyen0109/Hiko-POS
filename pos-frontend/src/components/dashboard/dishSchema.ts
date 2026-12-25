import { z } from "zod";
import { DISH_SIZE } from "@/constants/order";
import {
  checkField,
  hasMoreThanTwoDecimals,
  optionalImageUrl,
  optionalNumber,
  requiredNumber,
  requiredText,
} from "@/shared/ui/form";
import type { Dish, DishSize, DishSizeVariant, DishStoreSettings } from "@/types/dish";

const DECIMALS_ERROR = "Price can have at most 2 decimals";
const isPrecise = (value: number): boolean => !hasMoreThanTwoDecimals(value);

const PRICE = requiredNumber("Enter a price").pipe(
  z.number().min(0, "Price cannot be negative").refine(isPrecise, DECIMALS_ERROR)
);
const SIZE_PRICE = requiredNumber("Enter a price").pipe(
  z.number().gt(0, "Price must be above 0").refine(isPrecise, DECIMALS_ERROR)
);
const STORE_PRICE = optionalNumber().pipe(
  z.number().min(0, "Store prices must be non-negative").refine(isPrecise, DECIMALS_ERROR).nullable()
);

export const dishSchema = z
  .object({
    name: requiredText("Enter a dish name"),
    category: z.string().min(1, "Select a category"),
    hasSizeVariants: z.boolean(),
    price: z.string(),
    sizeVariants: z.array(z.object({ size: z.enum(DISH_SIZE), price: z.string(), isDefault: z.boolean() })),
    image: optionalImageUrl(),
    note: z.string(),
    isAvailable: z.boolean(),
    /** By store id. An empty price means the one of the catalog. */
    stores: z.record(
      z.string(),
      z.object({ isEnabled: z.boolean(), price: z.string(), sizePrices: z.record(z.string(), z.string()) })
    ),
  })
  // Only the prices that are shown count.
  .superRefine(({ hasSizeVariants, price, sizeVariants, stores }, context) => {
    const storeEntries = Object.entries(stores);
    if (!hasSizeVariants) {
      checkField(context, "price", PRICE, price);
      for (const [id, store] of storeEntries) checkField(context, ["stores", id, "price"], STORE_PRICE, store.price);
      return;
    }
    sizeVariants.forEach((variant, index) => {
      checkField(context, ["sizeVariants", index, "price"], SIZE_PRICE, variant.price);
      if (sizeVariants.findIndex(({ size }) => size === variant.size) < index) {
        context.addIssue({
          code: "custom",
          path: ["sizeVariants", index, "size"],
          message: "This size is already in the list",
        });
        return;
      }
      for (const [id, store] of storeEntries) {
        checkField(context, ["stores", id, "sizePrices", variant.size], STORE_PRICE, store.sizePrices[variant.size] ?? "");
      }
    });
  });

export type DishFormInput = z.input<typeof dishSchema>;
export type DishFormValues = z.output<typeof dishSchema>;
type StoreInput = DishFormInput["stores"][string];

/** A store whose settings can be edited, with what is saved for it. */
export interface DishStoreChoice {
  storeId: string;
  name: string;
  code: string;
  settings: DishStoreSettings | null;
}

export type DishPayload = Pick<Dish, "name" | "price" | "hasSizeVariants" | "isAvailable"> & {
  category: string;
  note: string;
  image: string;
  sizeVariants?: DishSizeVariant[];
};

/** `inherit` removes the settings of the store, so that it follows the catalog. */
export type DishStorePayload =
  | { inherit: true }
  | { inherit: false; isAvailable: boolean; price: number | null; sizeVariants: { size: DishSize; price: number }[] };

const toText = (value: number | null | undefined): string => (value == null ? "" : String(value));

const toStoreInput = (settings: DishStoreSettings | null): StoreInput => ({
  isEnabled: settings?.isAvailable ?? true,
  price: toText(settings?.price),
  sizePrices: Object.fromEntries(
    Object.values(DISH_SIZE).map((size) => [
      size,
      toText(settings?.sizeVariants.find((variant) => variant.size === size)?.price),
    ])
  ),
});

const toSizeInputs = (dish: Dish | null): DishFormInput["sizeVariants"] => {
  if (!dish?.hasSizeVariants || dish.sizeVariants.length === 0) {
    return [{ size: DISH_SIZE.MEDIUM, price: "", isDefault: true }];
  }
  // The same choice as the backend makes: the first default, or else the first size.
  const defaultIndex = Math.max(0, dish.sizeVariants.findIndex(({ isDefault }) => isDefault));
  return dish.sizeVariants.map(({ size, price }, index) => ({
    size,
    price: toText(price),
    isDefault: index === defaultIndex,
  }));
};

export const toFormValues = (dish: Dish | null, stores: readonly DishStoreChoice[]): DishFormInput => ({
  name: dish?.name ?? "",
  category: (typeof dish?.category === "string" ? dish.category : dish?.category?._id) ?? "",
  hasSizeVariants: dish?.hasSizeVariants ?? false,
  price: toText(dish?.price),
  sizeVariants: toSizeInputs(dish),
  image: dish?.image ?? "",
  note: dish?.note ?? "",
  isAvailable: dish?.isAvailable ?? true,
  stores: Object.fromEntries(stores.map(({ storeId, settings }) => [storeId, toStoreInput(settings)])),
});

/** The price of the dish is not checked while it has sizes, but the endpoint still needs a valid one. */
const toBasePrice = (price: string): number => Math.max(0, Number(price) || 0);

/** The fields that all stores share. */
export const toDishPayload = (values: DishFormValues): DishPayload => ({
  name: values.name,
  price: toBasePrice(values.price),
  category: values.category,
  note: values.note,
  image: values.image,
  hasSizeVariants: values.hasSizeVariants,
  isAvailable: values.isAvailable,
  ...(values.hasSizeVariants
    ? { sizeVariants: values.sizeVariants.map((variant) => ({ ...variant, price: Number(variant.price) })) }
    : {}),
});

/** The settings of one store. */
export const toStorePayload = (values: DishFormValues, storeId: string): DishStorePayload => {
  const { isEnabled, price, sizePrices } = values.stores[storeId];
  const storePrice = values.hasSizeVariants || price === "" ? null : Number(price);
  const sizeVariants = values.hasSizeVariants
    ? values.sizeVariants
        .filter(({ size }) => (sizePrices[size] ?? "") !== "")
        .map(({ size }) => ({ size, price: Number(sizePrices[size]) }))
    : [];
  if (isEnabled && storePrice === null && sizeVariants.length === 0) return { inherit: true };
  return { inherit: false, isAvailable: isEnabled, price: storePrice, sizeVariants };
};
