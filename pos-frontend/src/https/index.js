import { axiosWrapper } from "./axiosWrapper";

// API Endpoints

// Auth Endpoints
export const login = (data) => axiosWrapper.post("/api/user/login", data);
export const register = (data) => axiosWrapper.post("/api/user/register", data);
export const getUserData = () => axiosWrapper.get("/api/user");
export const logout = () => axiosWrapper.post("/api/user/logout");

// Voucher Endpoints
export const validateVoucher = (qrToken) =>
  axiosWrapper.get(`/api/voucher/validate/${encodeURIComponent(qrToken)}`);
export const redeemVoucher = (qrToken) =>
  axiosWrapper.post("/api/voucher/redeem", { qrToken });

// Customer Rewards Endpoints
export const getCustomerRewards = (customerId) => axiosWrapper.get(`/api/customer/${customerId}/rewards`);
