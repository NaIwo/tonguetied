type Day = {
	toReview: number;
	/** They have reviewed enough for today, and the rest can wait. */
	hasReviewed: boolean;
	aloud: unknown;
	/** What is waiting for them first. What belongs to a unit that is over does not. */
	unfinished: { isOver: boolean }[];
	nextLevel: unknown;
};

/**
 * What to press first on Today, in the order in which it is there. Only this has the one button that
 * stands out.
 */
export function firstOf(day: Day) {
	if (day.toReview && !day.hasReviewed) return 'review';
	if (day.aloud) return 'aloud';
	if (day.unfinished.some(({ isOver }) => !isOver)) return 'unfinished';
	return day.nextLevel ? 'level' : 'unit';
}
