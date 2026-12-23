// Reads texts aloud: POST /speak { language, voice, text } answers with an MP3. The model stays in
// memory and does one text at a time. Only the app can reach this, see compose.yaml.
import { spawn } from 'node:child_process';
import { createServer, type IncomingMessage } from 'node:http';
import { availableParallelism } from 'node:os';
import { buffer } from 'node:stream/consumers';
import sherpa from 'sherpa-onnx-node';
import { finish, join, partsOf } from './sound.ts';

const MODEL = process.env.MODEL ?? '/model';
/** Fewer are understood less well, more take longer and are not understood any better. */
const STEPS = 8;
/** More do little but wait for each other, and take the computer away from everything else. */
const THREADS = availableParallelism() > 2 ? 2 : 1;
/**
 * The places of the voices in the model: women are 0 to 4, men 5 to 9. These four are easy to tell
 * apart, and of all ten a speech recogniser understood them best.
 */
const VOICES: Record<string, number> = { woman: 2, man: 8, 'other-woman': 1, 'other-man': 6 };
const LANGUAGES = ['en', 'es', 'de', 'fr', 'it'];
const TEXT_MAX = 1000;
const WAITING_MAX = 20;

const tts = await sherpa.OfflineTts.createAsync({
	model: {
		supertonic: {
			durationPredictor: `${MODEL}/duration_predictor.int8.onnx`,
			textEncoder: `${MODEL}/text_encoder.int8.onnx`,
			vectorEstimator: `${MODEL}/vector_estimator.int8.onnx`,
			vocoder: `${MODEL}/vocoder.int8.onnx`,
			ttsJson: `${MODEL}/tts.json`,
			unicodeIndexer: `${MODEL}/unicode_indexer.bin`,
			voiceStyle: `${MODEL}/voice.bin`
		},
		numThreads: THREADS,
		provider: 'cpu'
	},
	maxNumSentences: 1
});

type Request = { language: string; sid: number; text: string };

async function speak({ language, sid, text }: Request) {
	const sounds: Float32Array[] = [];
	let rate = 0;
	for (const part of partsOf(text, language)) {
		const { samples, sampleRate } = await tts.generateAsync({
			text: part,
			enableExternalBuffer: false,
			generationConfig: new sherpa.GenerationConfig({
				sid,
				speed: 1,
				numSteps: STEPS,
				extra: { lang: language }
			})
		});
		rate = sampleRate;
		const sound = finish(samples, sampleRate);
		// Between two of them, a breath.
		if (sound) sounds.push(...(sounds.length ? [new Float32Array(sampleRate * 0.1)] : []), sound);
	}
	if (!sounds.length) throw new Error('Nothing was said');
	return toMp3(join(sounds), rate);
}

/** 64 kbit/s is plenty for one voice. */
async function toMp3(samples: Float32Array, sampleRate: number) {
	const pcm = Int16Array.from(samples, (sample) => sample * 32767);
	const format = ['-r', '--signed', '--bitwidth', '16', '--little-endian', '-s', String(sampleRate / 1000)];
	const lame = spawn('lame', ['--silent', ...format, '-m', 'm', '-b', '64', '-', '-'], {
		stdio: ['pipe', 'pipe', 'ignore']
	});
	const failed = new Promise<never>((_, reject) => {
		lame.on('error', reject);
		lame.stdin.on('error', reject);
		lame.on('exit', (code) => code && reject(new Error(`lame ended with ${code}`)));
	});
	lame.stdin.end(Buffer.from(pcm.buffer));
	return Promise.race([buffer(lame.stdout), failed]);
}

let waiting = 0;
let last: Promise<unknown> = Promise.resolve();
/** One after another: two at once would take longer than both in a row, and twice the memory. */
function inTurn<T>(work: () => Promise<T>) {
	waiting++;
	const result = last.then(work).finally(() => waiting--);
	last = result.catch(() => {});
	return result;
}

async function read(request: IncomingMessage): Promise<Request | null> {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of request) {
		size += chunk.length;
		if (size > 16 * 1024) return null;
		chunks.push(chunk);
	}
	try {
		const { language, voice, text } = JSON.parse(Buffer.concat(chunks).toString());
		const sid = Object.hasOwn(VOICES, voice) ? VOICES[voice] : undefined;
		if (sid === undefined || !LANGUAGES.includes(language)) return null;
		if (typeof text !== 'string' || !text.trim() || text.length > TEXT_MAX) return null;
		return { language, sid, text };
	} catch {
		return null;
	}
}

const server = createServer(async (request, response) => {
	const refuse = (status: number) => response.writeHead(status).end();
	if (request.url === '/health') return refuse(200);
	if (request.method !== 'POST' || request.url !== '/speak') return refuse(404);
	try {
		const wanted = await read(request);
		if (!wanted) return refuse(400);
		if (waiting >= WAITING_MAX) return refuse(503);
		const sound = await inTurn(async () => {
			// Whoever asked may have left in the meantime.
			return response.closed ? null : speak(wanted);
		});
		if (sound) response.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(sound);
	} catch (error) {
		// Without the text: it is somebody's own.
		console.error(error instanceof Error ? error.message : 'Unknown error');
		if (!response.headersSent) refuse(500);
	}
});
server.listen(8080, () => console.log(`Ready: ${STEPS} steps, ${THREADS} threads`));

for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit());
