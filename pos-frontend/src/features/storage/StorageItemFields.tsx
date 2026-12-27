import type { ChangeEvent, ReactElement, ReactNode } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { MdCategory, MdInventory, MdScale, MdTrendingUp } from "react-icons/md";
import { CONTENT_UNIT, CONTENT_UNIT_LABEL, STORAGE_UNIT_LABEL } from "@/constants/storage";
import type { StorageUnit } from "@/constants/storage";
import { toOptions } from "@/shared/lib/options";
import { NumberField, SelectField, TextareaField, TextField } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import { isPackagingUnit } from "./storageItemSchema";
import type { StorageItemFormInput } from "./storageItemSchema";

const UNIT_OPTIONS = toOptions(STORAGE_UNIT_LABEL);
const CONTENT_UNIT_OPTIONS = toOptions(CONTENT_UNIT_LABEL);
const CODE_STYLES: FieldStyles = { control: "uppercase" };

const SectionTitle = ({ children }: { children: ReactNode }): ReactElement => (
  <h3 className="text-lg font-medium text-content border-b border-line pb-2 flex items-center gap-2">{children}</h3>
);

export const BasicFields = (): ReactElement => {
  const { setValue } = useFormContext<StorageItemFormInput>();

  const handleUnitChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    if (isPackagingUnit(event.target.value as StorageUnit)) return;
    setValue("contentQuantity", "", { shouldDirty: true });
    setValue("contentUnit", CONTENT_UNIT.ML, { shouldDirty: true });
  };

  return (
    <div className="space-y-4">
      <SectionTitle>
        <MdInventory /> Basic Information
      </SectionTitle>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField<StorageItemFormInput>
          name="name"
          label="Item Name"
          required
          placeholder="Enter item name"
          start={<MdInventory className="text-content-muted mr-2" size={18} />}
        />
        <TextField<StorageItemFormInput>
          name="code"
          label="Item Code"
          required
          placeholder="ITEM-001"
          styles={CODE_STYLES}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField<StorageItemFormInput>
          name="category"
          label={
            <>
              <MdCategory className="inline mr-1" size={16} />
              Category
            </>
          }
          placeholder="Ingredient"
        />
        <SelectField<StorageItemFormInput>
          name="unit"
          label={
            <>
              <MdScale className="inline mr-1" size={16} />
              Unit
            </>
          }
          required
          options={UNIT_OPTIONS}
          onChange={handleUnitChange}
        />
      </div>
      <TextareaField<StorageItemFormInput>
        name="description"
        label="Description"
        rows={2}
        placeholder="Item description"
      />
    </div>
  );
};

/** What one package contains. Nothing for an item that is not counted in packages. */
export const PackageFields = (): ReactElement | null => {
  const { control } = useFormContext<StorageItemFormInput>();
  const [unit, quantity, contentUnit] = useWatch({ control, name: ["unit", "contentQuantity", "contentUnit"] });
  if (!isPackagingUnit(unit)) return null;
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium text-content border-b border-line pb-2">Package content</h3>
      <p className="text-content-muted text-sm">
        Stock is counted in {unit}, but recipes use smaller units. Example: import oat milk by box, 1 box = 1000 ml,
        recipe uses 100 ml.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <NumberField<StorageItemFormInput>
          name="contentQuantity"
          label={`Content per ${unit}`}
          required
          min="0"
          step="0.01"
          placeholder="1000"
        />
        <SelectField<StorageItemFormInput>
          name="contentUnit"
          label="Content unit"
          required
          options={CONTENT_UNIT_OPTIONS}
        />
      </div>
      {Number(quantity) > 0 ? (
        <p className="text-brand text-sm">{`1 ${unit} = ${Number(quantity)} ${contentUnit}`}</p>
      ) : null}
    </div>
  );
};

export const StockFields = ({ currentStock }: { currentStock: number }): ReactElement => {
  const { control, trigger } = useFormContext<StorageItemFormInput>();
  const { isSubmitted } = useFormState({ control });

  // The error of the maximum depends on both.
  const handleMinStockChange = (): void => {
    if (isSubmitted) void trigger("maxStock");
  };

  return (
    <div className="space-y-4">
      <SectionTitle>
        <MdTrendingUp /> Stock Levels
      </SectionTitle>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <NumberField<StorageItemFormInput>
          name="minStock"
          label="Min Stock"
          min="0"
          step="0.01"
          placeholder="0"
          onChange={handleMinStockChange}
        />
        <NumberField<StorageItemFormInput> name="maxStock" label="Max Stock" min="0" step="0.01" placeholder="1000" />
        <div>
          <label htmlFor="storage-item-current-stock" className="block text-content-muted text-sm mb-2">
            Current Stock
          </label>
          <div className="flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line opacity-50">
            <input
              id="storage-item-current-stock"
              type="number"
              value={currentStock}
              disabled
              className="bg-transparent flex-1 text-white focus:outline-none"
            />
          </div>
          <p className="text-content-muted text-xs mt-1">Auto-updated on import/export</p>
        </div>
      </div>
    </div>
  );
};

export const CostFields = (): ReactElement => (
  <div className="space-y-4">
    <SectionTitle>
      <MdTrendingUp /> Cost Information
    </SectionTitle>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <NumberField<StorageItemFormInput>
        name="averageCost"
        label="Average Cost"
        hint="Auto-calculated on import"
        min="0"
        step="0.01"
        placeholder="0"
      />
      <NumberField<StorageItemFormInput>
        name="lastPurchaseCost"
        label="Last Purchase Cost"
        hint="Updated on import"
        min="0"
        step="0.01"
        placeholder="0"
      />
    </div>
  </div>
);
