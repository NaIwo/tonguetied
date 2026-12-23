import { expect, it } from 'vitest';
import { recordingOf } from '../../../test/recording.ts';
import { RECORDING_MAX } from '../../pronunciation.ts';
import { readRecording } from './recording.ts';

it('knows what is worth sending', () => {
	expect(readRecording(recordingOf(1.5))).toMatchObject({ seconds: 1.5 });
	// Somebody who speaks softly.
	expect(readRecording(recordingOf(1, 0.01))).toMatchObject({ seconds: 1 });
	expect(readRecording(recordingOf(1, 0))).toBe('quiet');
	expect(readRecording(recordingOf(1, 0.001))).toBe('quiet');
	expect(readRecording(recordingOf(0.1))).toBe('short');
	expect(readRecording(recordingOf(RECORDING_MAX))).toMatchObject({ seconds: RECORDING_MAX });
	expect(readRecording(recordingOf(RECORDING_MAX + 1))).toBeNull();
	expect(readRecording(new TextEncoder().encode('no sound'))).toBeNull();
});
