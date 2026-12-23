type Day = {
	toReview: number;
	/** They have reviewed enough for today, and the rest can wait. */
	hasReviewed: boolean;
	aloud: unknown;
	unfinished: unknown[];
	nextLevel: unknown;
};

/**
 * What to press first on Today, in the order in which it is there. Only this has the one button that
 * stands out.
 */
export function firstOf(day: Day) {
	if (day.toReview && !day.hasReviewed) return 'review';
	if (day.aloud) return 'aloud';
	if (day.unfinished.length) return 'unfinished';
	return day.nextLevel ? 'level' : 'unit';
}
