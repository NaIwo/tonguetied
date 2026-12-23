import { searchable } from '../../words.ts';
import type { Message } from './lessons.ts';

const wordsOf = (text: string) => searchable(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Whether the learner really wrote this, from the message at `start` on, and did not only have to
 * copy it from the teacher's last one. Claude is asked for the same, but overlooks it now and then.
 */
export function saidThemselves(
	words: string,
	conversation: Pick<Message, 'author' | 'text'>[],
	start = 0
) {
	const said = wordsOf(words);
	if (!said.length) return false;
	const phrase = ` ${said.join(' ')} `;
	return conversation.some(({ author, text }, index) => {
		if (index < start || author !== 'learner') return false;
		if (!` ${wordsOf(text).join(' ')} `.includes(phrase)) return false;
		const given = conversation.slice(0, index).findLast((message) => message.author === 'teacher');
		const known = new Set(wordsOf(given?.text ?? ''));
		return !said.every((word) => known.has(word));
	});
}
