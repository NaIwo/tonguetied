// How big a step of a topic is before it is there, as they have set it, and how long it takes them.
import { countExercises } from '../begun.ts';
import { minutesFor } from '../exercises/types.ts';
import { minutesToLearn } from '../learn.ts';
import { MINUTES_TO_TALK, minutesToListen, minutesToRead } from '../minutes.ts';
import { LENGTHS } from '../reading.ts';
import type { Learner } from './learner.ts';
import { planFor } from './listening/plan.ts';
import { getPracticeSettings } from './users.ts';
import type { Way } from './ways.ts';

export async function sizeOf({ userId, level }: Learner, way: Way) {
	const settings = await getPracticeSettings(userId);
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
			const { words, exercises } = planFor(level, null, settings);
			const questions = Object.values(exercises).reduce((sum, one) => sum + one, 0);
			return { what: '', minutes: minutesToListen(words, questions) };
		}
		case 'reading':
			return { what: '', minutes: minutesToRead(LENGTHS.medium, level) };
	}
}
