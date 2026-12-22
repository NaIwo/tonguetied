import { redirect } from '@sveltejs/kit';
import { listLanguages } from '#lib/server/users.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) redirect(303, '/profile');
	return { languages: await listLanguages() };
};
