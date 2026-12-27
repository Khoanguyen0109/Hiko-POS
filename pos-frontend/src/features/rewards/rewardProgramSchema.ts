import { z } from "zod";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { checkField, omitEmpty, optionalNumber, requiredNumber, requiredText } from "@/shared/ui/form";
import type { RewardProgram } from "@/types/reward";

const { PERCENTAGE_DISCOUNT, FREE_DISH } = REWARD_PROGRAM_TYPE;

const wholeNumber = (label: string, min: number): z.ZodNumber =>
  z.number().min(min, `${label} must be at least ${min}`).refine(Number.isInteger, `${label} must be a whole number`);

const discountPercent = requiredNumber("Discount % is required").pipe(
  wholeNumber("Discount %", 1).max(100, "Discount % cannot be more than 100")
);
const maxFreeDishValue = optionalNumber().pipe(wholeNumber("Max value", 0).nullable());

export const rewardProgramSchema = z
  .object({
    name: requiredText("Name is required").refine(
      (value) => value.trim().length <= 100,
      "Name must be 100 characters or fewer"
    ),
    description: z
      .string()
      .refine((value) => value.trim().length <= 500, "Description must be 500 characters or fewer"),
    type: z.enum(REWARD_PROGRAM_TYPE),
    eligibleCategories: z.array(z.string()),
    dishThreshold: requiredNumber("Dish threshold is required").pipe(wholeNumber("Dish threshold", 1)),
    cycleLength: optionalNumber().pipe(wholeNumber("Cycle length", 1).nullable()),
    discountPercent: z.string(),
    maxFreeDishValue: z.string(),
    priority: optionalNumber().pipe(wholeNumber("Priority", 0).nullable()),
  })
  .superRefine((values, context) => {
    if (values.type === PERCENTAGE_DISCOUNT) {
      checkField(context, "discountPercent", discountPercent, values.discountPercent);
    }
    if (values.type === FREE_DISH) {
      checkField(context, "maxFreeDishValue", maxFreeDishValue, values.maxFreeDishValue);
    }
    if (values.cycleLength !== null && values.cycleLength < values.dishThreshold) {
      context.addIssue({
        code: "custom",
        path: ["cycleLength"],
        message: "Cycle length cannot be less than the dish threshold",
      });
    }
  });

export type RewardProgramFormInput = z.input<typeof rewardProgramSchema>;
export type RewardProgramFormValues = z.output<typeof rewardProgramSchema>;

export const toFormValues = (program: RewardProgram | null): RewardProgramFormInput => ({
  name: program?.name ?? "",
  description: program?.description ?? "",
  type: program?.type ?? PERCENTAGE_DISCOUNT,
  eligibleCategories: program?.eligibleCategories.map(({ _id }) => _id) ?? [],
  dishThreshold: String(program?.dishThreshold ?? ""),
  cycleLength: String(program?.cycleLength ?? ""),
  discountPercent: String(program?.discountPercent ?? ""),
  maxFreeDishValue: String(program?.maxFreeDishValue ?? ""),
  priority: String(program?.priority ?? 0),
});

interface RewardProgramPayload
  extends Omit<RewardProgramFormValues, "priority" | "discountPercent" | "maxFreeDishValue"> {
  priority: number;
  discountPercent?: number;
  maxFreeDishValue?: number | null;
}

/** Sends only the field of the chosen type. An update clears numbers with null and text with "". */
export const toPayload = (
  values: RewardProgramFormValues,
  mode: "create" | "edit"
): Partial<RewardProgramPayload> => {
  const { discountPercent: discount, maxFreeDishValue: maxValue, ...others } = values;
  const payload: RewardProgramPayload = {
    ...others,
    name: values.name.trim(),
    description: values.description.trim(),
    priority: values.priority ?? 0,
    ...(values.type === PERCENTAGE_DISCOUNT && { discountPercent: Number(discount) }),
    ...(values.type === FREE_DISH && { maxFreeDishValue: maxValue === "" ? null : Number(maxValue) }),
  };
  return mode === "create" ? omitEmpty(payload) : payload;
};
