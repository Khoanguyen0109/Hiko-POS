import type { ReactElement } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { MdInfo } from "react-icons/md";
import { NumberField } from "@/shared/ui/form";
import type { StorageExport, StorageItem } from "@/types/storage";
import { getAvailableStock, getStockError } from "./exportSchema";
import type { ExportFormInput } from "./exportSchema";

export const ItemStock = ({ item }: { item: StorageItem }): ReactElement => (
  <div className="mt-2 p-3 bg-surface rounded-lg border border-line">
    <div className="flex items-center gap-2 text-sm">
      <MdInfo className="text-brand" size={16} />
      <span className="text-content-muted">
        Current stock:{" "}
        <span className="text-content font-semibold">
          {item.currentStock} {item.unit}
        </span>
      </span>
    </div>
    {item.currentStock <= item.minStock ? (
      <div className="mt-2 text-xs text-yellow-400">
        ⚠️ Low stock alert! Current stock is at or below minimum ({item.minStock} {item.unit})
      </div>
    ) : null}
  </div>
);

interface ExportQuantityFieldProps {
  item: StorageItem | undefined;
  record: StorageExport | null;
}

/** The quantity, with what remains of the stock or that there is not enough. */
export const ExportQuantityField = ({ item, record }: ExportQuantityFieldProps): ReactElement => {
  const { control } = useFormContext<ExportFormInput>();
  const quantity = Number(useWatch({ control, name: "quantity" })) || 0;
  const stockError = getStockError(item, record, quantity);
  let hint: ReactElement | null = null;
  if (stockError) {
    hint = <span className="text-red-400">{stockError}</span>;
  } else if (item && quantity > 0) {
    hint = (
      <>
        Remaining stock after export: {getAvailableStock(item, record) - quantity} {item.unit}
      </>
    );
  }
  return (
    <NumberField<ExportFormInput>
      name="quantity"
      label="Quantity"
      required
      hint={hint}
      min="0"
      step="0.01"
      placeholder="0"
      end={item ? <span className="text-content-muted ml-2">{item.unit}</span> : null}
    />
  );
};
