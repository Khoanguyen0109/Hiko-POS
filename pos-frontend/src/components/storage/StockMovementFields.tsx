import type { ReactElement, ReactNode } from "react";
import { useController, useFormContext } from "react-hook-form";
import { MdInventory, MdStore } from "react-icons/md";
import Autocomplete from "@/components/shared/Autocomplete";
import type { Option } from "@/shared/lib/options";
import { FieldFrame, SelectField } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { StorageItem } from "@/types/storage";
import { RadioCardField } from "./RadioCardField";
import { buildStorageItemOptions, filterStorageItemOption, renderStorageItemOption } from "./storageItemAutocompleteUtils";
import { toNamedOptions } from "./storageFormUtils";
import type { NamedRecord } from "./storageFormUtils";

/** Fields that the import and the export form share. */
interface StockMovementInput {
  storeId: string;
  storageItemId: string;
  sourceStore: string;
  destinationStore: string;
}

interface StoreFieldProps {
  stores: readonly NamedRecord[];
  onSelect: (storeId: string) => void;
}

/** The store whose stock changes. */
export const StoreField = ({ stores, onSelect }: StoreFieldProps): ReactElement => (
  <SelectField<StockMovementInput>
    name="storeId"
    label={
      <>
        <MdStore className="inline mr-1" size={16} />
        Store
      </>
    }
    required
    options={toNamedOptions(stores)}
    onChange={(event) => onSelect(event.target.value)}
  />
);

interface RelatedStoreFieldProps {
  name: "sourceStore" | "destinationStore";
  label: string;
  stores: readonly NamedRecord[];
}

/** The other store of a transfer. */
export const RelatedStoreField = ({ name, label, stores }: RelatedStoreFieldProps): ReactElement => (
  <RadioCardField<StockMovementInput>
    name={name}
    label={
      <>
        <MdStore className="inline mr-1" size={16} />
        {label}
      </>
    }
    groupLabel={label}
    required
    options={toNamedOptions(stores)}
    emptyText="No other stores"
  />
);

// The autocomplete draws its own box.
const ITEM_STYLES: FieldStyles = { look: "outlined" };

interface StorageItemFieldProps {
  items: readonly StorageItem[];
  /** Details of the chosen item. */
  children?: ReactNode;
}

export const StorageItemField = ({ items, children }: StorageItemFieldProps): ReactElement => {
  const { control } = useFormContext<StockMovementInput>();
  const { field } = useController({ control, name: "storageItemId" });
  const choices = items.filter(({ _id, isActive }) => isActive || _id === field.value);
  return (
    <div>
      <FieldFrame<StockMovementInput>
        name="storageItemId"
        label={
          <>
            <MdInventory className="inline mr-1" size={16} />
            Storage Item
          </>
        }
        required
        styles={ITEM_STYLES}
      >
        {(controlProps) => (
          <Autocomplete
            value={field.value}
            onChange={(event: { target: { value: string } }) => field.onChange(event.target.value)}
            options={buildStorageItemOptions(choices) as Option<string>[]}
            placeholder="Search storage item by name or code..."
            filterOption={filterStorageItemOption}
            renderOption={renderStorageItemOption}
            noOptionsText="No storage items found"
            inputProps={{ ...controlProps, onBlur: field.onBlur }}
            inputRef={field.ref}
          />
        )}
      </FieldFrame>
      {children}
    </div>
  );
};
