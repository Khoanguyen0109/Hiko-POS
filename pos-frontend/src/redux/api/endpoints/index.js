// Side-effect imports so injectEndpoints register with baseApi at store init.
import "@/features/catalog/api";
import "./floorEndpoints";
import "./peopleEndpoints";
import "./opsEndpoints";
import "@/features/training/api";

export * from "@/features/catalog/api";
export * from "./floorEndpoints";
export * from "./peopleEndpoints";
export * from "./opsEndpoints";
export * from "@/features/training/api";
