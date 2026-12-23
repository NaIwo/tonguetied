// Days as Anki counts them: a new one starts at four in the morning, where the learner is.
import type { Cookies } from '@sveltejs/kit';

const ROLLOVER = 4;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export type Clock = {
	now: Date;
	/** Of the day with this number, counted from today. */
	startOfDay: (daysFromNow?: number) => Date;
	/** The day the moment belongs to, as midnight in UTC: a name for it that is the same everywhere. */
	dateOf: (moment: Date) => Date;
	/** How many days before today the moment was. */
	daysSince: (moment: Date) => number;
	/** Minutes to add to UTC to get the time where the learner is. */
	utcOffset: number;
};

function offsetAt(moment: Date, timeZone: string) {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric'
	}).formatToParts(moment);
	const part = (type: string) => Number(parts.find((part) => part.type === type)?.value);
	const local = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'));
	return Math.round((local - Math.floor(moment.getTime() / MINUTE) * MINUTE) / MINUTE);
}

export function clockIn(timeZone: string, now = new Date()): Clock {
	/** Days since 1970 on the learner's calendar, each from four to four. */
	const dayOf = (moment: Date) =>
		Math.floor(
			(moment.getTime() + (offsetAt(moment, timeZone) - ROLLOVER * 60) * MINUTE) / DAY
		);
	const today = dayOf(now);
	return {
		now,
		startOfDay(daysFromNow = 0) {
			const local = (today + daysFromNow) * DAY + ROLLOVER * 60 * MINUTE;
			// The offset may change on the way, when the clocks do.
			const guess = new Date(local - offsetAt(now, timeZone) * MINUTE);
			return new Date(local - offsetAt(guess, timeZone) * MINUTE);
		},
		dateOf: (moment) => new Date(dayOf(moment) * DAY),
		daysSince: (moment) => today - dayOf(moment),
		utcOffset: offsetAt(now, timeZone)
	};
}

/** The browser leaves its time zone in a cookie. Without one, it is the time zone of the server. */
export function clockFor(cookies: Cookies) {
	const timeZone = cookies.get('tz') ?? '';
	try {
		return clockIn(decodeURIComponent(timeZone) || Intl.DateTimeFormat().resolvedOptions().timeZone);
	} catch {
		return clockIn('UTC');
	}
}
