// What a conversation can be about: a lesson, a text or a recording they have just finished, a scene
// that they play with the teacher, or a chat.
import { findScene, isChat } from '../../scenes.ts';
import type { Learner } from '../learner.ts';
import { findClip } from '../listening/store.ts';
import { findText, getBody } from '../reading/store.ts';
import { findLesson, listMessages, titleOf, type Message } from './lessons.ts';
import { chatPrompt, finishedPrompt, scenePrompt } from './prompts.ts';

const KINDS = ['lesson', 'text', 'recording', 'scene', 'chat'] as const;
export type Topic = { kind: (typeof KINDS)[number]; id: string };

/** In a form: "text:" and its id, "scene:bar". */
export function readTopic(field: string): Topic | null {
	const [name, id = ''] = field.split(':');
	const kind = KINDS.find((one) => one === name);
	return kind ? { kind, id } : null;
}

/** In characters. Of what is longer, they remember the end best. */
const LONGEST = 6000;
const endOf = (text: string) => (text.length > LONGEST ? `[…] ${text.slice(-LONGEST)}` : text);

export const transcript = (conversation: Message[]) =>
	conversation
		.map(({ author, text, corrections }) => {
			const noted = corrections.map(({ wrong, right }) => `\n[corrected: "${wrong}" to "${right}"]`);
			return `${author === 'teacher' ? 'Teacher' : 'Learner'}: ${text}${noted.join('')}`;
		})
		.join('\n\n');

/** A part of what the teacher is told. Empty if it is gone, or not theirs. */
export async function describeTopic(learner: Learner, topic: Topic): Promise<string> {
	const { kind, id } = topic;
	if (kind === 'scene') {
		const scene = findScene(id);
		return scene ? scenePrompt(learner, scene) : '';
	}
	if (kind === 'chat') return isChat(id) ? chatPrompt(learner, id) : '';
	const finished = await describeFinished(learner, topic);
	return finished && finishedPrompt(finished);
}

async function describeFinished({ userId, courseId }: Learner, { kind, id }: Topic) {
	if (kind === 'lesson') {
		const lesson = await findLesson(userId, id);
		if (lesson?.courseId !== courseId) return '';
		const [title, conversation] = [titleOf(lesson), await listMessages(id)];
		if (!conversation.length) return '';
		const kept = lesson.summary ? `\n\nWhat they should keep from it:\n${lesson.summary}` : '';
		return `The lesson they have just finished: ${JSON.stringify(title)}.${kept}\n\nIt went like this:\n\n${endOf(transcript(conversation))}`;
	}
	if (kind === 'text') {
		const text = await findText(courseId, id);
		const body = text && (await getBody(id));
		return body ? `What they have just read: ${JSON.stringify(text.title)}\n\n${endOf(body)}` : '';
	}
	const clip = await findClip(courseId, id);
	if (!clip?.lines.length) return '';
	const lines = clip.lines.map(({ speaker, text }) => `${speaker}: ${text}`).join('\n');
	return `What they have just listened to: ${JSON.stringify(clip.title)}. ${clip.situation}\n\n${endOf(lines)}`;
}
