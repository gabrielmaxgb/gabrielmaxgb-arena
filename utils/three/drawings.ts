import { cities, createLandTest } from "./worldMap";

/**
 * What the embers draw in the scenes of /trip. Each drawing gives four numbers
 * per particle: a point, in heights of the box it is drawn in, and the part of
 * the drawing it belongs to. The shader brings them to life (see swarm.ts).
 */
type Point = [x: number, y: number, z: number, part: number];

const { random, sin, cos, PI } = Math;
const between = (from: number, to: number) => from + random() * (to - from);
/** Around zero, rarely far from it. */
const near = (reach: number) => (random() + random() + random() - 1.5) * reach;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;

/** Parts: -1 the alpha, 1 the omega, 0 what circles between them. */
function letters(): () => Point {
	const size = 220;
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = size;
	const pen = canvas.getContext("2d", { willReadFrequently: true })!;
	pen.font = `${size}px Georgia, "Times New Roman", serif`;
	pen.textAlign = "center";
	pen.textBaseline = "alphabetic";

	const glyphs = ["Α", "Ω"].map((letter) => {
		pen.clearRect(0, 0, size, size);
		pen.fillText(letter, size / 2, size * 0.86);
		const { data } = pen.getImageData(0, 0, size, size);
		const isInk = (x: number, y: number) => data[(y * size + x) * 4 + 3]! > 128;
		const edge: [number, number][] = [];
		const body: [number, number][] = [];
		for (let y = 1; y < size - 1; y++) {
			for (let x = 1; x < size - 1; x++) {
				if (!isInk(x, y)) continue;
				const isInside =
					isInk(x - 1, y) && isInk(x + 1, y) && isInk(x, y - 1) && isInk(x, y + 1);
				(isInside ? body : edge).push([x, y]);
			}
		}
		return { edge, body };
	});

	return () => {
		if (random() < 0.13) return [0, 0, 0, 0];
		const side = random() < 0.5 ? 0 : 1;
		const { edge, body } = glyphs[side]!;
		const isEdge = random() < 0.62;
		const [x, y] = pick(isEdge ? edge : body);
		return [
			(x + random()) / size - 0.5,
			0.5 - (y + random()) / size,
			isEdge ? near(0.1) : near(0.5),
			side * 2 - 1,
		];
	};
}

/** Parts: 0 sea and meridians, 1 land, 2 a city. */
function world(): () => Point {
	const isLand = createLandTest();
	const lights = cities();
	const on = (lng: number, lat: number, part: number): Point => {
		const a = (lng * PI) / 180;
		const b = (lat * PI) / 180;
		return [cos(b) * sin(a), sin(b), cos(b) * cos(a), part];
	};
	return () => {
		const kind = random();
		if (kind < 0.09) {
			const [lng, lat] = pick(lights);
			return on(lng + near(2.2), lat + near(2.2), 2);
		}
		if (kind < 0.17) {
			return random() < 0.5
				? on(Math.floor(between(0, 12)) * 30, between(-80, 80), 0)
				: on(between(-180, 180), Math.floor(between(-2, 3)) * 30, 0);
		}
		// Even over the sphere, and most of it on land
		for (let i = 0; i < 40; i++) {
			const lng = between(-180, 180);
			const lat = (Math.asin(between(-1, 1)) * 180) / PI;
			if (isLand(lng, lat)) return on(lng, lat, 1);
		}
		return on(between(-180, 180), 0, 0);
	};
}

/** Parts: 0 the wood, 1 the light that leaves it. */
function cross(): () => Point {
	const half = 0.042;
	const beam = (w: number, h: number, x: number, y: number): Point => {
		// Mostly along the faces, so the edges stay crisp
		const p = [between(-w, w), between(-h, h), between(-half, half)];
		if (random() < 0.72) {
			const face = random() < 0.6 ? (w < h ? 0 : 1) : 2;
			p[face] = [w, h, half][face]! * (random() < 0.5 ? -1 : 1);
		}
		return [p[0]! + x, p[1]! + y, p[2]!, 0];
	};
	return () => {
		if (random() < 0.24) return [random() * PI * 2, random(), near(0.12), 1];
		return random() < 0.62
			? beam(half, 0.48, 0, 0)
			: beam(0.29, half, 0, 0.17);
	};
}

