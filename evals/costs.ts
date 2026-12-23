// What the lessons of an eval cost.
import { trackUsage, type ClaudeUsage } from '../src/lib/server/claude.ts';

type Cost = ClaudeUsage & { task: string; model: string };
/** By user. What the simulated learners and the judge need is left out. */
export const costs = new Map<string, Cost[]>();
trackUsage(({ user, task, model }, usage) => {
	if (task !== 'eval') costs.set(user, [...(costs.get(user) ?? []), { task, model, ...usage }]);
});

/**
 * What it costs compared with a token that Opus reads for the first time, by the price list: writing
 * to the cache costs twice as much for an hour, as in lessons, and 1.25 times for five minutes.
 * Sonnet costs half of everything.
 */
const weigh = ({ task, model, input, cacheWrites, cacheReads, output }: Cost) =>
	Math.round(
		(input + (task === 'lesson' ? 2 : 1.25) * cacheWrites + 0.05 * cacheReads + 5 * output) *
			(model === 'sonnet' ? 0.5 : 1)
	);

export function costTable(rows: Cost[]) {
	const line = (cells: (string | number)[]) =>
		cells.map((cell, index) => (index ? String(cell).padStart(8) : String(cell).padEnd(9))).join('');
	const sum = (key: keyof ClaudeUsage) => rows.reduce((total, row) => total + row[key], 0);
	const total = (['input', 'cacheWrites', 'cacheReads', 'output'] as const).map(sum);
	return [
		line(['', 'input', 'written', 'read', 'output', 'weighed']),
		...rows.map((row) =>
			line([row.task, row.input, row.cacheWrites, row.cacheReads, row.output, weigh(row)])
		),
		line(['all', ...total, rows.reduce((all, row) => all + weigh(row), 0)])
	].join('\n');
}
