import { useContext } from "react";
import { V2UiContext } from "../context/V2UiContext";

export function useV2Ui() {
  const context = useContext(V2UiContext);
  if (!context) {
    throw new Error("useV2Ui must be used within V2UiProvider");
  }
  return context;
}
