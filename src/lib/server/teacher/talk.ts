// Talking in a lesson: what somebody says becomes a message like any other. The recording is heard
// and forgotten. The same one can come twice, and is neither paid for nor answered again.
import { error } from '@sveltejs/kit';
import type { Judgement } from '../../pronunciation.ts';
import { canJudge, judge } from '../ear/judge.ts';
import { mixUpsIn } from '../ear/mix-ups.ts';
import type { Recorded } from '../ear/recording.ts';
import { currentJob, onlyOnce } from '../jobs.ts';
import { rememberSaid, type Learner } from '../learner.ts';
import { getCorrectionSettings } from '../users.ts';
import { NotHeard, writeDown } from '../voice/hearing.ts';
import { isStill, lessonOfTake, setMispronounced } from './lessons.ts';
import { answerGreeting, lessonJob, sendMessage } from './teacher.ts';

export const WAIT = 'Wait for the teacher first.';

type Take = { takeId: string; recording: Recorded };

/** Sends what they have said, to a new lesson if there is none. Returns the id of the lesson. */
export const say = (learner: Learner, lessonId: string | null, take: Take) =>
	onlyOnce(`take ${learner.userId} ${take.takeId}`, async () => {
		const { userId, courseId, learning } = learner;
		const { takeId, recording } = take;
		const sent = await lessonOfTake(takeId);
		// Every recording has an id of its own, so this one is made up.
		if (sent && sent.userId !== userId) error(400, 'Bad Request');
		if (sent) return sent.id;
		// Before anything is paid for.
		if (lessonId && currentJob(lessonJob(lessonId))) throw new NotHeard(WAIT);
		const text = await writeDown(userId, { takeId, language: learning.code, recording });
		const { correctsPronunciation } = await getCorrectionSettings(userId);
		const alongside =
			correctsPronunciation && (await canJudge(userId, learning.code))
				? async (messageId: string) => {
						const mixUps = () => mixUpsIn(learner, text);
						const said = { language: learning.code, text, recording: recording.wav, mixUps };
						const judgement = await judge(userId, said);
						if (isElsewhere(judgement) || !(await isStill(messageId, text))) return;
						const wrong = mispronounced(await rememberSaid(courseId, null, judgement));
						if (wrong.length) await setMispronounced(messageId, text, wrong);
					}
				: undefined;
		if (!lessonId) return answerGreeting(learner, text, { takeId, alongside });
		if (!(await sendMessage(lessonId, text, { takeId, alongside }))) throw new NotHeard(WAIT);
		return lessonId;
	});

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
