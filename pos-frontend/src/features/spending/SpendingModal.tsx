import type { ReactElement, ReactNode } from "react";
import { SPENDING_PAYMENT_METHOD_LABEL, SPENDING_PAYMENT_STATUS_LABEL } from "@/constants/spending";
import { useAddSpendingMutation, useUpdateSpendingMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { formatVND } from "@/shared/lib/money";
import { toOptions } from "@/shared/lib/options";
import { DateField, FormSheet, NumberField, SelectField, TextField, useZodForm } from "@/shared/ui/form";
import type { SubmittedSheet } from "@/shared/ui/form";
import type { Spending, SpendingCategory, SpendingVendor } from "@/types/spending";
import { spendingSchemas, toFormValues, toPayload } from "./spendingSchema";
import type { SpendingFormInput, SpendingFormValues } from "./spendingSchema";

const TITLES = { create: "Add New Expense", edit: "Edit Expense", view: "View Expense" };

const PAYMENT_STATUS_OPTIONS = toOptions(SPENDING_PAYMENT_STATUS_LABEL);
const PAYMENT_METHOD_OPTIONS = toOptions(SPENDING_PAYMENT_METHOD_LABEL);

interface SectionProps {
  title: string;
  children: ReactNode;
}

const Section = ({ title, children }: SectionProps): ReactElement => (
  <div className="space-y-4">
    <h3 className="text-lg font-medium text-content border-b border-line pb-2">{title}</h3>
    {children}
  </div>
);

interface SpendingModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit" | "view";
  /** The expense to edit or view. */
  spending?: Spending | null;
  categories?: SpendingCategory[];
  vendors?: SpendingVendor[];
}

const SpendingModal = ({
  isOpen,
  onClose,
  mode = "create",
  spending = null,
  categories = [],
  vendors = [],
}: SpendingModalProps): ReactElement => {
  const notify = useNotify();
  const [addSpending] = useAddSpendingMutation();
  const [updateSpending] = useUpdateSpendingMutation();
  const editedSpending = mode === "create" ? null : spending;
  const form = useZodForm(spendingSchemas[editedSpending ? "edit" : "create"], {
    values: toFormValues(editedSpending),
    // The default date changes at midnight, which must not empty a form that is being filled in.
    resetOptions: { keepDirtyValues: true },
  });

  const handleSubmit = async (values: SpendingFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedSpending) {
        await updateSpending({ spendingId: editedSpending._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Spending record updated!");
      } else {
        await addSpending(toPayload(values, "create")).unwrap();
        notify.success("Spending record created!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} spending record`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={editedSpending?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={TITLES[mode]}
      size="xl"
      submitText={mode === "create" ? "Create Expense" : "Update Expense"}
      readOnly={mode === "view"}
      bodyClassName=""
      className="p-6"
      errorClassName="mx-6 mt-4 mb-0"
    >
      <Section title="Basic Information">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField<SpendingFormInput> name="title" label="Title" required placeholder="Enter expense title" />
          <NumberField<SpendingFormInput>
            name="amount"
            label="Amount"
            required
            min="0"
            step="0.01"
            placeholder="0.00"
          />
        </div>
      </Section>

      <Section title="Categorization">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SelectField<SpendingFormInput>
            name="category"
            label="Category"
            required
            placeholder="Select Category"
            options={categories.map(({ _id, name }) => ({ value: _id, label: name }))}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SelectField<SpendingFormInput>
            name="vendor"
            label="Vendor"
            placeholder="Select Vendor"
            options={vendors.map(({ _id, name }) => ({ value: _id, label: name }))}
          />
          <TextField<SpendingFormInput>
            name="vendorName"
            label="Vendor Name (if not in list)"
            placeholder="Enter vendor name"
          />
        </div>
      </Section>

      <Section title="Payment Information">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SelectField<SpendingFormInput>
            name="paymentStatus"
            label="Payment Status"
            options={PAYMENT_STATUS_OPTIONS}
          />
          <SelectField<SpendingFormInput>
            name="paymentMethod"
            label="Payment Method"
            options={PAYMENT_METHOD_OPTIONS}
          />
          <DateField<SpendingFormInput> name="paymentDate" label="Payment Date" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField<SpendingFormInput>
            name="paymentReference"
            label="Payment Reference"
            placeholder="Transaction ID, Check number, etc."
          />
          <TextField<SpendingFormInput>
            name="receiptNumber"
            label="Receipt/Invoice Number"
            placeholder="Receipt or invoice number"
          />
        </div>
      </Section>

      {mode === "view" && spending ? (
        <div className="bg-surface rounded-lg p-4 border border-line">
          <h3 className="text-lg font-medium text-content mb-3">Summary</h3>
          <div className="text-sm">
            <div className="pt-2 border-t border-line">
              <span className="text-content-muted">Total Amount:</span>
              <span className="text-brand ml-2 font-semibold text-lg">{formatVND(spending.amount)}</span>
            </div>
          </div>
        </div>
      ) : null}
    </FormSheet>
  );
};

export default SpendingModal;
