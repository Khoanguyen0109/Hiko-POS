import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { MdAdd } from "react-icons/md";
import { FieldStylesContext } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { StorageItem } from "@/types/storage";
import { RecipeLineFields } from "./RecipeLineFields";
import type { RecipeLinesPath } from "./RecipeLineFields";
import { EMPTY_LINE } from "./recipeSchema";
import type { RecipeFormInput } from "./recipeSchema";

const LINE_STYLES: FieldStyles = { control: "bg-surface-input px-3 text-sm", error: "text-xs" };

interface RecipeLinesProps {
  path: RecipeLinesPath;
  /** The size of these lines, for screen readers. */
  size?: string;
  items: readonly StorageItem[];
}

/** The storage items of a recipe, or of one size of it. */
export const RecipeLines = ({ path, size, items }: RecipeLinesProps): ReactElement => {
  const { control, clearErrors } = useFormContext<RecipeFormInput>();
  const { fields, append, remove } = useFieldArray({ control, name: path });
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const removeButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const removedIndexRef = useRef<number | null>(null);

  // The focused button disappears with its line, so the focus moves to the line that takes its place.
  useEffect(() => {
    if (removedIndexRef.current === null) return;
    const nextButton = removeButtonsRef.current[removedIndexRef.current];
    removedIndexRef.current = null;
    (nextButton ?? addButtonRef.current)?.focus();
  }, [fields]);

  const handleAdd = (): void => {
    append(EMPTY_LINE, { shouldFocus: false });
    // The error that the recipe has no lines.
    clearErrors("hasSizes");
  };

  return (
    <>
      <FieldStylesContext.Provider value={LINE_STYLES}>
        <div className="space-y-2">
          {fields.map((field, index) => (
            <RecipeLineFields
              key={field.id}
              path={`${path}.${index}`}
              lineName={size ? `line ${index + 1} of ${size}` : `line ${index + 1}`}
              items={items}
              onRemove={() => {
                removedIndexRef.current = index;
                remove(index);
              }}
              removeButtonRef={(button) => {
                removeButtonsRef.current[index] = button;
              }}
            />
          ))}
        </div>
      </FieldStylesContext.Provider>
      <button
        ref={addButtonRef}
        type="button"
        onClick={handleAdd}
        className="mt-3 flex items-center gap-2 text-brand hover:opacity-80 text-sm font-medium"
      >
        <MdAdd /> Add storage item
      </button>
    </>
  );
};
