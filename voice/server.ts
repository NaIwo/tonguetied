// Reads texts aloud: POST /speak { language, voice, text } answers with an MP3. Every line of the text
// is said in one go. The model stays in memory and does one text at a time. Only the app can reach this, see compose.yaml.
import { availableParallelism } from 'node:os';
import sherpa from 'sherpa-onnx-node';
import { pipeThrough } from './program.ts';
import { createService, partsOf, type Wanted } from './service.ts';
import { finish, join } from './sound.ts';

const MODEL = process.env.MODEL ?? '/model';
/** Fewer are understood less well, more take longer and are not understood any better. */
const STEPS = 8;
/** More do little but wait for each other, and take the computer away from everything else. */
const THREADS = availableParallelism() > 2 ? 2 : 1;
/**
 * The places of the voices in the model: women are 0 to 4, men 5 to 9. These four are easy to tell
 * apart, and of all ten a speech recogniser understood them best.
 */
const PLACES: Record<Wanted['voice'], number> = { woman: 2, man: 8, 'other-woman': 1, 'other-man': 6 };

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

async function speak({ language, voice, text }: Wanted, onPart: () => void) {
	const sounds: Float32Array[] = [];
	let rate = 0;
	for (const part of partsOf(text)) {
		const { samples, sampleRate } = await tts.generateAsync({
			text: part,
			enableExternalBuffer: false,
			generationConfig: new sherpa.GenerationConfig({
				sid: PLACES[voice],
				speed: 1,
				numSteps: STEPS,
				extra: { lang: language }
			})
		});
		onPart();
		rate = sampleRate;
		const sound = finish(samples, sampleRate);
		// Between two of them, a breath.
		if (sound) sounds.push(...(sounds.length ? [new Float32Array(sampleRate * 0.1)] : []), sound);
	}
	if (!sounds.length) throw new Error('Nothing was said');
	return toMp3(join(sounds), rate);
}

/** 64 kbit/s is plenty for one voice. */
function toMp3(samples: Float32Array, sampleRate: number) {
	const pcm = Int16Array.from(samples, (sample) => sample * 32767);
	const format = ['-r', '--signed', '--bitwidth', '16', '--little-endian', '-s', String(sampleRate / 1000)];
	const args = ['--silent', ...format, '-m', 'm', '-b', '64', '-', '-'];
	return pipeThrough('lame', args, new Uint8Array(pcm.buffer));
}

// Docker starts it again.
const server = createService({ speak, onStuck: () => process.exit(1) });
server.listen(8080, () => console.log(`Ready: ${STEPS} steps, ${THREADS} threads`));

for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit());
