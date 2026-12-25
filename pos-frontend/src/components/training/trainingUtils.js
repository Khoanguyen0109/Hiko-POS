import { STORE_ROLE } from "@/constants/roles";

export const getErrorMessage = (error, fallback) => {
  if (typeof error?.data === "string" && error.data) return error.data;
  if (typeof error?.data?.message === "string") return error.data.message;
  if (typeof error?.message === "string" && error.message) return error.message;
  return fallback;
};

export const toPercent = (value, total) => {
  if (!total) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
};

export const STORE_ROLE_BADGE_CLASSES = {
  [STORE_ROLE.OWNER]: "bg-yellow-500/15 text-yellow-400 border-yellow-700",
  [STORE_ROLE.MANAGER]: "bg-blue-500/15 text-blue-400 border-blue-700",
  [STORE_ROLE.STAFF]: "bg-line text-content-muted border-line-strong",
};
