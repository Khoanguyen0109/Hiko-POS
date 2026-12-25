import { axiosWrapper } from "../../https/axiosWrapper";
import { isTimeoutError, TIMEOUT_STATUS } from "@/shared/lib/requestTimeout";

const unwrapResponse = (body) => {
  if (body && typeof body === "object" && "data" in body) {
    if (body.pagination) {
      return { data: body.data, pagination: body.pagination };
    }
    return body.data;
  }
  return body;
};

/**
 * RTK Query baseQuery that reuses the existing Axios instance
 * (auth token, X-Store-Id, 401 redirect). `timeout` and `isSave` replace the defaults of the instance.
 */
export const axiosBaseQuery =
  () =>
  async ({ url, method = "GET", data, params, headers, skipStoreHeader, timeout, isSave }) => {
    try {
      const result = await axiosWrapper({
        url,
        method,
        data,
        params,
        headers,
        skipStoreHeader,
        timeout,
        isSave,
      });
      return { data: unwrapResponse(result.data) };
    } catch (axiosError) {
      return {
        error: {
          status: isTimeoutError(axiosError) ? TIMEOUT_STATUS : axiosError.response?.status,
          data:
            axiosError.response?.data?.message ||
            axiosError.response?.data ||
            axiosError.message,
        },
      };
    }
  };
