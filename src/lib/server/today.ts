// What Today says: what to do now, what comes after it, and where they are on the path. What goes first
// is decided in ways.ts; here it gets its words and its time.
import type { Cookies } from '@sveltejs/kit';
import { describeState, onDay, type Begun } from '../begun.ts';
import { minutesFor } from '../exercises/types.ts';
import type { IconName } from '../icons.ts';
import { minutesToLearn } from '../learn.ts';
import { CHECKPOINTS, nextLevel } from '../levels.ts';
import { describeTime } from '../making.ts';
import { minutesToListen } from '../minutes.ts';
import { chapterOf, findUnit, toLearner, type Unit } from '../path.ts';
import { endingOf, plain } from '../phrases.ts';
import { areBehind, STEPS } from '../steps.ts';
import { listBegun } from './begun.ts';
import { getConnection } from './claude-login.ts';
import { clockFor, type Clock } from './day.ts';
import { explainedIn, type Learner } from './learner.ts';
import { getPath, lastDone, type Path } from './path.ts';
import { aloudDue } from './practice/aloud.ts';
import { stopsOf } from './road.ts';
import { sizeOf } from './sizes.ts';
import { listMessages } from './teacher/lessons.ts';
import { getOwner } from './users.ts';
import { firstOf, nextIn, nextWays, NOTHING, type Done, type Steps, type Way } from './ways.ts';
import { listTaught } from './learn/taught.ts';
import { getLimits, getQueue, lastReviewAt, listFresh, secondsPerWord, SET, wordsAtOnce } from './words/reviews.ts';
import { timeFor } from './works.ts';

/** Something to do, in words: as the large card, or as a row below it. */
export type Offer = {
	icon: IconName;
	/** Why this, or where it belongs. */
	kicker?: string;
	title: string;
	/** What the title is written in, if it is not the interface. */
	lang?: string | undefined;
	text?: string;
	textLang?: string;
	note?: string;
	/** What it is, for a row. */
	detail?: string;
	/** How long it takes them. */
	minutes?: number | undefined;
	button: string;
	href?: string | null;
	/** What starts it, if it is not there yet. */
	form?: { action: string; fields: Record<string, string> };
	/** They can say it instead of writing it. */
	isTalk?: boolean;
	/** Nothing that has to be done. */
	isQuiet?: boolean;
};

const DAY = 24 * 60 * 60_000;
/** In days. Whoever was away for so long is not asked to catch up. */
const AWAY = 7;
/** What was begun in the last days they were here, in days. */
const LATELY = 2;
/** In seconds. */
const EACH_ALOUD = 20;

const count = (words: number) => (words === 1 ? '1 word' : `${words} words`);
const NOUNS: Record<Way, string> = {
	learn: 'Guided lesson',
	lesson: 'Talk',
	practice: 'Practice',
	listening: 'Recording',
	reading: 'Text'
};

/** Whether all that was never asked was shown to them in a guided lesson, so nothing of it is new. */
async function areFromLessons(courseId: string) {
	const [fresh, taught] = await Promise.all([listFresh(courseId), listTaught(courseId)]);
	const shown = new Set(taught.flatMap(({ phrases }) => phrases.map(({ text }) => text)));
	return fresh.length > 0 && fresh.every((term) => shown.has(term));
}

/** The words that are due, for Today and for their own place. */
export async function offerWords(courseId: string, all: { words: number; fresh: number }): Promise<Offer> {
	const words = wordsAtOnce(all.words);
	const isFresh = all.fresh === all.words;
	const isKnown = isFresh && (await areFromLessons(courseId));
	const isNew = isFresh && !isKnown;
	const seconds = await secondsPerWord(courseId);
	const phrases = words === 1 ? '1 phrase' : `${words} phrases`;
	return {
		...{ icon: 'words', href: '/words/review', button: isNew ? 'Learn them' : 'Go over them' },
		title: isNew ? `Learn ${words === 1 ? '1 new word' : `${words} new words`}` : `Go over ${isKnown ? phrases : count(words)}`,
		text: isNew
			? 'You have saved them. Now you learn them, a few times each.'
			: isKnown
				? 'From your guided lesson, so that they stay.'
				: 'Now, just before you forget them.',
		minutes: Math.max(1, Math.round((words * seconds) / 60))
	};
}

const offerAloud = ({ words, ...form }: NonNullable<Awaited<ReturnType<typeof aloudDue>>>): Offer => ({
	...{ icon: 'microphone', title: `Say ${count(words)} again`, button: 'Say them', form },
	text: 'They did not sound right last time.',
	minutes: Math.max(1, Math.round((words * EACH_ALOUD) / 60))
});

/** The last thing the teacher has asked, as long as it waits for an answer. */
async function questionIn(lesson: string) {
	const last = (await listMessages(lesson)).at(-1);
	return last?.author === 'teacher' ? plain(endingOf(last.text)).trim() : '';
}

