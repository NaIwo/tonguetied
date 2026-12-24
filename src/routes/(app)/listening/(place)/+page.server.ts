import { startListening } from '#lib/server/listening/start.ts';
import type { Actions } from './$types';

export const actions: Actions = { start: startListening };
