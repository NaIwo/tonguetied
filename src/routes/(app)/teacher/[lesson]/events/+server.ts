import { error } from '@sveltejs/kit';
import { followJob } from '#lib/server/jobs.ts';
import { asideJob } from '#lib/server/teacher/asides.ts';
import { findLesson } from '#lib/server/teacher/lessons.ts';
import { lessonJob } from '#lib/server/teacher/teacher.ts';
import { requireUser } from '#lib/server/user.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const lesson = await findLesson(requireUser(locals).id, params.lesson);
	if (!lesson) error(404);
	return followJob((url.searchParams.has('aside') ? asideJob : lessonJob)(lesson.id));
};
