import type { ReactElement } from "react";
import { BrowserRouter } from "react-router-dom";
import { AppLayout } from "./AppLayout";

export const App = (): ReactElement => (
  <BrowserRouter>
    <AppLayout />
  </BrowserRouter>
);
