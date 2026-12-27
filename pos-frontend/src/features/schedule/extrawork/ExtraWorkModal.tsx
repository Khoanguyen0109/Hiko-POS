import { useMemo } from "react";
import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import { MdStore } from "react-icons/md";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { EXTRA_WORK_TYPE_LABEL } from "@/constants/schedule";
import { useCreateExtraWorkMutation, useGetAllMembersQuery, useGetAllStoresQuery } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { toOptions } from "@/shared/lib/options";
import { DateField, FormSheet, NumberField, SelectField, TextareaField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Member } from "@/types/member";
import type { Store } from "@/types/store";
import { MemberField, PaymentPreview } from "./ExtraWorkFields";
import { canWorkIn, extraWorkSchema, toFormValues, toPayload } from "./extraWorkSchema";
import type { ExtraWorkFormInput, ExtraWorkFormValues } from "./extraWorkSchema";

const FIELD_STYLES: FieldStyles = {
  look: "outlined",
  label: "font-medium text-content",
  requiredMark: "text-red-400",
  control: "bg-[#1e1e1e] border-line-strong placeholder-content-subtle focus:border-accent",
};
const WORK_TYPE_OPTIONS = toOptions(EXTRA_WORK_TYPE_LABEL);

interface ExtraWorkModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Fixes the member of the entry. */
  memberId?: string | null;
  /** The day to start from; today without it. */
  date?: string | null;
}

const ExtraWorkModal = ({ isOpen, onClose, memberId, date }: ExtraWorkModalProps): ReactElement => {
  const notify = useNotify();
  const { isAdmin } = useAuthRole();
  const { stores: assignedStores, activeStore } = useAppSelector((state) => state.store);
  const membersQuery = useGetAllMembersQuery({ isActive: true }, { skip: !isOpen });
  const storesQuery = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const [createExtraWork, { isLoading: isCreating }] = useCreateExtraWorkMutation();
  const members = useMemo(() => unwrapList(membersQuery.data) as Member[], [membersQuery.data]);

  const form = useZodForm(extraWorkSchema, {
    values: toFormValues({
      member: members.find(({ _id }) => _id === memberId),
      memberId,
      storeId: activeStore?._id,
      date,
    }),
    // The salary of a given member can load while the form is open.
    resetOptions: { keepDirtyValues: true },
  });
  const { control, getValues, setValue } = form;
  const storeId = useWatch({ control, name: "storeId" });

  const handleStoreChange = (newStoreId: string): void => {
    const member = members.find(({ _id }) => _id === getValues("memberId"));
    if (!memberId && member && !canWorkIn(member, newStoreId)) setValue("memberId", "", { shouldDirty: true });
  };

  const handleSubmit = async (values: ExtraWorkFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      await createExtraWork(toPayload(values)).unwrap();
      notify.success("Extra work entry created successfully!");
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to create extra work entry");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const stores = isAdmin ? (unwrapList(storesQuery.data) as Store[]) : assignedStores;
  const storeOptions = stores
    .filter((store) => !("isActive" in store) || store.isActive !== false)
    .map(({ _id, name, code }) => ({ value: _id, label: `${name} ${code ? `(${code})` : ""}` }));

  return (
    <>
      {isCreating ? <FullScreenLoader /> : null}

      <FormSheet
        form={form}
        recordKey={null}
        onSubmit={handleSubmit}
        isOpen={isOpen}
        onClose={onClose}
        title={
          <div>
            <h2 className="text-xl font-bold text-content">Log Extra Work</h2>
            <p className="mt-1 text-sm text-content-muted">Enter duration in hours (positive or negative)</p>
          </div>
        }
        size="lg"
        fieldStyles={FIELD_STYLES}
        className="space-y-4"
        isFooterPinned
        footer={({ submitProps, isBusy }) => (
          <div className="flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-line-strong px-6 py-2 text-content transition-colors hover:bg-[#4a4a4a]"
            >
              Cancel
            </button>
            <button
              {...submitProps}
              className="rounded-lg bg-brand px-6 py-2 font-medium text-content transition-colors hover:bg-brand-hover disabled:opacity-50"
            >
              {isBusy ? "Creating..." : "Create Entry"}
            </button>
          </div>
        )}
      >
        <MemberField
          members={members.filter((member) => member._id === memberId || canWorkIn(member, storeId))}
          disabled={Boolean(memberId)}
        />
        <SelectField<ExtraWorkFormInput>
          name="storeId"
          label={
            <>
              <MdStore className="inline mr-1 -mt-0.5" size={16} />
              Store
            </>
          }
          options={storeOptions}
          placeholder="Select a store"
          onChange={(event) => handleStoreChange(event.target.value)}
          required
        />
        <DateField<ExtraWorkFormInput> name="date" label="Date" required />
        <NumberField<ExtraWorkFormInput>
          name="durationHours"
          label="Duration (hours)"
          hint="Enter positive value for extra work, negative value for deductions/corrections"
          placeholder="e.g., 2.5 or -1.5"
          step="0.01"
          // The decimal keypad of a phone has no minus sign.
          inputMode="text"
          required
        />
        <PaymentPreview />
        <SelectField<ExtraWorkFormInput> name="workType" label="Work Type" options={WORK_TYPE_OPTIONS} />
        <NumberField<ExtraWorkFormInput>
          name="hourlyRate"
          label="Hourly Rate ($)"
          hint="Leave empty to use member's default salary rate"
          placeholder="0.00"
          min="0"
          step="0.01"
        />
        <TextareaField<ExtraWorkFormInput>
          name="description"
          label="Description"
          placeholder="e.g., Helped during dinner rush, Special event catering..."
        />
        <TextareaField<ExtraWorkFormInput> name="notes" label="Notes" placeholder="Additional notes..." rows={2} />
      </FormSheet>
    </>
  );
};

export default ExtraWorkModal;
