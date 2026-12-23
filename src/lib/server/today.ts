// What Today shows of what somebody is in the middle of, whatever way of learning it is.
import type { IconName } from '../icons.ts';
import { findUnit } from '../path.ts';
import type { Learner } from './learner.ts';
import { explainedIn } from './learner.ts';
import { listClips, unfinishedClip } from './listening/store.ts';
import { unfinishedRound } from './practice/rounds.ts';
import { unfinishedText } from './reading/store.ts';
import { listOpenLessons } from './teacher/teacher.ts';
import type { Way } from './ways.ts';

export type Unfinished = {
	way: Way;
	/** The unit of the path it is for. */
	unit: string | null;
	href: string;
	icon: IconName;
	title: string;
	/** What the title is written in, if it is not the interface. */
	lang?: string;
	/** What it is, and where they have stopped. */
	detail: string;
	/** A round of things to say. */
	isAloud?: boolean;
	usedAt: Date;
	/** Its unit is over, so it can wait. */
	isOver: boolean;
};

const DAY = 24 * 60 * 60_000;
/** What nobody has come back to for this long is not waiting for anybody. */
const FORGOTTEN_AFTER = 14 * DAY;

/** Where somebody has stopped. Nothing if they have not begun, or if only what comes back is left. */
export const placeIn = (done: number, total: number) =>
	done && done < total ? `${done} of ${total}` : '';

const describe = (...parts: string[]) => parts.filter(Boolean).join(', ');

/**
 * What somebody can go on with: the latest of each kind, and of those the latest first. What belongs to
 * a unit that is over comes after the rest.
 */
export async function listUnfinished(
	learner: Learner,
	isOver: (unit: string) => boolean = () => false,
	now = Date.now()
): Promise<Unfinished[]> {
	const { courseId, learning } = learner;
	const since = new Date(now - FORGOTTEN_AFTER);
	const [lessons, round, clips, text] = await Promise.all([
		listOpenLessons(courseId),
		unfinishedRound(courseId),
		listClips(courseId),
		unfinishedText(courseId, since)
	]);
	const lesson = lessons.find(({ isAnswered }) => isAnswered);
	const unitTitle = findUnit(lesson?.unit ?? null)?.title ?? '';
	const clip = unfinishedClip(clips);
	const all: (Omit<Unfinished, 'isOver'> | null | undefined)[] = [
		lesson && {
			...{ way: 'lesson', unit: lesson.unit, usedAt: lesson.usedAt },
			...{ href: `/lessons/${lesson.id}`, icon: 'lessons', title: lesson.title },
			lang: explainedIn(learner).code,
			detail: describe('Lesson', unitTitle === lesson.title ? '' : unitTitle)
		},
		round && {
			...{ way: 'practice', unit: round.unit, usedAt: round.usedAt },
			...{ href: `/practice/${round.id}`, icon: 'practice', title: round.title },
			detail: describe('Practice', placeIn(round.done, round.total)),
			isAloud: round.kind === 'aloud'
		},
		clip && {
			...{ way: 'listening', unit: clip.unit, usedAt: clip.answeredAt ?? clip.createdAt },
			...{ href: `/listening/${clip.id}`, icon: 'listening', title: clip.title },
			lang: learning.code,
			detail: describe('Recording', placeIn(clip.answered, clip.total))
		},
		text && {
			...{ way: 'reading', unit: text.unit, usedAt: text.readAt ?? text.createdAt },
			...{ href: `/reading/${text.id}`, icon: 'reading', title: text.title },
			lang: learning.code,
			detail: describe('Text', text.pages > 1 ? `${text.position} of ${text.pages}` : '')
		}
	];
	return all
		.filter((one) => one != null)
		.filter(({ usedAt }) => usedAt > since)
		.map((one) => ({ ...one, isOver: one.unit !== null && isOver(one.unit) }))
		.sort((a, b) => Number(a.isOver) - Number(b.isOver) || b.usedAt.getTime() - a.usedAt.getTime());
}
