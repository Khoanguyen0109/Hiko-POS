import type { ReactElement, ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { FaUserTag } from "react-icons/fa";
import { MdAttachMoney, MdEmail, MdLock, MdPerson, MdPhone, MdSave } from "react-icons/md";
import { USER_ROLE, USER_ROLE_LABEL } from "@/constants/roles";
import { useCreateMemberMutation, useUpdateMemberMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { Button } from "@/shared/ui/Button";
import { FormSheet, NumberField, SelectField, TextField, useZodForm } from "@/shared/ui/form";
import type { FieldStyles, SubmittedSheet } from "@/shared/ui/form";
import type { Member } from "@/types/member";
import { memberSchemas, toCreatePayload, toFormValues, toUpdatePayload } from "./memberSchema";
import type { MemberFormInput, MemberFormValues } from "./memberSchema";

const FIELD_STYLES: FieldStyles = { look: "inputField" };

const ROLE_OPTIONS = [
  {
    value: USER_ROLE.ADMIN,
    label: USER_ROLE_LABEL[USER_ROLE.ADMIN],
    description: "Full access to all features",
  },
  {
    value: USER_ROLE.STORE_MANAGER,
    label: USER_ROLE_LABEL[USER_ROLE.STORE_MANAGER],
    description: "Full access to assigned stores",
  },
  {
    value: USER_ROLE.USER,
    label: USER_ROLE_LABEL[USER_ROLE.USER],
    description: "Basic access to orders and menu",
  },
];

interface IconLabelProps {
  icon: ReactNode;
  children: ReactNode;
}

const IconLabel = ({ icon, children }: IconLabelProps): ReactElement => (
  <>
    <span className="inline mr-2 text-base">{icon}</span>
    {children}
  </>
);

const RoleField = (): ReactElement => {
  const role = useWatch<MemberFormInput, "role">({ name: "role" });
  const description = ROLE_OPTIONS.find((option) => option.value === role)?.description;
  return (
    <SelectField<MemberFormInput>
      name="role"
      label={<IconLabel icon={<FaUserTag size={16} />}>Role</IconLabel>}
      options={ROLE_OPTIONS}
      placeholder="Select a role"
      hint={description ? `${role}: ${description}` : "Choose the appropriate role for this member"}
      required
    />
  );
};

interface MemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  /** The member to edit. */
  member?: Member | null;
}

const MemberModal = ({ isOpen, onClose, mode, member = null }: MemberModalProps): ReactElement => {
  const notify = useNotify();
  const [createMember] = useCreateMemberMutation();
  const [updateMember] = useUpdateMemberMutation();
  const editedMember = mode === "edit" ? member : null;
  const form = useZodForm(memberSchemas[mode], { values: toFormValues(editedMember) });

  const handleSubmit = async (values: MemberFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      if (editedMember) {
        const changes = toUpdatePayload(values, editedMember);
        if (Object.keys(changes).length === 0) {
          notify.info("No changes detected");
          return;
        }
        await updateMember({ id: editedMember._id, ...changes }).unwrap();
        notify.success("Member updated successfully!");
      } else {
        await createMember(toCreatePayload(values)).unwrap();
        notify.success("Member created successfully!");
      }
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Operation failed");
      sheet.showError(message);
      notify.error(message);
    }
  };

  const submitText = mode === "edit" ? "Update Member" : "Create Member";
  const busyText = mode === "edit" ? "Updating..." : "Creating...";

  return (
    <FormSheet
      form={form}
      recordKey={editedMember?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "edit" ? "Edit Member" : "Add New Member"}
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
      <TextField<MemberFormInput>
        name="name"
        label={<IconLabel icon={<MdPerson size={16} />}>Full Name</IconLabel>}
        placeholder="Enter full name"
        required
      />
      <TextField<MemberFormInput>
        name="email"
        type="email"
        label={<IconLabel icon={<MdEmail size={16} />}>Email Address (Optional)</IconLabel>}
        placeholder="Enter email address (optional)"
      />
      <TextField<MemberFormInput>
        name="phone"
        type="tel"
        label={<IconLabel icon={<MdPhone size={16} />}>Phone Number</IconLabel>}
        placeholder="Enter phone number (10 digits)"
        // Otherwise the browser offers the login of the admin for the new account.
        autoComplete={mode === "create" ? "off" : undefined}
        required
      />
      {mode === "create" ? (
        <TextField<MemberFormInput>
          name="password"
          type="password"
          label={<IconLabel icon={<MdLock size={16} />}>Password</IconLabel>}
          placeholder="Enter password (min 6 characters)"
          autoComplete="new-password"
          hint="Minimum 6 characters required"
          required
        />
      ) : null}
      <RoleField />
      <NumberField<MemberFormInput>
        name="salary"
        label={<IconLabel icon={<MdAttachMoney size={16} />}>Salary</IconLabel>}
        placeholder="Enter salary amount"
        hint="Monthly salary in your currency"
        min="0"
        step="0.01"
      />
    </FormSheet>
  );
};

export default MemberModal;
