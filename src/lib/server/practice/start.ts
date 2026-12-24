// Starts a round, from wherever in the app that is asked for.
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { YOUR_MISTAKES, YOUR_WORDS } from '../../begun.ts';
import { ABOUT_MAX, ANSWER_MODES, PRACTICE_KINDS, ROUND_LENGTHS } from '../../exercises/types.ts';
import { field } from '../../validation.ts';
import { onlyOnce } from '../jobs.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '../limits.ts';
import { canTalkAgain, isQuiet } from '../quiet.ts';
import { readForm } from '../request.ts';
import { requireLearner } from '../user.ts';
import { getPracticeSettings, setPracticeSettings } from '../users.ts';
import { beginRound } from './writer.ts';

/** What a round can be about without a topic, as it is in addresses and forms. */
export const OF_THEIRS = { mistakes: YOUR_MISTAKES, words: YOUR_WORDS } as const;

/**
 * `of`: their mistakes or words, `about`: a topic in their words, `kind`: only one kind. Without any of
 * these it is about the unit they are on. How many and how to answer is kept for the next time.
 */
export async function startPractice({ request, locals, cookies, url }: RequestEvent) {
	const learner = await requireLearner(locals);
	const { courseId, userId } = learner;
	const data = await readForm(request);
	const of = field(data, 'of');
	const isTheirs = of === 'mistakes' || of === 'words';
	const about = isTheirs ? OF_THEIRS[of] : field(data, 'about').replace(/\s+/g, ' ').trim();
	if ([...about].length > ABOUT_MAX)
		return fail(400, { about, aboutError: `Use at most ${ABOUT_MAX} characters.` });
	if (of === 'topic' && !about) return fail(400, { about, aboutError: 'Name a topic or a rule.' });
	const kind = PRACTICE_KINDS.find((one) => one.kind === field(data, 'kind'))?.kind ?? null;
	const isAloud = kind === 'aloud';
	if (isAloud) canTalkAgain(cookies, url);
	// Those are made without Claude.
	else if (!claudeLimit.hit(userId)) return fail(429, { about, error: TOO_MANY_REQUESTS });

	const settings = await getPracticeSettings(userId);
	const mode = ANSWER_MODES.find((one) => one === field(data, 'mode')) ?? settings.answerMode;
	const length = ROUND_LENGTHS.find((one) => String(one) === field(data, 'length')) ?? settings.roundLength;
	if (mode !== settings.answerMode || length !== settings.roundLength)
		await setPracticeSettings(userId, { answerMode: mode, roundLength: length });

	const unit = field(data, 'unit');
	const isOnlyDue = field(data, 'only') === 'due';
	const key = `round ${[courseId, kind, isOnlyDue, mode, length, unit, about].join(' ')}`;
	const id = await onlyOnce(key, () =>
		beginRound(learner, { about, unit, kind, mode, length, isQuiet: isQuiet(cookies), isOnlyDue })
	);
	if (!id) return fail(400, { about, error: 'Save some words first.' });
	redirect(303, `/practice/${id}`);
}
