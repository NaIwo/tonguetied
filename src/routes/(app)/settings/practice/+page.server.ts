import { fail } from '@sveltejs/kit';
import { ANSWER_MODES, LISTENING_KINDS, PRACTICE_KINDS, ROUND_LENGTHS, type ExerciseKind } from '#lib/exercises/types.ts';
import { canJudge } from '#lib/server/ear/judge.ts';
import { currentLearner } from '#lib/server/learner.ts';
import { readForm } from '#lib/server/request.ts';
import { requireUser } from '#lib/server/user.ts';
import { getPracticeSettings, setPracticeSettings } from '#lib/server/users.ts';
import { field } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** After a recording there is always a question about what is said. */
const OPTIONAL = LISTENING_KINDS.filter(({ kind }) => kind !== 'question');

/** What they can have: to say something aloud, somebody has to listen. */
async function kindsOf(userId: string) {
	const learner = await currentLearner(userId);
	const listens = learner !== null && (await canJudge(userId, learner.learning.code));
	return PRACTICE_KINDS.filter(({ kind }) => listens || kind !== 'aloud');
}

export const load: PageServerLoad = async ({ locals }) => {
	const { id } = requireUser(locals);
	const [settings, kinds] = await Promise.all([getPracticeSettings(id), kindsOf(id)]);
	return { settings, kinds, listening: OPTIONAL };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const data = await readForm(request);
		const answerMode = ANSWER_MODES.find((mode) => mode === field(data, 'mode'));
		const roundLength = ROUND_LENGTHS.find((length) => String(length) === field(data, 'length'));
		const wanted = data.getAll('kind');
		const { id } = requireUser(locals);
		const [before, kinds] = await Promise.all([getPracticeSettings(id), kindsOf(id)]);
		const all: { kind: ExerciseKind }[] = [...kinds, ...OPTIONAL];
		const isThere = (kind: ExerciseKind) => all.some((one) => one.kind === kind);
		const unwanted = all.flatMap(({ kind }) => (wanted.includes(kind) ? [] : [kind]));
		// What is not on the page stays as it was.
		const unwantedKinds = [...unwanted, ...before.unwantedKinds.filter((kind) => !isThere(kind))];
		if (!answerMode || !roundLength) return fail(400, { error: 'Pick one from the list.' });
		if (kinds.every(({ kind }) => unwanted.includes(kind)))
			return fail(400, { error: 'Keep at least one kind.' });
		const strictAccents = field(data, 'accents') === 'on';
		await setPracticeSettings(id, { answerMode, roundLength, strictAccents, unwantedKinds });
		return { saved: true };
	}
};
