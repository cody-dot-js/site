// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ContributionDay } from "./contributions.ts";
import { GithubSquares } from "./github-squares.tsx";

const DAYS: ContributionDay[] = [
	{ date: "2026-11-01", level: "1", count: 1 },
	{ date: "2026-11-02", level: "0", count: 0 },
];

/** Renders the graph with a refresh that resolves only when the test calls `respond`. */
function renderGraph() {
	const { promise, resolve } = Promise.withResolvers<Response>();
	vi.stubGlobal(
		"fetch",
		vi.fn<typeof fetch>(async () => promise),
	);
	const { container } = render(<GithubSquares initialDays={DAYS} />);
	const square = container.querySelector<HTMLElement>('[data-date="2026-11-01"]');
	const tooltip = container.querySelector<HTMLElement>("[popover]");
	if (square == null || tooltip == null) {
		throw new Error("The graph has no square for 2026-11-01 or no tooltip.");
	}
	// Why stubs: happy-dom has no Popover API.
	const hidePopover = vi.fn<HTMLElement["hidePopover"]>();
	Object.assign(tooltip, { togglePopover: vi.fn<HTMLElement["togglePopover"]>(), hidePopover });
	return { square, tooltip, hidePopover, respond: resolve };
}

describe("the contribution tooltip", () => {
	afterEach(() => {
		cleanup();
	});

	it("shows the fresh count when the refresh lands during a hover", async () => {
		const { square, tooltip, respond } = renderGraph();
		fireEvent.pointerOver(square, { pointerType: "mouse" });
		expect(tooltip.textContent).toBe("1 contribution on November 1, 2026");

		respond(Response.json([{ ...DAYS[0], count: 9 }, DAYS[1]]));
		await expect(screen.findByText("9 contributions on November 1, 2026")).resolves.toBe(tooltip);
	});

	it("stays open while the pointer moves from a square onto the tooltip", () => {
		const { square, tooltip, hidePopover } = renderGraph();
		fireEvent.pointerOver(square, { pointerType: "mouse" });
		fireEvent.pointerOut(square, { pointerType: "mouse", relatedTarget: tooltip });
		fireEvent.pointerOver(tooltip, { pointerType: "mouse", relatedTarget: square });
		expect(hidePopover).not.toHaveBeenCalled();

		fireEvent.pointerOut(tooltip, { pointerType: "mouse", relatedTarget: document.body });
		expect(hidePopover).toHaveBeenCalledTimes(1);
	});
});
