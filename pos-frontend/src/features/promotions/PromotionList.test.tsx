// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { DISH_SIZE } from "@/constants/order";
import { PROMOTION_TYPE, PROMOTION_TYPE_LABEL, PROMOTION_SCOPE } from "@/constants/promotion";
import type { Promotion } from "@/types/promotion";
import PromotionList from "./PromotionList";

afterEach(cleanup);

const getTypeDisplayName = (type: string): string =>
  PROMOTION_TYPE_LABEL[type as keyof typeof PROMOTION_TYPE_LABEL] || type;

const basePromotion: Promotion = {
  _id: "p1",
  store: "s1",
  name: "Happy Hour Matcha",
  code: "HH10",
  type: PROMOTION_TYPE.HAPPY_HOUR,
  discount: { percentage: 10 },
  applicableItems: PROMOTION_SCOPE.ALL_ORDER,
  specificDishes: [],
  categories: [],
  freeToppings: [],
  applicableSizes: [DISH_SIZE.MEDIUM],
  conditions: { minOrderAmount: 0, timeSlots: [], daysOfWeek: [], usageLimit: 100 },
  isActive: true,
  startDate: "2026-11-01T00:00:00.000Z",
  endDate: "2026-12-31T00:00:00.000Z",
  usageCount: 3,
  remainingUsage: 97,
  priority: 1,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

test("shows a loading state", () => {
  render(
    <PromotionList
      promotions={[]}
      loading
      pagination={null}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  expect(screen.getByText("Loading promotions...")).toBeTruthy();
});

test("shows an empty state when there are no promotions", () => {
  render(
    <PromotionList
      promotions={[]}
      loading={false}
      pagination={null}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  expect(screen.getByText("No promotions found")).toBeTruthy();
});

test("shows the type, discount, dates and the active status of a promotion within its window", () => {
  render(
    <PromotionList
      promotions={[basePromotion]}
      loading={false}
      pagination={null}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  // Both the desktop table and the mobile cards render the same promotion.
  expect(screen.getAllByText("Happy Hour Matcha").length).toBeGreaterThan(0);
  expect(screen.getAllByText("10% OFF (Medium)").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
  // Dates are shown as calendar days, not shifted by browser time.
  expect(screen.getAllByText("Nov 1, 2026").length).toBeGreaterThan(0);
});

test("shows Scheduled before the start date and Expired after the end date", () => {
  const scheduled: Promotion = { ...basePromotion, startDate: "2099-01-01T00:00:00.000Z" };
  render(
    <PromotionList
      promotions={[scheduled]}
      loading={false}
      pagination={null}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  expect(screen.getAllByText("Scheduled").length).toBeGreaterThan(0);
  cleanup();

  const expired: Promotion = { ...basePromotion, endDate: "2020-01-01T00:00:00.000Z" };
  render(
    <PromotionList
      promotions={[expired]}
      loading={false}
      pagination={null}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  expect(screen.getAllByText("Expired").length).toBeGreaterThan(0);
});

test("shows Inactive for a disabled promotion, even within its active window", () => {
  const inactive: Promotion = { ...basePromotion, isActive: false };
  render(
    <PromotionList
      promotions={[inactive]}
      loading={false}
      pagination={null}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  expect(screen.getAllByText("Inactive").length).toBeGreaterThan(0);
});

test("edit, toggle and delete call back with the promotion", () => {
  const onEdit = vi.fn();
  const onToggleStatus = vi.fn();
  const onDelete = vi.fn();
  render(
    <PromotionList
      promotions={[basePromotion]}
      loading={false}
      pagination={null}
      onEdit={onEdit}
      onDelete={onDelete}
      onToggleStatus={onToggleStatus}
      onPageChange={vi.fn()}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  fireEvent.click(screen.getAllByTitle("Edit")[0]);
  expect(onEdit).toHaveBeenCalledWith(basePromotion);

  fireEvent.click(screen.getAllByTitle("Deactivate")[0]);
  expect(onToggleStatus).toHaveBeenCalledWith("p1");

  fireEvent.click(screen.getAllByTitle("Delete")[0]);
  expect(onDelete).toHaveBeenCalledWith("p1");
});

test("renders page buttons from pagination and calls onPageChange", () => {
  const onPageChange = vi.fn();
  render(
    <PromotionList
      promotions={[basePromotion]}
      loading={false}
      pagination={{ totalPages: 3, currentPage: 2, limit: 10, totalCount: 25, hasPrev: true, hasNext: true }}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      onToggleStatus={vi.fn()}
      onPageChange={onPageChange}
      getTypeDisplayName={getTypeDisplayName}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onPageChange).toHaveBeenCalledWith(3);
});
