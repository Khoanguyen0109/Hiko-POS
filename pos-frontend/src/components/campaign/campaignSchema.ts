import { z } from "zod";
import { CAMPAIGN_REWARD_TYPE } from "@/constants/campaign";
import type { CampaignRewardType } from "@/constants/campaign";
import { toCalendarDay } from "@/shared/lib/date";
import { checkField, omitEmpty, optionalNumber, requiredNumber, requiredText } from "@/shared/ui/form";
import type { Campaign } from "@/types/campaign";

const { PERCENTAGE_DISCOUNT, FREE_PRODUCT, NO_PRIZE } = CAMPAIGN_REWARD_TYPE;

const WEIGHT_ERROR = "Weight must be at least 1";

// The backend refuses 0. The form accepts it, as it always did, and shows the error of the backend.
const discountPercent = requiredNumber("Discount % is required").pipe(
  z
    .number()
    .min(0, "Discount % cannot be negative")
    .max(100, "Discount % cannot be more than 100")
    .refine(Number.isInteger, "Discount % must be a whole number")
);

const wheelSlotSchema = z
  .object({
    label: requiredText("Label is required").refine(
      (value) => value.trim().length <= 100,
      "Label must be 100 characters or fewer"
    ),
    rewardType: z.enum(CAMPAIGN_REWARD_TYPE),
    discountPercent: z.string(),
    freeDish: z.string(),
    weight: requiredNumber(WEIGHT_ERROR).pipe(
      z.number().min(1, WEIGHT_ERROR).refine(Number.isInteger, "Weight must be a whole number")
    ),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Valid hex color required"),
  })
  .superRefine((slot, context) => {
    if (slot.rewardType === PERCENTAGE_DISCOUNT) {
      checkField(context, "discountPercent", discountPercent, slot.discountPercent);
    }
    if (slot.rewardType === FREE_PRODUCT) {
      checkField(context, "freeDish", requiredText("Free dish is required"), slot.freeDish);
    }
  });

export const campaignSchema = z
  .object({
    name: requiredText("Name is required").refine(
      (value) => value.trim().length <= 100,
      "Name must be 100 characters or fewer"
    ),
    slug: requiredText("Slug is required").refine(
      (value) => value.trim() === "" || /^[a-z0-9-]+$/.test(value),
      "Slug must be lowercase letters, numbers, and hyphens"
    ),
    description: z
      .string()
      .refine((value) => value.trim().length <= 500, "Description must be 500 characters or fewer"),
    startDate: z.string(),
    endDate: z.string(),
    maxPlaysPerPhone: optionalNumber().pipe(
      z
        .number()
        .min(1, "Max plays must be at least 1")
        .refine(Number.isInteger, "Max plays must be a whole number")
        .nullable()
    ),
    isActive: z.boolean(),
    wheelSlots: z.array(wheelSlotSchema).min(2, "At least 2 wheel slots are required"),
  })
  .superRefine(({ startDate, endDate }, context) => {
    // Both days count in full, so a campaign can start and end on the same day.
    if (startDate && endDate && endDate < startDate) {
      context.addIssue({ code: "custom", path: ["endDate"], message: "End date cannot be before the start date" });
    }
  });

export type CampaignFormInput = z.input<typeof campaignSchema>;
export type CampaignFormValues = z.output<typeof campaignSchema>;
type WheelSlotInput = CampaignFormInput["wheelSlots"][number];

/** Counts an empty or invalid weight as 0, for use while typing. */
export const getTotalWeight = (slots: readonly Pick<WheelSlotInput, "weight">[]): number =>
  slots.reduce((total, { weight }) => total + (Number(weight) || 0), 0);

const SLOT_COLORS = ["#b9d77a", "#016d3b", "#d7b75a", "#5d6b63", "#014a29", "#f5e7cf"];

/** `index` is the place of the new slot, which decides its color. */
export const createEmptySlot = (index: number): WheelSlotInput => ({
  label: "",
  rewardType: NO_PRIZE,
  discountPercent: "",
  freeDish: "",
  weight: "10",
  color: SLOT_COLORS[index % SLOT_COLORS.length],
});

const DEFAULT_SLOTS: WheelSlotInput[] = [
  {
    label: "10% Off",
    rewardType: PERCENTAGE_DISCOUNT,
    discountPercent: "10",
    freeDish: "",
    weight: "20",
    color: "#b9d77a",
  },
  { label: "Free Drink", rewardType: FREE_PRODUCT, discountPercent: "", freeDish: "", weight: "10", color: "#016d3b" },
  { label: "Try Again", rewardType: NO_PRIZE, discountPercent: "", freeDish: "", weight: "70", color: "#5d6b63" },
];

export const toFormValues = (campaign: Campaign | null): CampaignFormInput => ({
  name: campaign?.name ?? "",
  slug: campaign?.slug ?? "",
  description: campaign?.description ?? "",
  startDate: toCalendarDay(campaign?.startDate),
  endDate: toCalendarDay(campaign?.endDate),
  maxPlaysPerPhone: String(campaign?.maxPlaysPerPhone ?? 1),
  isActive: campaign?.isActive ?? true,
  wheelSlots:
    campaign?.wheelSlots.map((slot) => ({
      label: slot.label,
      rewardType: slot.rewardType,
      discountPercent: String(slot.discountPercent ?? ""),
      freeDish: slot.freeDish?._id ?? "",
      weight: String(slot.weight),
      color: slot.color,
    })) ?? DEFAULT_SLOTS,
});

interface WheelSlotPayload {
  label: string;
  rewardType: CampaignRewardType;
  weight: number;
  color: string;
  discountPercent?: number;
  freeDish?: string;
}

interface CampaignPayload extends Omit<CampaignFormValues, "startDate" | "endDate" | "maxPlaysPerPhone" | "wheelSlots"> {
  /** Calendar days; the backend takes them as whole days in Vietnam. */
  startDate: string | null;
  endDate: string | null;
  maxPlaysPerPhone: number;
  wheelSlots: WheelSlotPayload[];
}

/** An update clears a date with null and the description with "". No maximum of plays is saved as 1. */
export const toPayload = (values: CampaignFormValues, mode: "create" | "edit"): Partial<CampaignPayload> => {
  const payload: CampaignPayload = {
    ...values,
    name: values.name.trim(),
    description: values.description.trim(),
    startDate: values.startDate || null,
    endDate: values.endDate || null,
    maxPlaysPerPhone: values.maxPlaysPerPhone ?? 1,
    // The backend refuses a slot without a prize that has a discount or a dish.
    wheelSlots: values.wheelSlots.map((slot) => ({
      label: slot.label.trim(),
      rewardType: slot.rewardType,
      weight: slot.weight,
      color: slot.color,
      ...(slot.rewardType === PERCENTAGE_DISCOUNT && { discountPercent: Number(slot.discountPercent) }),
      ...(slot.rewardType === FREE_PRODUCT && { freeDish: slot.freeDish }),
    })),
  };
  return mode === "create" ? omitEmpty(payload) : payload;
};
