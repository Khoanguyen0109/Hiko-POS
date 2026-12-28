// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import CampaignList from "./CampaignList";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const renderCampaign = (dates) => {
  const noop = () => {};
  render(
    <CampaignList
      campaigns={[{ _id: "1", name: "New Year", slug: "new-year", isActive: true, ...dates }]}
      loading={false}
      onEdit={noop}
      onCopyLink={noop}
      onDownloadQr={noop}
      onDeactivate={noop}
    />
  );
};

test.each(["Asia/Ho_Chi_Minh", "Asia/Tokyo", "America/New_York"])(
  "shows the Vietnam start and end days on a device set to %s",
  (timezone) => {
    vi.stubEnv("TZ", timezone);
    // The API stores the start and end of the Vietnam day.
    renderCampaign({
      startDate: "2026-12-27T17:00:00.000Z",
      endDate: "2026-12-31T16:59:59.999Z",
    });

    expect(screen.queryByText("Dec 28, 2026")).not.toBeNull();
    expect(screen.queryByText("to Dec 31, 2026")).not.toBeNull();
  }
);

test("shows a dash for missing dates", () => {
  renderCampaign({});
  expect(screen.queryByText("—")).not.toBeNull();
  expect(screen.queryByText("to —")).not.toBeNull();
});
