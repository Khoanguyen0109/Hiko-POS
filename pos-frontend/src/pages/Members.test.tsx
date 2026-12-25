// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import Members from "./Members";

const members = [
  { _id: "m1", name: "Lan", phone: "0900000001", role: "User", createdAt: "2026-12-01T00:00:00.000Z" },
  { _id: "m2", name: "Minh", phone: "0900000002", email: "minh@example.com", role: "User", createdAt: "2026-12-01T00:00:00.000Z" },
];

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/shared/hooks/useAuthRole", () => ({ useAuthRole: () => ({ isAdmin: true }) }));
vi.mock("@/components/shared/FeaturePageHeader", () => ({
  default: ({ children }: { children: ReactNode }) => <header>{children}</header>,
}));
vi.mock("@/redux/api/endpoints", () => ({
  useGetAllMembersQuery: () => ({ data: members, refetch: vi.fn() }),
  useDeleteMemberMutation: () => [vi.fn(), {}],
  useToggleMemberActiveStatusMutation: () => [vi.fn(), {}],
  useCreateMemberMutation: () => [vi.fn(), {}],
  useUpdateMemberMutation: () => [vi.fn(), {}],
  useGetAllStoresQuery: () => ({}),
  useUpdateMemberStoresMutation: () => [vi.fn(), {}],
}));

afterEach(cleanup);

test("searches by email when a member has none", () => {
  render(<Members />);
  expect(screen.getByRole("heading", { name: "Lan" })).toBeTruthy();

  fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: "minh@" } });
  expect(screen.getByRole("heading", { name: "Minh" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Lan" })).toBeNull();
});

test("shows no email row for a member without an email", () => {
  render(<Members />);
  // The rows are email, phone and salary.
  const rowsAround = (phone: string): number | undefined =>
    screen.getByText(phone).parentElement?.parentElement?.childElementCount;
  expect(rowsAround("0900000001")).toBe(2);
  expect(rowsAround("0900000002")).toBe(3);
  expect(screen.getByText("minh@example.com")).toBeTruthy();
});
