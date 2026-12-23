import { error, json } from '@sveltejs/kit';
import { readRecording } from '#lib/server/ear/recording.ts';
import { currentLearner, learnerOfCourse } from '#lib/server/learner.ts';
import { claudeLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { findLesson } from '#lib/server/teacher/lessons.ts';
import { say } from '#lib/server/teacher/talk.ts';
import { takeUpload } from '#lib/server/uploads.ts';
import { requireUser } from '#lib/server/user.ts';
import { isUser } from '#lib/server/users.ts';
import { NotHeard, nothingHeard } from '#lib/server/voice/hearing.ts';
import { isId } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import type { Answer } from '#lib/talk.svelte.ts';
import type { RequestHandler } from './$types';

const answer = (body: Answer, status = 200) => json(body, { status });

/**
 * Takes a recording as a message: `lesson`, or nothing for a new one, `take` and `recording`. With
 * `begins`, it begins a new one if that lesson is gone.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { id: userId } = requireUser(locals);
	// Not with their other files, which may take a while.
	const sent = await takeUpload(`talk ${userId}`, request, (request) => take(userId, request));
	return sent ?? answer({ problem: 'Something you said is still on its way.' }, 429);
};

async function take(userId: string, request: Request) {
	const form = await readForm(request);
	const [lessonId, takeId, file] = [field(form, 'lesson'), field(form, 'take'), form.get('recording')];
	const recording = file instanceof File ? readRecording(new Uint8Array(await file.arrayBuffer())) : null;
	if (!recording || !isId(takeId)) error(400, 'Bad Request');
	return deliver(userId, { lessonId, takeId, recording, begins: field(form, 'begins') === 'on' });
}

type Sent = { lessonId: string; takeId: string; recording: NonNullable<ReturnType<typeof readRecording>>; begins: boolean };

async function deliver(userId: string, sent: Sent): Promise<Response> {
	const { lessonId, takeId, recording, begins } = sent;
	const lesson = lessonId ? await findLesson(userId, lessonId) : null;
	const goneLesson = () => (begins ? deliver(userId, { ...sent, lessonId: '' }) : gone('lesson'));
	const learner = await currentLearner(userId);
	try {
		if (lessonId && !lesson) return await goneLesson();
		if (!learner) return gone('language');
		if (recording === 'short' || recording === 'quiet') throw nothingHeard();
		if (!claudeLimit.hit(userId)) return answer({ problem: TOO_MANY_REQUESTS }, 429);
		const theirs = lesson ? await learnerOfCourse(lesson.courseId) : learner;
		return answer({ lesson: await say(theirs, lesson?.id ?? null, { takeId, recording }) });
	} catch (cause) {
		if (cause instanceof NotHeard)
			return answer({ problem: cause.message, isFinal: cause.isEmpty }, 422);
		// All of it can be deleted while somebody is still talking.
		if (!(await isUser(userId))) return gone('account', 401);
		if (lessonId && !(await findLesson(userId, lessonId))) return goneLesson();
		if (!lessonId && (await currentLearner(userId))?.courseId !== learner?.courseId) return gone('language');
		throw cause;
	}
}

const gone = (what: string, status = 404) => answer({ problem: `This ${what} is gone.`, isFinal: true }, status);
