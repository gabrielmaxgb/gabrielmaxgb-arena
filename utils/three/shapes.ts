/**
 * Target positions for the ember particles. Every generator fills `count`
 * points; shapes glued to the page are normalised to a -0.5..0.5 box and get
 * their real size in the shader.
 */

import type { Drawing } from "./drawings";

/** Everything the swarm can settle into. The order is the id in the shader. */
export const SHAPES = [
	"tangle",
	"interface",
	"outline",
	"fuse",
	"coal",
	"line",
	// Scenes of /trip, drawn in drawings.ts
	"letters",
	"world",
	"cross",
	"voice",
	"heart",
	"tomb",
	"way",
	"door",
	"flame",
	"pulse",
	"bits",
] as const;
export type Shape = (typeof SHAPES)[number];

export const isDrawing = (shape: Shape): shape is Drawing =>
	SHAPES.indexOf(shape) > SHAPES.indexOf("line");

const TAU = Math.PI * 2;

/** Most markers the timeline can have. */
export const MARKERS = 8;

const between = (min: number, max: number) => min + Math.random() * (max - min);

function gaussian() {
	const u = 1 - Math.random();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random());
}

/** A few long threads knotted around each other, roughly inside a unit ball. */
export function tangle(count: number) {
	const out = new Float32Array(count * 3);
	const threads = Array.from({ length: 6 }, () => ({
		freq: [0, 1, 2].map(() => 2 + Math.floor(Math.random() * 4)),
		phase: [0, 1, 2].map(() => Math.random() * TAU),
		wobble: [0, 1, 2].map(() => 5 + Math.floor(Math.random() * 6)),
		reach: between(0.7, 1.08),
	}));
	for (let i = 0; i < count; i++) {
		const thread = threads[i % threads.length]!;
		const t = Math.random() * TAU;
		// Most points hug the thread, a few are loose fibres.
		const fray = Math.random() < 0.1 ? 0.06 : 0.0045;
		for (let axis = 0; axis < 3; axis++) {
			const main = Math.sin(t * thread.freq[axis]! + thread.phase[axis]!);
			const extra = Math.sin(t * thread.wobble[axis]! + thread.phase[2 - axis]!);
			out[i * 3 + axis] =
				(main * 0.78 + extra * 0.22) * thread.reach + gaussian() * fray;
		}
	}
	return out;
}

type Stroke = {
	/** x0, y0, x1, y1 with the origin at the top left, 0..1 */
	box: [number, number, number, number];
	kind: "line" | "outline" | "fill";
	weight: number;
	heat?: number;
	/** The outer window stays around the real project; the rest fades away. */
	frame?: boolean;
};

const HEAD = 0.055;

