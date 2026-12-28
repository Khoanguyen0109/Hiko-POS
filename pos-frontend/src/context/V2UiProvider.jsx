import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import {
  isV2UiEnabled,
  setV2UiEnabled as persistV2UiEnabled,
  V2_UI_STORAGE_KEY,
} from "../utils/featureFlags.js";
import { V2UiContext } from "./V2UiContext";

export function V2UiProvider({ children }) {
  const [v2UiEnabled, setV2UiEnabledState] = useState(isV2UiEnabled);

  const setV2UiEnabled = useCallback((enabled) => {
    setV2UiEnabledState(enabled);
    persistV2UiEnabled(enabled);
  }, []);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === V2_UI_STORAGE_KEY) {
        setV2UiEnabledState(event.newValue === "true");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return (
    <V2UiContext.Provider value={{ v2UiEnabled, setV2UiEnabled }}>
      {children}
    </V2UiContext.Provider>
  );
}

V2UiProvider.propTypes = {
  children: PropTypes.node.isRequired,
};
