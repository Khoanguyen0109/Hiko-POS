import { describe, expect, it } from "vitest";
import { cn } from "./cn";

// Tailwind scans this file, so use only classes the app already uses.
describe("cn", () => {
  it("joins classes and drops falsy values", () => {
    expect(cn("flex", false, null, undefined, ["gap-2", { hidden: false, "w-full": true }])).toBe(
      "flex gap-2 w-full"
    );
  });

  it("lets a later class override an earlier one", () => {
    expect(cn("p-4", "p-2")).toBe("p-2");
  });

  it("lets a later token class override an earlier one", () => {
    expect(cn("bg-surface", "bg-surface-input")).toBe("bg-surface-input");
    expect(cn("border-line", "border-line-strong")).toBe("border-line-strong");
    expect(cn("text-content", "text-content-muted")).toBe("text-content-muted");
    expect(cn("text-content-muted", "text-accent")).toBe("text-accent");
  });

  it("keeps token classes that set different properties", () => {
    expect(cn("text-sm text-content", "border border-line")).toBe(
      "text-sm text-content border border-line"
    );
  });

  it("treats an opacity modifier as the same property", () => {
    expect(cn("bg-brand", "bg-brand/10")).toBe("bg-brand/10");
  });

  it("only compares classes of the same variant", () => {
    expect(cn("bg-surface hover:bg-line", "hover:bg-brand-hover")).toBe("bg-surface hover:bg-brand-hover");
  });
});
