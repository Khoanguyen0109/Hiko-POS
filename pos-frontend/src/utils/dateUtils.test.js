import { test } from "node:test";
import assert from "node:assert/strict";
import { getISOWeekInfo, getISOWeeksInYear, navigateWeek, getWeekRangeString } from "./dateUtils.js";

const at = (iso) => new Date(`${iso}T12:00:00`);

test("ISO week-year differs from calendar year around Jan 1", () => {
    assert.deepEqual(getISOWeekInfo(at("2026-12-28")), { year: 2026, week: 53 });
    assert.deepEqual(getISOWeekInfo(at("2027-01-01")), { year: 2026, week: 53 });
    assert.deepEqual(getISOWeekInfo(at("2027-01-03")), { year: 2026, week: 53 });
    assert.deepEqual(getISOWeekInfo(at("2027-01-04")), { year: 2027, week: 1 });
    assert.deepEqual(getISOWeekInfo(at("2024-12-30")), { year: 2025, week: 1 });
});

test("weeks in ISO year", () => {
    assert.equal(getISOWeeksInYear(2025), 52);
    assert.equal(getISOWeeksInYear(2026), 53);
    assert.equal(getISOWeeksInYear(2027), 52);
});

test("navigateWeek includes week 53 of 2026", () => {
    assert.deepEqual(navigateWeek(2026, 52, 1), { year: 2026, week: 53 });
    assert.deepEqual(navigateWeek(2026, 53, 1), { year: 2027, week: 1 });
    assert.deepEqual(navigateWeek(2027, 1, -1), { year: 2026, week: 53 });
    assert.deepEqual(navigateWeek(2025, 52, 1), { year: 2026, week: 1 });
    assert.deepEqual(navigateWeek(2026, 1, -1), { year: 2025, week: 52 });
});

test("week 53 of 2026 spans Dec 28 - Jan 3", () => {
    assert.equal(getWeekRangeString(2026, 53), "Dec 28 - Jan 3");
});
