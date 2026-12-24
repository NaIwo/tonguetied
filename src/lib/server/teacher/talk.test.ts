import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { azureKey, startFakeAzure } from '../../../test/fake-azure.ts';
import { GOOD_KEY, startFakeElevenLabs } from '../../../test/fake-elevenlabs.ts';
import { recordingOf } from '../../../test/recording.ts';
import { closeDb, db, migrate } from '../db.ts';
import { connectAzure } from '../ear/judge.ts';
import { readRecording } from '../ear/recording.ts';
import { currentJob, followJob, jobFinished, lastFailure } from '../jobs.ts';
import { currentLearner, listHardWords, listOpenMistakes, trustWords, type Learner } from '../learner.ts';
import { apiKeys, messages, naturalVoices, purchases, users } from '../schema.ts';
import { createUser, setCorrectionSettings, setLearningLanguage, setLevel, setModels, setNativeLanguage } from '../users.ts';
import { getNatural, saveKey, setNatural } from '../voice/natural.ts';
import { createLesson, getLesson, lastSaid, listMessages, setMispronounced } from './lessons.ts';
import { atOnceNote, notesFor } from './prompts.ts';
import { isElsewhere, mispronounced, say, type Take } from './talk.ts';
import { lessonJob, putRight, sendMessage, startLesson, startReview, talkAbout } from './teacher.ts';
import { readTopic } from './topics.ts';

let natural: Awaited<ReturnType<typeof startFakeElevenLabs>>;
let azure: Awaited<ReturnType<typeof startFakeAzure>>;
const log = vi.spyOn(console, 'error');

beforeAll(async () => {
	await migrate();
	[natural, azure] = await Promise.all([startFakeElevenLabs(), startFakeAzure()]);
	vi.stubEnv('ELEVENLABS_URL', natural.url);
	vi.stubEnv('AZURE_SPEECH_URL', azure.url);
	vi.stubEnv('TONGUETIED_SECRET', 'only for tests, and long enough to count');
});
beforeEach(async () => {
	natural.heard.length = azure.asked.length = 0;
	natural.transcript = 'son la una';
	azure.troubles = {};
	log.mockReset().mockImplementation(() => {});
	await db.delete(users);
});
afterAll(async () => {
	vi.unstubAllEnvs();
	await Promise.all([natural.close(), azure.close(), closeDb()]);
});

async function newLearner(key: string | null = GOOD_KEY): Promise<Learner> {
	const user = await createUser('Sam', 'good-password');
	if (!user) throw new Error('username taken');
	await setLearningLanguage(user.id, 'es');
	await setNativeLanguage(user.id, 'pl');
	await setLevel(user.id, 'es', 'A1');
	if (key) await saveKey(user.id, key, 'es');
	const learner = await currentLearner(user.id);
	if (!learner) throw new Error('settings are not filled in');
	return learner;
}
function newTake(seconds = 2) {
	const recording = readRecording(recordingOf(seconds));
	if (!recording || typeof recording === 'string') throw new Error('no recording');
	return { takeId: randomUUID(), recording };
}
const bought = async () =>
	(await db.select().from(purchases)).map(({ purpose, calls, seconds }) => ({ purpose, calls, seconds }));
const answered = (id: string) => jobFinished(lessonJob(id));
const newLesson = async ({ courseId }: Learner) => (await createLesson(courseId, null, false)).id;
/** Says something in a lesson, or in a new one, and waits for the answer. */
async function tell(learner: Learner, lesson?: string, take: Take = newTake()) {
	const id = lesson ?? (await newLesson(learner));
	await say(learner, id, take);
	await answered(id);
	return id;
}

