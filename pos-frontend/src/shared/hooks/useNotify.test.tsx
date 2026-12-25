// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { enqueueSnackbar } from "notistack";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useNotify } from "./useNotify";
import type { Notify } from "./useNotify";

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));

const getNotify = (): Notify => renderHook(() => useNotify()).result.current;

beforeEach(() => {
  vi.mocked(enqueueSnackbar).mockReset();
});

afterEach(cleanup);

test.each(["success", "info", "warning"] as const)("%s shows the message with its variant and options", (variant) => {
  const notify = getNotify();

  notify[variant]("Saved");
  expect(enqueueSnackbar).toHaveBeenLastCalledWith("Saved", { variant });

  notify[variant]("Saved", { autoHideDuration: 5000 });
  expect(enqueueSnackbar).toHaveBeenLastCalledWith("Saved", { autoHideDuration: 5000, variant });
});

test("error shows the server message, or the fallback", () => {
  const notify = getNotify();

  notify.error({ status: 400, data: "Name is taken" }, "Failed to save");
  expect(enqueueSnackbar).toHaveBeenLastCalledWith("Name is taken", { variant: "error" });

  notify.error({}, "Failed to save", { autoHideDuration: 5000 });
  expect(enqueueSnackbar).toHaveBeenLastCalledWith("Failed to save", { autoHideDuration: 5000, variant: "error" });

  notify.error("Name is required");
  expect(enqueueSnackbar).toHaveBeenLastCalledWith("Name is required", { variant: "error" });
});

test("returns the same object on every render", () => {
  const { result, rerender } = renderHook(() => useNotify());
  const first = result.current;
  rerender();
  expect(result.current).toBe(first);
});
