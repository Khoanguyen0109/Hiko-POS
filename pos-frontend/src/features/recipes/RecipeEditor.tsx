import { useId, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormError, FormSheet, NumberField, TextareaField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Recipe, RecipeKind, RecipeRecord } from "@/types/recipe";
import type { StorageItem } from "@/types/storage";
import { RecipeCostSummary } from "./RecipeCostSummary";
import { RecipeLines } from "./RecipeLines";
import { createRecipeSchema, toFormValues, toPayload } from "./recipeSchema";
import type { RecipeFormInput, RecipeFormValues } from "./recipeSchema";
import { RecipeSizes } from "./RecipeSizes";
import { useRecipeQueries, useRecipeRecords } from "./useRecipeQueries";

const FIELD_STYLES: FieldStyles = { control: "bg-surface-input" };
const OTHER_COST_STYLES: FieldStyles = { control: "max-w-xs" };

const TEXTS = {
  dish: {
    title: "Recipe & Cost",
    selectLabel: "Select Dish",
    servings: "Servings",
    costHint: "Other cost covers items not in storage, such as cups, lids, labor, or packaging.",
    saved: "Recipe saved and dish cost updated",
    failed: "Failed to save recipe",
  },
  topping: {
    title: "Topping Recipe & Cost",
    selectLabel: "Select Topping",
    servings: "Servings per batch",
    costHint: undefined,
    saved: "Topping recipe saved and cost updated",
    failed: "Failed to save topping recipe",
  },
};

interface RecordSelectProps {
  kind: RecipeKind;
  records: RecipeRecord[];
  recordId: string | undefined;
  isDisabled: boolean;
  onSelect: (record: RecipeRecord | undefined) => void;
}

