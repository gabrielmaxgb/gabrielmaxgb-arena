/**
 * How the swarm feels about the visitor. Fast moves near it are frightening,
 * less so each time; when nobody moves for a while it falls asleep.
 */

const SLEEPY_AFTER = 12;
/** Pointer speed that frightens it, in scene units (24 per screen) a second. */
const STARTLE_SPEED = 105;

const ease = (from: number, to: number, rate: number, dt: number) =>
	from + (to - from) * (1 - Math.exp(-dt * rate));

export function createMood() {
	const seen = { x: 0, y: 0, vx: 0, vy: 0, known: false };
	/** Where the last fright came from. `strength` is read once. */
	const fright = { x: 0, y: 0, strength: 0 };
	let fear = 0;
	let sleep = 0;
	/** Grows with every fright: it gets used to you, for a while. */
	let habit = 0;
	let sinceFright = 99;

	function frighten(x: number, y: number, strength = 1) {
		Object.assign(fright, { x, y, strength });
		fear = Math.max(fear, strength);
		habit += 0.4;
		sinceFright = 0;
	}

	function update(
		dt: number,
		pointer: { x: number; y: number } | null,
		/** Seconds since the visitor last did anything. */
		idle: number,
		/** Crossing a portal or going to the light: nothing else matters. */
		busy: boolean,
	) {
		sinceFright += dt;
		habit = ease(habit, 0, 0.05, dt);
		fear = ease(fear, 0, 1.6, dt);
		const asleep = idle > SLEEPY_AFTER && !busy;
		sleep = ease(sleep, asleep ? 1 : 0, asleep ? 0.7 : 4, dt);

		if (!pointer) {
			seen.known = false;
			seen.vx = seen.vy = 0;
			return;
		}
		if (seen.known) {
			seen.vx = ease(seen.vx, (pointer.x - seen.x) / dt, 22, dt);
			seen.vy = ease(seen.vy, (pointer.y - seen.y) / dt, 22, dt);
		}
		Object.assign(seen, { x: pointer.x, y: pointer.y, known: true });
		const limit = STARTLE_SPEED * (1 + habit) * (1 - 0.4 * sleep);
		if (busy || sinceFright < 2.5) return;
		if (Math.hypot(seen.vx, seen.vy) > limit) frighten(pointer.x, pointer.y);
	}

	return {
		update,
		frighten,
		fright,
		get fear() {
			return fear;
		},
		get sleep() {
			return sleep;
		},
	};
}
