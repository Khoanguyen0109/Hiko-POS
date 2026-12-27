// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { makePartial } from "@/shared/ui/form/partialInput.testUtils";
import CampaignManager from "./CampaignManager";

const { addCampaign, updateCampaign, enqueueSnackbar, campaign } = vi.hoisted(() => ({
  addCampaign: vi.fn(),
  updateCampaign: vi.fn(),
  enqueueSnackbar: vi.fn(),
  campaign: {
    _id: "campaign-1",
    name: "Winter Spin",
    slug: "winter-spin",
    description: "Spin and win",
    // One day in Vietnam.
    startDate: "2026-12-25T17:00:00.000Z",
    endDate: "2026-12-26T16:59:59.999Z",
    maxPlaysPerPhone: 2,
    isActive: true,
    wheelSlots: [
      { _id: "s1", label: "15% Off", rewardType: "percentage_discount", discountPercent: 15, weight: 20, color: "#b9d77a" },
      { _id: "s2", label: "Free Tea", rewardType: "free_product", freeDish: { _id: "dish-2", name: "Tea" }, weight: 30, color: "#016d3b" },
      { _id: "s3", label: "Try Again", rewardType: "no_prize", weight: 50, color: "#5d6b63" },
    ],
  },
}));

vi.mock("notistack", () => ({ enqueueSnackbar }));
vi.mock("@/shared/hooks/useConfirm", () => ({ useConfirm: () => vi.fn() }));
vi.mock("@/redux/api/endpoints", () => ({
  useGetCampaignsQuery: () => ({ data: { data: [campaign] }, isLoading: false }),
  useAddCampaignMutation: () => [addCampaign],
  useUpdateCampaignMutation: () => [updateCampaign],
  useDeactivateCampaignMutation: () => [vi.fn()],
  useGetDishesQuery: () => ({
    data: [
      { _id: "dish-1", name: "Latte" },
      { _id: "dish-2", name: "Tea" },
    ],
  }),
}));

const slots = [
  { label: "15% Off", rewardType: "percentage_discount", discountPercent: 15, weight: 20, color: "#b9d77a" },
  { label: "Free Tea", rewardType: "free_product", freeDish: "dish-2", weight: 30, color: "#016d3b" },
  { label: "Try Again", rewardType: "no_prize", weight: 50, color: "#5d6b63" },
];
const savedCampaign = {
  campaignId: "campaign-1",
  name: "Winter Spin",
  slug: "winter-spin",
  description: "Spin and win",
  startDate: "2026-12-26",
  endDate: "2026-12-26",
  maxPlaysPerPhone: 2,
  isActive: true,
  wheelSlots: slots,
};

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const controls = (label: string): Control[] =>
  [...screen.getByRole("dialog").querySelectorAll("label")]
    .filter((element) => element.textContent?.replace(" *", "") === label)
    .map((element) => {
      const input = element.parentElement?.querySelector<Control>('input:not([type="color"]), select, textarea');
      if (!input) throw new Error(`No input for ${label}`);
      return input;
    });

/** `index` counts the inputs with the same label, so it is not always the number of the slot. */
const type = (label: string, value: string, index = 0): void => {
  fireEvent.change(controls(label)[index], { target: { value } });
};

const save = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^(Create|Update) Campaign$/ }));
  });
};

const openCreate = (): void => {
  render(<CampaignManager />);
  fireEvent.click(screen.getByRole("button", { name: "New Campaign" }));
};

const openEdit = (): void => {
  render(<CampaignManager />);
  fireEvent.click(screen.getByRole("button", { name: /Edit/ }));
};