describe('saying something', () => {
	it('is a message like any other', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		await tell(learner, id, newTake(3));
		const conversation = await listMessages(id);
		expect(conversation.map(({ author, text }) => [author, text])).toEqual([
			['learner', 'son la una'],
			['teacher', '**Hola** <b>there</b>'],
			['learner', 'son la una'],
			['teacher', '**Hola** <b>there</b>']
		]);
		expect(conversation[0]).toMatchObject({ corrections: [{ right: 'es la una', isHeld: false }] });
		expect(natural.heard).toMatchObject([{ language_code: 'es', no_verbatim: 'false' }, {}]);
		expect(await bought()).toEqual([{ purpose: 'hearing', calls: 2, seconds: 5 }]);
	});

	it('is answered in a tone that only the voice gets to know', async () => {
		const learner = await newLearner();
		const id = await newLesson(learner);
		await say(learner, id, newTake());
		const events = await followJob(lessonJob(id)).text();
		expect(events).toContain('"tone":"amused"');
		expect(JSON.stringify(await listMessages(id))).not.toContain('amused');
		// What they write is not read out.
		await sendMessage(id, 'Hola');
		expect(await followJob(lessonJob(id)).text()).not.toContain('amused');
		// The built-in voice could do nothing with it.
		await setNatural(learner.userId, { language: 'es', quality: 'off' });
		await say(learner, id, newTake());
		expect(await followJob(lessonJob(id)).text()).not.toContain('amused');
	});

	it('neither pays nor answers twice when the same recording comes again', async () => {
		const learner = await newLearner();
		const [id, take] = [await newLesson(learner), newTake()];
		await Promise.all([say(learner, id, take), say(learner, id, take)]);
		await answered(id);
		await tell(learner, id, take);
		expect(natural.heard).toHaveLength(1);
		expect(await listMessages(id)).toHaveLength(2);
	});

	it('waits for the teacher, but not for the end of the lesson', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		await setModels(learner.userId, 'half-a-second', 'half-a-second');
		await sendMessage(id, 'typed on another phone');
		await tell(learner, id);
		const authors = (await listMessages(id)).map(({ author }) => author);
		expect(authors).toEqual(['learner', 'teacher', 'learner', 'teacher', 'learner', 'teacher']);

		// It is over on the other phone.
		startReview(id, learner.courseId);
		const take = newTake();
		await expect(say(learner, id, take)).rejects.toThrow('Wait for the teacher first.');
		expect(natural.heard).toHaveLength(2);
		await answered(id);
		await tell(learner, id, take);
		expect((await listMessages(id)).at(-2)).toMatchObject({ takeId: take.takeId });
	});

	it('does not take a recording that somebody else has sent, nor pay for it', async () => {
		const [sam, take] = [await newLearner(), newTake()];
		await tell(sam, undefined, take);
		const other = await createUser('Ida', 'good-password');
		await setLearningLanguage(other!.id, 'es');
		await setNativeLanguage(other!.id, 'pl');
		await setLevel(other!.id, 'es', 'A1');
		await saveKey(other!.id, GOOD_KEY, 'es');
		const ida = (await currentLearner(other!.id)) as Learner;
		natural.heard.length = 0;
		await expect(say(ida, await newLesson(ida), take)).rejects.toMatchObject({ status: 400 });
		expect(natural.heard).toEqual([]);
	});

	it.each([
		['sk_test_no_credits', /credits/],
		['sk_test_no_reading', /Speech to Text/],
		['sk_test_busy_000000', /busy/],
		['sk_test_broken_00000', /does not answer/]
	])('says in a sentence why %s did not work, and takes no money', async (key, sentence) => {
		const learner = await newLearner(key);
		await expect(say(learner, await newLesson(learner), newTake())).rejects.toThrow(sentence);
		if (key !== 'sk_test_broken_00000') expect(await bought()).toEqual([{ purpose: 'hearing', calls: 0, seconds: 0 }]);
		expect(log.mock.calls.join()).not.toContain(key);
		expect(await db.select().from(messages)).toEqual([]);
	});

	it('stops at the limit, and without a key', async () => {
		const learner = await newLearner();
		await db.update(naturalVoices).set({ monthLimit: 0 });
		const [id, take] = [await newLesson(learner), newTake()];
		await expect(say(learner, id, take)).rejects.toThrow(/limit/);
		expect(natural.heard).toEqual([]);
		// The same recording, with more money.
		await setNatural(learner.userId, { quality: 'off', monthLimit: 5, language: 'es', cast: null });
		await tell(learner, id, take);
		expect(natural.heard).toHaveLength(1);
		await db.update(naturalVoices).set({ problem: 'key' });
		await expect(say(learner, await newLesson(learner), newTake())).rejects.toThrow(/key/);
		expect((await getNatural(learner.userId))?.problem).toBe('key');
	});

	it('says what is true about a key that is missing or cannot be read', async () => {
		const none = await newLearner(null);
		await expect(say(none, await newLesson(none), newTake())).rejects.toThrow('Talking needs a key');
		await saveKey(none.userId, GOOD_KEY, 'es');
		await db.update(apiKeys).set({ sealed: Buffer.from('from another server') });
		await expect(say(none, await newLesson(none), newTake())).rejects.toThrow('Enter your ElevenLabs key again.');
		await saveKey(none.userId, GOOD_KEY, 'es');
		await db.update(naturalVoices).set({ problem: 'key' });
		await expect(say(none, await newLesson(none), newTake())).rejects.toThrow('does not accept your key');
		expect(natural.heard).toEqual([]);
	});

	it('does not answer silence, and does not pay for it twice', async () => {
		const learner = await newLearner();
		natural.transcript = '…';
		const [id, take] = [await newLesson(learner), newTake()];
		await expect(say(learner, id, take)).rejects.toMatchObject({ isEmpty: true });
		await expect(say(learner, id, take)).rejects.toMatchObject({ isEmpty: true });
		expect(natural.heard).toHaveLength(1);
		expect(await db.select().from(messages)).toEqual([]);
	});
});