/** x which bar of the recording, y where in the bar, -1..1. */
function voice(): () => Point {
	return () => {
		const bar = (Math.floor(between(0, 45)) - 22) / 22;
		const isTip = random() < 0.3;
		const y = isTip ? Math.sign(random() - 0.5) * between(0.9, 1) : between(-1, 1);
		return [bar, y, near(0.0045), 0];
	};
}

function heart(): () => Point {
	const isOutside = (x: number, y: number, z: number) => {
		const a = x * x + 2.25 * z * z + y * y - 1;
		return a * a * a - (x * x + 0.1125 * z * z) * y * y * y > 0;
	};
	return () => {
		const up = between(-1, 1);
		const turn = random() * PI * 2;
		const flat = Math.sqrt(1 - up * up);
		const dir = [flat * cos(turn), up, flat * sin(turn)] as const;
		let from = 0;
		let to = 1.8;
		for (let i = 0; i < 16; i++) {
			const r = (from + to) / 2;
			if (isOutside(dir[0] * r, dir[1] * r, dir[2] * r)) to = r;
			else from = r;
		}
		const r = random() < 0.82 ? from : from * Math.cbrt(random());
		return [dir[0] * r * 0.42, (dir[1] * r - 0.1) * 0.42, dir[2] * r * 0.42, 0];
	};
}

/**
 * The empty tomb. Parts: 0 the rock, 1 the stone, around its own centre,
 * 2 the light inside, 3 the rays that come out.
 */
function tomb(): () => Point {
	const radius = 0.235;
	return () => {
		const kind = random();
		const turn = random() * PI * 2;
		if (kind < 0.3) {
			const place = random();
			if (place < 0.25) {
				const r = radius + 0.012 + Math.abs(near(0.022));
				return [cos(turn) * r, sin(turn) * r, near(0.05), 0];
			}
			if (place < 0.45) return [between(-0.36, 0.86), -0.25 + near(0.012), near(0.2), 0];
			// The hill it is carved in, in layers of rock
			const a = random() * PI;
			const layer = 1 - Math.floor(random() * random() * 4) * 0.13;
			const rough = layer + 0.045 * sin(a * 7 + layer * 9) + 0.022 * sin(a * 19 + layer * 5);
			const x = 0.2 + cos(a) * 0.62 * rough;
			const y = -0.25 + sin(a) * 0.74 * rough + near(0.008);
			// Nothing in front of the opening
			if (Math.hypot(x, y) < radius + 0.03) return [x, 0.5 * layer, near(0.1), 0];
			return [x, y, near(0.1), 0];
		}
		if (kind < 0.5) {
			const crack = random();
			let r = radius * Math.sqrt(random());
			let a = turn;
			if (crack < 0.45) r = radius - Math.abs(near(0.012));
			else if (crack < 0.6) r = radius * 0.62 + near(0.01);
			else if (crack < 0.72) a = Math.floor(between(0, 5)) * 1.257 + near(0.08) + r * 1.5;
			return [cos(a) * r, sin(a) * r, 0.06 + near(0.04), 1];
		}
		if (kind < 0.67) {
			const r = radius * 0.95 * Math.sqrt(random());
			return [cos(turn) * r, sin(turn) * r, near(0.04), 2];
		}
		// Beams fan out over the ground, never through it
		const beam = Math.floor(between(0, 15)) / 14;
		return [-0.2 + beam * (PI + 0.4) + near(0.012), random(), 0, 3];
	};
}

