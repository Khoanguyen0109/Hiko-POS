import { expect, test } from "vitest";
import { nodeTitleSchema } from "./nodeTitleSchema";

const error = (title: string): string | undefined => nodeTitleSchema.safeParse({ title }).error?.issues[0].message;

test("the title has 1 to 200 characters, without the spaces around it", () => {
  expect(error("  ")).toBe("Title is required");
  expect(error("A")).toBeUndefined();
  expect(error(` ${"a".repeat(200)} `)).toBeUndefined();
  expect(error("a".repeat(201))).toBe("Title must be 200 characters or fewer");
});
