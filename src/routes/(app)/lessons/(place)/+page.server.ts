import { fail, redirect } from '@sveltejs/kit';
import { ABOUT_MAX } from '#lib/exercises/types.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { unitFor } from '#lib/server/path.ts';
import { beQuiet, canTalkAgain, isQuiet } from '#lib/server/quiet.ts';
import { readForm } from '#lib/server/request.ts';
import { dropIdea } from '#lib/server/teacher/lessons.ts';
import { beginLesson, startLesson, talkAbout } from '#lib/server/teacher/teacher.ts';
import { describeTopic, readTopic } from '#lib/server/teacher/topics.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getVoice } from '#lib/server/voice/voice.ts';
import { field } from '#lib/validation.ts';
import type { Actions } from './$types';
import { remember } from './how.ts';

export const actions: Actions = {
	/**
	 * The lesson of a unit, in which the teacher speaks first, or one about anything else: `about` or
	 * `idea` in their words, or `topic`, which is a scene, a chat or something they have finished. With
	 * `aloud` in the address, they talk.
	 */
	start: async ({ request, locals, url }) => {
		const learner = await requireLearner(locals);
		const { courseId, userId } = learner;
		const data = await readForm(request);
		const isAloud = url.searchParams.has('aloud');
		const open = (id: string) => redirect(303, `/lessons/${id}${isAloud ? '?aloud' : ''}`);
		const topic = readTopic(field(data, 'topic'));
		if (topic && (await describeTopic(learner, topic))) open(await talkAbout(learner, topic, isAloud));
		const asked = field(data, 'unit');
		const idea = field(data, 'idea');
		const about = asked ? '' : (idea || field(data, 'about')).replace(/\s+/g, ' ').trim();
		// They just want to talk, whatever about.
		if (!about && !asked && data.has('about')) open(await talkAbout(learner, { kind: 'chat', id: 'any' }, isAloud));
		if (!about) open(await beginLesson(learner, await unitFor(learner, asked), isAloud));
		if ([...about].length > ABOUT_MAX)
			return fail(400, { about, aboutError: `Use at most ${ABOUT_MAX} characters.` });
		if (!claudeLimit.hit(userId)) return fail(429, { about, error: TOO_MANY_REQUESTS });
		const id = await startLesson(courseId, about, isAloud ? { isAloud } : undefined);
		if (idea) await dropIdea(courseId, idea);
		open(id);
	},

	/** Whether they want to speak or to write. Without a voice, it says how to get one. */
	how: async ({ request, locals, cookies, url }) => {
		const { userId } = await requireLearner(locals);
		const speaks = field(await readForm(request), 'how') === 'speak';
		if (speaks && !(await getVoice(userId)).canTalk) redirect(303, '/lessons/speak');
		if (speaks) canTalkAgain(cookies, url);
		remember(cookies, speaks ? 'speak' : 'write', url);
	},

	/** "I can't talk now", or that they can again. */
	quiet: ({ cookies, url }) => {
		if (isQuiet(cookies)) canTalkAgain(cookies, url);
		else beQuiet(cookies, url);
	}
};