describe('somebody whose turn ends by itself', () => {
	/** More and more of the same take. */
	const parts = () => {
		const { takeId } = newTake();
		let part = 0;
		return (text: string, more: Partial<Take> = {}) => {
			natural.transcript = text;
			part++;
			return { ...newTake(1 + part), takeId, part, isOver: false, ...more };
		};
	};
	const texts = async (id: string) => (await listMessages(id)).map(({ text }) => text);
	const HOLA = '**Hola** <b>there</b>';

	it('is answered at once when it sounds finished, and waited for otherwise', async () => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		expect(await say(learner, id, next('Ayer fui al cine con'))).toEqual({ is: 'open', text: 'Ayer fui al cine con' });
		expect(await listMessages(id)).toEqual([]);
		expect(await say(learner, id, next('Ayer fui al cine con mi hermana.'))).toMatchObject({ is: 'answered' });
		await answered(id);
		expect(await texts(id)).toEqual(['Ayer fui al cine con mi hermana.', HOLA]);
	});

	it('is answered in the end even if it does not, without paying again', async () => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		const open = next('Quiero un');
		expect(await say(learner, id, open)).toMatchObject({ is: 'open' });
		expect(await say(learner, id, { ...open, isOver: true })).toEqual({ is: 'answered', text: 'Quiero un' });
		await answered(id);
		expect(await texts(id)).toEqual(['Quiero un', HOLA]);
		expect(await bought()).toMatchObject([{ calls: 1 }]);
	});

	it('gets no answer to half of it when they go on', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		await setModels(learner.userId, 'endless', 'sonnet');
		const next = parts();
		await say(learner, id, next('Ayer fui.'));
		const first = currentJob(lessonJob(id));
		expect(first?.kind).toBe('reply');
		await setModels(learner.userId, 'opus', 'sonnet');
		await say(learner, id, next('Ayer fui al cine. [debug]'));
		expect(currentJob(lessonJob(id))?.id).not.toBe(first?.id);
		await answered(id);
		expect(lastFailure(lessonJob(id))).toBeNull();
		const conversation = await listMessages(id);
		expect(conversation.map(({ text }) => text).slice(0, 3)).toEqual(['son la una', HOLA, 'Ayer fui al cine. [debug]']);
		// Of the first half, there is nothing left where the teacher looks.
		const seen = JSON.parse(conversation[3]?.text ?? '');
		expect(seen.args).toContain('--resume-session-at');
		expect(seen.prompt).not.toContain('Ayer fui.');
		// What was thrown away is paid for all the same.
		expect(await bought()).toMatchObject([{ calls: 3 }]);
	});

	it('takes back even an answer that is there already', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		const next = parts();
		await tell(learner, id, next('Ayer fui.'));
		expect(await say(learner, id, next('Ayer fui al'))).toMatchObject({ is: 'open' });
		await say(learner, id, next('Ayer fui al cine.'));
		await answered(id);
		expect(await texts(id)).toEqual(['son la una', HOLA, 'Ayer fui al cine.', HOLA]);
	});

	it('keeps the answer when nothing but noise came after it', async () => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		await say(learner, id, next('Hola.'));
		const job = currentJob(lessonJob(id));
		expect(await say(learner, id, next('Hola.'))).toMatchObject({ is: 'answered' });
		expect([job, null]).toContainEqual(currentJob(lessonJob(id)));
		await answered(id);
		expect(await texts(id)).toEqual(['Hola.', HOLA]);
	});

	it.each(['Jajaja.', 'Mh.', 'Mh, mh.', 'Ehm...', 'Uff.', 'Ah ah ah!'])('is nobody who says %s', async (noise) => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		expect(await say(learner, id, next(noise))).toEqual({ is: 'nothing', text: '' });
		// Whoever has tapped is told why nothing happens.
		await expect(say(learner, id, next(noise, { isOver: true }))).rejects.toThrow('Nothing was heard.');
		expect(await listMessages(id)).toEqual([]);
	});

	it.each(['Hola. Mh.', 'Hola. Uff.', 'Hola. Ehm...', 'Hola. Jajaja.', '¡Hola! Ah ah ah!', 'hola'])(
		'is not answered again when it was heard as %s',
		async (again) => {
			const learner = await newLearner();
			const [id, next] = [await newLesson(learner), parts()];
			await setModels(learner.userId, 'half-a-second', 'sonnet');
			await say(learner, id, next('Hola.'));
			const job = currentJob(lessonJob(id))?.id;
			expect(job).toBeTruthy();
			expect(await say(learner, id, next(again))).toEqual({ is: 'answered', text: 'Hola.' });
			expect(currentJob(lessonJob(id))?.id).toBe(job);
			await answered(id);
			expect(await texts(id)).toEqual(['Hola.', HOLA]);
		}
	);

	it('is waited for when they look for words after a sentence', async () => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		expect(await say(learner, id, next('Quiero un café. Ehm...'))).toEqual({ is: 'open', text: 'Quiero un café.' });
		// A laugh is not looking for anything.
		expect(await say(learner, id, next('Quiero un café. Jajaja.'))).toEqual({ is: 'answered', text: 'Quiero un café.' });
		await answered(id);
	});

	it('is not answered twice when an older part comes last', async () => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		const [old, late] = [next('Hola.'), next('Hola, buenos días.')];
		await tell(learner, id, late);
		expect(await say(learner, id, old)).toMatchObject({ is: 'open' });
		expect(await texts(id)).toEqual(['Hola, buenos días.', HOLA]);
	});

	it('may talk for longer than a recording can be', async () => {
		const learner = await newLearner();
		const [id, next] = [await newLesson(learner), parts()];
		await tell(learner, id, next('Y luego fui a casa.', { before: 'Ayer fui al cine.' }));
		// Only the last bit was noise.
		const more = parts();
		await tell(learner, id, more('…', { before: 'Buenas noches.' }));
		expect(await texts(id)).toEqual(['Ayer fui al cine. Y luego fui a casa.', HOLA, 'Buenas noches.', HOLA]);
	});
});

