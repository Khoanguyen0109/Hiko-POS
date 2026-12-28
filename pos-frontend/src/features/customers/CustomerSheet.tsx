import type { ReactElement } from "react";
import { MdEdit } from "react-icons/md";
import { useUpdateCustomerMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { FormSheet, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Customer } from "@/types/customer";
import { customerSchema, toFormValues, toPayload } from "./customerSchema";
import type { CustomerFormInput, CustomerFormValues } from "./customerSchema";
import { getInitials } from "./getInitials";

const FIELD_STYLES: FieldStyles = { label: "text-xs mb-1.5", control: "bg-surface-raised px-3 text-sm" };

interface CustomerSheetProps {
  customer: Customer;
  onClose: () => void;
  /** Gets the names as they were saved. The sheet stays open. */
  onSaved: (customerId: string, names: Pick<Customer, "name" | "nickname">) => void;
}

const CustomerSheet = ({ customer, onClose, onSaved }: CustomerSheetProps): ReactElement => {
  const notify = useNotify();
  const [updateCustomer] = useUpdateCustomerMutation();
  const form = useZodForm(customerSchema, {
    values: toFormValues(customer),
    // For what is typed while a save runs.
    resetOptions: { keepDirtyValues: true },
  });

  /** Shows the names as they were saved, except where the user typed on during the save. */
  const showSaved = (submitted: CustomerFormValues, saved: CustomerFormInput): void => {
    const current = form.getValues();
    form.reset(saved, { keepDirtyValues: false });
    for (const name of ["name", "nickname"] as const) {
      if (current[name] !== submitted[name]) form.setValue(name, current[name], { shouldDirty: true });
    }
  };

  const handleSubmit = async (values: CustomerFormValues, sheet: SubmittedSheet): Promise<void> => {
    const names = toPayload(values);
    try {
      await updateCustomer({ customerId: customer._id, ...names }).unwrap();
      notify.success("Customer updated!");
      showSaved(values, names);
      onSaved(customer._id, names);
    } catch (error) {
      const message = getErrorMessage(error, "Update failed");
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={customer._id}
      onSubmit={handleSubmit}
      isOpen
      onClose={onClose}
      title="Customer Details"
      size="sm"
      fieldStyles={FIELD_STYLES}
      className="space-y-3"
      isFooterPinned
      footer={({ submitProps, isBusy }) => (
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-content-muted transition-colors hover:bg-line"
          >
            Close
          </button>
          <button
            {...submitProps}
            className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-content transition-colors hover:bg-brand-hover disabled:opacity-50"
          >
            <MdEdit size={14} />
            {isBusy ? "Saving…" : "Save"}
          </button>
        </div>
      )}
    >
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-brand-20 text-brand flex items-center justify-center text-lg font-bold">
          {getInitials(customer)}
        </div>
        <div>
          <p className="text-content font-medium">{customer.phone}</p>
          <p className="text-content-subtle text-xs">{customer.totalDishCount ?? 0} dishes ordered</p>
        </div>
      </div>
      <TextField<CustomerFormInput> name="name" label="Name" />
      <TextField<CustomerFormInput> name="nickname" label="Nickname" />
    </FormSheet>
  );
};

export default CustomerSheet;
