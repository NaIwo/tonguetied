// Lets both judges of pronunciation listen to the same recordings, and shows what each of them found.
//   node evals/ear.ts FOLDER [local] [azure]
// The folder has a takes.json: [{ "id": "00003", "language": "es", "text": "perro", "word": 0, "said":
// "pero", "isGood": false }], where `word` is the place of the word that went wrong, and a 00003.wav.
// MOST=50 takes fewer or more than 100 of them, from all over the list. Azure takes its key from
// AZURE_SPEECH_KEY and AZURE_SPEECH_REGION, and is only asked after a yes, as it may cost something.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { isAzureRegion, type HeardWord, type Judgement } from '../src/lib/pronunciation.ts';
import { assess, AZURE_LANGUAGES, AzureError } from '../src/lib/server/ear/azure.ts';
import { local } from '../src/lib/server/ear/judge.ts';
import { readRecording, type Recorded } from '../src/lib/server/ear/recording.ts';

type Take = {
	id: string;
	language: string;
	text: string;
	said: string;
	word?: number;
	isGood: boolean;
};
type Listen = (take: Take, recording: Recorded) => Promise<Judgement>;

/** Without the free tier, December 2026. https://azure.microsoft.com/pricing/details/speech */
const DOLLARS_AN_HOUR = 1;

const [folder, ...names] = process.argv.slice(2);
if (!folder) throw new Error('Which folder?');
const isWanted = (name: string) => !names.length || names.includes(name);
const all: Take[] = JSON.parse(readFileSync(join(folder, 'takes.json'), 'utf8'));
const step = Math.max(1, all.length / (Number(process.env.MOST) || 100));
const takes = all.filter((_, index) => Math.floor(index / step) !== Math.floor((index - 1) / step));
const recordings = takes.map(({ id }) => readRecording(readFileSync(join(folder, `${id}.wav`))));

async function askAzure(): Promise<Listen | null> {
	const { AZURE_SPEECH_KEY: key = '', AZURE_SPEECH_REGION: region = '' } = process.env;
	if (!key || !isAzureRegion(region)) {
		console.log('Azure: no key, or no such region');
		return null;
	}
	let seconds = 0;
	takes.forEach(({ language }, index) => {
		const recording = recordings[index];
		if (recording && typeof recording === 'object' && AZURE_LANGUAGES.includes(language))
			seconds += Math.ceil(recording.seconds);
	});
	const price = ((seconds / 3600) * DOLLARS_AN_HOUR).toFixed(2);
	const lines = createInterface({ input: process.stdin, output: process.stdout });
	const answer = await lines.question(
		`Azure would listen to ${seconds} seconds: free with F0, otherwise about $${price}. Go on? (yes/no) `
	);
	lines.close();
	if (answer.trim().toLowerCase() !== 'yes') return null;
	return ({ language, text }, recording) => assess({ key, region }, { language, text, recording });
}

const judges: { name: string; listen: Listen }[] = [];
if (isWanted('local')) {
	const model = local;
	if (model && (await model.isReady()))
		judges.push({
			name: 'local',
			listen: ({ language, text }, recording) => model.judge({ language, text, recording })
		});
	else console.log('This computer: no model');
}
const azure = isWanted('azure') ? await askAzure() : null;
if (azure) judges.push({ name: 'azure', listen: azure });

function show({ word, verdict, isMissing, sounds }: HeardWord) {
	const found = sounds.map(({ at, expected, heard, sure }) => {
		const what = expected ? expected + (heard ? ` as ${heard}` : '') : `sound ${at + 1}`;
		return what + (sure ? '' : '?');
	});
	const start = isMissing ? `${word}, missing` : word + (verdict === 'unsure' ? '?' : '');
	return found.length ? `${start} [${found.join('; ')}]` : start;
}

const counts: Record<string, Record<string, number>> = {};
const rows: Record<string, string>[] = takes.map(({ id, text, said }) => ({ id, text, said }));
for (const { name, listen } of judges) {
	const count = { found: 0, missed: 0, invented: 0, fine: 0, unheard: 0 };
	counts[name] = count;
	for (const [index, take] of takes.entries()) {
		const recording = recordings[index];
		const row = rows[index] ?? {};
		if (!recording || typeof recording === 'string') {
			row[name] = recording ?? 'no recording';
			continue;
		}
		const start = performance.now();
		try {
			const judgement = await listen(take, recording);
			if (judgement.kind === 'unheard') {
				row[name] = judgement.why;
				count.unheard++;
				continue;
			}
			for (const [place, { verdict }] of judgement.words.entries()) {
				const isOff = !take.isGood && place === (take.word ?? 0);
				if (verdict === 'off') count[isOff ? 'found' : 'invented']++;
				else count[isOff ? 'missed' : 'fine']++;
			}
			const noticed = judgement.words.filter(({ verdict }) => verdict !== 'fine').map(show);
			const time = Math.round(performance.now() - start);
			row[name] = `${noticed.join(', ') || 'nothing'} (${time} ms)`;
		} catch (error) {
			if (!(error instanceof AzureError)) throw error;
			row[name] = error.failure;
			count.unheard++;
		}
	}
}
if (judges.length) {
	console.table(rows);
	console.log('In words. A doubt does not count as found.');
	console.table(counts);
}
