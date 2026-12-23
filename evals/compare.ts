// Asks which version of the prompts gave the better lessons, without saying which is which. First
// take the lessons with EVAL_OUT=before and EVAL_OUT=after, then:
//   node evals/compare.ts before after [persona…]
import { existsSync, readFileSync } from 'node:fs';
import { askClaude } from '../src/lib/server/claude.ts';
import { CRITERIA } from './criteria.ts';
import { PERSONAS, type Persona } from './personas.ts';

const SCHEMA = {
	type: 'object',
	properties: {
		first: { type: 'array', items: { type: 'string' } },
		second: { type: 'array', items: { type: 'string' } },
		better: { type: 'string', enum: ['first', 'second', 'neither'] },
		why: { type: 'string' }
	},
	required: ['first', 'second', 'better', 'why']
};
type Answer = { first: string[]; second: string[]; better: 'first' | 'second' | 'neither'; why: string };

const [before = '', after = '', ...wanted] = process.argv.slice(2);
const read = (folder: string, name: string) => readFileSync(`${folder}/${name}.md`, 'utf8');

/** Each pair is judged both ways round, as judges tend to like one of the places better. */
async function compare({ name, expect }: Persona, isSwapped: boolean) {
	const [first, second] = isSwapped ? [after, before] : [before, after];
	const { data } = await askClaude({
		user: name,
		task: 'eval',
		model: 'opus',
		effort: 'medium',
		system: `You are an experienced language teacher. Two teachers gave the same simulated learner a lesson in a chat. Say which lesson is better for a real learner. The learner's messages differ a little; judge only the teachers and the records. "first" and "second": the real faults of each, worst first, at most four, each with a quote, at most 30 words. "better": "neither" unless you would really send a friend to one of them rather than to the other. Length is not a merit. "why": at most 40 words.\n\nWhat matters:\n${[...CRITERIA, ...expect].map((text) => `- ${text}`).join('\n')}`,
		prompt: `<first>\n${read(first, name)}\n</first>\n\n<second>\n${read(second, name)}\n</second>`,
		schema: SCHEMA
	});
	const answer = data as Answer;
	const winner =
		answer.better === 'neither' ? 'neither' : (answer.better === 'first') === isSwapped ? 'after' : 'before';
	const faults = { before: isSwapped ? answer.second : answer.first, after: isSwapped ? answer.first : answer.second };
	return [
		`${name}: ${winner}. ${answer.why}`,
		...(['before', 'after'] as const).flatMap((side) => faults[side].map((fault) => `  ${side}: ${fault}`))
	].join('\n');
}

const chosen = PERSONAS.filter(
	({ name }) =>
		(!wanted.length || wanted.includes(name)) &&
		[before, after].every((folder) => existsSync(`${folder}/${name}.md`))
);
await Promise.all(
	chosen.flatMap((persona) =>
		[false, true].map(async (isSwapped) => console.log(`\n${await compare(persona, isSwapped)}`))
	)
);