describe('cutting in', () => {
	const LONG = '**Una hermana, qué bien.** Yo conozco a muchas personas. **¿Y qué película?**';
	const HEARD = '**Una hermana, qué bien.** Yo conozco';
	async function interrupted() {
		const learner = await newLearner();
		const id = await tell(learner);
		const [, reply] = await listMessages(id);
		await db.update(messages).set({ text: LONG }).where(eq(messages.id, reply?.id ?? ''));
		return { learner, id };
	}

	it('leaves in the lesson what was heard, and tells the teacher', async () => {
		const { learner, id } = await interrupted();
		natural.transcript = 'Espera, no entiendo. [debug]';
		await tell(learner, id, { ...newTake(), isOver: false, heard: HEARD });
		const [, reply, , answer] = await listMessages(id);
		expect(reply?.text).toBe('**Una hermana, qué bien.** Yo conozco…');
		const { prompt } = JSON.parse(answer?.text ?? '');
		expect(prompt).toContain('only this: "**Una hermana, qué bien.** Yo conozco…"');
		expect(prompt).not.toContain('película');
	});

	it.each([
		['Mhm.', 'nothing', ''],
		['Jajaja.', 'nothing', ''],
		['Sí, sí.', 'nothing', 'Sí, sí.'],
		['Yo conozco a muchas', 'echo', 'Yo conozco a muchas']
	])('goes unnoticed when it was only %s', async (said, is, text) => {
		const { learner, id } = await interrupted();
		natural.transcript = said;
		expect(await say(learner, id, { ...newTake(), isOver: true, heard: HEARD })).toEqual({ is, text });
		expect((await listMessages(id)).map(({ text }) => text)).toEqual(['son la una', LONG]);
	});

	it('changes nothing when it is about another reply', async () => {
		const { learner, id } = await interrupted();
		natural.transcript = 'Espera.';
		await tell(learner, id, { ...newTake(), heard: 'Something else' });
		expect((await listMessages(id))[1]?.text).toBe(LONG);
	});
});

