<script setup lang="ts">
import { gsap } from "~/utils/gsap";

/**
 * A city built out of a contribution graph, seen from above: every commit is a
 * tower, and the tall ones spell GMGB.
 */
interface Tower {
	column: number;
	row: number;
	isInk: boolean;
	height: number;
	heat: number;
	/** What someone's pointer adds to it. */
	lift: number;
}

const COLUMNS = 34;
const ROWS = 21;
/** Where the first letter starts, so the word is in the middle. */
const INK = { column: 4, row: 7 };
/** A letter and the gap after it. */
const PITCH = 7;
const FONT: Record<string, string[]> = {
	G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
	M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
	B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
};

const isInk = (column: number, row: number) => {
	const x = column - INK.column;
	const letter = "GMGB"[Math.floor(x / PITCH)];
	return x >= 0 && Boolean(letter) && FONT[letter!]![row - INK.row]?.[x % PITCH] === "1";
};

const towers: Tower[] = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
	const column = i % COLUMNS;
	const row = Math.floor(i / COLUMNS);
	return { column, row, isInk: isInk(column, row), height: 0, heat: 0, lift: 0 };
});
/** Far ones first, so the near ones cover them. */
const fromTheBack = [...towers].sort((a, b) => a.column + a.row - b.column - b.row);

const STEPS = 40;
const ramp = (colors: string[]) => {
	const mix = gsap.utils.interpolate(colors) as unknown as (t: number) => string;
	return Array.from({ length: STEPS + 1 }, (_, i) => mix(i / STEPS));
};
const TOP = ramp(["#1b1611", "#4a2415", "#e0632f", "#ffc48f"]);
const LEFT = ramp(["#110d0a", "#29140c", "#7a2f14", "#a8451c"]);
const RIGHT = ramp(["#0c0a08", "#1b0e08", "#431a0b", "#5f2610"]);

const canvas = ref<HTMLCanvasElement | null>(null);
const pointer = { column: 0, row: 0, force: 0 };
let pen: CanvasRenderingContext2D | null = null;
let size = { width: 0, height: 0 };
let context: gsap.Context | null = null;
let watcher: ResizeObserver | null = null;

/** Half a tile across and half a tile down, and where the first one goes. */
function ground() {
	// The word fits the window and the city goes on beyond it
	const across = Math.min(size.width / 35, size.height / 19);
	const down = across * 0.5;
	return {
		across,
		down,
		x: size.width / 2 - ((COLUMNS - ROWS) / 2) * across,
		y: size.height / 2 - ((COLUMNS + ROWS - 3) / 2) * down,
	};
}

function resize() {
	const el = canvas.value;
	if (!el) return;
	const ratio = Math.min(window.devicePixelRatio, 2);
	size = { width: el.clientWidth, height: el.clientHeight };
	el.width = size.width * ratio;
	el.height = size.height * ratio;
	pen = el.getContext("2d");
	pen?.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function face(color: string, ...points: number[]) {
	pen!.fillStyle = color;
	pen!.beginPath();
	pen!.moveTo(points[0]!, points[1]!);
	for (let i = 2; i < points.length; i += 2) pen!.lineTo(points[i]!, points[i + 1]!);
	pen!.fill();
}

function paint() {
	if (!pen || !size.width) return;
	pen.clearRect(0, 0, size.width, size.height);
	const { across, down, x: left, y: top } = ground();
	const w = across * 0.86;
	const d = down * 0.86;
	for (const tower of fromTheBack) {
		const far = (tower.column - pointer.column) ** 2 + (tower.row - pointer.row) ** 2;
		tower.lift += (pointer.force * Math.exp(-far / 5) - tower.lift) * 0.14;
		const x = left + (tower.column - tower.row) * across;
		const y = top + (tower.column + tower.row) * down;
		if (x < -w || x > size.width + w || y < -d || y > size.height + across * 3) continue;
		const h = (tower.height + tower.lift * 1.6) * across;
		const heat = Math.round(gsap.utils.clamp(0, 1, tower.heat + tower.lift * 0.6) * STEPS);
		face(LEFT[heat]!, x - w, y - h, x, y + d - h, x, y + d, x - w, y);
		face(RIGHT[heat]!, x + w, y - h, x, y + d - h, x, y + d, x + w, y);
		face(TOP[heat]!, x, y - d - h, x + w, y - h, x, y + d - h, x - w, y - h);
	}
}

function onMove(event: PointerEvent) {
	const box = canvas.value!.getBoundingClientRect();
	const { across, down, x, y } = ground();
	const right = (event.clientX - box.left - x) / across;
	const below = (event.clientY - box.top - y) / down;
	pointer.column = (right + below) / 2;
	pointer.row = (below - right) / 2;
	pointer.force = 1;
}

const letters = towers.filter((tower) => tower.isInk);

function play() {
	const timeline = gsap.timeline();
	context?.add(() => {
		timeline
			// The city comes up in a wave from the middle
			.to(towers, {
				height: () => gsap.utils.random(0.1, 0.5),
				heat: () => gsap.utils.random(0, 0.42) ** 1.6,
				duration: 0.9,
				ease: "back.out(2.4)",
				stagger: { grid: [ROWS, COLUMNS], from: "center", amount: 0.7 },
			})
			// and then the initials rise out of it, burning
			.to(
				letters,
				{
					height: 1.25,
					heat: 1,
					duration: 0.7,
					ease: "back.out(1.8)",
					stagger: (_: number, tower: Tower) => tower.column * 0.032 + tower.row * 0.012,
				},
				0.55,
			)
			.to(
				letters,
				{
					heat: 0.86,
					duration: 1.1,
					ease: "power2.out",
					stagger: (_: number, tower: Tower) => tower.column * 0.032,
				},
				1.2,
			);
	});
	return timeline;
}

/** Someone is always committing somewhere. */
function idle() {
	context?.add(() => {
		const work = () => {
			const tower = gsap.utils.random(towers);
			const { height, heat } = tower;
			gsap
				.timeline({ onComplete: work, delay: 0.12 })
				.to(tower, { height: height + 0.9, heat: 1, duration: 0.22, ease: "power2.out" })
				.to(tower, { height, heat, duration: 0.7, ease: "bounce.out" });
		};
		work();
	});
}

onMounted(() => {
	context = gsap.context(() => {});
	resize();
	watcher = new ResizeObserver(resize);
	watcher.observe(canvas.value!);
	gsap.ticker.add(paint);
});

onBeforeUnmount(() => {
	gsap.ticker.remove(paint);
	watcher?.disconnect();
	context?.revert();
});

defineExpose({ play, idle });
</script>

<template>
	<canvas
		ref="canvas"
		class="gate-city"
		@pointermove="onMove"
		@pointerleave="pointer.force = 0"
	/>
</template>

<style scoped>
.gate-city {
	width: 100%;
	height: 100%;
}
</style>
