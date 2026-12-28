import { act, render } from "@testing-library/react";
import { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import type { ReactElement } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { USER_ROLE } from "@/constants/roles";
import type { UserRole } from "@/constants/roles";
import { V2UiProvider } from "@/context/V2UiProvider";
import { axiosWrapper } from "@/https/axiosWrapper";
import { baseApi, TAG_TYPES } from "@/redux/api/baseApi";
import { setActiveStore } from "@/redux/slices/storeSlice";
import { removeUser, setUser } from "@/redux/slices/userSlice";
import store from "@/redux/store";
import { ConfirmProvider } from "@/shared/ui/ConfirmProvider";
import type { SessionStore } from "@/types/store";
import { setAuthData } from "@/utils/auth";

export interface ApiRequest {
  /** In lower case, such as "get". */
  method: string;
  url: string;
  params: Record<string, unknown>;
  body: unknown;
}

/** Stands in for the backend: `answer` gives the `data` of a response (a list without one), and may throw or wait. */
export const answerRequests = (answer: (request: ApiRequest) => unknown): void => {
  axiosWrapper.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const respond = (status: number, data: unknown): AxiosResponse => ({
      data,
      status,
      statusText: "",
      headers: {},
      config,
    });
    const body: unknown = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
    try {
      const data = await answer({
        method: config.method ?? "get",
        url: config.url ?? "",
        params: (config.params ?? {}) as Record<string, unknown>,
        body,
      });
      return respond(200, { success: true, data: data === undefined ? [] : data });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed";
      throw new AxiosError(message, undefined, config, undefined, respond(400, { message }));
    }
  };
};

/** Signs in, in the session and in the profile that is saved for the next visit. */
const signIn = (role: UserRole, savedRole: UserRole): void => {
  const user = { _id: "u1", name: "Lan", phone: "0900000001", isActive: true };
  setAuthData({ ...user, role: savedRole });
  store.dispatch(setUser({ ...user, role }));
};

interface PageOptions {
  role?: UserRole;
  /** Role in the saved profile, when it is older than the session. */
  savedRole?: UserRole;
  /** None without this. */
  activeStore?: SessionStore;
  /** Route pattern and the address to open, for a page that reads parameters. */
  path?: string;
  address?: string;
}

/** Asks the fake backend again for everything that the page shows, as after a change elsewhere. */
export const refetchAll = async (): Promise<void> => {
  await act(async () => {
    store.dispatch(baseApi.util.invalidateTags(TAG_TYPES));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

/** Renders a page with the real store, and waits for its first requests. */
export const renderPage = async (
  page: ReactElement,
  { role = USER_ROLE.ADMIN, savedRole = role, activeStore, path = "/", address = path }: PageOptions = {}
): Promise<ReturnType<typeof render>> => {
  // Also forgets the unsaved documents of an earlier test.
  store.dispatch(removeUser());
  store.dispatch(setActiveStore(activeStore ?? null));
  store.dispatch(baseApi.util.resetApiState());
  signIn(role, savedRole);
  const view = render(
    <Provider store={store}>
      <V2UiProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[address]}>
            <Routes>
              <Route path={path} element={page} />
              <Route path="*" element={null} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </V2UiProvider>
    </Provider>
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return view;
};
