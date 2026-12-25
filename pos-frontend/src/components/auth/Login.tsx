import { useEffect } from "react";
import type { ReactElement } from "react";
import { FormProvider } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setActiveStore, setStores } from "@/redux/slices/storeSlice";
import { clearError, loginUser } from "@/redux/slices/userSlice";
import { useNotify } from "@/shared/hooks/useNotify";
import { FieldStylesContext, TextField, useZodForm } from "@/shared/ui/form";
import { setAuthData } from "@/utils/auth";
import { AUTH_FIELD_STYLES } from "./authFieldStyles";
import { LOGIN_DEFAULTS, loginSchema } from "./loginSchema";
import type { LoginFormInput, LoginFormValues } from "./loginSchema";

const Login = (): ReactElement => {
  const notify = useNotify();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { loading, error, isAuth } = useAppSelector((state) => state.user);
  const form = useZodForm(loginSchema, { defaultValues: LOGIN_DEFAULTS });

  const handleSubmit = async (values: LoginFormValues): Promise<void> => {
    try {
      const { user, stores } = await dispatch(loginUser(values)).unwrap();
      setAuthData(user);

      if (stores && stores.length > 0) {
        dispatch(setStores(stores));
        if (stores.length === 1) {
          dispatch(setActiveStore(stores[0]));
          notify.success("Login successful!");
          navigate("/");
        } else {
          notify.success("Login successful! Please select a store.");
          navigate("/select-store");
        }
      } else {
        notify.success("Login successful!");
        navigate("/");
      }
    } catch (error) {
      notify.error(error);
    }
  };

  // Clear error when component unmounts or error changes
  useEffect(() => {
    if (error) {
      dispatch(clearError());
    }
  }, [dispatch, error]);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuth) {
      navigate("/");
    }
  }, [isAuth, navigate]);

  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={AUTH_FIELD_STYLES}>
        <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          <TextField<LoginFormInput>
            name="phone"
            label="Employee Phone"
            placeholder="Enter employee phone number (10 digits)"
            required
          />
          <TextField<LoginFormInput>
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
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};

export default Login;
