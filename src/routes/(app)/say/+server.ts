import { error, json } from '@sveltejs/kit';
import { readRecording } from '#lib/server/ear/recording.ts';
import { currentJob } from '#lib/server/jobs.ts';
import { learnerOfCourse } from '#lib/server/learner.ts';
import { talkLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { findLesson } from '#lib/server/teacher/lessons.ts';
import { say } from '#lib/server/teacher/talk.ts';
import { lessonJob } from '#lib/server/teacher/teacher.ts';
import { takeUpload } from '#lib/server/uploads.ts';
import { requireUser } from '#lib/server/user.ts';
import { isUser } from '#lib/server/users.ts';
import { NotHeard, nothingHeard } from '#lib/server/voice/hearing.ts';
import { isId } from '#lib/server/words/store.ts';
import { field, MESSAGE_MAX } from '#lib/validation.ts';
import type { Answer } from '#lib/talk.svelte.ts';
import type { RequestHandler } from './$types';

const answer = (body: Answer, status = 200) => json(body, { status });

/** While one is still being written down, they may go on, and once more after that. */
const AT_ONCE = 3;
/** Longer than any reply that is read out. */
const REPLY_MAX = 10_000;

/** Takes a recording as a message: `lesson`, `take` and `recording`, and the rest of a `Take`. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { id: userId } = requireUser(locals);
	// Not with their other files, which may take a while.
	const sent = await takeUpload(`talk ${userId}`, request, (request) => take(userId, request), { atOnce: AT_ONCE });
	return sent ?? answer({ problem: 'Something you said is still on its way.' }, 429);
};

async function take(userId: string, request: Request) {
	const form = await readForm(request);
	const [lessonId, takeId, file] = [field(form, 'lesson'), field(form, 'take'), form.get('recording')];
	const recording = file instanceof File ? readRecording(new Uint8Array(await file.arrayBuffer())) : null;
	const [part, before] = [Number(field(form, 'part') || 1), field(form, 'before')];
	const heard = form.has('heard') ? field(form, 'heard').replaceAll('\r\n', '\n') : null;
	const isOdd = !Number.isSafeInteger(part) || part < 1 || before.length > MESSAGE_MAX || (heard?.length ?? 0) > REPLY_MAX;
	if (!recording || !isId(takeId) || isOdd) error(400, 'Bad Request');
	const lesson = await findLesson(userId, lessonId);
	if (!lesson) return gone('lesson');
	try {
		if (recording === 'short' || recording === 'quiet') throw nothingHeard();
		if (!talkLimit.hit(userId)) return answer({ problem: TOO_MANY_REQUESTS }, 429);
		const isOver = !form.has('open');
		const said = { takeId, recording, part, before, heard, isOver };
		const { is, text } = await say(await learnerOfCourse(lesson.courseId), lesson.id, said);
		if (is !== 'answered') return answer({ is, text });
		return answer({ job: currentJob(lessonJob(lesson.id)), text });
	} catch (cause) {
		if (cause instanceof NotHeard)
			return answer({ problem: cause.message, isFinal: cause.isEmpty }, 422);
		// All of it can be deleted while somebody is still talking.
		if (!(await isUser(userId))) return gone('account', 401);
		if (!(await findLesson(userId, lessonId))) return gone('lesson');
		throw cause;
	}
}

const gone = (what: string, status = 404) => answer({ problem: `This ${what} is gone.`, isFinal: true }, status);
