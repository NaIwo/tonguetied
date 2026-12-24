import { redirect } from '@sveltejs/kit';
import { CLIP_FORMS, CLIP_LENGTHS } from '#lib/listening.ts';
import { startListening } from '#lib/server/listening/start.ts';
import { requireLearner } from '#lib/server/user.ts';
import { timeFor } from '#lib/server/works.ts';
import type { Actions, PageServerLoad } from './$types';

const IDEAS = 3;
const ANYBODYS = ['A late train', 'Plans for the weekend', 'Moving house'];
const IDEA_MAX = 30;

export const load: PageServerLoad = async ({ locals, url }) => {
	const { interests } = await requireLearner(locals);
	const form = CLIP_FORMS.find((one) => one === url.searchParams.get('form')) ?? null;
	if (!form && url.searchParams.get('about') !== 'topic') redirect(303, '/listening');
	const theirs = interests.split(/[\n,]/).map((one) => one.trim());
	return {
		form,
		ideas: [...theirs.filter((one) => one && one.length <= IDEA_MAX), ...ANYBODYS].slice(0, IDEAS),
		/** How long each length is made, in seconds. */
		takes: await Promise.all(CLIP_LENGTHS.map((length) => timeFor('clip', length)))
	};
};

export const actions: Actions = { start: startListening };
