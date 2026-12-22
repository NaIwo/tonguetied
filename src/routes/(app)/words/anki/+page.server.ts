import { fail, redirect } from '@sveltejs/kit';
import { PackageError } from '#lib/server/anki/read.ts';
import { clockFor } from '#lib/server/day.ts';
import type { Learner } from '#lib/server/learner.ts';
import { ankiLimit, TOO_MANY_REQUESTS } from '#lib/server/limits.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { countExports } from '#lib/server/words/export.ts';
import {
	describeImport,
	dropImport,
	importWords,
	ROLES,
	saveImport,
	type Mapping
} from '#lib/server/words/import.ts';
import { listDecks } from '#lib/server/words/store.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** What people call the languages in names of fields: "Spanish", "Español". */
function namesOf({ learning, native }: Learner) {
	const names = ({ code, name }: Learner['learning']) => [
		name,
		new Intl.DisplayNames(code, { type: 'language' }).of(code) ?? name
	];
	return { learning: names(learning), native: names(native) };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const learner = await requireLearner(locals);
	const { courseId, learning } = learner;
	const number = (name: string) => Number(url.searchParams.get(name)) || 0;
	const decks = await listDecks(courseId);
	return {
		waiting: await describeImport(courseId, namesOf(learner)),
		decks,
		deck: decks.find(({ exportedAt }) => exportedAt)?.name ?? `Tonguetied::${learning.name}`,
		counts: await countExports(courseId),
		done: url.searchParams.has('added') && {
			added: number('added'),
			merged: number('merged'),
			skipped: number('skipped')
		},
		nothing: url.searchParams.has('nothing'),
		busy: url.searchParams.has('busy') ? TOO_MANY_REQUESTS : ''
	};
};

const PROBLEMS = {
	'not-anki': 'This is not a deck from Anki. Export it there as an .apkg file.',
	'too-big': 'This file is too big. Export one deck at a time, without media.'
};

/** Whose files are being taken in. Each can be long, and they are in memory. */
const uploading = new Set<string>();
const UPLOADS_MAX = 3;

export const actions: Actions = {
	upload: async ({ request, locals }) => {
		const { courseId, userId } = await requireLearner(locals);
		// Before the file is read, which is most of the work.
		if (uploading.has(userId) || uploading.size >= UPLOADS_MAX)
			return fail(429, { error: 'Another file is being read. Try again in a minute.' });
		if (!ankiLimit.hit(userId)) return fail(429, { error: TOO_MANY_REQUESTS });
		uploading.add(userId);
		try {
			const file = (await readForm(request)).get('file');
			if (!(file instanceof File) || !file.size) return fail(400, { error: 'Choose a file.' });
			await saveImport(courseId, file.name, new Uint8Array(await file.arrayBuffer()));
		} catch (error) {
			if (error instanceof PackageError) return fail(400, { error: PROBLEMS[error.reason] });
			throw error;
		} finally {
			uploading.delete(userId);
		}
	},

	import: async ({ request, locals, cookies }) => {
		const learner = await requireLearner(locals);
		const data = await readForm(request);
		const waiting = await describeImport(learner.courseId, namesOf(learner));
		if (!waiting) redirect(303, '/words/anki');
		const mappings = Object.fromEntries(
			waiting.noteTypes.map(({ id, fields }, index): [string, Mapping] => {
				const read = (role: string) => {
					const text = field(data, `${role}${index}`);
					return /^\d+$/.test(text) && Number(text) < fields.length ? Number(text) : -1;
				};
				return [id, Object.fromEntries(ROLES.map((role) => [role, read(role)])) as Mapping];
			})
		);
		if (Object.values(mappings).every(({ term }) => term < 0))
			return fail(400, { importError: 'Choose which field has the word.' });
		const decks = data.getAll('deck').filter((deck) => typeof deck === 'string');
		if (!decks.length) return fail(400, { importError: 'Choose a deck.' });
		if (!ankiLimit.hit(learner.userId)) return fail(429, { importError: TOO_MANY_REQUESTS });
		const done = await importWords(
			learner,
			{ mappings, decks, progress: data.has('progress') },
			clockFor(cookies)
		);
		if (!done) redirect(303, '/words/anki');
		const { added, merged, skipped } = done;
		redirect(303, `/words/anki?added=${added}&merged=${merged}&skipped=${skipped}`);
	},

	discard: async ({ locals }) => {
		await dropImport((await requireLearner(locals)).courseId);
	}
};