const WINDOW: Stroke[] = [
	{ box: [0, 0, 1, 1], kind: "outline", weight: 26, heat: 0.75, frame: true },
	{ box: [0, HEAD, 1, HEAD], kind: "line", weight: 6, heat: 0.4 },
	{ box: [0.018, 0.02, 0.028, 0.036], kind: "fill", weight: 1, heat: 1 },
	{ box: [0.038, 0.02, 0.048, 0.036], kind: "fill", weight: 0.8 },
	{ box: [0.058, 0.02, 0.068, 0.036], kind: "fill", weight: 0.8 },
	{ box: [0.8, 0.028, 0.98, 0.028], kind: "line", weight: 1.4 },
	// Sidebar
	{ box: [0.2, HEAD, 0.2, 1], kind: "line", weight: 5 },
	{ box: [0.03, 0.11, 0.13, 0.135], kind: "fill", weight: 2.4, heat: 0.6 },
	{ box: [0.03, 0.22, 0.16, 0.22], kind: "line", weight: 1.4 },
	{ box: [0.03, 0.29, 0.14, 0.29], kind: "line", weight: 1.2 },
	{ box: [0.03, 0.36, 0.17, 0.36], kind: "line", weight: 1.5 },
	{ box: [0.03, 0.43, 0.12, 0.43], kind: "line", weight: 1.1 },
	// Headline and call to action
	{ box: [0.25, 0.13, 0.62, 0.175], kind: "fill", weight: 7 },
	{ box: [0.25, 0.21, 0.5, 0.255], kind: "fill", weight: 5 },
	{ box: [0.25, 0.32, 0.58, 0.32], kind: "line", weight: 2.4 },
	{ box: [0.25, 0.355, 0.52, 0.355], kind: "line", weight: 2 },
	{ box: [0.76, 0.14, 0.95, 0.23], kind: "fill", weight: 8, heat: 1 },
	// Three cards
	...[0.25, 0.495, 0.74].flatMap<Stroke>((x) => [
		{ box: [x, 0.45, x + 0.21, 0.92], kind: "outline", weight: 6 },
		{ box: [x + 0.02, 0.48, x + 0.19, 0.66], kind: "outline", weight: 3, heat: 0.35 },
		{ box: [x + 0.02, 0.72, x + 0.15, 0.72], kind: "line", weight: 1.4 },
		{ box: [x + 0.02, 0.765, x + 0.18, 0.765], kind: "line", weight: 1.3 },
		{ box: [x + 0.02, 0.84, x + 0.085, 0.875], kind: "fill", weight: 1.8, heat: 1 },
	]),
];

/** A browser window with a small product inside. meta = heat, isFrame. */
export function interfaceShape(count: number) {
	const position = new Float32Array(count * 3);
	const meta = new Float32Array(count * 2);
	const total = WINDOW.reduce((sum, stroke) => sum + stroke.weight, 0);

	for (let i = 0; i < count; i++) {
		let pick = Math.random() * total;
		const stroke =
			WINDOW.find((candidate) => (pick -= candidate.weight) <= 0) ?? WINDOW[0]!;
		const [x0, y0, x1, y1] = stroke.box;
		let x = between(x0, x1);
		let y = between(y0, y1);
		if (stroke.kind === "outline") {
			const w = x1 - x0;
			// The window is wider than tall, so weigh the sides accordingly.
			const h = (y1 - y0) * 0.66;
			if (Math.random() < w / (w + h)) y = Math.random() < 0.5 ? y0 : y1;
			else x = Math.random() < 0.5 ? x0 : x1;
		}
		position[i * 3] = x - 0.5 + gaussian() * 0.0006;
		position[i * 3 + 1] = 0.5 - y + gaussian() * 0.0009;
		position[i * 3 + 2] = gaussian() * 0.02;
		meta[i * 2] = stroke.heat ?? 0.08;
		meta[i * 2 + 1] = stroke.frame ? 1 : 0;
	}
	return { position, meta };
}

/**
 * Fire on the fuse of the timeline. x, y are offsets in scene units; z is the
 * place along the fuse (0..1), or -(n + 1) for those gathered at marker n.
 */
export function fuse(count: number) {
	const out = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		const atMarker = Math.random() < 0.5;
		const isLoose = Math.random() < (atMarker ? 0.4 : 0.14);
		const spread = atMarker ? (isLoose ? 0.42 : 0.17) : isLoose ? 0.2 : 0.03;
		out[i * 3] = gaussian() * spread;
		out[i * 3 + 1] = gaussian() * spread;
		out[i * 3 + 2] = atMarker
			? -(Math.floor(Math.random() * MARKERS) + 1)
			: Math.random();
	}
	return out;
}

/** A dense coal: mostly shell, some core. */
export function ember(count: number) {
	const out = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		const angle = Math.random() * TAU;
		const z = between(-1, 1);
		const flat = Math.sqrt(1 - z * z);
		const r = 0.5 * Math.pow(Math.random(), 0.45);
		out[i * 3] = Math.cos(angle) * flat * r;
		out[i * 3 + 1] = Math.sin(angle) * flat * r;
		out[i * 3 + 2] = z * r;
	}
	return out;
}
