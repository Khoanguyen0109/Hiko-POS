import type { ReactElement } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { DISH_SIZE_LABEL } from "@/constants/order";
import { DISCOUNT_TYPE_LABEL, PROMOTION_SCOPE, PROMOTION_SCOPE_LABEL, PROMOTION_TYPE } from "@/constants/promotion";
import { useGetCategoriesQuery, useGetDishesQuery, useGetToppingsQuery } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { toOptions } from "@/shared/lib/options";
import type { Option } from "@/shared/lib/options";
import { NumberField, SelectField } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { Promotion } from "@/types/promotion";
import { CheckboxGroupField } from "./CheckboxGroupField";
import { PLAIN_FIELD_STYLES } from "./promotionFieldStyles";
import { getDiscountField } from "./promotionSchema";
import type { PromotionFormInput } from "./promotionSchema";

const TYPE_OPTIONS = [
  { value: PROMOTION_TYPE.ORDER_PERCENTAGE, label: "% Off Entire Order" },
  { value: PROMOTION_TYPE.ORDER_FIXED, label: "Fixed Amount Off Order" },
  { value: PROMOTION_TYPE.ITEM_PERCENTAGE, label: "% Off Specific Items" },
  { value: PROMOTION_TYPE.ITEM_FIXED, label: "Fixed Amount Off Items" },
  { value: PROMOTION_TYPE.HAPPY_HOUR, label: "Happy Hour Discount" },
  { value: PROMOTION_TYPE.FREE_TOPPING, label: "Free Topping" },
];
const DISCOUNT_TYPE_OPTIONS = toOptions(DISCOUNT_TYPE_LABEL);
const SCOPE_OPTIONS = toOptions(PROMOTION_SCOPE_LABEL);
const SIZE_OPTIONS = toOptions(DISH_SIZE_LABEL);

const PERCENTAGE_STYLES: FieldStyles = { ...PLAIN_FIELD_STYLES, control: `${PLAIN_FIELD_STYLES.control} pr-8` };
const MONEY_STYLES: FieldStyles = { ...PLAIN_FIELD_STYLES, control: `${PLAIN_FIELD_STYLES.control} pl-8` };
const CURRENCY = <span className="absolute left-3 top-2 text-content-muted">₫</span>;

/** After a failed save, a choice can hide fields with an error or show others, so all are checked again. */
const useCheckAgain = (): (() => void) => {
  const { control, trigger } = useFormContext<PromotionFormInput>();
  const { isSubmitted } = useFormState({ control });
  return () => {
    if (isSubmitted) void trigger();
  };
};

const DiscountValueField = (): ReactElement | null => {
  const { control } = useFormContext<PromotionFormInput>();
  const [type, discountType] = useWatch({ control, name: ["type", "discountType"] });
  const isHappyHour = type === PROMOTION_TYPE.HAPPY_HOUR;

  // The keys keep React from using one input for two fields.
  switch (getDiscountField(type, discountType)) {
    case "percentage":
      return (
        <NumberField<PromotionFormInput>
          key="percentage"
          name="percentage"
          label="Discount Value"
          required
          inputMode="numeric"
          min="1"
          max="100"
          placeholder={isHappyHour ? "25" : "10"}
          styles={PERCENTAGE_STYLES}
          end={<span className="absolute right-3 top-2 text-content-muted">%</span>}
        />
      );
    case "fixedAmount":
      return (
        <NumberField<PromotionFormInput>
          key="fixedAmount"
          name="fixedAmount"
          label="Discount Value"
          required
          min="0"
          step="0.01"
          placeholder={isHappyHour ? "10000" : "5.00"}
          styles={MONEY_STYLES}
          start={CURRENCY}
        />
      );
    case "uniformPrice":
      return (
        <NumberField<PromotionFormInput>
          key="uniformPrice"
          name="uniformPrice"
          label="Uniform Price"
          required
          min="0"
          step="0.01"
          placeholder="35000"
          hint="All variants in selected categories/dishes will be this price"
          styles={MONEY_STYLES}
          start={CURRENCY}
        />
      );
    default:
      return null;
  }
};

