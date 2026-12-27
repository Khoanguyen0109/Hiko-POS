import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { useFieldArray, useFormContext, useFormState, useWatch } from "react-hook-form";
import { IoMdAdd, IoMdRemove } from "react-icons/io";
import { DISH_SIZE_LABEL } from "@/constants/order";
import { toOptions } from "@/shared/lib/options";
import { NumberField, SelectField } from "@/shared/ui/form";
import { SMALL_FIELD_STYLES } from "./dishFieldStyles";
import type { DishFormInput } from "./dishSchema";

const SIZE_OPTIONS = toOptions(DISH_SIZE_LABEL);

/** The sizes of a dish with their prices. Exactly one of them is the default. */
export const DishSizeFields = (): ReactElement => {
  const { control, setValue, trigger } = useFormContext<DishFormInput>();
  const { isSubmitted } = useFormState({ control });
  const { fields, append, remove } = useFieldArray({ control, name: "sizeVariants" });
  const variants = useWatch({ control, name: "sizeVariants" });
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const isRemovedRef = useRef(false);

  // The focused button disappears with its size.
  useEffect(() => {
    if (!isRemovedRef.current) return;
    isRemovedRef.current = false;
    addButtonRef.current?.focus();
  }, [fields]);

  const addSize = (): void => {
    const unusedSize = SIZE_OPTIONS.find(({ value }) => !variants.some(({ size }) => size === value))?.value;
    if (unusedSize) append({ size: unusedSize, price: "", isDefault: false }, { shouldFocus: false });
  };

  const setDefault = (defaultIndex: number): void => {
    fields.forEach((_, index) => {
      setValue(`sizeVariants.${index}.isDefault`, index === defaultIndex, { shouldDirty: true });
    });
  };

  const removeSize = (index: number): void => {
    isRemovedRef.current = true;
    remove(index);
    if (variants[index].isDefault) setValue("sizeVariants.0.isDefault", true, { shouldDirty: true });
    // Another size with the same name may be fine now.
    if (isSubmitted) void trigger("sizeVariants");
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="block text-content-muted text-sm font-medium">Size Variants *</p>
        <button
          ref={addButtonRef}
          type="button"
          onClick={addSize}
          disabled={fields.length >= SIZE_OPTIONS.length}
          className="flex items-center space-x-1 text-yellow-400 hover:text-yellow-300 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <IoMdAdd size={16} />
          <span className="text-xs">Add Size</span>
        </button>
      </div>

      {fields.map((field, index) => (
        <div key={field.id} className="bg-surface-raised rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <label className="flex items-center space-x-2">
              <input
                type="radio"
                name="defaultVariant"
                checked={variants[index]?.isDefault ?? false}
                onChange={() => setDefault(index)}
                className="w-4 h-4 text-yellow-400 bg-surface-input border-gray-600"
              />
              <span className="text-xs text-content-muted">Default</span>
            </label>
            {fields.length > 1 ? (
              <button
                type="button"
                onClick={() => removeSize(index)}
                aria-label={`Remove size ${variants[index]?.size ?? ""}`}
                className="text-red-400 hover:text-red-300"
              >
                <IoMdRemove size={16} />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SelectField<DishFormInput>
              name={`sizeVariants.${index}.size`}
              label="Size"
              options={SIZE_OPTIONS}
              styles={SMALL_FIELD_STYLES}
              onChange={() => {
                if (isSubmitted) void trigger();
              }}
            />
            <NumberField<DishFormInput>
              name={`sizeVariants.${index}.price`}
              label="Price"
              placeholder="Price"
              min="0"
              step="0.01"
              styles={SMALL_FIELD_STYLES}
              required
            />
          </div>
        </div>
      ))}
    </div>
  );
};
