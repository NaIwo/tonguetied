/**
 * What to press first on Today, in the order in which it is there. Only this has the one button that
 * stands out.
 */
export function firstOf(day: { toReview: number; aloud: unknown; unfinished: unknown[]; nextLevel: unknown }) {
	if (day.toReview) return 'review';
	if (day.aloud) return 'aloud';
	if (day.unfinished.length) return 'unfinished';
	return day.nextLevel ? 'level' : 'unit';
}