/** Parts: 0 the path (x across, y how far), 1 the light at the end. */
function way(): () => Point {
	return () => {
		if (random() < 0.2) {
			return [random() * PI * 2, Math.pow(random(), 1.7), near(0.1), 1];
		}
		const isEdge = random() < 0.55;
		const across = isEdge
			? (random() < 0.5 ? -0.5 : 0.5) + near(0.035)
			: between(-0.5, 0.5);
		return [across, random(), isEdge ? 1 : random() * 0.7, 0];
	};
}

/** Parts: 0 frame and panels, 1 the seams, 2 light on the floor, 3 knocks. */
function door(): () => Point {
	const w = 0.235;
	const h = 0.45;
	const bar = 0.16;
	const box = (x1: number, y1: number, x2: number, y2: number): Point => {
		const isSide = random() < Math.abs(y2 - y1) / Math.abs(x2 - x1 + y2 - y1);
		return isSide
			? [random() < 0.5 ? x1 : x2, between(y1, y2), near(0.008), 0]
			: [between(x1, x2), random() < 0.5 ? y1 : y2, near(0.008), 0];
	};
	return () => {
		const kind = random();
		if (kind < 0.24) {
			const [x, y, z] = box(-w, -h, w, h);
			const out = Math.abs(near(0.022));
			return [x + Math.sign(x) * out, y + Math.sign(y) * out * 0.5, z, 0];
		}
		if (kind < 0.42) {
			const side = random() < 0.5 ? -1 : 1;
			const [low, high] = random() < 0.4 ? [bar + 0.05, h - 0.05] : [-h + 0.05, bar - 0.05];
			const [x, y, z] = box(0.045, low!, w - 0.045, high!);
			return [x * side, y + near(0.004), z, 0];
		}
		if (kind < 0.62) {
			return random() < 0.68
				? [near(0.007), between(-h, h), 0, 1]
				: [between(-w, w), bar + near(0.007), 0, 1];
		}
		if (kind < 0.76) return [near(1), Math.pow(random(), 1.6), 0, 2];
		return [random() * PI * 2, Math.floor(between(0, 3)), near(0.014), 3];
	};
}

/** The shader makes the fire by itself. */
const flame = (): (() => Point) => () => [near(1), random(), near(1), 0];

/** Two heartbeats. More particles where the line climbs (see trace() in swarm.ts). */
function pulse(): () => Point {
	const bump = (x: number, at: number, sharp: number) => Math.exp(-(((x - at) * sharp) ** 2));
	const trace = (x: number) =>
		0.14 * bump(x, 0.3, 26) - 0.16 * bump(x, 0.42, 60) + bump(x, 0.46, 52) -
		0.34 * bump(x, 0.505, 56) + 0.22 * bump(x, 0.7, 17);
	const steps = 600;
	const lengths = [0];
	for (let i = 1; i <= steps; i++) {
		const rise = (trace(i / steps) - trace((i - 1) / steps)) * 0.9;
		lengths.push(lengths[i - 1]! + Math.hypot(1 / steps, rise));
	}
	return () => {
		const target = random() * lengths[steps]!;
		let low = 0;
		let high = steps;
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (lengths[middle]! < target) low = middle;
			else high = middle;
		}
		const x = (low + random()) / steps;
		return [near(1), (x + (random() < 0.5 ? 0 : 1)) / 2, near(1), 0];
	};
}

/** One particle per bit: the shader lays the wall by itself. */
const bits = (): (() => Point) => () => [random(), random(), random(), 0];

const artists = {
	letters,
	world,
	cross,
	voice,
	heart,
	tomb,
	way,
	door,
	flame,
	pulse,
	bits,
};
export type Drawing = keyof typeof artists;

export function draw(name: Drawing, count: number) {
	const next = artists[name]();
	const data = new Float32Array(count * 4);
	for (let i = 0; i < count; i++) data.set(next(), i * 4);
	return data;
}
