// Side-effect imports so injectEndpoints register with baseApi at store init.
import "@/features/catalog/api";
import "@/features/tables/api";
import "@/features/orders/api";
import "@/features/stores/api";
import "@/features/members/api";
import "@/features/schedule/api";
import "@/features/shift-checkout/api";
import "./opsEndpoints";
import "@/features/training/api";

export * from "@/features/catalog/api";
export * from "@/features/tables/api";
export * from "@/features/orders/api";
export * from "@/features/stores/api";
export * from "@/features/members/api";
export * from "@/features/schedule/api";
export * from "@/features/shift-checkout/api";
export * from "./opsEndpoints";
export * from "@/features/training/api";
