import { describe, expect, it } from "vitest";

import { dayLabel, weekday } from "./calendar.ts";

describe("weekday", () => {
	it("counts from Sunday, in UTC", () => {
		expect([weekday("2025-11-02"), weekday("2026-11-04")]).toStrictEqual([0, 3]);
	});
});

describe("dayLabel", () => {
	it("says the count and the UTC day, with the right plural", () => {
		expect([
			dayLabel({ date: "2026-01-01", count: 0 }),
			dayLabel({ date: "2026-11-04", count: 1 }),
			dayLabel({ date: "2025-12-31", count: 1234 }),
		]).toStrictEqual([
			"No contributions on January 1, 2026",
			"1 contribution on November 4, 2026",
			"1,234 contributions on December 31, 2025",
		]);
	});
});
