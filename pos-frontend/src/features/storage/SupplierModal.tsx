import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { MdBusiness, MdDescription, MdEmail, MdLocationOn, MdPhone } from "react-icons/md";
import { useCreateSupplierMutation, useUpdateSupplierMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { CheckboxField, FormSheet, TextareaField, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Supplier } from "@/types/storage";
import { supplierSchema, toFormValues, toPayload } from "./supplierSchema";
import type { SupplierFormInput, SupplierFormValues } from "./supplierSchema";

const TITLES = { create: "Add New Supplier", edit: "Edit Supplier", view: "View Supplier" };

const FIELD_STYLES: FieldStyles = { look: "boxed" };

interface SupplierPreviewProps {
  control: Control<SupplierFormInput, unknown, SupplierFormValues>;
}

const SupplierPreview = ({ control }: SupplierPreviewProps): ReactElement => {
  const [name, isActive, code, email, phone, address] = useWatch({
    control,
    name: ["name", "isActive", "code", "email", "phone", "address"],
  });
  const details = [
    { label: "Code", value: code },
    { label: "Email", value: email },
    { label: "Phone", value: phone },
    { label: "Address", value: address },
  ];

  return (
    <div className="bg-surface rounded-lg p-4 border border-line">
      <h3 className="text-content font-medium mb-3">Preview</h3>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-content font-semibold text-lg">{name || "Supplier Name"}</h4>
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              isActive
                ? "bg-green-500/20 text-green-400 border border-green-500"
                : "bg-gray-500/20 text-gray-400 border border-gray-500"
            }`}
          >
            {isActive ? "Active" : "Inactive"}
          </span>
        </div>

        {details.map(({ label, value }) =>
          value ? (
            <p key={label} className="text-content-muted text-sm">
              <strong>{label}:</strong> {value}
            </p>
          ) : null
        )}
      </div>
    </div>
  );
};

interface SupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit" | "view";
  /** The supplier to edit or view. */
  supplier?: Supplier | null;
}

const SupplierModal = ({
  isOpen,
  onClose,
  mode = "create",
  supplier = null,
}: SupplierModalProps): ReactElement => {
  const notify = useNotify();
  const [createSupplier] = useCreateSupplierMutation();
  const [updateSupplier] = useUpdateSupplierMutation();
  const editedSupplier = mode === "create" ? null : supplier;
  const form = useZodForm(supplierSchema, {
    values: toFormValues(editedSupplier),
    resetOptions: { keepDirtyValues: true },
  });

  const handleSubmit = async (values: SupplierFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedSupplier) {
        await updateSupplier({ id: editedSupplier._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Supplier updated successfully!");
      } else {
        await createSupplier(toPayload(values, "create")).unwrap();
        notify.success("Supplier created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} supplier`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={editedSupplier?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={TITLES[mode]}
      submitText={mode === "create" ? "Create Supplier" : "Update Supplier"}
      readOnly={mode === "view"}
      fieldStyles={FIELD_STYLES}
      errorClassName="border border-red-500 bg-red-500/20 text-red-400"
      submitClassName="font-semibold"
    >
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-content border-b border-line pb-2 flex items-center gap-2">
          <MdBusiness /> Basic Information
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField<SupplierFormInput>
            name="name"
            label="Supplier Name"
            start={<MdBusiness className="text-content-muted mr-2" size={18} />}
            placeholder="Enter supplier name"
            required
          />
          <TextField<SupplierFormInput>
            name="code"
            label={
              <>
                Supplier Code <span className="text-xs text-content-muted">(Optional)</span>
              </>
            }
            placeholder="SUPPLIER-001"
            styles={{ control: "uppercase" }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField<SupplierFormInput>
            name="email"
            type="email"
            label={
              <>
                <MdEmail className="inline mr-1" size={16} />
                Email
              </>
            }
            placeholder="supplier@example.com"
          />
          <TextField<SupplierFormInput>
            name="phone"
            type="tel"
            label={
              <>
                <MdPhone className="inline mr-1" size={16} />
                Phone
              </>
            }
            placeholder="+84 123 456 789"
          />
        </div>

        <TextField<SupplierFormInput>
          name="address"
          label={
            <>
              <MdLocationOn className="inline mr-1" size={16} />
              Address
            </>
          }
          placeholder="Enter supplier address"
        />
        <TextField<SupplierFormInput>
          name="taxId"
          label="Tax ID"
          placeholder="Enter tax identification number"
        />
        <TextareaField<SupplierFormInput>
          name="notes"
          label={
            <>
              <MdDescription className="inline mr-1" size={16} />
              Notes
            </>
          }
          placeholder="Additional notes about the supplier"
        />

        <CheckboxField<SupplierFormInput> name="isActive" label="Active Supplier" />
      </div>

      <SupplierPreview control={form.control} />
    </FormSheet>
  );
};

export default SupplierModal;
