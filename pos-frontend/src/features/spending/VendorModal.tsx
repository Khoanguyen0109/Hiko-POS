import type { ReactElement } from "react";
import { useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { MdBusiness, MdPhone } from "react-icons/md";
import { useAddVendorMutation, useUpdateVendorMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { CheckboxField, FormSheet, TextField, useZodForm } from "@/shared/ui/form";
import type { SubmittedSheet } from "@/shared/ui/form";
import type { SpendingVendor } from "@/types/spending";
import { toFormValues, toPayload, vendorSchema } from "./vendorSchema";
import type { VendorFormInput, VendorFormValues } from "./vendorSchema";

const TITLES = { create: "Add New Vendor", edit: "Edit Vendor", view: "View Vendor" };

interface VendorPreviewProps {
  control: Control<VendorFormInput, unknown, VendorFormValues>;
}

const VendorPreview = ({ control }: VendorPreviewProps): ReactElement => {
  const [name, phone, isActive] = useWatch({ control, name: ["name", "phone", "isActive"] });
  return (
    <div className="bg-surface rounded-lg p-4 border border-line">
      <h3 className="text-content font-medium mb-3">Preview</h3>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-content font-semibold text-lg">{name || "Vendor Name"}</h4>
          <span
            className={`px-2 py-1 rounded text-xs font-medium ${
              isActive ? "bg-green-500 text-white" : "bg-gray-500 text-white"
            }`}
          >
            {isActive ? "Active" : "Inactive"}
          </span>
        </div>

        {phone ? (
          <p className="text-content-muted text-sm">
            <strong>Phone:</strong> {phone}
          </p>
        ) : null}
      </div>
    </div>
  );
};

interface VendorModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "create" | "edit" | "view";
  /** The vendor to edit or view. */
  vendor?: SpendingVendor | null;
}

const VendorModal = ({
  isOpen,
  onClose,
  mode = "create",
  vendor = null,
}: VendorModalProps): ReactElement => {
  const notify = useNotify();
  const [addVendor] = useAddVendorMutation();
  const [updateVendor] = useUpdateVendorMutation();
  const editedVendor = mode === "create" ? null : vendor;
  const form = useZodForm(vendorSchema, {
    values: toFormValues(editedVendor),
    resetOptions: { keepDirtyValues: true },
  });

  const handleSubmit = async (values: VendorFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedVendor) {
        await updateVendor({ vendorId: editedVendor._id, ...toPayload(values, "edit") }).unwrap();
        notify.success("Vendor updated!");
      } else {
        await addVendor(toPayload(values, "create")).unwrap();
        notify.success("Vendor created!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, `Failed to ${mode} vendor`);
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={editedVendor?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={TITLES[mode]}
      submitText={mode === "create" ? "Create Vendor" : "Update Vendor"}
      readOnly={mode === "view"}
    >
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-content border-b border-line pb-2 flex items-center gap-2">
          <MdBusiness /> Basic Information
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TextField<VendorFormInput>
            name="name"
            label="Vendor Name"
            required
            placeholder="Enter vendor name"
          />
          <TextField<VendorFormInput>
            name="phone"
            type="tel"
            label={
              <>
                <MdPhone className="inline mr-1" />
                Phone
              </>
            }
            placeholder="+84 123 456 789"
          />
        </div>

        <CheckboxField<VendorFormInput> name="isActive" label="Active Vendor" />
      </div>

      <VendorPreview control={form.control} />
    </FormSheet>
  );
};

export default VendorModal;
