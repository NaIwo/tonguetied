import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { azureKey, startFakeAzure } from '../../../test/fake-azure.ts';
import { GOOD_KEY, startFakeElevenLabs } from '../../../test/fake-elevenlabs.ts';
import { recordingOf } from '../../../test/recording.ts';
import { closeDb, db, migrate } from '../db.ts';
import { connectAzure } from '../ear/judge.ts';
import { readRecording } from '../ear/recording.ts';
import { followJob, jobFinished } from '../jobs.ts';
import { currentLearner, listHardWords, listOpenMistakes, trustWords, type Learner } from '../learner.ts';
import { apiKeys, messages, naturalVoices, purchases, users } from '../schema.ts';
import { getPath } from '../path.ts';
import { createUser, setCorrectionSettings, setLearningLanguage, setLevel, setModels, setNativeLanguage } from '../users.ts';
import { getNatural, saveKey, setNatural } from '../voice/natural.ts';
import { getLesson, lastSaid, listMessages, setMispronounced } from './lessons.ts';
import { notesFor } from './prompts.ts';
import { isElsewhere, mispronounced, say } from './talk.ts';
import { lessonJob, putRight, sendMessage, startLesson, startReview } from './teacher.ts';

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

describe('saying something', () => {
	it('begins a lesson and goes on in it', async () => {
		const learner = await newLearner();
		const id = await say(learner, null, newTake());
		await answered(id);
		// On Today it answers the greeting, just as something written does.
		expect((await getLesson(id)).unit).toBe((await getPath(learner)).unit?.id);
		expect((await getLesson(id)).unit).toBeTruthy();
		expect(await say(learner, id, newTake(3))).toBe(id);
		await answered(id);
		const conversation = await listMessages(id);
		expect(conversation.map(({ author, text }) => [author, text])).toEqual([
			['learner', 'son la una'],
			['teacher', '**Hola** <b>there</b>'],
			['learner', 'son la una'],
			['teacher', '**Hola** <b>there</b>']
		]);
		expect(conversation[0]).toMatchObject({ corrections: [{ right: 'es la una', isHeld: false }] });
		expect(natural.heard).toMatchObject([
			{ language_code: 'es', no_verbatim: 'false' },
			{ language_code: 'es' }
		]);
		expect(await bought()).toEqual([{ purpose: 'hearing', calls: 2, seconds: 5 }]);
	});

	it('is answered in a tone that only the voice gets to know', async () => {
		const learner = await newLearner();
		const id = await say(learner, null, newTake());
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

	it('makes a lesson of each of two recordings with the same words', async () => {
		const learner = await newLearner();
		const both = await Promise.all([say(learner, null, newTake()), say(learner, null, newTake())]);
		await Promise.all(both.map(answered));
		expect(new Set(both).size).toBe(2);
		for (const id of both) expect(await listMessages(id)).toHaveLength(2);
	});

	it('neither pays nor answers twice when the same recording comes again', async () => {
		const learner = await newLearner();
		const take = newTake();
		const both = await Promise.all([say(learner, null, take), say(learner, null, take)]);
		await answered(both[0]);
		expect([...both, await say(learner, null, take)]).toEqual(Array(3).fill(both[0]));
		expect(natural.heard).toHaveLength(1);
		expect(await listMessages(both[0])).toHaveLength(2);
	});

	it('keeps what was written down while the teacher is busy', async () => {
		const learner = await newLearner();
		const id = await say(learner, null, newTake());
		await answered(id);
		await setModels(learner.userId, 'half-a-second', 'sonnet');
		await sendMessage(id, 'typed on another phone');
		await expect(say(learner, id, newTake())).rejects.toThrow('Wait for the teacher first.');
		expect(natural.heard).toHaveLength(1);
		await answered(id);

		// The other phone was quicker by the time it was written down.
		const take = newTake();
		natural.transcript = 'es la una';
		const listening = Promise.withResolvers<void>();
		natural.until = listening.promise;
		const saying = expect(say(learner, id, take)).rejects.toThrow('Wait for the teacher first.');
		await vi.waitFor(() => expect(natural.heard).toHaveLength(2));
		await sendMessage(id, 'typed again');
		listening.resolve();
		await saying;
		await answered(id);
		await say(learner, id, take);
		await answered(id);
		expect((await listMessages(id)).at(-2)).toMatchObject({ text: 'es la una', takeId: take.takeId });
		expect(natural.heard).toHaveLength(2);
		expect(await bought()).toMatchObject([{ calls: 2 }]);
	});

	it('does not take a recording that somebody else has sent, nor pay for it', async () => {
		const [sam, take] = [await newLearner(), newTake()];
		await answered(await say(sam, null, take));
		const other = await createUser('Ida', 'good-password');
		await setLearningLanguage(other!.id, 'es');
		await setNativeLanguage(other!.id, 'pl');
		await setLevel(other!.id, 'es', 'A1');
		await saveKey(other!.id, GOOD_KEY, 'es');
		const ida = (await currentLearner(other!.id)) as Learner;
		natural.heard.length = 0;
		await expect(say(ida, null, take)).rejects.toMatchObject({ status: 400 });
		expect(natural.heard).toEqual([]);
	});

	it.each([
		['sk_test_no_credits', /credits/],
		['sk_test_no_reading', /Speech to Text/],
		['sk_test_busy_000000', /busy/],
		['sk_test_broken_00000', /does not answer/]
	])('says in a sentence why %s did not work, and takes no money', async (key, sentence) => {
		const learner = await newLearner(key);
		await expect(say(learner, null, newTake())).rejects.toThrow(sentence);
		if (key !== 'sk_test_broken_00000') expect(await bought()).toEqual([{ purpose: 'hearing', calls: 0, seconds: 0 }]);
		expect(log.mock.calls.join()).not.toContain(key);
		expect(await db.select().from(messages)).toEqual([]);
	});

	it('stops at the limit, and without a key', async () => {
		const learner = await newLearner();
		await db.update(naturalVoices).set({ monthLimit: 0 });
		const take = newTake();
		await expect(say(learner, null, take)).rejects.toThrow(/limit/);
		expect(natural.heard).toEqual([]);
		// The same recording, with more money.
		await setNatural(learner.userId, { quality: 'off', monthLimit: 5, language: 'es', cast: null });
		await answered(await say(learner, null, take));
		expect(natural.heard).toHaveLength(1);
		await db.update(naturalVoices).set({ problem: 'key' });
		await expect(say(learner, null, newTake())).rejects.toThrow(/key/);
		expect((await getNatural(learner.userId))?.problem).toBe('key');
	});

	it('says what is true about a key that is missing or cannot be read', async () => {
		const none = await newLearner(null);
		await expect(say(none, null, newTake())).rejects.toThrow('Talking needs a key');
		await saveKey(none.userId, GOOD_KEY, 'es');
		await db.update(apiKeys).set({ sealed: Buffer.from('from another server') });
		await expect(say(none, null, newTake())).rejects.toThrow('Enter your ElevenLabs key again.');
		await saveKey(none.userId, GOOD_KEY, 'es');
		await db.update(naturalVoices).set({ problem: 'key' });
		await expect(say(none, null, newTake())).rejects.toThrow('does not accept your key');
		expect(natural.heard).toEqual([]);
	});

	it('does not answer silence, and does not pay for it twice', async () => {
		const learner = await newLearner();
		natural.transcript = '…';
		const take = newTake();
		await expect(say(learner, null, take)).rejects.toMatchObject({ isEmpty: true });
		await expect(say(learner, null, take)).rejects.toMatchObject({ isEmpty: true });
		expect(natural.heard).toHaveLength(1);
		expect(await db.select().from(messages)).toEqual([]);
	});
});

describe('something that was heard wrongly', () => {
	it('is put right, with everything that came of it', async () => {
		const learner = await newLearner();
		const id = await say(learner, null, newTake());
		await answered(id);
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
		const id = await say(learner, null, newTake());
		await answered(id);
		const [first] = await listMessages(id);
		natural.transcript = 'dos cafés';
		await say(learner, id, newTake());
		await answered(id);
		const before = await listMessages(id);
		// From a tab in which the first one is still the last.
		expect(await putRight(id, first?.id ?? '', 'es la una')).toBe('old');
		await answered(id);
		expect(await listMessages(id)).toEqual(before);
	});

	it('is only what was said last, before the lesson is over', async () => {
		const learner = await newLearner();
		const id = await say(learner, null, newTake());
		await answered(id);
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
		expect(notesFor(learner, true, 'end', 'matters')).toMatch(/begin with how one says it.*lesson is over/s);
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

	it('is judged along the way, when they want it', async () => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.asked.length = 0;
		azure.troubles = { perro: { score: 10, error: 'Mispronunciation', sounds: [{ score: 5 }] } };
		natural.transcript = 'tengo un perro muy grande';
		const id = await say(learner, null, newTake());
		await answered(id);
		expect((await listMessages(id))[0]?.mispronounced).toEqual(['perro']);
		// Without the sentence, as nobody has checked it.
		expect(await listHardWords(learner.courseId)).toMatchObject([{ word: 'perro', said: 'perro' }]);
		await setCorrectionSettings(learner.userId, { correctsPronunciation: false });
		await say(learner, id, newTake());
		await answered(id);
		expect((await listMessages(id))[2]?.mispronounced).toEqual([]);
		expect(azure.asked).toHaveLength(1);
	});

	it('is not marked in a message that was put right in the meantime', async () => {
		const learner = await newLearner();
		await connectAzure(learner.userId, { key: azureKey(), region: 'westeurope' });
		azure.asked.length = 0;
		azure.troubles = { perro: { score: 10, error: 'Mispronunciation', sounds: [{ score: 5 }] } };
		natural.transcript = 'tengo un perro muy grande';
		const judging = Promise.withResolvers<void>();
		azure.until = judging.promise;
		const id = await say(learner, null, newTake());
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
		const id = await say(learner, null, newTake());
		await answered(id);
		await trustWords(learner.courseId, ['perro']);
		await say(learner, id, newTake());
		await answered(id);
		expect((await listMessages(id))[2]?.mispronounced).toEqual([]);
	});
});