describe('something that was heard wrongly', () => {
	it('is put right, with everything that came of it', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		const [heard] = await listMessages(id);
		expect(await listOpenMistakes(learner.courseId)).toHaveLength(1);
		expect(lastSaid(await getLesson(id), await listMessages(id))?.id).toBe(heard?.id);
		expect(await putRight(id, heard?.id ?? '', 'es la una [debug]')).toBe('done');
		await answered(id);
		const conversation = await listMessages(id);
		expect(conversation).toHaveLength(2);
		expect(conversation[0]).toMatchObject({ id: heard?.id, text: 'es la una [debug]', corrections: [] });
		expect(await listOpenMistakes(learner.courseId)).toEqual([]);
		// The teacher does not remember the other version.
		const seen = JSON.parse(conversation[1]?.text ?? '');
		expect(seen.args).not.toContain('--resume');
		expect(seen.prompt).not.toContain('son la una');
	});

	it('stays when something else was said since', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		const [first] = await listMessages(id);
		natural.transcript = 'dos cafés';
		await tell(learner, id);
		const before = await listMessages(id);
		// From a tab in which the first one is still the last.
		expect(await putRight(id, first?.id ?? '', 'es la una')).toBe('old');
		await answered(id);
		expect(await listMessages(id)).toEqual(before);
	});

	it('is only what was said last, before the lesson is over', async () => {
		const learner = await newLearner();
		const id = await tell(learner);
		startReview(id, learner.courseId);
		await answered(id);
		expect(lastSaid(await getLesson(id), await listMessages(id))).toBeNull();
		await sendMessage(id, 'typed');
		await answered(id);
		expect(lastSaid(await getLesson(id), await listMessages(id))).toBeNull();
	});
});

