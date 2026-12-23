import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECORDING_MAX } from './pronunciation.ts';
import { levelOf, startRecording } from './recorder.ts';
import { RATE, readWav, writeWav } from './wav.ts';

describe('a WAV', () => {
	it('comes out as it went in', () => {
		const samples = readWav(writeWav(Float32Array.of(0, 0.5, -0.5, 1, -1, 3, -3)));
		expect([...(samples ?? [])]).toEqual([0, 16384, -16383, 32767, -32767, 32767, -32767]);
		expect(readWav(writeWav(samples as Int16Array))).toEqual(samples);
	});

	it('is read past what other programs put in', () => {
		const wav = writeWav(Float32Array.of(0.5));
		const note = new Uint8Array([76, 73, 83, 84, 3, 0, 0, 0, 1, 2, 3, 0]);
		const more = new Uint8Array([...wav.subarray(0, 36), ...note, ...wav.subarray(36)]);
		expect(readWav(more)).toHaveLength(1);
	});

	it.each([
		['nothing', () => new Uint8Array()],
		['something else', () => new TextEncoder().encode('RIFF but no sound at all, only text')],
		['two channels', () => changed(22, 2)],
		['another rate', () => changed(25, 1)],
		['another way to write samples', () => changed(20, 3)],
		['a part of endless length', () => changed(19, 255)],
		['only the start', () => writeWav(new Float32Array(9)).subarray(0, 40)]
	])('is not %s', (_, make) => expect(readWav(make())).toBeNull());
	function changed(at: number, value: number) {
		const wav = writeWav(new Float32Array(9));
		wav[at] = value;
		return wav;
	}
});

it('shows how loud it is', () => {
	expect(levelOf(new Float32Array(100))).toBe(0);
	expect(levelOf(new Float32Array())).toBe(0);
	expect(levelOf(new Float32Array(100).fill(1))).toBe(1);
	const quiet = levelOf(new Float32Array(100).fill(0.01));
	expect(quiet).toBeGreaterThan(0.2);
	expect(levelOf(new Float32Array(100).fill(0.1))).toBeGreaterThan(quiet);
});

describe('recording', () => {
	const track = { stop: vi.fn() };
	const getUserMedia = vi.fn();
	const close = vi.fn(async () => {});
	let decoded: Float32Array[] = [];

	class FakeRecorder {
		state = 'inactive';
		ondataavailable: (event: { data: Blob }) => void = () => {};
		onstop = () => {};
		start = () => (this.state = 'recording');
		stop() {
			this.state = 'inactive';
			queueMicrotask(() => {
				this.ondataavailable({ data: new Blob(['sound']) });
				this.onstop();
			});
		}
	}
	class FakeContext {
		close = close;
		resume = async () => {};
		createAnalyser = () => ({ fftSize: 4, getFloatTimeDomainData: (all: Float32Array) => all.fill(1) });
		createMediaStreamSource = () => ({ connect: () => {} });
	}
	class FakeOffline {
		rate: number;
		constructor(_channels: number, _length: number, rate: number) {
			this.rate = rate;
		}
		async decodeAudioData() {
			expect(this.rate).toBe(RATE);
			return {
				length: decoded[0]?.length ?? 0,
				numberOfChannels: decoded.length,
				getChannelData: (channel: number) => decoded[channel]
			};
		}
	}

	beforeEach(() => {
		vi.clearAllMocks();
		getUserMedia.mockResolvedValue({ getTracks: () => [track] });
		decoded = [Float32Array.of(0.5, 1), Float32Array.of(0.5, 0)];
		vi.stubGlobal('window', { isSecureContext: true, MediaRecorder: FakeRecorder });
		vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
		vi.stubGlobal('MediaRecorder', FakeRecorder);
		vi.stubGlobal('AudioContext', FakeContext);
		vi.stubGlobal('OfflineAudioContext', FakeOffline);
		vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
		vi.stubGlobal('cancelAnimationFrame', vi.fn());
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('gives a WAV with one channel and lets go of the microphone', async () => {
		const onlevel = vi.fn();
		const recording = await startRecording({ onlevel });
		expect(onlevel).toHaveBeenCalledWith(1);
		expect(track.stop).not.toHaveBeenCalled();
		const { wav, seconds } = await recording.stop();
		expect([...(readWav(await wav.bytes()) ?? [])]).toEqual([16384, 16384]);
		expect(seconds).toBe(2 / RATE);
		expect([track.stop, close, cancelAnimationFrame].map((one) => vi.mocked(one).mock.calls.length)).toEqual([1, 1, 1]);
	});

	it('lets go of it when nobody wants the recording', async () => {
		(await startRecording()).cancel();
		expect(track.stop).toHaveBeenCalled();
	});

	it('stops by itself, and keeps what there is', async () => {
		vi.useFakeTimers();
		const onfull = vi.fn();
		const recording = await startRecording({ onfull });
		decoded = [new Float32Array(RATE * (RECORDING_MAX + 1))];
		vi.advanceTimersByTime(RECORDING_MAX * 1000);
		expect(onfull).toHaveBeenCalledOnce();
		expect(track.stop).toHaveBeenCalled();
		expect((await recording.stop()).seconds).toBe(RECORDING_MAX);
	});

	it.each([
		['NotAllowedError', 'refused'],
		['NotFoundError', 'missing'],
		['NotReadableError', 'taken'],
		['Whatever', 'failed']
	])('says why there is none: %s', async (name, problem) => {
		getUserMedia.mockRejectedValue(new DOMException('no', name));
		await expect(startRecording()).rejects.toMatchObject({ problem });
	});

	it('needs a safe page and a browser that can', async () => {
		vi.stubGlobal('window', { isSecureContext: false });
		await expect(startRecording()).rejects.toMatchObject({ problem: 'insecure' });
		vi.stubGlobal('window', { isSecureContext: true });
		await expect(startRecording()).rejects.toMatchObject({ problem: 'failed' });
	});

	it('lets go of the microphone when it cannot start', async () => {
		vi.stubGlobal('MediaRecorder', class { constructor() { throw new Error('no'); } });
		await expect(startRecording()).rejects.toMatchObject({ problem: 'failed' });
		expect(track.stop).toHaveBeenCalled();
	});
});