/** The type of the promotion and the value of its discount. */
export const PromotionTypeFields = (): ReactElement => {
  const { control } = useFormContext<PromotionFormInput>();
  const type = useWatch({ control, name: "type" });
  const checkAgain = useCheckAgain();
  const isHappyHour = type === PROMOTION_TYPE.HAPPY_HOUR;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <SelectField<PromotionFormInput>
        name="type"
        label="Promotion Type"
        required
        placeholder="Select promotion type"
        options={TYPE_OPTIONS}
        onChange={checkAgain}
      />
      {isHappyHour ? (
        <SelectField<PromotionFormInput>
          name="discountType"
          label="Discount Type"
          required
          placeholder="Select discount type"
          options={DISCOUNT_TYPE_OPTIONS}
          onChange={checkAgain}
        />
      ) : null}
      <DiscountValueField />
      {isHappyHour ? (
        <CheckboxGroupField
          name="applicableSizes"
          label="Applicable Sizes"
          hint="Leave empty to apply to every size. Select the dish variants this Happy Hour covers."
          options={SIZE_OPTIONS}
          layout="tiles"
        />
      ) : null}
    </div>
  );
};

// The endpoints are JavaScript, so their lists have no types.
type Dish = Pick<Promotion["specificDishes"][number], "_id" | "name"> & { price?: number };
type Topping = Pick<Promotion["freeToppings"][number], "_id" | "name"> & { category?: string; price?: number | null };

const toDishOption = ({ _id, name, price }: Dish): Option<string> => ({
  value: _id,
  label: `${name} - ${price ? `${price}₫` : "No price"}`,
});

const toToppingOption = ({ _id, name, category, price }: Topping): Option<string> => ({
  value: _id,
  label: `${name}${category ? ` (${category})` : ""}${price == null ? "" : ` - ${price}₫`}`,
});

/** What the promotion applies to, and the toppings that a free topping gives away. */
export const PromotionScopeFields = (): ReactElement => {
  const { control } = useFormContext<PromotionFormInput>();
  const [type, scope] = useWatch({ control, name: ["type", "applicableItems"] });
  const checkAgain = useCheckAgain();
  const dishesQuery = useGetDishesQuery(undefined);
  const categoriesQuery = useGetCategoriesQuery(undefined);
  const toppingsQuery = useGetToppingsQuery(undefined);
  const dishes = unwrapList(dishesQuery.data) as Dish[];
  const categories = unwrapList(categoriesQuery.data) as Promotion["categories"];
  const toppings = unwrapList(toppingsQuery.data) as Topping[];

  return (
    <>
      <SelectField<PromotionFormInput>
        name="applicableItems"
        label="Apply To"
        options={SCOPE_OPTIONS}
        styles={PLAIN_FIELD_STYLES}
        onChange={checkAgain}
      />
      {scope === PROMOTION_SCOPE.SPECIFIC_DISHES ? (
        <CheckboxGroupField
          name="specificDishes"
          label="Select Dishes *"
          options={dishes.map(toDishOption)}
          layout="list"
          emptyText={dishesQuery.isLoading ? "Loading dishes..." : "No dishes available"}
        />
      ) : null}
      {scope === PROMOTION_SCOPE.CATEGORIES ? (
        <CheckboxGroupField
          name="categories"
          label="Select Categories *"
          options={categories.map(({ _id, name }) => ({ value: _id, label: name }))}
          layout="grid"
          emptyText={categoriesQuery.isLoading ? "Loading categories..." : "No categories available"}
        />
      ) : null}
      {type === PROMOTION_TYPE.FREE_TOPPING ? (
        <div className="space-y-4">
          <CheckboxGroupField
            name="freeToppings"
            label="Free Toppings *"
            hint="Matching toppings on eligible items in the order become free"
            options={toppings.map(toToppingOption)}
            layout="list"
            emptyText={toppingsQuery.isLoading ? "Loading toppings..." : "No toppings available"}
          />
          <CheckboxGroupField
            name="applicableSizes"
            label="Applicable Sizes"
            hint="Leave empty to apply to every size. Select Large, Medium, etc. to limit the offer."
            options={SIZE_OPTIONS}
            layout="tiles"
          />
        </div>
      ) : null}
    </>
  );
};
