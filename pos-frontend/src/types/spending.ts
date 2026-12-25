import type { SpendingPaymentMethod, SpendingPaymentStatus } from "@/constants/spending";

export interface SpendingCategory {
  _id: string;
  name: string;
  description?: string;
  /** Hex color, such as "#3B82F6". */
  color: string;
  isActive: boolean;
}

export interface SpendingVendor {
  _id: string;
  name: string;
  phone?: string;
  isActive: boolean;
}

/** An expense as returned by `GET /api/spending`. A deleted category or vendor comes back as null. */
export interface Spending {
  _id: string;
  title: string;
  amount: number;
  currency: string;
  category: Pick<SpendingCategory, "_id" | "name"> | null;
  vendor?: Pick<SpendingVendor, "_id" | "name"> | null;
  vendorName?: string;
  paymentStatus: SpendingPaymentStatus;
  paymentMethod: SpendingPaymentMethod;
  /** Midnight UTC of the chosen day. Marking an expense as paid in the list stores the exact time. */
  paymentDate?: string | null;
  paymentReference?: string;
  receiptNumber?: string;
  invoiceNumber?: string;
}
