/**
 * Watches the frame rate and asks for a lighter scene when the device cannot
 * keep up. If getting lighter does not help, the limit is not ours (battery
 * saver, a 30 Hz screen): it goes back to the first step and stops looking.
 */

/** Share of the particles drawn and maximum pixel ratio, best first. */
export const QUALITY = [
	{ share: 1, pixelRatio: 2 },
	{ share: 0.75, pixelRatio: 1.5 },
	{ share: 0.5, pixelRatio: 1 },
	{ share: 0.3, pixelRatio: 1 },
] as const;

const FRAMES = 50;
/** Slower than this (about 48 fps) counts as struggling. */
const SLOW = 21;

export function createQualityGuard(apply: (level: number) => void) {
	let level = 0;
	let strikes = 0;
	let atBest = 0;
	let done = false;
	let samples: number[] = [];

	return {
		/** `gap` is the time since the previous frame, in milliseconds. */
		sample(gap: number, busy: boolean) {
			// Page changes, hidden tabs and one-off hiccups say nothing
			if (done) return;
			if (busy || gap > 250) {
				samples = [];
				return;
			}
			samples.push(gap);
			if (samples.length < FRAMES) return;
			const typical = samples.sort((a, b) => a - b)[FRAMES >> 1]!;
			samples = [];
			if (typical < SLOW) {
				strikes = 0;
				return;
			}
			if (++strikes < 2) return;
			strikes = 0;
			if (level === 0) atBest = typical;
			if (level < QUALITY.length - 1) level++;
			else {
				done = true;
				if (typical > atBest * 0.85) level = 1;
			}
			apply(level);
		},
		get level() {
			return level;
		},
	};
}
