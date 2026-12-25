// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import RevenueTrendChart from "./RevenueTrendChart";
import VendorTrendChart from "./VendorTrendChart";
import { ORDER_STATUS, VENDOR } from "@/constants/order";

const { lineProps } = vi.hoisted(() => ({ lineProps: { data: null } }));

vi.mock("react-chartjs-2", () => ({
  Line: ({ data }) => {
    lineProps.data = data;
    return null;
  },
}));

const order = (createdAt, totalWithTax, thirdPartyVendor) => ({
  createdAt,
  thirdPartyVendor,
  orderStatus: ORDER_STATUS.COMPLETED,
  bills: { totalWithTax },
});

const orders = [
  order("2027-01-05T16:59:00.000Z", 10), // 23:59 on Jan 5 in Vietnam
  order("2027-01-05T17:00:00.000Z", 20, VENDOR.SHOPEE), // 00:00 on Jan 6 in Vietnam
  order("2027-01-06T10:00:00.000Z", 30), // 17:00 on Jan 6 in Vietnam
];

describe.each(["Asia/Ho_Chi_Minh", "Asia/Tokyo", "America/New_York"])(
  "on a device set to %s",
  (timezone) => {
    beforeEach(() => {
      vi.stubEnv("TZ", timezone);
      vi.spyOn(console, "log").mockImplementation(() => {});
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2027-01-05T18:00:00.000Z")); // 01:00 on Jan 6 in Vietnam
    });

    afterEach(() => {
      cleanup();
      vi.useRealTimers();
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
    });

    test("RevenueTrendChart groups by Vietnam day", () => {
      render(<RevenueTrendChart orders={orders} dateRange="month" />);
      expect(lineProps.data.labels).toEqual(["Jan 5", "Jan 6"]);
      expect(lineProps.data.datasets[0].data).toEqual([10, 50]);
    });

    test("RevenueTrendChart labels weeks with the weekday", () => {
      render(<RevenueTrendChart orders={orders} dateRange="week" />);
      expect(lineProps.data.labels).toEqual(["5 Tue", "6 Wed"]);
    });

    test("RevenueTrendChart shows today when nothing was sold", () => {
      render(<RevenueTrendChart orders={[]} dateRange="today" />);
      expect(lineProps.data.labels).toEqual(["06/01/2027"]);
      cleanup();
      render(<RevenueTrendChart orders={[{ orderStatus: ORDER_STATUS.PENDING }]} dateRange="today" />);
      expect(lineProps.data.labels).toEqual(["06/01/2027"]);
    });

    test("RevenueTrendChart counts an order with an invalid date as today", () => {
      render(<RevenueTrendChart orders={[order("not a date", 5)]} dateRange="today" />);
      expect(lineProps.data.labels).toEqual(["Jan 6"]);
    });

    test("VendorTrendChart groups by Vietnam day", () => {
      render(<VendorTrendChart orders={orders} />);
      expect(lineProps.data.labels).toEqual(["Jan 5", "Jan 6"]);
      expect(lineProps.data.datasets.map(({ data }) => data)).toEqual([
        [10, 30],
        [0, 20],
        [0, 0],
      ]);
    });
  }
);
