import { useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { useAddCampaignMutation, useGetDishesQuery, useUpdateCampaignMutation } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { CheckboxField, DateField, FormSheet, NumberField, TextareaField, TextField, useServerValues, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Campaign, FreeDish } from "@/types/campaign";
import { getSpinUrl } from "@/utils/spinQr";
import { campaignSchema, toFormValues, toPayload } from "./campaignSchema";
import type { CampaignFormInput, CampaignFormValues } from "./campaignSchema";
import WheelSlotEditor from "./WheelSlotEditor";

const FIELD_STYLES: FieldStyles = {
  label: "font-medium text-content",
  requiredMark: "hidden",
  control: "px-3 bg-surface-input rounded-md placeholder-content-muted",
};

const slugify = (name: string): string =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

interface SlugFieldProps {
  onType: () => void;
}

const SlugField = ({ onType }: SlugFieldProps): ReactElement => {
  const { control, setValue } = useFormContext<CampaignFormInput>();
  const { isSubmitted } = useFormState({ control });
  const slug = useWatch({ control, name: "slug" });
  return (
    <TextField<CampaignFormInput>
      name="slug"
      label="Slug"
      required
      placeholder="summer-spin-2026"
      hint={slug ? `Spin link: ${getSpinUrl(slug)}` : undefined}
      styles={{ control: "font-mono text-sm" }}
      onChange={(event) => {
        onType();
        setValue("slug", event.target.value.toLowerCase(), { shouldValidate: isSubmitted });
      }}
    />
  );
};

interface CampaignFormProps {
  /** The campaign to edit; null for a new one. */
  campaign: Campaign | null;
  onClose: () => void;
}

const CampaignForm = ({ campaign, onClose }: CampaignFormProps): ReactElement => {
  const notify = useNotify();
  const [addCampaign] = useAddCampaignMutation();
  const [updateCampaign] = useUpdateCampaignMutation();
  const dishesQuery = useGetDishesQuery(undefined);
  const dishes = unwrapList(dishesQuery.data) as FreeDish[];
  const [source, setSource] = useState(campaign);
  const form = useZodForm(campaignSchema, {
    values: toFormValues(source),
    resetOptions: { keepDirtyValues: true },
  });
  // Read in every render: React Hook Form keeps `dirtyFields` up to date only after it was read once.
  const { isSubmitted, dirtyFields } = form.formState;
  // `keepDirtyValues` undoes added and removed slots, so a form with changed slots only takes over
  // the fields that nobody changed.
  if (source !== campaign && !dirtyFields.wheelSlots) setSource(campaign);
  useServerValues(
    form,
    useMemo(() => (source === campaign ? null : toFormValues(campaign)), [source, campaign])
  );
  // The slug of a new campaign follows the name until someone types one.
  const isSlugFixedRef = useRef(campaign !== null);

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (isSlugFixedRef.current) return;
    form.setValue("slug", slugify(event.target.value), { shouldValidate: isSubmitted });
  };

  // The rule about the order of the dates shows its error at the end date.
  const checkEndDate = (): void => {
    if (isSubmitted) void form.trigger("endDate");
  };

  const handleSubmit = async (values: CampaignFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (campaign) {
        await updateCampaign({ campaignId: campaign._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Campaign updated successfully!");
      } else {
        await addCampaign(toPayload(values, "create")).unwrap();
        notify.success("Campaign created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to save campaign");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = campaign ? "Update" : "Create";

  return (
    <FormSheet
      form={form}
      recordKey={campaign?._id ?? null}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title={campaign ? "Edit Campaign" : "New Campaign"}
      size="xl"
      fieldStyles={FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <div className="flex justify-end gap-3 pt-4 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-content-muted bg-surface-input border border-line rounded-md hover:bg-surface-hover hover:text-content transition-colors"
          >
            Cancel
          </button>
          <button
            {...submitProps}
            className="px-6 py-2 bg-brand text-content rounded-md hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
          >
            {isBusy ? "Saving..." : submitText} Campaign
          </button>
        </div>
      )}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TextField<CampaignFormInput>
          name="name"
          label="Name"
          required
          placeholder="Summer Spin 2026"
          maxLength={100}
          onChange={handleNameChange}
        />
        <SlugField
          onType={() => {
            isSlugFixedRef.current = true;
          }}
        />
      </div>

      <TextareaField<CampaignFormInput>
        name="description"
        label="Description"
        maxLength={500}
        placeholder="Optional campaign description"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <DateField<CampaignFormInput> name="startDate" label="Start date" onChange={checkEndDate} />
        <DateField<CampaignFormInput> name="endDate" label="End date" />
        <NumberField<CampaignFormInput>
          name="maxPlaysPerPhone"
          label="Max plays per phone"
          inputMode="numeric"
          min="1"
        />
      </div>

      <CheckboxField<CampaignFormInput>
        name="isActive"
        label="Active"
        className="mr-0 border-line bg-surface-input text-brand"
        labelClassName="inline-flex gap-2 font-medium text-content cursor-pointer"
      />

      <WheelSlotEditor dishes={dishes} />
    </FormSheet>
  );
};

export default CampaignForm;
