import type { PointerEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GITHUB_HANDLE } from "~/site.ts";

import { CONTRIBUTIONS_PATH, dayLabel, weekday } from "./calendar.ts";
import type { ContributionDay, ContributionLevel } from "./contributions.ts";

/** Each shade in blush, the shrimp's pink. Teal is for "after" only, so the squares are not green. */
const LEVEL_CLASSES: Record<ContributionLevel, string> = {
	"0": "bg-label/8",
	"1": "bg-blush/25",
	"2": "bg-blush/50",
	"3": "bg-blush/75",
	"4": "bg-blush",
};

/** The CSS anchor name of the hovered square. The `position-anchor` class of the tooltip uses the same name. */
const ANCHOR_NAME = "--contribution-day";

/** Gets the fresh days from the server route. Returns `null` for a bad answer. */
async function fetchFreshDays(signal: AbortSignal) {
	const response = await fetch(CONTRIBUTIONS_PATH, { signal });
	if (!response.ok) {
		return null;
	}
	// Why a dynamic import: zod loads after the first paint, not with the page.
	const { toContributionDays } = await import("./contributions.ts");
	return toContributionDays(await response.json());
}

/**
 * Cody's GitHub contribution graph in the abyss colors: one column for each
 * week, Sunday at the top. The prerendered HTML has the days from the build.
 * After the first paint, the page gets the fresh days from the server and
 * draws them in the same box. When that request fails, it keeps the days from
 * the build. Hover a square to read its day and count.
 *
 * @example
 * <GithubSquares initialDays={[{ date: "2026-11-04", level: "2", count: 9 }]} />
 */
export function GithubSquares({ initialDays }: { initialDays: ContributionDay[] }) {
	const [days, setDays] = useState(initialDays);
	const [hoveredDate, setHoveredDate] = useState<string | null>(null);
	const tooltipRef = useRef<HTMLDivElement>(null);
	const anchorRef = useRef<HTMLElement>(null);

	useEffect(() => {
		const controller = new AbortController();
		async function refresh() {
			try {
				const fresh = await fetchFreshDays(controller.signal);
				if (fresh != null) {
					setDays(fresh);
				}
			} catch {
				// Why nothing: an offline reader, a GitHub outage, or an unmount keeps the days from the build.
			}
		}
		void refresh();
		return () => {
			controller.abort();
		};
	}, []);

	// Why one popover for the grid: 371 tooltips would add 371 elements and listeners. One element and one listener follow the pointer.
	const showDay = useCallback((event: PointerEvent<HTMLDivElement>) => {
		const square = event.target;
		// Why not touch: as in mantle's Tooltip, a tap does not open it.
		if (event.pointerType === "touch" || !(square instanceof HTMLElement)) {
			return;
		}
		const date = square.dataset.date;
		// Why return: the gaps, the blanks, and the tooltip have no date, so the tooltip stays on the last day.
		if (date == null) {
			return;
		}
		anchorRef.current?.style.removeProperty("anchor-name");
		square.style.setProperty("anchor-name", ANCHOR_NAME);
		anchorRef.current = square;
		setHoveredDate(date);
		tooltipRef.current?.togglePopover(true);
	}, []);

	const hideDay = useCallback(() => {
		tooltipRef.current?.hidePopover();
	}, []);

	// Why memo: a hover changes only the tooltip, so the 371 squares do not render again.
	const squares = useMemo(() => {
		const blanks = days[0] == null ? 0 : weekday(days[0].date);
		return [
			// Why blanks: the first week can start after Sunday, and each column must start on a Sunday.
			...Array.from({ length: blanks }, (_, index) => <span key={`blank-${index}`} />),
			...days.map((day) => (
				<span
					key={day.date}
					data-date={day.date}
					className={`aspect-square rounded-[2px] ${LEVEL_CLASSES[day.level]}`}
				/>
			)),
		];
	}, [days]);

	let total = 0;
	for (const day of days) {
		total += day.count;
	}
	const hoveredDay = days.find((day) => day.date === hoveredDate);
	return (
		<figure className="grid gap-3">
			<div
				// Why hidden: 371 squares are noise to a screen reader, and the caption says the total.
				aria-hidden="true"
				className="grid auto-cols-fr grid-flow-col grid-rows-7 gap-0.5 sm:gap-[3px]"
				onPointerOver={showDay}
				onPointerLeave={hideDay}
			>
				{squares}
				<div
					ref={tooltipRef}
					// Why hint: like mantle's Tooltip, it opens on hover and does not close an open menu or dialog.
					popover="hint"
					// Why in the grid, with a 4px bridge: the pointer can move onto the tooltip and the tooltip stays open (WCAG 1.4.13). The popover default `overflow: auto` clips the bridge, so overflow is visible.
					className="inset-auto m-0 mb-1 overflow-visible rounded-sm border border-rule bg-abyss-1 px-2 py-1 font-mono text-xs whitespace-nowrap text-ink [position-anchor:--contribution-day] [position-area:top] [position-try-fallbacks:flip-block] after:absolute after:-inset-1.25"
				>
					{hoveredDay != null && dayLabel(hoveredDay)}
				</div>
			</div>
			<figcaption className="font-mono text-xs text-label">
				{total.toLocaleString("en-US")} contributions in the last year, from{" "}
				<a
					href={`https://github.com/${GITHUB_HANDLE}`}
					className="whitespace-nowrap text-blush hover:text-ink"
				>
					@{GITHUB_HANDLE}
				</a>
				.
			</figcaption>
		</figure>
	);
}