async function offerBegun(one: Begun, learner: Learner): Promise<Offer> {
	const { way, id, href, title, what, lang, state, when } = one;
	const { done = 0, of = 0, left = 0 } = state.is === 'begun' ? state : {};
	const open = of - done || left;
	const minutes = { learn: minutesToLearn(0, open), practice: minutesFor(open), listening: minutesToListen(0, open), lesson: 0, reading: 0 }[way];
	const isTalk = way === 'lesson';
	return {
		...{ icon: STEPS[way].icon, href, title: title || what, lang, button: STEPS[way].goOn },
		kicker: when === 'today' ? 'You are in the middle of this' : `You stopped here ${onDay(when)}`,
		text: isTalk ? await questionIn(id) : describeState({ way, state, when: '' }),
		...(isTalk && { textLang: explainedIn(learner).code }),
		detail: [NOUNS[way], describeState(one)].join(' · '),
		minutes: open ? minutes : undefined
	};
}

type Where = {
	/** The topic they are on. */
	unit: Unit | null;
	steps: Steps;
	/** What of it is not shown yet, once all steps are behind them. */
	open: string | undefined;
	/** The topic they have just finished, as long as they have not begun with this one. */
	finished: Unit | null;
	isFirst: boolean;
};

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** What people do at the very beginning. They know nothing yet, and nobody asks them for it. */
const asFirst = (unit: Unit): Partial<Offer> => ({
	kicker: 'Your first lesson',
	title: toLearner(unit.can[0] ?? unit.title),
	text: 'First you see a few phrases and one rule. Then you try them.'
});
const asNextTopic = (unit: Unit, finished: Unit): Partial<Offer> => ({
	kicker: `${finished.title}: you can do it all.`,
	title: `Next: ${unit.title}`,
	button: 'Go to the next topic'
});
/** Without a topic, there has to be something else to talk and read about. */
const FREE: Record<Way, Partial<Offer>> = {
	/** There is none without a topic. */
	learn: {},
	lesson: { title: 'Talk about your day', form: { action: STEPS.lesson.action, fields: { about: 'My day' } } },
	practice: { title: 'Practise a bit of everything', text: 'Your words, your mistakes and something new.' },
	listening: { text: 'Written for you, with a few questions.' },
	reading: { text: 'Written for you. Tap a word to see what it means.' }
};

async function offerStep(way: Way, where: Where, learner: Learner): Promise<Offer> {
	const { unit, steps, finished, open, isFirst } = where;
	const { title, start, goOn, icon, action } = STEPS[way];
	const { what, minutes } = await sizeOf(learner, way);
	const at = steps.findIndex((step) => step.way === way);
	const href = steps[at]?.href ?? null;
	const isMade = way === 'listening' ? 'clip' : way === 'reading' ? 'text' : null;
	const isOver = areBehind(steps);
	return {
		...{ icon, title, minutes, href, isTalk: way === 'lesson' },
		button: href ? goOn : what ? `Start ${what}` : start,
		detail: what || unit?.title || '',
		...(unit && { form: { action, fields: { unit: unit.id } } }),
		...(unit && {
			kicker: isOver ? unit.title : `${unit.title} · step ${at + 1} of ${steps.length}`,
			text: isOver && open ? `Still open: ${lower(open)}` : unit.goal
		}),
		...(isMade && !href && { note: `It is written for you first. That takes ${describeTime(await timeFor(isMade))}.` }),
		...(!unit && { form: { action, fields: {} }, ...FREE[way] }),
		...(unit && way === 'learn' && finished && asNextTopic(unit, finished)),
		...(unit && way === 'learn' && isFirst && asFirst(unit))
	};
}

function offerLevel({ level }: Learner): Offer {
	const next = nextLevel(level) ?? level;
	return {
		...{ icon: 'path', kicker: `You are through with ${level}.`, title: `Next: ${next}`, text: CHECKPOINTS[next] },
		...{ button: `Go on to ${next}`, form: { action: '/path?/next', fields: { level: next } } }
	};
}

/** The topic they are on, with the road to it. */
function describeTopic(path: Path, learner: Learner, unit: Unit, steps: Steps, now: Way | null) {
	const chapter = chapterOf(unit);
	const stops = stopsOf(path, learner, chapter.units);
	return {
		...{ id: unit.id, title: unit.title, goal: unit.goal, chapter: chapter.title, steps, now },
		stops: stops.map(({ id, title, state, isReview }) => ({ id, title, state, isReview }))
	};
}

/** The latest of these moments, or null. */
const latest = (moments: number[]) => (moments.length ? Math.max(...moments) : null);

