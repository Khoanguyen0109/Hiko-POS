import type { ReactElement, Ref } from "react";
import { useController, useFormContext, useFormState, useWatch } from "react-hook-form";
import { MdDelete } from "react-icons/md";
import Autocomplete from "@/components/shared/Autocomplete";
import { findItem } from "@/components/storage/storageFormUtils";
import {
  buildRecipeStorageItemOptions,
  filterStorageItemOption,
  renderRecipeStorageItemOption,
} from "@/components/storage/storageItemAutocompleteUtils";
import { STORAGE_UNIT } from "@/constants/storage";
import { formatVND } from "@/shared/lib/money";
import type { Option } from "@/shared/lib/options";
import { FieldFrame, NumberField, SelectField } from "@/shared/ui/form";
import type { StorageItem } from "@/types/storage";
import { formatPackageLabel, getDefaultRecipeUnit, getRecipeUnitOptions } from "@/utils/recipeCost";
import { getLineCost } from "./recipeCosts";
import type { RecipeFormInput } from "./recipeSchema";

/** The path of a list of lines: that of the recipe, or that of one size. */
export type RecipeLinesPath = "ingredients" | `sizes.${number}.ingredients`;

const UNITS_WITHOUT_ITEM: string[] = [STORAGE_UNIT.ML, STORAGE_UNIT.G, STORAGE_UNIT.PIECE];

/** Includes the saved unit, which can be one that the item does not offer, such as g for a kg item. */
const getUnitOptions = (item: StorageItem | undefined, savedUnit: string): Option<string>[] => {
  const units = item ? (getRecipeUnitOptions(item) as string[]) : UNITS_WITHOUT_ITEM;
  const missingUnits = savedUnit && !units.includes(savedUnit) ? [savedUnit] : [];
  return [...units, ...missingUnits].map((unit) => ({ value: unit, label: unit }));
};

const getItemHint = (item: StorageItem | undefined): string | undefined => {
  if (!item) return undefined;
  const parts = [formatPackageLabel(item), item.isActive ? null : "This storage item is inactive"];
  return parts.filter(Boolean).join(" · ") || undefined;
};

interface LineFieldProps {
  path: `${RecipeLinesPath}.${number}`;
  /** What a screen reader calls the line. */
  lineName: string;
  items: readonly StorageItem[];
}

const LineItemField = ({ path, lineName, items }: LineFieldProps): ReactElement => {
  const { control, setValue } = useFormContext<RecipeFormInput>();
  const { isSubmitted } = useFormState({ control });
  const { field } = useController({ control, name: `${path}.storageItemId` });
  const choices = items.filter(({ _id, isActive }) => isActive || _id === field.value);

  const handleChange = (itemId: string): void => {
    field.onChange(itemId);
    const item = findItem(items, itemId);
    if (item) setValue(`${path}.unit`, getDefaultRecipeUnit(item), { shouldValidate: isSubmitted });
  };

  return (
    <FieldFrame<RecipeFormInput>
      name={`${path}.storageItemId`}
      hint={getItemHint(findItem(items, field.value))}
      required
    >
      {(controlProps) => (
        <Autocomplete
          value={field.value}
          onChange={(event: { target: { value: string } }) => handleChange(event.target.value)}
          options={buildRecipeStorageItemOptions(choices, formatVND) as Option<string>[]}
          placeholder="Search storage item by name or code..."
          filterOption={filterStorageItemOption}
          renderOption={(option: unknown) => renderRecipeStorageItemOption(option, formatVND, formatPackageLabel)}
          noOptionsText="No storage items found"
          inputProps={{ ...controlProps, "aria-label": `Storage item of ${lineName}`, onBlur: field.onBlur }}
          inputRef={field.ref}
        />
      )}
    </FieldFrame>
  );
};

interface RecipeLineFieldsProps extends LineFieldProps {
  onRemove: () => void;
  removeButtonRef: Ref<HTMLButtonElement>;
}

/** One storage item of a recipe, with its quantity and cost. */
export const RecipeLineFields = ({
  path,
  lineName,
  items,
  onRemove,
  removeButtonRef,
}: RecipeLineFieldsProps): ReactElement => {
  const { control } = useFormContext<RecipeFormInput>();
  const line = useWatch({ control, name: path });
  const item = findItem(items, line.storageItemId);

  return (
    <div className="grid grid-cols-12 gap-2 items-start bg-surface p-3 rounded-lg">
      <div className="col-span-12 sm:col-span-5">
        <LineItemField path={path} lineName={lineName} items={items} />
      </div>
      <div className="col-span-4 sm:col-span-2">
        <NumberField<RecipeFormInput>
          name={`${path}.quantity`}
          aria-label={`Quantity of ${lineName}`}
          min="0"
          step="0.01"
          placeholder="Qty"
        />
      </div>
      <div className="col-span-4 sm:col-span-2">
        <SelectField<RecipeFormInput>
          name={`${path}.unit`}
          aria-label={`Unit of ${lineName}`}
          required
          options={getUnitOptions(item, line.unit)}
          placeholder="Unit"
        />
      </div>
      <div className="col-span-3 sm:col-span-2 text-right">
        <p className="text-content-muted text-xs">Line cost</p>
        <p className="text-brand font-semibold text-sm">{formatVND(getLineCost(line, items))}</p>
      </div>
      <div className="col-span-1 flex justify-end">
        <button
          ref={removeButtonRef}
          type="button"
          onClick={onRemove}
          className="p-2 text-red-400 hover:bg-red-900/30 rounded-lg"
          title="Remove line"
          aria-label={`Remove ${lineName}`}
        >
          <MdDelete size={18} />
        </button>
      </div>
    </div>
  );
};
