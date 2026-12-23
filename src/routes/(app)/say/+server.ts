import { error, json } from '@sveltejs/kit';
import { readRecording } from '#lib/server/ear/recording.ts';
import { currentLearner, learnerOfCourse } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { findLesson } from '#lib/server/teacher/lessons.ts';
import { say } from '#lib/server/teacher/talk.ts';
import { requireUser } from '#lib/server/user.ts';
import { NotHeard, nothingHeard } from '#lib/server/voice/hearing.ts';
import { isId } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import type { Answer } from '#lib/talk.svelte.ts';
import type { RequestHandler } from './$types';

const answer = (body: Answer, status = 200) => json(body, { status });

/** Takes a recording as a message: `lesson`, or nothing for a new one, `take` and `recording`. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { id: userId } = requireUser(locals);
	const form = await readForm(request);
	const [lessonId, takeId, file] = [field(form, 'lesson'), field(form, 'take'), form.get('recording')];
	const recording = file instanceof File ? readRecording(new Uint8Array(await file.arrayBuffer())) : null;
	if (!recording || !isId(takeId)) error(400, 'Bad Request');

	const lesson = lessonId ? await findLesson(userId, lessonId) : null;
	if (lessonId && !lesson) error(404, 'Not Found');
	const learner = lesson ? await learnerOfCourse(lesson.courseId) : await currentLearner(userId);
	if (!learner) error(400, 'Bad Request');
	try {
		if (recording === 'short' || recording === 'quiet') throw nothingHeard();
		if (!claudeLimit.hit(userId)) return answer({ problem: TOO_MANY_REQUESTS }, 429);
		return answer({ lesson: await say(learner, lesson?.id ?? null, { takeId, recording }) });
	} catch (cause) {
		if (cause instanceof NotHeard) return answer({ problem: cause.message, isEmpty: cause.isEmpty }, 422);
		throw cause;
	}
};
