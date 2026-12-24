// Talking in a lesson: what somebody says becomes a message like any other. The recording is heard
// and forgotten. The same one can come twice, and is neither paid for nor answered again.
// Nobody says when they are done. So what they have said until a pause is looked at, and answered if it
// sounds finished; when they go on after all, more of it comes and the answer is taken back.
import { error } from '@sveltejs/kit';
import type { Judgement } from '../../pronunciation.ts';
import { MESSAGE_MAX } from '../../validation.ts';
import { canJudge, judge } from '../ear/judge.ts';
import { mixUpsIn } from '../ear/mix-ups.ts';
import type { Recorded } from '../ear/recording.ts';
import { currentJob, onlyOnce } from '../jobs.ts';
import { rememberSaid, type Learner } from '../learner.ts';
import { Memory } from '../memory.ts';
import { getCorrectionSettings } from '../users.ts';
import { NotHeard, nothingHeard, writeDown } from '../voice/hearing.ts';
import { isStill, listMessages, messageOfTake, setMispronounced } from './lessons.ts';
import { isFinished, isThinking, noInterruption, soundsLike, withoutNoise } from './said.ts';
import { letFinish, lessonJob, putRight, sendMessage, startReply, takeBack } from './teacher.ts';

export const WAIT = 'Wait for the teacher first.';

export type Take = {
	takeId: string;
	recording: Recorded;
	/** What is said in one go may come several times, each time with more of it. */
	part?: number;
	/** What they had said before the recording begins, as it was written down. */
	before?: string;
	/** Nobody would wait for them any longer, whatever it sounds like. */
	isOver?: boolean;
	/** They have cut in on the last reply, and have heard this much of it. */
	heard?: string | null;
};
export type Outcome = {
	/** `open` if they are likely to go on. With `nothing` and an `echo` of the teacher, the teacher goes on. */
	is: 'answered' | 'open' | 'nothing' | 'echo';
	text: string;
};

/** How much of a take has arrived. */
const arrived = new Memory<number>();
const HOUR = 60 * 60_000;

/** What comes for a lesson is decided on one by one. */
const deciding = new Map<string, Promise<unknown>>();
async function inTurn<T>(lessonId: string, decide: () => Promise<T>): Promise<T> {
	const before = deciding.get(lessonId);
	const own = (before ?? Promise.resolve()).catch(() => {}).then(decide);
	deciding.set(lessonId, own);
	try {
		return await own;
	} finally {
		if (deciding.get(lessonId) === own) deciding.delete(lessonId);
	}
}

/** Sends what they have said to the lesson. The teacher is answering it then, if they are done. */
export const say = (learner: Learner, lessonId: string, take: Take) =>
	onlyOnce(
		`take ${learner.userId} ${take.takeId} ${take.part} ${take.isOver}`,
		async (): Promise<Outcome> => {
			const { userId, learning } = learner;
			const { takeId, recording, part = 1, before = '' } = take;
			const sent = await messageOfTake(takeId);
			// Every recording has an id of its own, so this one is made up.
			if (sent && (sent.userId !== userId || sent.lessonId !== lessonId)) error(400, 'Bad Request');
			const name = `${userId} ${takeId}`;
			if (part < (arrived.get(name) ?? 0)) return { is: 'open', text: sent?.text ?? '' };
			arrived.set(name, part, HOUR);
			// Before anything is paid for.
			if (currentJob(lessonJob(lessonId))?.kind === 'review') throw new NotHeard(WAIT);
			const written = await writeDown(userId, { takeId, part, language: learning.code, recording }).catch((cause) => {
				if (before && cause instanceof NotHeard && cause.isEmpty) return '';
				throw cause;
			});
			const own = withoutNoise(written, [learning.code, learner.native.code]);
			const text = `${before} ${own}`.trim().slice(0, MESSAGE_MAX).toWellFormed();
			if (!text) {
				// Whoever has tapped to say something wants to know why nothing comes of it.
				if (take.isOver !== false && typeof take.heard !== 'string') throw nothingHeard();
				return { is: 'nothing', text };
			}
			return inTurn(lessonId, async () => {
				if (part < (arrived.get(name) ?? 0)) return { is: 'open', text };
				return decide(learner, lessonId, take, { text, own, isLooking: isThinking(written) });
			});
		}
	);

type Written = {
	text: string;
	/** What of it is in this recording. */
	own: string;
	/** It ended with an "um", which is not in the text any more. */
	isLooking: boolean;
};

async function decide(learner: Learner, lessonId: string, take: Take, { text, own, isLooking }: Written): Promise<Outcome> {
	const { takeId, isOver = true, heard = null } = take;
	const sent = await messageOfTake(takeId);
	const afterwards = await judging(learner, take, text, own);
	if (sent && soundsLike(sent.text, text)) {
		// The answer may have been taken back in between.
		if (!currentJob(lessonJob(lessonId)) && (await listMessages(lessonId)).at(-1)?.id === sent.id)
			startReply(lessonId);
		return { is: 'answered', text: sent.text };
	}
	const languages = [learner.learning.code, learner.native.code];
	const isDone = isOver || (!isLooking && isFinished(text, languages));
	if (sent) {
		await takeBack(lessonId);
		if (!isDone) return { is: 'open', text };
		const judges = afterwards && (() => afterwards(sent.id));
		if ((await putRight(lessonId, sent.id, text, judges)) !== 'done') throw new NotHeard(WAIT);
		return { is: 'answered', text };
	}
	if (!(await letFinish(lessonId))) throw new NotHeard(WAIT);
	if (heard !== null) {
		const reply = (await listMessages(lessonId)).at(-1);
		const is = reply?.author === 'teacher' && noInterruption(text, reply.text, heard, languages);
		if (is) return { is, text };
	}
	if (!isDone) return { is: 'open', text };
	if (!(await sendMessage(lessonId, text, { isAloud: true, takeId, heard, afterwards }))) throw new NotHeard(WAIT);
	return { is: 'answered', text };
}

/** Has somebody listen to how they have said it, if they want that. It costs something, so only once it is answered. */
async function judging(learner: Learner, { recording }: Take, text: string, own: string) {
	const { userId, courseId, learning } = learner;
	const { correctsPronunciation } = await getCorrectionSettings(userId);
	if (!own || !correctsPronunciation || !(await canJudge(userId, learning.code))) return;
	return async (messageId: string) => {
		const mixUps = () => mixUpsIn(learner, own);
		const judgement = await judge(userId, { language: learning.code, text: own, recording: recording.wav, mixUps });
		if (isElsewhere(judgement) || !(await isStill(messageId, text))) return;
		const wrong = mispronounced(await rememberSaid(courseId, null, judgement));
		if (wrong.length) await setMispronounced(messageId, text, wrong);
	};
}

const MOST = 2;

type Heard = Extract<Judgement, { kind: 'heard' }>;
const offIn = ({ words }: Heard) =>
	words.filter(
		({ verdict, isMissing, sounds }) => verdict === 'off' && !isMissing && sounds.some(({ sure }) => sure)
	);

/** When much is off, they have spoken another language, and it says nothing about how they speak. */
export const isElsewhere = (judgement: Judgement) =>
	judgement.kind === 'heard' && offIn(judgement).length > Math.max(1, judgement.words.length / 3);

/** The words that are worth saying again. */
export const mispronounced = (judgement: Judgement) =>
	judgement.kind === 'heard' ? [...new Set(offIn(judgement).map(({ word }) => word))].slice(0, MOST) : [];
