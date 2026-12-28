// pos-frontend/src/https/ticketApi.js
import { axiosWrapper } from "./axiosWrapper";

export const getMyTickets = (params = {}) => {
  const q = new URLSearchParams();
  if (params.month) q.append('month', params.month);
  if (params.year)  q.append('year',  params.year);
  const qs = q.toString();
  return axiosWrapper.get(`/api/ticket/my-tickets${qs ? `?${qs}` : ''}`);
};