beforeEach(() => {
  vi.resetAllMocks();
  addCampaign.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  updateCampaign.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

afterEach(cleanup);

test("creates a campaign of one day with every field", async () => {
  openCreate();
  type("Name", " Summer Spin! ");
  type("Description", " Win a drink ");
  type("Start date", "2027-01-01");
  type("End date", "2027-01-01");
  type("Max plays per phone", "3");
  fireEvent.click(screen.getByRole("checkbox"));
  type("Free dish", "dish-1");
  await save();

  expect(addCampaign).toHaveBeenCalledExactlyOnceWith({
    name: "Summer Spin!",
    slug: "summer-spin",
    description: "Win a drink",
    startDate: "2027-01-01",
    endDate: "2027-01-01",
    maxPlaysPerPhone: 3,
    isActive: false,
    wheelSlots: [
      { label: "10% Off", rewardType: "percentage_discount", discountPercent: 10, weight: 20, color: "#b9d77a" },
      { label: "Free Drink", rewardType: "free_product", freeDish: "dish-1", weight: 10, color: "#016d3b" },
      { label: "Try Again", rewardType: "no_prize", weight: 70, color: "#5d6b63" },
    ],
  });
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Campaign created successfully!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("saves an unchanged campaign with the same days and slots", async () => {
  openEdit();
  await save();
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith(savedCampaign);
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Campaign updated successfully!", { variant: "success" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the slug follows the name until it is typed", () => {
  openCreate();
  type("Name", "Summer  Spin 2027!");
  expect(controls("Slug")[0].value).toBe("summer-spin-2027");
  expect(screen.getByText("Spin link: https://hikomatcha.com/spin/summer-spin-2027")).toBeTruthy();
  type("Slug", "SUMMER");
  expect(controls("Slug")[0].value).toBe("summer");
  type("Name", "Winter Spin");
  expect(controls("Slug")[0].value).toBe("summer");
  cleanup();

  openEdit();
  type("Name", "Spring Spin");
  expect(controls("Slug")[0].value).toBe("winter-spin");
});

test("removing a slot keeps the values of the others", async () => {
  openEdit();
  type("Label", "Nothing", 2);
  type("Weight", "60", 2);
  fireEvent.click(screen.getAllByTitle("Remove slot")[0]);
  expect(controls("Label").map(({ value }) => value)).toEqual(["Free Tea", "Nothing"]);
  expect(controls("Free dish")[0].value).toBe("dish-2");
  expect(screen.getAllByTitle<HTMLButtonElement>("Remove slot").every(({ disabled }) => disabled)).toBe(true);

  fireEvent.click(screen.getByRole("button", { name: "Add slot" }));
  type("Label", "Small prize", 2);
  type("Reward type", "percentage_discount", 2);
  type("Discount %", "5");
  await save();
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith({
    ...savedCampaign,
    wheelSlots: [
      slots[1],
      { ...slots[2], label: "Nothing", weight: 60 },
      { label: "Small prize", rewardType: "percentage_discount", discountPercent: 5, weight: 10, color: "#d7b75a" },
    ],
  });
});

test("a slot only checks and sends the value of its reward type, and remembers the other", async () => {
  openEdit();
  type("Discount %", "500");
  type("Reward type", "free_product");
  type("Free dish", "dish-1");
  await save();
  const { label, weight, color } = slots[0];
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith({
    ...savedCampaign,
    wheelSlots: [{ label, weight, color, rewardType: "free_product", freeDish: "dish-1" }, slots[1], slots[2]],
  });
  cleanup();

  openEdit();
  type("Discount %", "25");
  type("Reward type", "no_prize");
  expect(screen.getByRole("dialog").textContent).not.toContain("Discount %");
  type("Reward type", "percentage_discount");
  expect(controls("Discount %")[0].value).toBe("25");
});

test("shows the total weight and the chance of each slot", () => {
  openEdit();
  type("Weight", "", 0);
  type("Weight", "10", 1);
  expect(screen.getByText(/Total weight: 60/)).toBeTruthy();
  expect(screen.getAllByText(/chance$/).map((element) => element.textContent)).toEqual([
    "0.0% chance",
    "16.7% chance",
    "83.3% chance",
  ]);
});

test("both color inputs change the same color", async () => {
  openEdit();
  const pickers = screen.getByRole("dialog").querySelectorAll<HTMLInputElement>('input[type="color"]');
  fireEvent.change(pickers[0], { target: { value: "#112233" } });
  expect(controls("Color")[0].value).toBe("#112233");
  type("Color", "#AABBCC", 1);
  expect(pickers[1].value).toBe("#aabbcc");
  await save();
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith({
    ...savedCampaign,
    wheelSlots: [{ ...slots[0], color: "#112233" }, { ...slots[1], color: "#AABBCC" }, slots[2]],
  });
});

test.each([
  ["Name", " "],
  ["Slug", ""],
  ["Slug", "winter spin"],
  ["Max plays per phone", "0"],
  ["Max plays per phone", "1.5"],
  ["Label", " "],
  ["Color", "red"],
  ["Color", ""],
  ["Weight", ""],
  ["Weight", "0"],
  ["Weight", "2.5"],
  ["Discount %", ""],
  ["Discount %", "0"],
  ["Discount %", "-1"],
  ["Discount %", "101"],
  ["Discount %", "12.5"],
  ["Free dish", ""],
])("refuses %s %j", async (label, value) => {
  openEdit();
  type(label, value);
  await save();
  expect(updateCampaign).not.toHaveBeenCalled();
});

test("an empty maximum of plays is saved as 1", async () => {
  openEdit();
  type("Max plays per phone", "");
  await save();
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith({ ...savedCampaign, maxPlaysPerPhone: 1 });
});

test("keeps the form open when saving fails", async () => {
  updateCampaign.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Campaign slug already exists" } }) });
  openEdit();
  type("Name", "Typed");
  await save();
  expect(enqueueSnackbar).toHaveBeenCalledExactlyOnceWith("Campaign slug already exists", { variant: "error" });
  expect(controls("Name")[0].value).toBe("Typed");
});

test("shows the errors of each slot, and only sends a repaired campaign", async () => {
  openEdit();
  type("Label", "", 2);
  type("Weight", "0", 1);
  type("Discount %", "101");
  type("Free dish", "");
  type("Color", "red", 2);
  await save();
  const errorAt = (label: string, index = 0): string | null | undefined =>
    document.getElementById(controls(label)[index].getAttribute("aria-describedby") ?? "")?.textContent;
  expect(errorAt("Label", 2)).toBe("Label is required");
  expect(errorAt("Weight", 1)).toBe("Weight must be at least 1");
  expect(errorAt("Discount %")).toBe("Discount % cannot be more than 100");
  expect(errorAt("Free dish")).toBe("Free dish is required");
  expect(errorAt("Color", 2)).toBe("Valid hex color required");
  expect(errorAt("Label", 0)).toBeUndefined();

  // The errors stay with their slot when one before it is removed.
  await act(async () => {
    fireEvent.click(screen.getAllByTitle("Remove slot")[0]);
  });
  expect(errorAt("Weight", 0)).toBe("Weight must be at least 1");
  expect(errorAt("Label", 1)).toBe("Label is required");

  await act(async () => {
    type("Label", "Nothing", 1);
    type("Weight", "30", 0);
    type("Free dish", "dish-2");
    type("Color", "#5d6b63", 1);
  });
  await save();
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith({
    ...savedCampaign,
    wheelSlots: [slots[1], { ...slots[2], label: "Nothing" }],
  });
});

test("clears the dates and the description of a campaign", async () => {
  openEdit();
  type("Start date", "");
  type("End date", "");
  type("Description", "");
  await save();
  expect(updateCampaign).toHaveBeenCalledExactlyOnceWith({
    ...savedCampaign,
    description: "",
    startDate: null,
    endDate: null,
  });
});

test.each(["Start date", "End date"])("refuses a partly erased %s instead of clearing it", async (label) => {
  openEdit();
  makePartial(controls(label)[0] as HTMLInputElement);
  await save();
  expect(updateCampaign).not.toHaveBeenCalled();
  expect(screen.getByText("Enter a valid date")).toBeTruthy();
});

test("a slug that is typed in capitals after a failed save repairs the error", async () => {
  openCreate();
  await save();
  expect(screen.getByText("Slug is required")).toBeTruthy();
  await act(async () => type("Slug", "SUMMER"));
  expect(controls("Slug")[0].value).toBe("summer");
  expect(screen.queryByText("Slug is required")).toBeNull();
});

test("a weight that is no number counts as 0", () => {
  openEdit();
  makePartial(controls("Weight")[0] as HTMLInputElement);
  expect(screen.getByText(/Total weight: 80/)).toBeTruthy();
  expect(screen.getAllByText(/chance$/)[0].textContent).toBe("0.0% chance");
});

test("removing a slot moves the focus to the next one, or to the button that adds one", async () => {
  openEdit();
  fireEvent.click(screen.getByRole("button", { name: "Add slot" }));
  fireEvent.click(screen.getByRole("button", { name: "Add slot" }));
  const remove = async (index: number): Promise<void> => {
    await act(async () => {
      fireEvent.click(screen.getAllByTitle("Remove slot")[index]);
    });
  };
  await remove(1);
  expect(document.activeElement).toBe(screen.getAllByTitle("Remove slot")[1]);
  await remove(3);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add slot" }));

  // With two slots left, neither can be removed.
  await remove(0);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add slot" }));
});

test("checks the end date again when the start date changes", async () => {
  openEdit();
  type("Start date", "2026-12-27");
  await save();
  expect(screen.getByText("End date cannot be before the start date")).toBeTruthy();
  await act(async () => type("Start date", "2026-12-26"));
  expect(screen.queryByText("End date cannot be before the start date")).toBeNull();
});

test("a name that is typed after a failed save also repairs the slug", async () => {
  openCreate();
  await save();
  expect(screen.getByText("Slug is required")).toBeTruthy();
  await act(async () => type("Name", "Summer"));
  expect(screen.queryByText("Slug is required")).toBeNull();
  expect(screen.queryByText("Name is required")).toBeNull();
});

test("shows why saving failed above the fields", async () => {
  updateCampaign.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: "Campaign slug already exists" } }) });
  openEdit();
  await save();
  expect(screen.getByRole("alert").textContent).toBe("Campaign slug already exists");
});

test("closes a campaign that was opened again during its save, because it shows the old values", async () => {
  let finish = (): void => undefined;
  updateCampaign.mockReturnValue({ unwrap: () => new Promise<void>((resolve) => (finish = resolve)) });
  openEdit();
  type("Name", "Spring Spin");
  await save();
  fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
  expect(screen.queryByRole("dialog")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /Edit/ }));
  expect(controls("Name")[0].value).toBe("Winter Spin");
  expect(controls("Name")[0].matches(":disabled")).toBe(true);
  await act(async () => finish());
  expect(screen.queryByRole("dialog")).toBeNull();
});
