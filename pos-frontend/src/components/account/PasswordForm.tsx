import { useState } from "react";
import type { ReactElement } from "react";
import { FormProvider } from "react-hook-form";
import { MdLock, MdVisibility, MdVisibilityOff } from "react-icons/md";
import { useChangePasswordMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { FieldStylesContext, TextField, useSubmitOnce, useZodForm } from "@/shared/ui/form";
import { ACCOUNT_FIELD_STYLES } from "./accountFieldStyles";
import { EMPTY_PASSWORDS, passwordSchema } from "./passwordSchema";
import type { PasswordFormValues } from "./passwordSchema";

interface PasswordFieldProps {
  name: keyof PasswordFormValues;
  label: string;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
  /** After a failed submit, checks a second field that depends on this one. */
  onChange?: () => void;
}

const PasswordField = ({ label, ...props }: PasswordFieldProps): ReactElement => {
  const [isShown, setIsShown] = useState(false);
  const Icon = isShown ? MdVisibilityOff : MdVisibility;
  return (
    <TextField<PasswordFormValues>
      {...props}
      label={label}
      type={isShown ? "text" : "password"}
      styles={{ control: "pr-10 sm:pr-12" }}
      required
      end={
        <button
          type="button"
          onClick={() => setIsShown(!isShown)}
          aria-label={`${isShown ? "Hide" : "Show"} ${label.toLowerCase()}`}
          className="absolute right-2.5 sm:right-3 top-1/2 transform -translate-y-1/2 text-content-muted hover:text-content transition-colors"
        >
          <Icon size={18} className="sm:w-5 sm:h-5" />
        </button>
      }
    />
  );
};

export const PasswordForm = (): ReactElement => {
  const notify = useNotify();
  const [changePassword, { reset: forgetRequest }] = useChangePasswordMutation();
  const form = useZodForm(passwordSchema, { defaultValues: EMPTY_PASSWORDS });

  const save = async ({ currentPassword, newPassword }: PasswordFormValues): Promise<void> => {
    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      form.reset(EMPTY_PASSWORDS);
      notify.success("Password changed successfully!");
    } catch (error) {
      notify.error(error, "Failed to change password");
    } finally {
      // The mutation hook holds the arguments of its last request, so both passwords.
      forgetRequest();
    }
  };
  const { handleSubmit, isSaving } = useSubmitOnce(form, save);

  const checkConfirmation = (): void => {
    if (form.getFieldState("confirmPassword").invalid) void form.trigger("confirmPassword");
  };

  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={ACCOUNT_FIELD_STYLES}>
        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <PasswordField
              name="currentPassword"
              label="Current Password"
              placeholder="Enter current password"
              autoComplete="current-password"
            />
            <PasswordField
              name="newPassword"
              label="New Password"
              placeholder="Enter new password (min 6 characters)"
              autoComplete="new-password"
              onChange={checkConfirmation}
            />
            <PasswordField
              name="confirmPassword"
              label="Confirm New Password"
              placeholder="Confirm new password"
              autoComplete="new-password"
            />
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              {isSaving ? (
                <>
                  <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-surface-raised border-t-transparent rounded-full animate-spin" />
                  Changing Password...
                </>
              ) : (
                <>
                  <MdLock size={14} className="sm:w-4 sm:h-4" />
                  Change Password
                </>
              )}
            </button>
          </div>
        </form>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};