/** When they have last taken each of the ways, whatever it was about. */
const doneIn = (begun: Begun[]): Done => {
	const at = (way: Way) => latest(begun.filter((one) => one.way === way && one.state.is === 'done').map((one) => one.at));
	const dates = Object.keys(STEPS).map((way) => [way, at(way as Way)] as const);
	return { ...NOTHING, ...Object.fromEntries(dates.map(([way, at]) => [way, at && new Date(at)])) };
};

export async function getToday(learner: Learner, cookies: Cookies, clock: Clock = clockFor(cookies)) {
	const { courseId, userId, followPath, level } = learner;
	const [{ state }, path, all, queue, reviewedAt, aloud] = await Promise.all([
		getConnection(),
		followPath ? getPath(learner) : null,
		listBegun(learner, clock),
		getLimits(userId).then((limits) => getQueue(courseId, limits, clock)),
		lastReviewAt(courseId),
		aloudDue(learner, cookies)
	]);
	const isConnected = state === 'connected';
	const unit = path?.unit ?? null;
	const used = all.filter(({ state }) => state.is === 'begun' || state.is === 'done');
	const lastHere = latest([...used.map(({ at }) => at), ...(reviewedAt ? [+reviewedAt] : [])]);
	const begun = all
		// What is new stands above, in its strip.
		.filter(({ state, isNew, way }) => state.is === 'begun' && !isNew && (isConnected || way !== 'lesson'))
		.filter(({ at }) => lastHere !== null && lastHere - at <= LATELY * DAY)
		.map((one) => ({ ...one, isOver: Boolean(one.unit && path?.states.has(one.unit)) }));
	const last = begun.filter((one) => one.unit === (unit?.id ?? null)).map(({ way }) => way);
	const next = unit && (await nextIn(courseId, unit.id, { last, begun: all }));
	const isLevelOver = Boolean(path && !unit && nextLevel(level));
	const free = () => {
		// Without a topic, nothing is taught first.
		const done = { ...doneIn(all), learn: new Date(0) };
		for (const way of last) done[way] = clock.now;
		return nextWays(done, true, 3, +clock.now + 1);
	};
	const { left } = queue;
	const words = left.new + left.learning + left.review;
	const isToday = ({ at }: Begun) => clock.daysSince(new Date(at)) <= 0;
	const day = {
		...{ words, begun, isLevelOver, hasReviewed: queue.done >= SET, aloud: aloud?.words ?? 0 },
		// Nothing new comes without Claude.
		steps: !isConnected || isLevelOver ? [] : next ? [next.main, ...next.after] : free(),
		isOpen: Boolean(isConnected && next?.steps.some(({ way, isDone, isLeftOut }) => way === next.main && !isDone && !isLeftOut)),
		isAway: lastHere !== null && clock.daysSince(new Date(lastHere)) >= AWAY,
		finished:
			used.filter((one) => one.state.is === 'done' && isToday(one)).length +
			(queue.done >= SET || (queue.done && !words) ? 1 : 0)
	};
	const isUntouched = next?.steps.every(({ isDone }) => !isDone) && !last.length;
	const before = isUntouched ? findUnit(await lastDone(courseId)) : null;
	const where: Where = {
		...{ unit, steps: next?.steps ?? [], finished: before, isFirst: !used.length },
		open: unit?.can.map(toLearner).find((_, index) => !path?.shown.includes(index))
	};
	const step = (way: Way) => offerStep(way, where, learner);
	const offers = await Promise.all(
		firstOf(day).map(async (first, index): Promise<Offer> => {
			switch (first.is) {
				case 'words':
					return {
						...(await offerWords(courseId, { words, fresh: left.new })),
						...(!index && { kicker: 'Start here', button: 'Start with the words' })
					};
				case 'aloud':
					return offerAloud(aloud!);
				case 'begun':
					return offerBegun(first.one, learner);
				case 'step':
					return step(first.way);
				case 'level':
					return offerLevel(learner);
				case 'enough': {
					const [way = 'lesson'] = day.steps;
					const { href, form, title, isTalk, icon } = await step(way);
					const done = before ? `${before.title}: you can do it all. ` : '';
					const text = isLevelOver ? '' : `${done}The next step is waiting: ${lower(title)}.`;
					return { icon, href, form, isTalk, text, title: 'That was today.', button: 'Go on anyway', isQuiet: true };
				}
			}
		})
	);
	const owner = isConnected ? null : await getOwner();
	return {
		offers,
		topic: path && unit && next ? describeTopic(path, learner, unit, next.steps, last[0] ?? next.main) : null,
		/** Who has to sign in to Claude, as nothing new can be written: null for this very person. */
		missing: isConnected ? null : { owner: owner && owner.id !== userId ? owner.name : null },
		/** They have never done anything here. */
		isNew: !used.length && !queue.done
	};
}
