import { defineParams } from '@sveltejs/kit/params';
import { isChoice } from './lib/choices.ts';

export const params = defineParams({
	choice: (param) => (isChoice(param) ? param : undefined)
});
