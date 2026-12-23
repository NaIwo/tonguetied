// How well Azure hears what words are said wrong, with and without asking again about what they are mixed
// up with. The same code as in the app decides.
//   node evals/ear.ts make DIR     has the voices of this Mac say words well and badly (evals/ear-words.ts),
//                                  and Claude say what they are mixed up with, once for each language
//   node evals/ear.ts DIR/list.json
// The second has Azure listen, with AZURE_SPEECH_KEY and AZURE_SPEECH_REGION, and never to more than
// MOST_SECONDS=240 in all, 0 to only count. What it takes is spread over languages, right and wrong. A list is
// [{ "file": "es-0.wav", "language": "es", "text": "perro", "word": 0, "said": "pero", "isGood": false,
// "mixUps": { "perro": ["pero"] } }], where `word` is the place of the word that went wrong.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isAzureRegion, type HeardWord } from '../src/lib/pronunciation.ts';
import type { Learner } from '../src/lib/server/learner.ts';
import { assess, AZURE_LANGUAGES, AzureError } from '../src/lib/server/ear/azure.ts';
import { askMixUps } from '../src/lib/server/ear/mix-ups.ts';
import { readRecording } from '../src/lib/server/ear/recording.ts';
import { askAgain, NO_MIX_UPS, rivalsOf, type MixUps } from '../src/lib/server/ear/rivals.ts';
import { placesIn } from '../src/lib/server/ear/words.ts';
import { DEFAULT_HELPER_MODEL } from '../src/lib/validation.ts';
import { RATE, readWav, writeWav } from '../src/lib/wav.ts';
import { PAIRS, VOICES } from './ear-words.ts';

type Take = {
	file: string;
	language: string;
	text: string;
	said: string;
	word?: number;
	isGood: boolean;
	mixUps?: Record<string, string[]>;
};

const [first = '', folder = ''] = process.argv.slice(2);
if (first === 'make' && folder) await make(folder);
else if (first) await listen(first);
else throw new Error('Which list?');

/** With as much silence around each, and no more than has to be paid for. */
function trimmed(samples: Int16Array) {
	const isLoud = (sample: number) => Math.abs(sample) > 60;
	const said = samples.slice(samples.findIndex(isLoud), samples.findLastIndex(isLoud) + 1);
	const around = RATE * 0.15;
	const all = new Int16Array(said.length + 2 * around);
	all.set(said, around);
	return all;
}

function record(voice: string, text: string, file: string) {
	const raw = `${file}.raw.wav`;
	// Slower than they usually do, as somebody who learns it.
	execFileSync('say', ['-v', voice, '-r', '140', '-o', raw, '--file-format=WAVE', `--data-format=LEI16@${RATE}`, text]);
	const samples = readWav(readFileSync(raw));
	rmSync(raw);
	if (!samples?.some(Boolean)) throw new Error(`${voice} says nothing for ${text}`);
	writeFileSync(file, writeWav(trimmed(samples)));
}

