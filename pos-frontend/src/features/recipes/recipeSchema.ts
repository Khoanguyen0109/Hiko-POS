import { z } from "zod";
import {
  checkField,
  hasMoreThanTwoDecimals,
  optionalNumber,
  requiredNumber,
  requiredText,
} from "@/shared/ui/form";
import type { Recipe, RecipeKind, RecipeLine, RecipeRecord } from "@/types/recipe";

const OTHER_COST_STEP = 1000;

const lineSchema = z.object({
  storageItemId: z.string(),
  quantity: z.string(),
  unit: z.string(),
  /** Not shown, but saved again. */
  notes: z.string(),
});

const wholeNumber = (label: string, minimum: number): z.ZodType<number | null, string> =>
  optionalNumber().pipe(
    z
      .number()
      // Not `int()`, whose error would keep the rules about the lines from running.
      .refine(Number.isInteger, `${label} must be a whole number`)
      .min(minimum, `${label} must be at least ${minimum}`)
      .nullable()
  );

/** The numbers in a stored recipe that the inputs would refuse. They can be saved again unchanged. */
const getStoredNumbers = (recipe: Recipe | null): { quantities: Set<number>; otherCosts: Set<number> } => {
  const parts = recipe ? [recipe, ...(recipe.sizeVariantRecipes ?? [])] : [];
  return {
    quantities: new Set(parts.flatMap(({ ingredients }) => ingredients.map(({ quantity }) => quantity))),
    otherCosts: new Set(parts.map(({ otherCost }) => otherCost ?? 0)),
  };
};

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- the types below come from it
export const createRecipeSchema = (recipe: Recipe | null) => {
  const stored = getStoredNumbers(recipe);
  const quantitySchema = requiredNumber("Enter a quantity").pipe(
    z
      .number()
      .positive("Quantity must be greater than 0")
      .refine(
        (value) => stored.quantities.has(value) || !hasMoreThanTwoDecimals(value),
        "Quantity can have at most 2 decimals"
      )
  );
  const otherCostSchema = optionalNumber().pipe(
    z
      .number()
      .min(0, "Other cost cannot be negative")
      .refine(
        (value) => stored.otherCosts.has(value) || value % OTHER_COST_STEP === 0,
        `Other cost must be a multiple of ${OTHER_COST_STEP}`
      )
      .nullable()
  );

  return z
    .object({
      /** The dish or topping. Part of the values, so that choosing another one starts again. */
      recordId: z.string(),
      /** Whether the dish has sizes. Then only `sizes` are shown, else only `ingredients` and `otherCost`. */
      hasSizes: z.boolean(),
      ingredients: z.array(lineSchema),
      otherCost: z.string(),
      sizes: z.array(
        z.object({
          size: z.string(),
          totalIngredientCost: z.number(),
          otherCost: z.string(),
          ingredients: z.array(lineSchema),
          /** Whether these lines are not stored yet, but copied from the base recipe. */
          isCopied: z.boolean(),
        })
      ),
      servings: wholeNumber("Servings", 1),
      prepTime: wholeNumber("Prep time", 0),
      instructions: z.string(),
      notes: z.string(),
    })
    .superRefine((values, context) => {
      const shownParts = values.hasSizes
        ? values.sizes.map((part, index) => ({ ...part, path: ["sizes", index] }))
        : [{ ...values, path: [] }];

      for (const { ingredients, otherCost, path } of shownParts) {
        ingredients.forEach((line, index) => {
          const check = (field: keyof RecipeLineInput, schema: z.ZodType): void =>
            checkField(context, [...path, "ingredients", index, field], schema, line[field]);
          check("storageItemId", requiredText("Choose a storage item or remove this line"));
          check("quantity", quantitySchema);
          // An item always brings a unit, so only a line without an item can lack one.
          if (line.storageItemId) check("unit", requiredText("Choose a unit"));
        });
        checkField(context, [...path, "otherCost"], otherCostSchema, otherCost);
      }

      if (shownParts.every(({ ingredients }) => ingredients.length === 0)) {
        // Not at the lists: there can be several, and adding a line to any of them solves it.
        context.addIssue({
          code: "custom",
          path: ["hasSizes"],
          message: "Please add at least one storage item with quantity",
        });
      }
    });
};

type RecipeSchema = ReturnType<typeof createRecipeSchema>;
export type RecipeFormInput = z.input<RecipeSchema>;
export type RecipeFormValues = z.output<RecipeSchema>;
export type RecipeLineInput = z.infer<typeof lineSchema>;