describe('corrections', () => {
	it.each([
		['all', false, 0],
		['matters', false, 1],
		['end', true, 1]
	] as const)('are held back when they want them like this: %s', async (correctsInWriting, isHeld, notes) => {
		const learner = await newLearner(null);
		await setCorrectionSettings(learner.userId, { correctsInWriting });
		const id = await startLesson(learner.courseId, 'son la una');
		await answered(id);
		const [message] = await listMessages(id);
		expect(message?.corrections).toMatchObject([{ isHeld }]);
		await sendMessage(id, '[debug]');
		await answered(id);
		const seen = JSON.parse((await listMessages(id)).at(-1)?.text ?? '');
		expect(seen.prompt.split('For this message only').length - 1).toBe(notes);
		// The session goes on, whatever they want for one message.
		expect(seen.args).toContain('--resume');
	});

	it('hold back what does not matter', async () => {
		const learner = await newLearner(null);
		await setCorrectionSettings(learner.userId, { correctsInWriting: 'matters' });
		const id = await startLesson(learner.courseId, 'son la una, pequeño');
		await answered(id);
		expect((await listMessages(id))[0]?.corrections).toMatchObject([
			{ wrong: 'son la una', isHeld: false },
			{ wrong: 'pequeño', isHeld: true }
		]);
	});

	it('say nothing extra to a teacher who corrects as usual', async () => {
		const learner = await newLearner(null);
		expect(notesFor(learner, false, 'all', 'matters')).toBe('');
		expect(notesFor(learner, true, 'all', 'never')).toMatch(/aloud.*Say nothing about mistakes/s);
		// The app tells the languages apart by it.
		expect(notesFor(learner, true, 'all', 'never')).toContain('everything in Spanish in **bold**');
		expect(notesFor({ ...learner, level: 'B1' }, true, 'all', 'never')).not.toContain('**bold**');
		expect(notesFor(learner, true, 'end', 'matters')).toMatch(/say that piece the right way.*lesson is over/s);
		// The teacher speaks first, so nothing has been heard yet.
		expect(notesFor(learner, true, 'all', 'matters', false)).not.toMatch(/written down|mistake makes/);
		expect(notesFor(learner, true, 'all', 'matters', true, true)).toMatch(/guided lesson/);
		expect(notesFor(learner, true, 'all', 'matters', true, true)).not.toMatch(/open question|Teach nothing/);
	});

	it('come after the answer has begun, which is told to come at once when it is heard', async () => {
		const learner = await newLearner();
		const id = await newLesson(learner);
		natural.transcript = '[debug]';
		await tell(learner, id);
		const seen = async () => JSON.parse((await listMessages(id)).at(-1)?.text ?? '');
		expect((await seen()).prompt).toMatch(/\[They are waiting to hear you.*begin with <plan> at once\.\]\n\n\[debug\]/s);
		expect(atOnceNote(false)).not.toContain('<tone>');
		// Who reads can wait for a better answer.
		await setCorrectionSettings(learner.userId, { correctsInWriting: 'all' });
		await sendMessage(id, 'Hola [debug]');
		await answered(id);
		expect((await seen()).prompt).not.toContain('waiting to hear');
	});

	it('ask open questions in a chat, and keep to the phrases in the lesson of a unit', async () => {
		const learner = await newLearner();
		const seen = async (unit: string | null) => {
			const { id } = await createLesson(learner.courseId, unit, false);
			natural.transcript = '[debug]';
			await tell(learner, id);
			return JSON.parse((await listMessages(id)).at(-1)?.text ?? '').prompt;
		};
		expect(await seen(null)).toMatch(/ask one open question/);
		expect(await seen('first-words')).toMatch(/Go on with the guided lesson/);
		expect(await seen('about-me')).not.toMatch(/ask one open question/);
	});
});

