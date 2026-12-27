import { z } from "zod";
import type { Option } from "@/shared/lib/options";
import { hasMoreThanTwoDecimals, requiredNumber } from "@/shared/ui/form";
import type { StorageItem, StorageReference } from "@/types/storage";

/**
 * A number with at most two decimals. A stored one can have more, such as a calculated average cost;
 * it can be saved again unchanged.
 */
export const twoDecimals = (label: string, stored?: number): z.ZodType<number, number> =>
  z
    .number()
    .refine(
      (value) => value === stored || !hasMoreThanTwoDecimals(value),
      `${label} can have at most 2 decimals`
    );

/** A number above 0. An empty input gives the same error as 0. */
export const positiveNumber = (label: string, stored?: number): z.ZodType<number, string> => {
  const message = `${label} must be greater than 0`;
  return requiredNumber(message).pipe(twoDecimals(label, stored).refine((value) => value > 0, message));
};

export const getReferenceId = (reference: StorageReference | undefined): string =>
  (typeof reference === "string" ? reference : reference?._id) ?? "";

export const findItem = (items: readonly StorageItem[], itemId: string): StorageItem | undefined =>
  items.find(({ _id }) => _id === itemId);

/** What the forms need to know of a store or supplier. */
export interface NamedRecord {
  _id: string;
  name: string;
  code?: string;
  isActive?: boolean;
}

export const toNamedOptions = (records: readonly NamedRecord[]): Option<string>[] =>
  records.map(({ _id, name, code }) => ({ value: _id, label: code ? `${name} (${code})` : name }));

/** The store to start with where the user can choose one: the active store if possible. "" without a choice. */
export const getStartStoreId = (stores: readonly NamedRecord[], activeStoreId: string | undefined): string =>
  (stores.find(({ _id }) => _id === activeStoreId) ?? stores[0])?._id ?? "";

/** The stores that stock can come from or go to. */
export const getOtherStores = <Store extends NamedRecord>(
  stores: readonly Store[],
  storeId: string | undefined
): Store[] => stores.filter(({ _id, isActive }) => isActive !== false && _id !== storeId);
