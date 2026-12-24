// How big a step of a topic is before it is there, as they have set it, and how long it takes them.
import { countExercises } from '../begun.ts';
import { minutesFor } from '../exercises/types.ts';
import { minutesToLearn } from '../learn.ts';
import { MINUTES_TO_TALK, minutesToListen, minutesToRead } from '../minutes.ts';
import { wordsFor } from '../reading.ts';
import type { Learner } from './learner.ts';
import { countOf, planFor } from './listening/plan.ts';
import { knownSoFar } from './path.ts';
import { getPracticeSettings } from './users.ts';
import type { Way } from './ways.ts';

export async function sizeOf(learner: Learner, way: Way) {
	const { userId, level } = learner;
	const [settings, known] = await Promise.all([getPracticeSettings(userId), knownSoFar(learner)]);
	switch (way) {
		case 'learn':
			return { what: '', minutes: minutesToLearn() };
		case 'lesson':
			return { what: '', minutes: MINUTES_TO_TALK };
		case 'practice': {
			const { roundLength } = settings;
			return { what: countExercises(roundLength), minutes: minutesFor(roundLength) };
		}
		case 'listening': {
			const plan = planFor(level, null, settings, undefined, known);
			return { what: '', minutes: minutesToListen(plan.words, countOf(plan)) };
		}
		case 'reading':
			return { what: '', minutes: minutesToRead(wordsFor('medium', level, known?.grown), level) };
	}
}
