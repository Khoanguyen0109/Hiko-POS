// Side-effect imports so injectEndpoints register with baseApi at store init.
import "./catalogEndpoints";
import "./floorEndpoints";
import "./peopleEndpoints";
import "./opsEndpoints";
import "@/features/training/api";

export * from "./catalogEndpoints";
export * from "./floorEndpoints";
export * from "./peopleEndpoints";
export * from "./opsEndpoints";
export * from "@/features/training/api";
