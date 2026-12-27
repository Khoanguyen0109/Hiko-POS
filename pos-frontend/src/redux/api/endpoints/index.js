// Side-effect imports so injectEndpoints register with baseApi at store init.
import "@/features/catalog/api";
import "@/features/tables/api";
import "@/features/orders/api";
import "./peopleEndpoints";
import "./opsEndpoints";
import "@/features/training/api";

export * from "@/features/catalog/api";
export * from "@/features/tables/api";
export * from "@/features/orders/api";
export * from "./peopleEndpoints";
export * from "./opsEndpoints";
export * from "@/features/training/api";
