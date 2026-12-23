import { error, fail, redirect } from '@sveltejs/kit';
import { clockFor } from '#lib/server/day.ts';
import { readForm } from '#lib/server/request.ts';
import { requireLearner } from '#lib/server/user.ts';
import { getLimits } from '#lib/server/words/reviews.ts';
import { recall } from '#lib/server/words/schedule.ts';
import {
	deleteWords,
	editWord,
	findWord,
	listTopics,
	makeCards,
	mergeWords,
	resetCards,
	setKnown,
	setSuspended
} from '#lib/server/words/store.ts';
import { ensureCompletion } from '#lib/server/words/writer.ts';
import { field, textError } from '#lib/validation.ts';
import {
	DIRECTIONS,
	levelOf,
	TERM_MAX,
	TEXT_MAX,
	WORD_KINDS,
	type WordKind
} from '#lib/words.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, cookies }) => {
	const learner = await requireLearner(locals);
	const found = await findWord(learner.courseId, params.word);
	if (!found) error(404);
	const { word, cards, history, links } = found;
	if (word.draft) await ensureCompletion(learner);
	const clock = clockFor(cookies);
	const { cardDesign } = await getLimits(learner.userId);
	return {
		word,
		level: levelOf(word.known, cards),
		cards: cards.map((card) => ({
			direction: card.direction,
			state: card.state,
			interval: card.interval,
			reps: card.reps,
			lapses: card.lapses,
			suspended: card.suspended,
			/** 0 and less is today. */
			dueIn: card.state === 'new' ? null : -clock.daysSince(card.due),
			recall: card.state === 'review' ? recall(card, clock) : null
		})),
		history: history.map((review) => ({ ...review, daysAgo: clock.daysSince(review.at) })),
		links,
		topics: await listTopics(learner.courseId),
		learning: learner.learning,
		native: learner.native.code,
		design: cardDesign
	};
};

type Event = { request: Request; locals: App.Locals; params: { word: string } };

const act =
	(work: (courseId: string, ids: string[]) => Promise<unknown>) =>
	async ({ locals, params }: Event) => {
		await work((await requireLearner(locals)).courseId, [params.word]);
	};

export const actions: Actions = {
	save: async ({ request, locals, params }) => {
		const learner = await requireLearner(locals);
		const data = await readForm(request);
		const read = (name: string) => field(data, name).replace(/\s+/g, ' ').trim();
		const kind = read('kind') as WordKind;
		const text = {
			term: read('term'),
			meaning: read('meaning'),
			topic: read('topic'),
			example: read('example'),
			exampleMeaning: read('exampleMeaning'),
			note: read('note'),
			kind: WORD_KINDS.includes(kind) ? kind : 'other'
		} as const;
		const termError =
			textError(text.term, TERM_MAX, 'a word') ??
			(/[\p{L}\p{N}]/u.test(text.term) ? undefined : 'Enter a word.');
		const meaningError = textError(text.meaning, TEXT_MAX, 'what it means');
		if (termError || meaningError) return fail(400, { text, termError, meaningError });
		const same = await editWord(learner, params.word, text);
		if (same) return fail(409, { text, termError: 'You already have this word.', same });
		return { saved: true };
	},

	cards: async ({ locals, params }) => {
		const { courseId, userId } = await requireLearner(locals);
		const { cardDirection } = await getLimits(userId);
		await makeCards(courseId, [params.word], cardDirection ? [cardDirection] : DIRECTIONS);
	},
	otherCard: act((courseId, ids) => makeCards(courseId, ids, DIRECTIONS)),
	known: act((courseId, ids) => setKnown(courseId, ids, true)),
	unknown: act((courseId, ids) => setKnown(courseId, ids, false)),
	pause: act((courseId, ids) => setSuspended(courseId, ids, true)),
	resume: act((courseId, ids) => setSuspended(courseId, ids, false)),
	reset: act(resetCards),

	merge: async ({ request, locals, params }) => {
		const { courseId } = await requireLearner(locals);
		await mergeWords(courseId, params.word, field(await readForm(request), 'other'));
	},

	delete: async ({ locals, params }) => {
		await deleteWords((await requireLearner(locals)).courseId, [params.word]);
		redirect(303, '/words');
	}
};
