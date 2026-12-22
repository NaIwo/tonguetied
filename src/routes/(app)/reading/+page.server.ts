import { redirect } from '@sveltejs/kit';
import { listTexts } from '#lib/server/reading/store.ts';
import { requireLearner } from '#lib/server/user.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { courseId, learning } = await requireLearner(locals);
	const texts = await listTexts(courseId);
	if (!texts.length) redirect(303, '/reading/new');
	return { texts, language: learning.code };
};