/** Not a field of the form: another record means another form. */
const RecordSelect = ({
  kind,
  records,
  recordId = "",
  isDisabled,
  onSelect,
}: RecordSelectProps): ReactElement => {
  const selectId = useId();
  return (
    <div>
      <label htmlFor={selectId} className="block text-content-muted text-sm mb-2">
        {TEXTS[kind].selectLabel} <span className="text-red-500">*</span>
      </label>
      <select
        id={selectId}
        value={recordId}
        disabled={isDisabled}
        onChange={(event) => onSelect(records.find(({ _id }) => _id === event.target.value))}
        className="w-full bg-surface-input border border-line rounded-lg px-4 py-3 text-content focus:outline-none focus:border-brand disabled:opacity-50"
      >
        <option value="" disabled>
          Choose a {kind}...
        </option>
        {records.map(({ _id, name }) => (
          <option key={_id} value={_id}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
};

interface RecipeFieldsProps {
  kind: RecipeKind;
  record: RecipeRecord;
  hasSizes: boolean;
  items: StorageItem[];
}

const RecipeFields = ({ kind, record, hasSizes, items }: RecipeFieldsProps): ReactElement => (
  <>
    {hasSizes ? (
      <RecipeSizes items={items} />
    ) : (
      <div>
        <h3 className="text-content font-semibold mb-3">Storage items</h3>
        <RecipeLines path="ingredients" items={items} />
        <div className="mt-4">
          <NumberField<RecipeFormInput>
            name="otherCost"
            label="Other cost (cup, labor, packaging, etc.)"
            min="0"
            step="1000"
            placeholder="0"
            styles={OTHER_COST_STYLES}
          />
        </div>
      </div>
    )}
    {/* The error that there is no line at all. */}
    <FormError<RecipeFormInput> name="hasSizes" />

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <NumberField<RecipeFormInput> name="servings" label={TEXTS[kind].servings} min="1" inputMode="numeric" />
      <NumberField<RecipeFormInput> name="prepTime" label="Prep time (minutes)" min="0" inputMode="numeric" />
    </div>
    <TextareaField<RecipeFormInput>
      name="instructions"
      label="Preparation steps"
      rows={3}
      placeholder="Step-by-step preparation..."
    />
    {kind === "dish" ? <TextareaField<RecipeFormInput> name="notes" label="Notes" rows={2} /> : null}

    <RecipeCostSummary
      items={items}
      sellingPrice={kind === "topping" ? record.price : undefined}
      hint={TEXTS[kind].costHint}
    />
  </>
);

interface RecipeEditorProps {
  isOpen: boolean;
  onClose: () => void;
  kind: RecipeKind;
  /** The dish or topping of the recipe. Without one, the user chooses it first. */
  record: RecipeRecord | null;
}

/** What the fields of the form start with. */
interface FormSource {
  record: RecipeRecord | null;
  recipe: Recipe | null;
}

const RecipeEditorSheet = ({ isOpen, onClose, kind, record: givenRecord }: RecipeEditorProps): ReactElement => {
  const notify = useNotify();
  const [chosenRecord, setChosenRecord] = useState<RecipeRecord>();
  const record = givenRecord ?? chosenRecord ?? null;
  const records = useRecipeRecords(kind, givenRecord !== null);
  const { items, recipe, status, save } = useRecipeQueries(kind, record?._id);
  const texts = TEXTS[kind];

  const [source, setSource] = useState<FormSource>({ record, recipe });
  const schema = useMemo(() => createRecipeSchema(source.recipe), [source.recipe]);
  const form = useZodForm(schema, { values: toFormValues(source.recipe, source.record) });
  // Read in every render: React Hook Form keeps it up to date only after it was read once.
  const { isDirty } = form.formState;
  const isOtherRecord = source.record?._id !== record?._id;
  const isChanged = source.record !== record || source.recipe !== recipe;
  // A recipe that changes on the server does not replace what the user typed.
  if (isOtherRecord || (isChanged && status === "ready" && !isDirty)) setSource({ record, recipe });
  const hasSizes = useWatch({ control: form.control, name: "hasSizes" });

  // Not the state of the form, which a reset clears.
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (values: RecipeFormValues, sheet: SubmittedSheet): Promise<void> => {
    setIsSaving(true);
    try {
      await save(toPayload(values, kind));
      notify.success(texts.saved);
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, texts.failed);
      sheet.showError(message);
      notify.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const renderBody = (): ReactElement => {
    if (!record) return <p className="text-content-muted text-center py-8">Please select a {kind} to continue</p>;
    if (status === "loading") return <p className="text-content-muted text-center py-8">Loading recipe...</p>;
    if (status === "failed") {
      return (
        <p role="alert" className="text-red-400 text-center py-8">
          The recipe could not be loaded. Close this window and try again.
        </p>
      );
    }
    return <RecipeFields kind={kind} record={record} hasSizes={hasSizes} items={items} />;
  };

  return (
    <FormSheet
      form={form}
      recordKey={record ? `${kind}-recipe-${record._id}` : null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <h2 className="truncate text-lg font-semibold text-content">{texts.title}</h2>
          {record ? <p className="truncate text-content-muted text-sm">{record.name}</p> : null}
        </>
      }
      size="xl"
      submitText="Save recipe"
      fieldStyles={FIELD_STYLES}
      footer={record ? undefined : () => null}
      isSubmitDisabled={status !== "ready"}
    >
      {givenRecord ? null : (
        <RecordSelect
          kind={kind}
          records={records}
          recordId={record?._id}
          isDisabled={isSaving}
          onSelect={setChosenRecord}
        />
      )}
      {renderBody()}
    </FormSheet>
  );
};

/** Edits the recipe of a dish or topping, which all stores share. */
const RecipeEditor = (props: RecipeEditorProps): ReactElement | null =>
  // Mounted anew for each record, so that nothing is left of the last one.
  props.isOpen ? <RecipeEditorSheet key={props.record?._id ?? "new"} {...props} /> : null;

export default RecipeEditor;