describe('pronunciation', () => {
	const words = (off: string[], fine = 6) => ({
		kind: 'heard' as const,
		words: [...off, ...Array(fine).fill('bien')].map((word) => ({
			...{ word, start: 0, end: 0, from: 0, to: 0, isMissing: false },
			verdict: off.includes(word) ? ('off' as const) : ('fine' as const),
			sounds: off.includes(word) ? [{ at: 0, sure: true }] : []
		}))
	});

	it('marks two words at most, and none of another language', () => {
		expect(mispronounced(words(['perro', 'perro', 'gente', 'rojo'], 12))).toEqual(['perro', 'gente']);
		expect(isElsewhere(words(['nie', 'wiem', 'jak'], 1))).toBe(true);
		expect(isElsewhere(words(['perro', 'gente'], 12))).toBe(false);
		expect(mispronounced(words(['jugar'], 1))).toEqual(['jugar']);
		expect(mispronounced({ kind: 'unheard', why: 'down' })).toEqual([]);
	});

	it('is judged once it is answered, when they want it', async () => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.asked.length = 0;
		azure.troubles = { perro: { score: 10, error: 'Mispronunciation', sounds: [{ score: 5 }] } };
		natural.transcript = 'tengo un perro muy grande';
		const id = await tell(learner);
		expect((await listMessages(id))[0]?.mispronounced).toEqual(['perro']);
		// Without the sentence, as nobody has checked it.
		expect(await listHardWords(learner.courseId)).toMatchObject([{ word: 'perro', said: 'perro' }]);
		await setCorrectionSettings(learner.userId, { correctsPronunciation: false });
		await tell(learner, id);
		expect((await listMessages(id))[2]?.mispronounced).toEqual([]);
		expect(azure.asked).toHaveLength(1);
	});

	it.each([
		['a chat', 'chat:likes'],
		['a scene', 'scene:bar'],
		['a guided talk', 'about-me']
	])('is corrected in %s', async (_, about) => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.asked.length = 0;
		azure.troubles = { perro: { score: 10, error: 'Mispronunciation', sounds: [{ score: 5 }] } };
		natural.transcript = 'tengo un perro muy grande';
		const topic = readTopic(about);
		const id = topic ? await talkAbout(learner, topic, true) : (await createLesson(learner.courseId, about, false)).id;
		await answered(id);
		await tell(learner, id, { ...newTake(), isOver: false });
		expect((await listMessages(id)).findLast(({ author }) => author === 'learner')?.mispronounced).toEqual(['perro']);
	});

	it('keeps nobody waiting, and is not about a laugh', async () => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.asked.length = 0;
		const id = await newLesson(learner);
		natural.transcript = 'Jajaja.';
		expect(await say(learner, id, { ...newTake(), isOver: false })).toMatchObject({ is: 'nothing' });
		expect(azure.asked).toHaveLength(0);

		const judging = Promise.withResolvers<void>();
		azure.until = judging.promise;
		natural.transcript = 'Hola.';
		await say(learner, id, newTake());
		// The answer is there although nobody has judged yet.
		await vi.waitFor(async () => expect(await listMessages(id)).toHaveLength(2));
		await vi.waitFor(() => expect(azure.asked).toHaveLength(1));
		judging.resolve();
		azure.until = Promise.resolve();
		await answered(id);
	});

	it('is not marked in a message that was put right in the meantime', async () => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.asked.length = 0;
		azure.troubles = { perro: { score: 10, error: 'Mispronunciation', sounds: [{ score: 5 }] } };
		natural.transcript = 'tengo un perro muy grande';
		const judging = Promise.withResolvers<void>();
		azure.until = judging.promise;
		const id = await newLesson(learner);
		await say(learner, id, newTake());
		await vi.waitFor(() => expect(azure.asked).toHaveLength(1));
		const [message] = await listMessages(id);
		await db.update(messages).set({ text: 'tengo un perro' }).where(eq(messages.id, message?.id ?? ''));
		judging.resolve();
		azure.until = Promise.resolve();
		await answered(id);
		expect((await listMessages(id))[0]?.mispronounced).toEqual([]);
		expect(await listHardWords(learner.courseId)).toEqual([]);
		// Nor when it comes to that only at the very end.
		await setMispronounced(message?.id ?? '', 'tengo un perro muy grande', ['perro']);
		expect((await listMessages(id))[0]?.mispronounced).toEqual([]);
	});

	it('is not marked where they have said that it was right', async () => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.troubles = { perro: { score: 10, error: 'Mispronunciation', sounds: [{ score: 5 }] } };
		natural.transcript = 'tengo un perro muy grande';
		const id = await tell(learner);
		await trustWords(learner.courseId, ['perro']);
		await tell(learner, id);
		expect((await listMessages(id))[2]?.mispronounced).toEqual([]);
	});
});
