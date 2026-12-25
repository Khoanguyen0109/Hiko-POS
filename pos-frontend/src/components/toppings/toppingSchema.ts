import { z } from "zod";
import { hasMoreThanTwoDecimals, optionalNumber, requiredNumber, requiredText } from "@/shared/ui/form";
import type { Topping, ToppingStoreSettings } from "@/types/topping";

const DECIMALS_ERROR = "Price can have at most 2 decimals";
const isPrecise = (value: number): boolean => !hasMoreThanTwoDecimals(value);

const PRICE = z.number().min(0, "Price cannot be negative").refine(isPrecise, DECIMALS_ERROR);

export const toppingSchema = z.object({
  name: requiredText("Enter a name").pipe(z.string().trim().max(100, "Name can have at most 100 characters")),
  description: z.string().trim().max(500, "Description can have at most 500 characters"),
  price: requiredNumber("Enter a price").pipe(PRICE),
  category: z.string().min(1, "Select a category"),
  /** By store id. An empty price means the one of the catalog. */
  stores: z.record(
    z.string(),
    z.object({
      isEnabled: z.boolean(),
      price: optionalNumber().pipe(
        z.number().min(0, "Store prices must be non-negative").refine(isPrecise, DECIMALS_ERROR).nullable()
      ),
    })
  ),
});

/** The backend refuses a new topping without a price, but an existing one may become free. */
export const newToppingSchema = toppingSchema.extend({
  price: requiredNumber("Enter a price").pipe(PRICE.gt(0, "Price must be above 0")),
});

export type ToppingFormInput = z.input<typeof toppingSchema>;
export type ToppingFormValues = z.output<typeof toppingSchema>;

/** A store whose settings can be edited, with what is saved for it. */
export interface ToppingStoreChoice {
  storeId: string;
  name: string;
  code: string;
  settings: ToppingStoreSettings | null;
}

export type ToppingPayload = Omit<ToppingFormValues, "stores">;

/** `inherit` removes the settings of the store, so that it follows the catalog. */
export type ToppingStorePayload =
  | { inherit: true }
  | { inherit: false; isAvailable: boolean; price: number | null };

export const toFormValues = (
  topping: Topping | null,
  stores: readonly ToppingStoreChoice[],
  firstCategory = ""
): ToppingFormInput => ({
  name: topping?.name ?? "",
  description: topping?.description ?? "",
  price: topping ? String(topping.catalogPrice ?? topping.price) : "",
  category: topping?.category ?? firstCategory,
  stores: Object.fromEntries(
    stores.map(({ storeId, settings }) => [
      storeId,
      { isEnabled: settings?.isAvailable !== false, price: settings?.price == null ? "" : String(settings.price) },
    ])
  ),
});

/** The fields that all stores share. */
export const toToppingPayload = ({ name, description, price, category }: ToppingFormValues): ToppingPayload => ({
  name,
  description,
  price,
  category,
});

/** The settings of one store. */
export const toStorePayload = ({ stores }: ToppingFormValues, storeId: string): ToppingStorePayload => {
  const { isEnabled, price } = stores[storeId];
  if (isEnabled && price === null) return { inherit: true };
  return { inherit: false, isAvailable: isEnabled, price };
};
