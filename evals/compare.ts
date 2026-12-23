// Asks which of two sets of answers from turns.ts is better, without saying which is which.
import { readFileSync } from 'node:fs';
import { askClaude } from '../src/lib/server/claude.ts';
import { CRITERIA } from './criteria.ts';
import { PERSONAS, type Persona } from './personas.ts';
import type { Turn } from './turns.ts';

const SCHEMA = {
	type: 'object',
	properties: {
		pairs: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					pair: { type: 'integer' },
					faultsOfA: { type: 'string' },
					faultsOfB: { type: 'string' },
					better: { type: 'string', enum: ['A', 'B', 'neither'] }
				},
				required: ['pair', 'faultsOfA', 'faultsOfB', 'better']
			}
		}
	},
	required: ['pairs']
};
type Verdict = { pair: number; faultsOfA: string; faultsOfB: string; better: 'A' | 'B' | 'neither' };

const [before = '', after = ''] = process.argv.slice(2);
const read = (file: string): Turn[] => JSON.parse(readFileSync(file, 'utf8'));
const olds = read(before);
const news = read(after);
const show = ({ answer, corrections }: Turn) =>
	`${corrections.map((item) => `CORRECTION: ${JSON.stringify(item)}\n`).join('')}${answer.text}`;

const score = { before: 0, after: 0, neither: 0 };

async function compare({ name, expect, native, learning, level, style }: Persona) {
	const pairs = olds
		.filter(({ persona }) => persona === name)
		.flatMap((old) => {
			const other = news.find(({ persona, soFar }) => persona === name && soFar.length === old.soFar.length);
			return other ? [{ old, other, isSwapped: Math.random() < 0.5 }] : [];
		});
	if (!pairs.length) return;
	const { data } = await askClaude({
		user: name,
		task: 'eval',
		model: 'opus',
		effort: 'medium',
		system: `You are an experienced language teacher. At some places of a lesson in a chat, two teachers wrote the next message, each with their corrections of what the learner had just written. Native language of the learner: ${native}. Learning: ${learning}, ${level}. The teacher is supposed to be ${style}. For each pair, name the real faults of A and of B with a quote, in at most 30 words each ("none" is fine), and say which message you would rather have a friend get. "neither" if it hardly matters. A wrong or missed correction counts most. Length is not a merit.\n\nWhat matters, as far as it can be seen in one message:\n${[...CRITERIA, ...expect].map((text) => `- ${text}`).join('\n')}`,
		prompt: pairs
			.map(({ old, other, isSwapped }, index) => {
				const lesson = old.soFar.map(({ author, text }) => `${author.toUpperCase()}: ${text}`).join('\n\n');
				const [a, b] = isSwapped ? [other, old] : [old, other];
				return `<pair number="${index + 1}">\n<lesson_so_far>\n${lesson}\n</lesson_so_far>\n<A>\n${show(a)}\n</A>\n<B>\n${show(b)}\n</B>\n</pair>`;
			})
			.join('\n\n'),
		schema: SCHEMA
	});
	for (const { pair, faultsOfA, faultsOfB, better } of (data as { pairs: Verdict[] }).pairs) {
		const { isSwapped } = pairs[pair - 1] ?? { isSwapped: false };
		const winner = better === 'neither' ? 'neither' : (better === 'A') === isSwapped ? 'after' : 'before';
		score[winner]++;
		const [ofBefore, ofAfter] = isSwapped ? [faultsOfB, faultsOfA] : [faultsOfA, faultsOfB];
		console.log(`\n${name} ${pair}: ${winner}\n  before: ${ofBefore}\n  after: ${ofAfter}`);
	}
}

await Promise.all(PERSONAS.map(compare));
console.log(`\n${JSON.stringify(score)}`);
