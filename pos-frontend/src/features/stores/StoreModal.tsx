import type { ReactElement, ReactNode } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { MdAccessTime, MdCode, MdLocationOn, MdPhone, MdSave, MdStore } from "react-icons/md";
import { useCreateStoreMutation, useUpdateStoreMutation } from "@/redux/api/endpoints";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setActiveStore, setStores } from "@/redux/slices/storeSlice";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { Button } from "@/shared/ui/Button";
import { FormSheet, IconLabel, SelectField, TextField, TimeField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Store } from "@/types/store";
import { storeSchemas, toCreatePayload, toFormValues, toUpdatePayload } from "./storeSchema";
import type { StoreFormInput, StoreFormValues, UpdateStorePayload } from "./storeSchema";

const FIELD_STYLES: FieldStyles = { look: "inputField" };
const SELECT_STYLES: FieldStyles = {
  look: "outlined",
  label: "mb-1",
  control: "px-3 bg-surface-input transition-colors text-sm",
};

const CURRENCY_OPTIONS = ["VND", "USD", "INR"].map((value) => ({ value, label: value }));
const TIMEZONE_OPTIONS = [
  { value: "Asia/Ho_Chi_Minh", label: "Asia/Ho Chi Minh" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata" },
  { value: "America/New_York", label: "America/New York" },
  { value: "Europe/London", label: "Europe/London" },
];

const CodeField = (): ReactElement => {
  const { control, setValue } = useFormContext<StoreFormInput>();
  const { isSubmitted } = useFormState({ control });
  return (
    <TextField<StoreFormInput>
      name="code"
      label={<IconLabel icon={<MdCode size={16} />}>Store Code</IconLabel>}
      placeholder="e.g. STORE01"
      hint="Unique identifier, auto-uppercased"
      onChange={(event) => setValue("code", event.target.value.toUpperCase(), { shouldValidate: isSubmitted })}
      required
    />
  );
};

const QrPreview = (): ReactElement | null => {
  const [bankQrImage, name] = useWatch<StoreFormInput, ["bankQrImage", "name"]>({ name: ["bankQrImage", "name"] });
  return bankQrImage ? (
    <div className="overflow-hidden rounded-lg border border-line bg-white p-2">
      <img src={bankQrImage} alt={`${name || "Store"} transfer QR`} className="mx-auto max-h-48 w-full object-contain" />
    </div>
  ) : null;
};

interface FieldGroupProps {
  title: string;
  children: ReactNode;
}

const FieldGroup = ({ title, children }: FieldGroupProps): ReactElement => (
  <div className="border-t border-line pt-4">
    <p className="text-content-muted text-xs font-medium uppercase tracking-wider mb-4">{title}</p>
    <div className="space-y-4">{children}</div>
  </div>
);

interface StoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  /** The store to edit. */
  store?: Store | null;
}

const StoreModal = ({ isOpen, onClose, mode, store = null }: StoreModalProps): ReactElement => {
  const notify = useNotify();
  const dispatch = useAppDispatch();
  const { activeStore, stores } = useAppSelector((state) => state.store);
  const [createStore] = useCreateStoreMutation();
  const [updateStore] = useUpdateStoreMutation();
  const editedStore = mode === "edit" ? store : null;
  const form = useZodForm(storeSchemas[mode], {
    values: toFormValues(editedStore),
    resetOptions: { keepDirtyValues: true },
  });

  const saveChanges = async (id: string, changes: UpdateStorePayload): Promise<void> => {
    const saved = (await updateStore({ id, ...changes }).unwrap()) as Store | undefined;
    if (!saved?._id) return;
    // The session keeps the role of the user, which the endpoint does not return.
    dispatch(setStores(stores.map((item) => (item._id === saved._id ? { ...item, ...saved, role: item.role } : item))));
    if (activeStore?._id === saved._id) {
      dispatch(setActiveStore({ ...activeStore, ...saved, role: activeStore.role }));
    }
  };

  const handleSubmit = async (values: StoreFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedStore) {
        const changes = toUpdatePayload(values, editedStore);
        if (Object.keys(changes).length === 0) {
          notify.info("No changes detected");
          return;
        }
        await saveChanges(editedStore._id, changes);
        notify.success("Store updated successfully!");
      } else {
        await createStore(toCreatePayload(values)).unwrap();
        notify.success("Store created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Operation failed");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = mode === "edit" ? "Update Store" : "Create Store";
  const busyText = mode === "edit" ? "Updating..." : "Creating...";

  return (
    <FormSheet
      form={form}
      recordKey={editedStore?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "edit" ? "Edit Store" : "Add New Store"}
      size="md"
      fieldStyles={FIELD_STYLES}
      footer={({ submitProps, isBusy }) => (
        <div className="flex items-center gap-3 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isBusy} className="flex-1">
            Cancel
          </Button>
          <Button {...submitProps} loading={isBusy} icon={<MdSave size={16} />} className="flex-1">
            {isBusy ? busyText : submitText}
          </Button>
        </div>
      )}
    >
      <TextField<StoreFormInput>
        name="name"
        label={<IconLabel icon={<MdStore size={16} />}>Store Name</IconLabel>}
        placeholder="Enter store name"
        required
      />
      {mode === "create" ? <CodeField /> : null}
      <TextField<StoreFormInput>
        name="address"
        label={<IconLabel icon={<MdLocationOn size={16} />}>Address</IconLabel>}
        placeholder="Store address"
      />
      <TextField<StoreFormInput>
        name="phone"
        type="tel"
        label={<IconLabel icon={<MdPhone size={16} />}>Phone</IconLabel>}
        placeholder="Store phone number"
      />
      <TextField<StoreFormInput>
        name="mapUrl"
        type="url"
        label={<IconLabel icon={<MdLocationOn size={16} />}>Google Maps link</IconLabel>}
        placeholder="https://maps.google.com/..."
      />

      <FieldGroup title="Bank transfer">
        <TextField<StoreFormInput> name="bankName" label="Bank name" placeholder="Techcombank" />
        <TextField<StoreFormInput>
          name="bankAccountNumber"
          label="Account number"
          placeholder="1907 4858 4830 12"
        />
        <TextField<StoreFormInput>
          name="bankAccountName"
          label="Account name"
          placeholder="HKD THE HIKO MATCHA"
        />
        <TextField<StoreFormInput>
          name="bankQrImage"
          type="url"
          label="QR image URL"
          placeholder="/bank-qr-hvb.jpg"
          hint="Image shown when this store taps Show QR"
        />
        <QrPreview />
      </FieldGroup>

      <FieldGroup title="Settings">
        <div className="grid grid-cols-2 gap-4">
          <SelectField<StoreFormInput>
            name="currency"
            label="Currency"
            options={CURRENCY_OPTIONS}
            styles={SELECT_STYLES}
          />
          <SelectField<StoreFormInput>
            name="timezone"
            label="Timezone"
            options={TIMEZONE_OPTIONS}
            styles={SELECT_STYLES}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <TimeField<StoreFormInput>
            name="openTime"
            label={<IconLabel icon={<MdAccessTime size={16} />}>Open Time</IconLabel>}
          />
          <TimeField<StoreFormInput>
            name="closeTime"
            label={<IconLabel icon={<MdAccessTime size={16} />}>Close Time</IconLabel>}
          />
        </div>
      </FieldGroup>
    </FormSheet>
  );
};

export default StoreModal;
