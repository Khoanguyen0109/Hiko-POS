// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import RewardPrograms from "./RewardPrograms";

const { addProgram, updateProgram, enqueueSnackbar, programs } = vi.hoisted(() => ({
  addProgram: vi.fn(),
  updateProgram: vi.fn(),
  enqueueSnackbar: vi.fn(),
  programs: [
    {
      _id: "program-1",
      name: "Free bowl",
      description: "After ten dishes",
      type: "free_dish",
      dishThreshold: 10,
      cycleLength: 20,
      discountPercent: null,
      maxFreeDishValue: 50000,
      priority: 2,
      isActive: true,
      eligibleCategories: [{ _id: "category-1", name: "Tea", color: "#10B981" }],
    },
    {
      _id: "program-2",
      name: "Five percent",
      description: "",
      type: "percentage_discount",
      dishThreshold: 5,
      cycleLength: null,
      discountPercent: 5,
      maxFreeDishValue: null,
      priority: 0,
      isActive: true,
      eligibleCategories: [],
    },
  ],
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/shared/hooks/useConfirm", () => ({ useConfirm: () => vi.fn() }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetRewardProgramsQuery: () => ({ data: { data: programs }, isLoading: false }),
  useGetCategoriesQuery: () => ({
    data: [
      { _id: "category-1", name: "Tea", color: "#10B981" },
      { _id: "category-2", name: "Coffee", color: "#6B7280" },
    ],
  }),
  useAddRewardProgramMutation: () => [addProgram],
  useUpdateRewardProgramMutation: () => [updateProgram],
  useDeleteRewardProgramMutation: () => [vi.fn()],
  useToggleRewardProgramStatusMutation: () => [vi.fn()],
}));

// Without the field that belongs to the type.
const freeBowlBase = {
  id: "program-1",
  name: "Free bowl",
  description: "After ten dishes",
  type: "free_dish",
  dishThreshold: 10,
  cycleLength: 20,
  priority: 2,
  eligibleCategories: ["category-1"],
};
const freeBowl = { ...freeBowlBase, maxFreeDishValue: 50000 };
const fivePercentBase = {
  id: "program-2",
  name: "Five percent",
  description: "",
  type: "percentage_discount",
  dishThreshold: 5,
  cycleLength: null,
  priority: 0,
  eligibleCategories: [],
};
const fivePercent = { ...fivePercentBase, discountPercent: 5 };

const control = (name: string): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (!input) throw new Error(`No input ${name}`);
  return input;
};

const type = (name: string, value: string): void => {
  fireEvent.change(control(name), { target: { value } });
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^(Create|Update)$/ }));
  });
};

const openCreate = (): void => {
  render(<RewardPrograms />);
  fireEvent.click(screen.getByRole("button", { name: "New Program" }));
};

const openEdit = (index: number): void => {
  render(<RewardPrograms />);
  fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[index]);
};

