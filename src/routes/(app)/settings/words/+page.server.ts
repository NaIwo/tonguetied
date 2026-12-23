import { fail } from '@sveltejs/kit';
import { isCardDesign } from '#lib/card-designs.ts';
import { readForm } from '#lib/server/request.ts';
import { currentLearner } from '#lib/server/learner.ts';
import { requireUser } from '#lib/server/user.ts';
import { setCardDesign, setWordSettings } from '#lib/server/users.ts';
import { getLimits } from '#lib/server/words/reviews.ts';
import { exampleCard } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import { DIRECTIONS } from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

/** Where people come from, and go back to. */
const PLACES = {
	words: { href: '/words', name: 'Words' },
	anki: { href: '/words/anki', name: 'Anki' },
	settings: { href: '/settings', name: 'Settings' }
};
const isPlace = (name: string | null): name is keyof typeof PLACES =>
	name !== null && Object.hasOwn(PLACES, name);

export const load: PageServerLoad = async ({ locals, url }) => {
	const { id } = requireUser(locals);
	const learner = await currentLearner(id);
	const from = url.searchParams.get('from');
	return {
		back: PLACES[isPlace(from) ? from : 'settings'],
		limits: await getLimits(id),
		/** One of their own words, so that a design is judged on what it is for. */
		example: learner && (await exampleCard(learner.courseId)),
		learning: learner?.learning.code ?? 'es',
		native: learner?.native.code ?? 'en'
	};
};

/** A whole number from a field, or null if it is not one between the two. */
function number(data: FormData, name: string, min: number, max: number) {
	const text = field(data, name).trim();
	const value = Number(text);
	return text && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

export const actions: Actions = {
	design: async ({ request, locals }) => {
		const design = field(await readForm(request), 'design');
		if (!isCardDesign(design)) return fail(400, { designError: 'Pick one from the list.' });
		await setCardDesign(requireUser(locals).id, design);
	},

	/** Nothing for both. */
	direction: async ({ request, locals }) => {
		const picked = field(await readForm(request), 'direction');
		const cardDirection = DIRECTIONS.find((one) => one === picked) ?? null;
		if (picked && !cardDirection) return fail(400, { directionError: 'Pick one from the list.' });
		await setWordSettings(requireUser(locals).id, { cardDirection });
		return { directionSaved: true };
	},

	review: async ({ request, locals }) => {
		const data = await readForm(request);
		const newPerDay = number(data, 'newPerDay', 0, 1000);
		const reviewsPerDay = number(data, 'reviewsPerDay', 0, 10_000);
		const retention = number(data, 'retention', 70, 97);
		if (newPerDay === null || reviewsPerDay === null || retention === null)
			return fail(400, {
				newError: newPerDay === null ? 'A number from 0 to 1000.' : undefined,
				reviewsError: reviewsPerDay === null ? 'A number from 0 to 10,000.' : undefined,
				retentionError: retention === null ? 'A number from 70 to 97.' : undefined,
				values: {
					newPerDay: field(data, 'newPerDay'),
					reviewsPerDay: field(data, 'reviewsPerDay'),
					retention: field(data, 'retention')
				}
			});
		await setWordSettings(requireUser(locals).id, {
			newPerDay,
			reviewsPerDay,
			retention
		});
		return { saved: true };
	}
};
