import { useEffect } from "react";
import type { ReactElement } from "react";
import { FormProvider } from "react-hook-form";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { clearError, registerUser } from "@/redux/slices/userSlice";
import { useNotify } from "@/shared/hooks/useNotify";
import { FieldStylesContext, TextField, useZodForm } from "@/shared/ui/form";
import { AUTH_FIELD_STYLES } from "./authFieldStyles";
import { REGISTER_DEFAULTS, registerSchema, toPayload } from "./registerSchema";
import type { RegisterFormInput, RegisterFormValues } from "./registerSchema";

interface RegisterProps {
  setIsRegister: (isRegister: boolean) => void;
}

const Register = ({ setIsRegister }: RegisterProps): ReactElement => {
  const notify = useNotify();
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((state) => state.user);
  const form = useZodForm(registerSchema, { defaultValues: REGISTER_DEFAULTS });

  const handleSubmit = async (values: RegisterFormValues): Promise<void> => {
    try {
      await dispatch(registerUser(toPayload(values))).unwrap();
      notify.success("Registration successful!");
      form.reset();

      setTimeout(() => {
        setIsRegister(false);
      }, 1500);
    } catch (error) {
      notify.error(error);
    }
  };

  // Clear error when component unmounts
  useEffect(() => {
    return () => {
      if (error) {
        dispatch(clearError());
      }
    };
  }, [error, dispatch]);

  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={AUTH_FIELD_STYLES}>
        <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          <TextField<RegisterFormInput>
            name="name"
            label="Employee Name"
            placeholder="Enter employee name"
            styles={{ label: "mt-0" }}
            required
          />
          <TextField<RegisterFormInput>
            name="email"
            type="email"
            label="Employee Email (Optional)"
            placeholder="Enter employee email (optional)"
          />
          <TextField<RegisterFormInput>
            name="phone"
            label="Employee Phone"
            placeholder="Enter employee phone number (10 digits)"
            required
          />
          <TextField<RegisterFormInput>
            name="password"
            type="password"
            label="Password"
            placeholder="Enter password"
            required
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg mt-6 py-3 text-lg bg-brand text-content font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Signing up..." : "Sign up"}
          </button>
        </form>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};

export default Register;
