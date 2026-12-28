import { screen } from "@testing-library/react";
import { buttonsNear, byTitle } from "./editedRecord.testUtils";
import type { PageCase } from "./editedRecord.testUtils";
import CampaignManager from "@/features/campaigns/CampaignManager";
import Categories from "@/features/catalog/categories/Categories";
import Members from "@/features/members/Members";
import PromotionManager from "@/features/promotions/PromotionManager";
import RewardPrograms from "@/features/rewards/RewardPrograms";
import ShiftTemplates from "@/features/schedule/ShiftTemplates";
import SpendingManager from "@/features/spending/SpendingManager";
import StorageItems from "@/features/storage/StorageItems";
import Stores from "@/features/stores/Stores";
import Suppliers from "@/features/storage/Suppliers";
import Tickets from "@/features/tickets/Tickets";
import Toppings from "@/features/catalog/toppings/Toppings";

const contact = { name: "Farm", phone: "0901", isActive: true };

export const CASES: PageCase[] = [
  {
    name: "supplier",
    Page: Suppliers,
    url: "/api/storage/supplier",
    record: { ...contact, _id: "r1" },
    editButton: byTitle("Edit supplier"),
    changed: [/^Supplier Name/, "name", "New farm"],
    typed: [/Phone/, "phone", "0909"],
  },
  {
    name: "ticket",
    Page: Tickets,
    url: "/api/ticket",
    record: { _id: "r1", title: "Kind", score: 1, note: "", member: { _id: "m1", name: "Minh" } },
    tab: "Tickets",
    editButton: () => buttonsNear("Kind", ".px-4")[0],
    changed: [/^Title/, "title", "Very kind"],
    typed: [/Note/, "note", "Helped a guest"],
  },
  {
    name: "member",
    Page: Members,
    url: "/api/member/",
    record: { _id: "r1", name: "Minh", phone: "0901234567", role: "User", salary: 1, isActive: true },
    editButton: byTitle("Edit Member"),
    changed: [/^Full Name/, "name", "Minh Anh"],
    sendsOnlyTyped: true,
    typed: [/^Email/, "email", "minh@example.com"],
  },
  {
    name: "shift template",
    Page: ShiftTemplates,
    url: "/api/shift-template",
    record: { _id: "r1", name: "Morning", shortName: "MOR", startTime: "07:00", endTime: "12:00", color: "#FF6B6B" },
    editButton: byTitle("Edit"),
    changed: [/^Shift Name/, "name", "Early"],
    typed: [/^Description/, "description", "Opens the store"],
  },
  {
    name: "dish category",
    Page: Categories,
    url: "/api/category",
    record: { _id: "r1", name: "Tea", color: "#b73e3e", isActive: true },
    editButton: byTitle("Edit category"),
    changed: [/^Category Name/, "name", "Matcha"],
    typed: [/^Description/, "description", "Hot and cold"],
  },
  {
    name: "expense",
    Page: SpendingManager,
    url: "/api/spending",
    record: {
      _id: "r1",
      title: "Milk",
      amount: 1000,
      category: { _id: "c1", name: "Food" },
      paymentStatus: "pending",
      paymentMethod: "cash",
    },
    editButton: byTitle("Edit"),
    changed: [/^Title/, "title", "Oat milk"],
    typed: [/^Payment Reference/, "paymentReference", "REF1"],
  },
  {
    name: "spending category",
    Page: SpendingManager,
    url: "/api/spending/categories",
    record: { _id: "r1", name: "Food", color: "#3B82F6", isActive: true },
    tab: "Categories",
    editButton: () => buttonsNear("Food", ".p-6")[0],
    changed: [/^Category Name/, "name", "Groceries"],
    typed: [/^Description/, "description", "For the kitchen"],
  },
  {
    name: "vendor",
    Page: SpendingManager,
    url: "/api/spending/vendors",
    record: { ...contact, _id: "r1" },
    tab: "Vendors",
    editButton: () => buttonsNear("Farm", ".p-6")[1],
    changed: [/^Vendor Name/, "name", "New farm"],
    typed: [/Phone/, "phone", "0909"],
  },
  {
    name: "campaign",
    Page: CampaignManager,
    url: "/api/campaign",
    record: {
      _id: "r1",
      name: "Spin",
      slug: "spin",
      isActive: true,
      maxPlaysPerPhone: 1,
      wheelSlots: ["A", "B", "C"].map((label) => ({ label, rewardType: "no_prize", weight: 10, color: "#ffffff" })),
    },
    editButton: byTitle("Edit"),
    changed: [/^Name/, "name", "Summer spin"],
    typed: [/^Description/, "description", "For June"],
  },
  {
    name: "reward program",
    Page: RewardPrograms,
    url: "/api/reward-program",
    record: {
      _id: "r1",
      name: "Loyal",
      type: "percentage_discount",
      dishThreshold: 5,
      discountPercent: 10,
      priority: 0,
      isActive: true,
      eligibleCategories: [],
    },
    editButton: () => screen.getByRole("button", { name: "Edit" }),
    changed: [/^Name/, "name", "Very loyal"],
    typed: [/^Description/, "description", "Every fifth"],
  },
  {
    name: "store",
    Page: Stores,
    url: "/api/store",
    record: { _id: "r1", name: "Hiko", code: "HK1", address: "", phone: "", isActive: true },
    editButton: byTitle("Edit Store"),
    changed: [/^Store Name/, "name", "Hiko 2"],
    sendsOnlyTyped: true,
    typed: [/^Address/, "address", "1 Main Street"],
  },
  {
    name: "storage item",
    Page: StorageItems,
    url: "/api/storage/item",
    record: { _id: "r1", name: "Milk", code: "MLK", category: "Dairy", unit: "kg", currentStock: 1, minStock: 0, maxStock: 9, isActive: true },
    editButton: byTitle("Edit"),
    changed: [/^Item Name/, "name", "Oat milk"],
    typed: [/^Description/, "description", "Cold"],
  },
  {
    name: "topping",
    Page: Toppings,
    url: "/api/topping",
    record: { _id: "r1", name: "Pearls", price: 5000, category: "Kem", description: "", isAvailable: true },
    editButton: () => buttonsNear("Pearls", ".p-4")[2],
    changed: [/Name/, "name", "Black pearls"],
    typed: [/Description/, "description", "Chewy"],
  },
  {
    name: "promotion",
    Page: PromotionManager,
    url: "/api/promotion",
    record: {
      _id: "r1",
      name: "Weekend",
      code: "WE20",
      type: "order_percentage",
      discountType: "percentage",
      discount: { percentage: 20 },
      applicableItems: "all_order",
      conditions: { timeSlots: [{ start: "08:00", end: "10:30" }] },
      isActive: true,
      startDate: "2027-01-01T00:00:00.000Z",
      endDate: "2027-01-31T16:59:59.999Z",
      priority: 1,
      usageCount: 0,
    },
    editButton: byTitle("Edit"),
    changed: [/^Promotion Name/, "name", "Every weekend"],
    typed: [/^Description/, "description", "Sat and Sun"],
  },
];

/** The case with a name. */
export const getCase = (name: string): PageCase => {
  const pageCase = CASES.find((candidate) => candidate.name === name);
  if (!pageCase) throw new Error(`No case ${name}`);
  return pageCase;
};