beforeEach(() => {
  vi.resetAllMocks();
  addProgram.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateProgram.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a discount program with every field", async () => {
  openCreate();
  type("name", " Ten percent ");
  type("description", " After six ");
  type("dishThreshold", "6");
  type("cycleLength", "12");
  type("discountPercent", "10");
  type("priority", "1");
  fireEvent.click(screen.getByRole("button", { name: "Coffee" }));
  fireEvent.click(screen.getByRole("button", { name: "Tea" }));
  fireEvent.click(screen.getByRole("button", { name: "Coffee" }));
  await save();

  expect(addProgram).toHaveBeenCalledExactlyOnceWith({
    name: "Ten percent",
    description: "After six",
    type: "percentage_discount",
    dishThreshold: 6,
    cycleLength: 12,
    discountPercent: 10,
    priority: 1,
    eligibleCategories: ["category-1"],
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Program created!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test.each([
  [0, freeBowl],
  [1, fivePercent],
])("saves unchanged program %i with the same values", async (index, payload) => {
  openEdit(index);
  await save();
  expect(updateProgram).toHaveBeenCalledExactlyOnceWith(payload);
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Program updated!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("checks and sends only the field of the chosen type", async () => {
  openEdit(1);
  type("discountPercent", "500");
  type("type", "free_dish");
  expect(document.querySelector('[name="discountPercent"]')).toBeNull();
  type("maxFreeDishValue", "0");
  await save();
  expect(updateProgram).toHaveBeenCalledExactlyOnceWith({ ...fivePercentBase, type: "free_dish", maxFreeDishValue: 0 });
  cleanup();

  openEdit(0);
  type("maxFreeDishValue", "-5");
  type("type", "percentage_discount");
  type("discountPercent", "15");
  await save();
  expect(updateProgram).toHaveBeenLastCalledWith({ ...freeBowlBase, type: "percentage_discount", discountPercent: 15 });
});

test("clears the description, cycle and categories, and an empty priority is 0", async () => {
  openEdit(0);
  type("description", "");
  type("cycleLength", "");
  type("priority", "");
  fireEvent.click(screen.getByRole("button", { name: "Tea" }));
  await save();
  expect(updateProgram).toHaveBeenCalledExactlyOnceWith({
    ...freeBowl,
    description: "",
    cycleLength: null,
    priority: 0,
    eligibleCategories: [],
  });
});

test.each([
  ["name", ""],
  ["dishThreshold", ""],
  ["dishThreshold", "0"],
  ["dishThreshold", "2.5"],
  ["cycleLength", "4"],
  ["cycleLength", "7.5"],
  ["discountPercent", ""],
  ["discountPercent", "0"],
  ["discountPercent", "101"],
  ["discountPercent", "7.5"],
  ["priority", "-1"],
  ["priority", "0.5"],
])("refuses %s %j", async (name, value) => {
  openEdit(1);
  type(name, value);
  await save();
  expect(updateProgram).not.toHaveBeenCalled();
});

test("refuses a negative or broken maximum value", async () => {
  openEdit(0);
  type("maxFreeDishValue", "-1");
  await save();
  type("maxFreeDishValue", "0.5");
  await save();
  expect(updateProgram).not.toHaveBeenCalled();
});

test("keeps the form open when saving fails", async () => {
  updateProgram.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Server is down" } }) });
  openEdit(0);
  type("name", "Typed");
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Server is down", { variant: "error" });
  expect(control("name").value).toBe("Typed");
});

test("clears the maximum value of a free dish", async () => {
  openEdit(0);
  type("maxFreeDishValue", "");
  await save();
  expect(updateProgram).toHaveBeenCalledExactlyOnceWith({ ...freeBowlBase, maxFreeDishValue: null });
});

test("shows each broken rule at its field, and checks the cycle again when the threshold changes", async () => {
  openEdit(1);
  type("name", " ");
  type("cycleLength", "4");
  type("discountPercent", "101");
  await save();
  const errorAt = (name: string): string | null | undefined =>
    document.getElementById(control(name).getAttribute("aria-describedby") ?? "")?.textContent;
  expect(errorAt("name")).toBe("Name is required");
  expect(errorAt("cycleLength")).toBe("Cycle length cannot be less than the dish threshold");
  expect(errorAt("discountPercent")).toBe("Discount % cannot be more than 100");

  await act(async () => type("dishThreshold", "4"));
  expect(errorAt("cycleLength")).toBeUndefined();
});

test("remembers what was typed for the other type", () => {
  openEdit(1);
  type("discountPercent", "20");
  type("type", "free_dish");
  expect(control("maxFreeDishValue").value).toBe("");
  type("type", "percentage_discount");
  expect(control("discountPercent").value).toBe("20");
});

test("shows why saving failed above the fields", async () => {
  updateProgram.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Server is down" } }) });
  openEdit(0);
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Server is down");
});