/** What is known already stays, so that it can be started again after something went wrong. */
async function make(folder: string) {
	mkdirSync(folder, { recursive: true });
	const voices = execFileSync('say', ['-v', '?'], { encoding: 'utf8' }).split('\n');
	const known = join(folder, 'mix-ups.json');
	const mixUps: Record<string, Record<string, string[]>> = existsSync(known) ? JSON.parse(readFileSync(known, 'utf8')) : {};
	const takes: Take[] = [];
	for (const [language, line] of Object.entries(PAIRS)) {
		const pairs = line.split(', ').map((pair) => pair.split(pair.includes('/') ? '/' : ' ') as [string, string]);
		const names = (VOICES[language] ?? []).flatMap((name) => {
			const found = voices.find((voice) => voice.startsWith(name) && new RegExp(`\\s${language}_\\w+\\s+#`).test(voice));
			return found?.split(/\s+\w+_\w+\s+#/)[0] ?? [];
		});
		if (!names.length) throw new Error(`No voice for ${language}`);
		for (const [index, [right, wrong]] of pairs.entries()) {
			const others = placesIn(wrong, language);
			const word = Math.max(0, placesIn(right, language).findIndex((one, place) => one.word !== others[place]?.word));
			for (const [said, isGood] of [[right, true], [wrong, false]] as const) {
				const file = `${language}-${index}-${isGood ? 'right' : 'wrong'}.wav`;
				record(names[index % names.length] ?? '', said, join(folder, file));
				takes.push({ file, language, text: right, said, word, isGood });
			}
		}
		if (!mixUps[language]) {
			const words = [...new Set(pairs.flatMap(([right]) => placesIn(right, language).map(({ word }) => word)))];
			const found: Record<string, string[]> = {};
			await askMixUps(learnerOf(language), words, (word, { said }) => (found[word] = said));
			mixUps[language] = found;
			writeFileSync(known, JSON.stringify(mixUps, null, '\t'));
		}
		console.log(language, names.join(', '), JSON.stringify(mixUps[language]));
	}
	const list = takes.map((take) => ({ ...take, mixUps: mixUps[take.language] }));
	writeFileSync(join(folder, 'list.json'), JSON.stringify(list, null, '\t'));
}

/** Somebody from Poland, unless that is what they learn. */
function learnerOf(code: string) {
	const languageOf = (code: string) => ({ code, name: new Intl.DisplayNames('en', { type: 'language' }).of(code) });
	return {
		...{ userId: 'eval', courseId: 'eval', level: 'A1', helperModel: DEFAULT_HELPER_MODEL },
		...{ learning: languageOf(code), native: languageOf(code === 'pl' ? 'en' : 'pl') }
	} as Learner;
}

/** One of each language in turn, one wrong and the next one right, and the same word twice only later. */
function spread(takes: Take[]) {
	const queues = [...new Set(takes.map(({ language }) => language))].map((language, place) => {
		const theirs = takes.filter((take) => take.language === language);
		const texts = [...new Set(theirs.map(({ text }) => text))];
		const turn = ({ text, isGood }: Take) => {
			const index = texts.indexOf(text);
			return index + ((index + place) % 2 === Number(isGood) ? 0 : texts.length);
		};
		return theirs.toSorted((a, b) => turn(a) - turn(b));
	});
	const longest = Math.max(...queues.map(({ length }) => length));
	return Array.from({ length: longest }, (_, index) => queues.flatMap((queue) => queue[index] ?? [])).flat();
}

function show({ word, verdict, isMissing, like }: HeardWord) {
	if (isMissing) return `${word}, missing`;
	return word + (verdict === 'unsure' ? '?' : '') + (like ? ` as ${like}` : '');
}

async function listen(list: string) {
	const limit = Number(process.env.MOST_SECONDS ?? 240);
	const takes = spread(JSON.parse(readFileSync(list, 'utf8')) as Take[]).flatMap((take) => {
		const recording = readRecording(readFileSync(join(dirname(list), take.file)));
		if (!recording || typeof recording === 'string') console.log(`${take.file}: ${recording ?? 'no recording'}`);
		else if (AZURE_LANGUAGES.includes(take.language)) return { ...take, recording, seconds: Math.ceil(recording.seconds) };
		return [];
	});
	const wrong = takes.filter(({ isGood }) => !isGood);
	const isKnown = ({ text, language, word = 0, said, mixUps = {} }: Take, most: number) => {
		const [mine = '', theirs = ''] = [text, said].map((one) => placesIn(one, language)[word]?.word);
		return mixUps[mine]?.slice(0, most).some((one) => one.toLowerCase() === theirs.toLowerCase());
	};
	const [among, inTwo] = [Infinity, 2].map((most) => wrong.filter((take) => isKnown(take, most)).length);
	console.log(`${takes.length} recordings, ${wrong.length} with a mistake. Claude has thought of ${among} of them, of ${inTwo} first.`);

	const { AZURE_SPEECH_KEY: key = '', AZURE_SPEECH_REGION: region = '' } = process.env;
	console.log(`Azure listens to ${limit} seconds at most, which is free with F0 and otherwise $${(limit / 3600).toFixed(2)}.`);
	if (!limit) return;
	if (!isAzureRegion(region) || !key) throw new Error('No key, or no such region');

	let spent = 0;
	const rows: Record<string, string>[] = [];
	type Count = { found: number; missed: number; invented: number; fine: number };
	const counts: Record<string, Count> = {};
	const count = (name: string, take: Take, words: HeardWord[]) => {
		const counted = (counts[name] ??= { found: 0, missed: 0, invented: 0, fine: 0 });
		for (const [place, { verdict }] of words.entries()) {
			const isWrong = !take.isGood && place === (take.word ?? 0);
			counted[verdict === 'off' ? (isWrong ? 'found' : 'invented') : isWrong ? 'missed' : 'fine']++;
		}
	};
	for (const { recording, seconds, ...take } of takes) {
		if (spent + seconds > limit) break;
		const { language, text, said, isGood, mixUps = {} } = take;
		const hear = async (text: string) => {
			if (spent + seconds > limit) return null;
			spent += seconds;
			return assess({ key, region }, { language, text, recording });
		};
		const before = spent;
		const row: Record<string, string> = { language, text, said: isGood ? '' : said };
		rows.push(row);
		try {
			const heard = await hear(text);
			if (heard?.kind !== 'heard') {
				row.alone = heard?.why ?? '';
				continue;
			}
			const known: MixUps = { ...NO_MIX_UPS, said: (word) => mixUps[word] };
			const after = await askAgain(heard.words, rivalsOf(language, text, heard.words, known), hear);
			for (const [name, words] of [['alone', heard.words], ['again', after]] as const) {
				row[name] = words.filter(({ verdict }) => verdict !== 'fine').map(show).join(', ');
				count(name, take, words);
				count(`${name}, ${language}`, take, words);
			}
			row.seconds = String(spent - before);
		} catch (error) {
			if (!(error instanceof AzureError)) throw error;
			row.alone = error.failure;
			// It would only go on like that.
			if (error.failure !== 'busy') {
				process.exitCode = 1;
				break;
			}
		}
	}
	console.table(rows);
	console.log(`In words, after ${spent} seconds and ${rows.length} recordings. A doubt does not count as found.`);
	console.table(Object.fromEntries(Object.entries(counts).toSorted(([a], [b]) => a.localeCompare(b))));
}
