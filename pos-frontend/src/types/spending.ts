import type { SpendingPaymentMethod, SpendingPaymentStatus } from "@/constants/spending";

export interface SpendingCategory {
  _id: string;
  name: string;
  description?: string;
  /** Hex color, such as "#3B82F6". */
  color: string;
  isActive: boolean;
  createdAt?: string;
}

export interface SpendingVendor {
  _id: string;
  name: string;
  phone?: string;
  isActive: boolean;
  createdAt?: string;
}

/** An expense as returned by `GET /api/spending`. A deleted category or vendor comes back as null. */
export interface Spending {
  _id: string;
  title: string;
  amount: number;
  currency: string;
  category: (Pick<SpendingCategory, "_id" | "name"> & { color?: string }) | null;
  vendor?: Pick<SpendingVendor, "_id" | "name"> | null;
  vendorName?: string;
  paymentStatus: SpendingPaymentStatus;
  paymentMethod: SpendingPaymentMethod;
  /** Midnight UTC of the chosen day. Marking an expense as paid in the list stores the exact time. */
  paymentDate?: string | null;
  paymentReference?: string;
  receiptNumber?: string;
  invoiceNumber?: string;
  createdBy?: { name: string; role?: string | null };
}

export interface SpendingAnalyticsSummary {
  totalAmount: number;
  count: number;
  avgAmount: number;
}

export interface SpendingByCategoryRow {
  _id: string;
  categoryName: string;
  count: number;
  totalAmount: number;
  avgAmount: number;
}

export interface SpendingByVendorRow {
  _id: string;
  vendorName: string;
  count: number;
  totalAmount: number;
  avgAmount: number;
}

export interface SpendingMonthlyTrendRow {
  _id: { year: number; month: number } | null;
  count: number;
  totalAmount: number;
}

export interface SpendingPaymentStatusRow {
  _id: SpendingPaymentStatus;
  count: number;
  totalAmount: number;
}

export interface SpendingStoreSummaryRow {
  store?: { id?: string; _id?: string; name?: string; code?: string };
  totalAmount?: number;
  count?: number;
  pendingAmount?: number;
}

/** `GET /api/spending/analytics/reports`, for a date range or period. */
export interface SpendingAnalytics {
  summary?: SpendingAnalyticsSummary;
  spendingByCategory?: SpendingByCategoryRow[];
  spendingByVendor?: SpendingByVendorRow[];
  monthlyTrend?: SpendingMonthlyTrendRow[];
  paymentStatusBreakdown?: SpendingPaymentStatusRow[];
  /** Only present when an org admin asks for all stores. */
  storeSummaries?: SpendingStoreSummaryRow[];
  /** `"all"` when the analytics cover every store. */
  scope?: string;
}