export const EMPTY_LINE: RecipeLineInput = { storageItemId: "", quantity: "", unit: "", notes: "" };

/** Shows 0 as an empty input. */
const toNumberText = (value: number | undefined): string => (value ? String(value) : "");

const toLineInputs = (lines: RecipeLine[]): RecipeLineInput[] =>
  lines.map(({ storageItemId, quantity, unit, notes }) => ({
    storageItemId: (typeof storageItemId === "string" ? storageItemId : storageItemId?._id) ?? "",
    quantity: toNumberText(quantity),
    unit: unit || "",
    notes: notes || "",
  }));

/**
 * `recipe` is null for a record without one. A size that the dish got after its recipe was made
 * starts with a copy of the base recipe, which it used until now. Stored sizes stay, also those that
 * the dish no longer has; they are hidden when it has no sizes at all.
 */
export const toFormValues = (recipe: Recipe | null, record: RecipeRecord | null): RecipeFormInput => {
  const recordSizes = record?.hasSizeVariants ? (record.sizeVariants ?? []) : [];
  const storedSizes = recipe?.sizeVariantRecipes ?? [];
  const newSizes = recordSizes.filter(({ size }) => !storedSizes.some((stored) => stored.size === size));
  const baseLines = recipe?.ingredients ?? [];
  const hasSizes = recordSizes.length > 0;
  return {
    recordId: record?._id ?? "",
    hasSizes,
    ingredients: recipe ? toLineInputs(recipe.ingredients) : hasSizes ? [] : [EMPTY_LINE],
    otherCost: toNumberText(recipe?.otherCost),
    sizes: [
      ...storedSizes.map(({ size, totalIngredientCost, otherCost, ingredients }) => ({
        size,
        totalIngredientCost: totalIngredientCost || 0,
        otherCost: toNumberText(otherCost),
        ingredients: toLineInputs(ingredients),
        isCopied: false,
      })),
      ...newSizes.map(({ size }) => ({
        size,
        totalIngredientCost: 0,
        otherCost: toNumberText(recipe?.otherCost),
        // An empty line in a stored recipe would block the save of another change.
        ingredients: recipe ? toLineInputs(baseLines) : [EMPTY_LINE],
        isCopied: baseLines.length > 0,
      })),
    ],
    servings: String(recipe?.servings || 1),
    prepTime: String(recipe?.prepTime || 0),
    instructions: recipe?.instructions || "",
    notes: recipe?.notes || "",
  };
};

interface RecipeLinePayload {
  storageItemId: string;
  quantity: number;
  unit: string;
  notes: string;
}

export interface RecipePayload {
  dishId?: string;
  toppingId?: string;
  ingredients: RecipeLinePayload[];
  sizeVariantRecipes?: {
    size: string;
    totalIngredientCost: number;
    otherCost: number;
    ingredients: RecipeLinePayload[];
  }[];
  servings: number;
  prepTime: number;
  instructions: string;
  notes: string;
  otherCost: number;
}

const toLinePayloads = (lines: RecipeLineInput[]): RecipeLinePayload[] =>
  lines.map((line) => ({ ...line, quantity: Number(line.quantity) }));

/** A hidden line whose item is gone would make every save fail, and the user could not see why. */
const toHiddenLinePayloads = (lines: RecipeLineInput[]): RecipeLinePayload[] =>
  toLinePayloads(lines.filter(({ storageItemId }) => storageItemId));

export const toPayload = (values: RecipeFormValues, kind: RecipeKind): RecipePayload => {
  const { recordId, hasSizes, ingredients, otherCost, sizes, servings, prepTime, instructions, notes } = values;
  const payload: RecipePayload = {
    ingredients: hasSizes ? toHiddenLinePayloads(ingredients) : toLinePayloads(ingredients),
    servings: servings ?? 1,
    prepTime: prepTime ?? 0,
    instructions,
    notes,
    otherCost: Number(otherCost),
  };
  if (kind === "topping") return { ...payload, toppingId: recordId };
  return {
    ...payload,
    dishId: recordId,
    sizeVariantRecipes: sizes.map((part) => ({
      size: part.size,
      totalIngredientCost: part.totalIngredientCost,
      otherCost: Number(part.otherCost),
      ingredients: hasSizes ? toLinePayloads(part.ingredients) : toHiddenLinePayloads(part.ingredients),
    })),
  };
};
