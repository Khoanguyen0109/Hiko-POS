import { z } from "zod";
import { optionalImageUrl, optionalTime, optionalUrl, requiredText } from "@/shared/ui/form";
import type { Store, StoreSettings } from "@/types/store";

/** The code cannot be changed later, so only a new store checks it. */
const storeFields = {
  name: requiredText("Store name is required").refine(
    (value) => value.trim().length !== 1,
    "Store name must be at least 2 characters"
  ),
  code: z.string(),
  address: z.string(),
  phone: z.string(),
  mapUrl: optionalUrl(),
  bankName: z.string(),
  bankAccountNumber: z.string(),
  bankAccountName: z.string(),
  bankQrImage: optionalImageUrl(),
  // No enums: a store can have a currency or timezone that is not offered.
  currency: z.string(),
  timezone: z.string(),
  openTime: optionalTime(),
  closeTime: optionalTime(),
};

export const storeSchemas = {
  create: z.object({
    ...storeFields,
    code: requiredText("Store code is required").refine(
      (value) => value.trim().length !== 1,
      "Store code must be at least 2 characters"
    ),
  }),
  edit: z.object(storeFields),
};

export type StoreFormInput = z.input<typeof storeSchemas.edit>;
export type StoreFormValues = z.output<typeof storeSchemas.edit>;

type StoreTexts = Omit<StoreFormValues, keyof StoreSettings>;

export type CreateStorePayload = StoreTexts & { settings: StoreSettings };
export type UpdateStorePayload = Partial<Omit<CreateStorePayload, "code">>;

/** A time input only shows a time with two digits for the hour. */
const toTime = (time: string | undefined): string => (time ? time.padStart(5, "0") : "");

export const toFormValues = (store: Store | null): StoreFormInput => ({
  name: store?.name ?? "",
  code: store?.code ?? "",
  address: store?.address ?? "",
  phone: store?.phone ?? "",
  mapUrl: store?.mapUrl ?? "",
  bankName: store?.bankName ?? "",
  bankAccountNumber: store?.bankAccountNumber ?? "",
  bankAccountName: store?.bankAccountName ?? "",
  bankQrImage: store?.bankQrImage ?? "",
  currency: store?.settings?.currency || "VND",
  timezone: store?.settings?.timezone || "Asia/Ho_Chi_Minh",
  openTime: toTime(store?.settings?.openTime),
  closeTime: toTime(store?.settings?.closeTime),
});

const splitSettings = (values: StoreFormValues): { texts: StoreTexts; settings: StoreSettings } => {
  const { currency, timezone, openTime, closeTime, ...texts } = values;
  return { texts, settings: { currency, timezone, openTime, closeTime } };
};

export const toCreatePayload = (values: StoreFormValues): CreateStorePayload => {
  const { texts, settings } = splitSettings(values);
  return {
    name: texts.name.trim(),
    code: texts.code.trim().toUpperCase(),
    address: texts.address.trim(),
    phone: texts.phone.trim(),
    mapUrl: texts.mapUrl.trim(),
    bankName: texts.bankName.trim(),
    bankAccountNumber: texts.bankAccountNumber.trim(),
    bankAccountName: texts.bankAccountName.trim(),
    bankQrImage: texts.bankQrImage.trim(),
    settings,
  };
};

const isEqual = (first: object, second: object): boolean => JSON.stringify(first) === JSON.stringify(second);

/** Only what changed. The endpoint replaces the settings as a whole, so they are sent together. */
export const toUpdatePayload = (values: StoreFormValues, store: Store): UpdateStorePayload => {
  const { texts, settings } = splitSettings(values);
  const saved = splitSettings(toFormValues(store));
  // Object.fromEntries loses the key types; only entries of `texts` are left.
  const changes = Object.fromEntries(
    Object.entries(texts).filter(([name, value]) => name !== "code" && value !== saved.texts[name as keyof StoreTexts])
  ) as UpdateStorePayload;
  return isEqual(settings, saved.settings) ? changes : { ...changes, settings };
};
