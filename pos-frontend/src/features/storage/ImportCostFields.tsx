import type { ReactElement } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { MdAttachMoney, MdBusiness } from "react-icons/md";
import { NumberField, TextField } from "@/shared/ui/form";
import type { StorageItem, Supplier } from "@/types/storage";
import { getPriceLimit } from "./importSchema";
import type { ImportFormInput } from "./importSchema";
import { RadioCardField } from "./RadioCardField";
import { toNamedOptions } from "./storageFormUtils";

/** For use while typing: an empty or invalid number counts as 0. */
const toAmount = (text: string): number => Number(text) || 0;

interface UnitCostFieldProps {
  item: StorageItem | undefined;
}

export const UnitCostField = ({ item }: UnitCostFieldProps): ReactElement => {
  const { control } = useFormContext<ImportFormInput>();
  const unitCost = useWatch({ control, name: "unitCost" });
  const { hint, error } = getPriceLimit(item, toAmount(unitCost));
  return (
    <NumberField<ImportFormInput>
      name="unitCost"
      label="Unit Cost (VND)"
      required
      hint={error ? <span className="text-red-400">{error}</span> : hint}
      min="0"
      step="0.01"
      placeholder="0"
      start={<MdAttachMoney className="text-content-muted mr-2" size={18} />}
    />
  );
};

export const ImportTotal = (): ReactElement => {
  const { control } = useFormContext<ImportFormInput>();
  const [quantity, unitCost] = useWatch({ control, name: ["quantity", "unitCost"] }).map(toAmount);
  return (
    <div className="bg-surface rounded-lg p-4 border border-line">
      <div className="flex items-center justify-between">
        <span className="text-content-muted font-medium">Total Cost:</span>
        <span className="text-brand text-xl font-bold">{(quantity * unitCost).toLocaleString("vi-VN")} VND</span>
      </div>
      <p className="text-content-muted text-xs mt-1">
        Auto-calculated: {quantity} × {unitCost}
      </p>
    </div>
  );
};

interface SupplierFieldsProps {
  suppliers: readonly Supplier[];
}

export const SupplierFields = ({ suppliers }: SupplierFieldsProps): ReactElement => {
  const { control } = useFormContext<ImportFormInput>();
  const supplierId = useWatch({ control, name: "supplierId" });
  const supplier = suppliers.find(({ _id }) => _id === supplierId);
  return (
    <>
      <RadioCardField<ImportFormInput>
        name="supplierId"
        label={
          <>
            <MdBusiness className="inline mr-1" size={16} />
            Supplier <span className="text-xs text-content-muted">(Optional)</span>
          </>
        }
        groupLabel="Supplier"
        options={[{ value: "", label: "None" }, ...toNamedOptions(suppliers)]}
        hint={
          supplier ? (
            <>
              {supplier.email ? `Email: ${supplier.email} | ` : null}
              {supplier.phone ? `Phone: ${supplier.phone}` : null}
            </>
          ) : undefined
        }
      />
      <TextField<ImportFormInput>
        name="supplierInvoice"
        label="Supplier Invoice Number"
        placeholder="Invoice number (optional)"
      />
    </>
  );
};
