import { useId, useState } from "react";
import type { ReactElement } from "react";
import { FormProvider } from "react-hook-form";
import { MdEmail, MdPerson, MdPhone, MdSave } from "react-icons/md";
import { useUpdateOwnProfileMutation } from "@/redux/api/endpoints";
import { useAppDispatch } from "@/redux/hooks";
import { setUser } from "@/redux/slices/userSlice";
import { useNotify } from "@/shared/hooks/useNotify";
import { FieldStylesContext, TextField, useSubmitOnce, useZodForm } from "@/shared/ui/form";
import type { User } from "@/types/user";
import { ACCOUNT_FIELD_STYLES } from "./accountFieldStyles";
import { profileSchema, toFormValues, toPayload } from "./profileSchema";
import type { ProfileFormValues } from "./profileSchema";

const ICON_CLASSES = "inline mr-1.5 sm:mr-2 w-3.5 h-3.5 sm:w-4 sm:h-4";

interface ProfileFormProps {
  /** Undefined when it could not be loaded. */
  profile: User | undefined;
}

/** The own name, email and phone. The fields are disabled until "Edit Profile". */
export const ProfileForm = ({ profile }: ProfileFormProps): ReactElement => {
  const notify = useNotify();
  const dispatch = useAppDispatch();
  const roleId = useId();
  const [isEditing, setIsEditing] = useState(false);
  const [updateOwnProfile] = useUpdateOwnProfileMutation();
  const form = useZodForm(profileSchema, {
    values: toFormValues(profile),
    // The profile can refetch while it is edited.
    resetOptions: { keepDirtyValues: true },
  });

  // `resetOptions` would keep what was typed.
  const showSaved = (saved: User | undefined): void => {
    form.reset(toFormValues(saved), { keepDirtyValues: false });
    setIsEditing(false);
  };

  const save = async (values: ProfileFormValues): Promise<void> => {
    const changes = toPayload(values, profile);
    if (Object.keys(changes).length === 0) {
      notify.info("No changes detected");
      return;
    }

    try {
      const updated = (await updateOwnProfile(changes).unwrap()) as User;
      // The header shows the name of the session.
      dispatch(setUser(updated));
      // As saved: without spaces in the phone.
      showSaved(updated);
      notify.success("Profile updated successfully!");
    } catch (error) {
      notify.error(error, "Failed to update profile");
    }
  };
  const { handleSubmit, isSaving } = useSubmitOnce(form, save);

  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={ACCOUNT_FIELD_STYLES}>
        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <TextField<ProfileFormValues>
              name="name"
              label={
                <>
                  <MdPerson className={ICON_CLASSES} />
                  Full Name
                </>
              }
              disabled={!isEditing}
              required
            />
            <TextField<ProfileFormValues>
              name="email"
              type="email"
              label={
                <>
                  <MdEmail className={ICON_CLASSES} />
                  Email Address (Optional)
                </>
              }
              disabled={!isEditing}
            />
            <TextField<ProfileFormValues>
              name="phone"
              label={
                <>
                  <MdPhone className={ICON_CLASSES} />
                  Phone Number
                </>
              }
              disabled={!isEditing}
              required
            />
            <div>
              <label
                htmlFor={roleId}
                className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium"
              >
                Role
              </label>
              <input
                id={roleId}
                type="text"
                value={profile?.role || "N/A"}
                disabled
                className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-input border border-line rounded-lg text-sm text-content-muted cursor-not-allowed"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 pt-4">
            {isEditing ? (
              <>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 sm:px-6 py-2.5 sm:py-3 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  {isSaving ? (
                    <>
                      <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-surface-raised border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <MdSave size={14} className="sm:w-4 sm:h-4" />
                      Save Changes
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => showSaved(profile)}
                  disabled={isSaving}
                  className="px-4 sm:px-6 py-2.5 sm:py-3 bg-surface-input text-content rounded-lg font-medium hover:bg-line transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-4 sm:px-6 py-2.5 sm:py-3 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                <MdPerson size={14} className="sm:w-4 sm:h-4" />
                Edit Profile
              </button>
            )}
          </div>
        </form>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};
