import { SnackbarProvider } from "notistack";
import type { ReactElement, ReactNode } from "react";
import { Provider } from "react-redux";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import { V2UiProvider } from "@/context/V2UiProvider";
import store from "@/redux/store";
import { ConfirmProvider } from "@/shared/ui/ConfirmProvider";

interface AppProvidersProps {
  children: ReactNode;
}

export const AppProviders = ({ children }: AppProvidersProps): ReactElement => (
  <ErrorBoundary>
    <Provider store={store}>
      <V2UiProvider>
        <SnackbarProvider autoHideDuration={1000}>
          <ConfirmProvider>{children}</ConfirmProvider>
        </SnackbarProvider>
      </V2UiProvider>
    </Provider>
  </ErrorBoundary>
);
