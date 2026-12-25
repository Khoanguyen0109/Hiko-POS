// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { StatusBadge } from "./StatusBadge";

afterEach(cleanup);

test.each([
  ["READY", "Ready to serve"],
  ["lost", "lost"],
  [null, "Unknown"],
  [undefined, "Unknown"],
])("shows the status %s as %s", (status, text) => {
  expect(render(<StatusBadge status={status} />).container.textContent).toBe(text);
});
