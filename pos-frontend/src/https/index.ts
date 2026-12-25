import type { AxiosResponse } from "axios";
import type { ApiResponse } from "../types/api";
import type { CurrentSession, LoginCredentials, LoginSession, RegisterPayload } from "../types/auth";
import type { CustomerRewards } from "../types/reward";
import type { User } from "../types/user";
import type { VoucherPreview, VoucherRedemption } from "../types/voucher";
import { axiosWrapper } from "./axiosWrapper";

// API Endpoints

// Auth Endpoints
export const login = (data: LoginCredentials): Promise<AxiosResponse<ApiResponse<LoginSession>>> =>
  axiosWrapper.post("/api/user/login", data);
export const register = (data: RegisterPayload): Promise<AxiosResponse<ApiResponse<User>>> =>
  axiosWrapper.post("/api/user/register", data);
export const getUserData = (): Promise<AxiosResponse<ApiResponse<CurrentSession>>> => axiosWrapper.get("/api/user");
export const logout = (): Promise<AxiosResponse<ApiResponse<undefined>>> => axiosWrapper.post("/api/user/logout");

// Voucher Endpoints
export const validateVoucher = (qrToken: string): Promise<AxiosResponse<ApiResponse<VoucherPreview>>> =>
  axiosWrapper.get(`/api/voucher/validate/${encodeURIComponent(qrToken)}`);
export const redeemVoucher = (qrToken: string): Promise<AxiosResponse<ApiResponse<VoucherRedemption>>> =>
  axiosWrapper.post("/api/voucher/redeem", { qrToken });

// Customer Rewards Endpoints
export const getCustomerRewards = (customerId: string): Promise<AxiosResponse<ApiResponse<CustomerRewards>>> =>
  axiosWrapper.get(`/api/customer/${customerId}/rewards`);
