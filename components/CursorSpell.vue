<script setup lang="ts">
/**
 * What the cursor does to the page: it lights the display titles like a torch
 * and every click casts a spell (sparks, a diamond rune and a shockwave that
 * ThreeScene sends through the particles).
 */

interface Spark {
	x: number;
	y: number;
	vx: number;
	vy: number;
	age: number;
	life: number;
	size: number;
}

interface Rune {
	x: number;
	y: number;
	age: number;
}

const canvas = ref<HTMLCanvasElement | null>(null);
const enabled = fieldReady;

const RUNE_LIFE = 0.55;
const MAX_SPARKS = 220;

let context: CanvasRenderingContext2D | null = null;
let sparks: Spark[] = [];
let runes: Rune[] = [];
let raf = 0;
let last = 0;
let touched = false;
let travelled = 0;

const pointer = { x: 0, y: 0, lit: 0 };
const torch = { x: 0, y: 0, lit: 0 };

function resize() {
	const el = canvas.value;
	if (!el) return;
	const ratio = Math.min(window.devicePixelRatio, 2);
	el.width = window.innerWidth * ratio;
	el.height = window.innerHeight * ratio;
	context?.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function wake() {
	if (raf) return;
	last = performance.now();
	raf = requestAnimationFrame(tick);
}

function cast(x: number, y: number) {
	for (let i = 0; i < 30; i++) {
		const angle = Math.random() * Math.PI * 2;
		const speed = 90 + Math.random() ** 2 * 520;
		sparks.push({
			x,
			y,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed - 90,
			age: 0,
			life: 0.35 + Math.random() * 0.6,
			size: 0.8 + Math.random() * 1.5,
		});
	}
	sparks = sparks.slice(-MAX_SPARKS);
	runes.push({ x, y, age: 0 });
	field.cast = { x, y, at: performance.now() };
	wake();
}

/** A moving torch drips the odd ember. */
function drip(x: number, y: number, distance: number) {
	travelled += distance;
	if (travelled < 110) return;
	travelled = 0;
	sparks.push({
		x,
		y,
		vx: (Math.random() - 0.5) * 50,
		vy: -20 - Math.random() * 40,
		age: 0,
		life: 0.5 + Math.random() * 0.5,
		size: 0.7 + Math.random() * 0.8,
	});
}

function onMove(event: PointerEvent) {
	if (event.pointerType === "touch") return;
	if (pointer.lit) {
		drip(
			event.clientX,
			event.clientY,
			Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y),
		);
	} else {
		torch.x = event.clientX;
		torch.y = event.clientY;
	}
	pointer.x = event.clientX;
	pointer.y = event.clientY;
	pointer.lit = 1;
	wake();
}

function onLeave() {
	pointer.lit = 0;
	wake();
}

function onDown(event: PointerEvent) {
	touched = event.pointerType === "touch";
	if (!touched && event.button === 0) cast(event.clientX, event.clientY);
}

/** On touch screens a press may be a scroll, so wait for the actual tap. */
function onClick(event: MouseEvent) {
	if (touched) cast(event.clientX, event.clientY);
	touched = false;
}

function tick(now: number) {
	const dt = Math.min((now - last) / 1000, 0.1);
	last = now;
	const torchMoves = moveTorch(dt);
	const spellGoesOn = drawSpells(dt);
	raf = torchMoves || spellGoesOn ? requestAnimationFrame(tick) : 0;
}

function moveTorch(dt: number) {
	const follow = 1 - Math.exp(-dt * 14);
	torch.x += (pointer.x - torch.x) * follow;
	torch.y += (pointer.y - torch.y) * follow;
	torch.lit += (pointer.lit - torch.lit) * (1 - Math.exp(-dt * 6));

	for (const line of document.querySelectorAll<HTMLElement>(
		".editorial-canvas .display-title__line",
	)) {
		const box = line.getBoundingClientRect();
		if (box.bottom < 0 || box.top > window.innerHeight) continue;
		line.style.setProperty("--torch-x", `${(torch.x - box.left).toFixed(1)}px`);
		line.style.setProperty("--torch-y", `${(torch.y - box.top).toFixed(1)}px`);
		line.style.setProperty("--torch", torch.lit.toFixed(3));
	}

	return (
		Math.hypot(pointer.x - torch.x, pointer.y - torch.y) > 0.3 ||
		Math.abs(pointer.lit - torch.lit) > 0.005
	);
}

function diamond(x: number, y: number, radius: number, turn: number) {
	context!.beginPath();
	for (let i = 0; i < 4; i++) {
		const angle = turn + (i * Math.PI) / 2;
		context!.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
	}
	context!.closePath();
	context!.stroke();
}

function drawSpells(dt: number) {
	if (!context) return false;
	context.clearRect(0, 0, window.innerWidth, window.innerHeight);
	context.globalCompositeOperation = "lighter";
	context.lineCap = "round";

	runes = runes.filter((rune) => (rune.age += dt) < RUNE_LIFE);
	for (const rune of runes) {
		const t = rune.age / RUNE_LIFE;
		const eased = 1 - (1 - t) ** 3;
		context.strokeStyle = `rgb(224 99 47 / ${(1 - t) * 0.9})`;
		context.lineWidth = 1.5 * (1 - t) + 0.3;
		diamond(rune.x, rune.y, 8 + eased * 62, 0);
		context.strokeStyle = `rgb(255 214 160 / ${(1 - t) * 0.6})`;
		diamond(rune.x, rune.y, 4 + eased * 34, eased * 1.6);
	}

	sparks = sparks.filter((spark) => (spark.age += dt) < spark.life);
	for (const spark of sparks) {
		const drag = Math.exp(-dt * 2.6);
		spark.vx *= drag;
		spark.vy = spark.vy * drag + 420 * dt;
		spark.x += spark.vx * dt;
		spark.y += spark.vy * dt;
		// White-hot at first, then flame, then gone
		const left = 1 - spark.age / spark.life;
		const green = Math.round(80 + 165 * left * left);
		const blue = Math.round(30 + 170 * left ** 4);
		context.strokeStyle = `rgb(255 ${green} ${blue} / ${Math.min(1, left * 1.6)})`;
		context.lineWidth = spark.size * (0.4 + 0.6 * left);
		context.beginPath();
		context.moveTo(spark.x, spark.y);
		context.lineTo(
			spark.x - spark.vx * 0.022 - 0.1,
			spark.y - spark.vy * 0.022,
		);
		context.stroke();
	}
	return sparks.length > 0 || runes.length > 0;
}

function start() {
	context = canvas.value?.getContext("2d") ?? null;
	resize();
	window.addEventListener("resize", resize, { passive: true });
	window.addEventListener("pointerdown", onDown, { passive: true });
	window.addEventListener("click", onClick, { passive: true });
	// The torch belongs to a real cursor
	if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
		document.documentElement.classList.add("has-torch");
		window.addEventListener("pointermove", onMove, { passive: true });
		window.addEventListener("scroll", wake, { passive: true });
		document.documentElement.addEventListener("pointerleave", onLeave);
	}
}

function stop() {
	cancelAnimationFrame(raf);
	raf = 0;
	document.documentElement.classList.remove("has-torch");
	window.removeEventListener("resize", resize);
	window.removeEventListener("pointerdown", onDown);
	window.removeEventListener("click", onClick);
	window.removeEventListener("pointermove", onMove);
	window.removeEventListener("scroll", wake);
	document.documentElement.removeEventListener("pointerleave", onLeave);
}

onMounted(() => {
	if (enabled.value) start();
});
onBeforeUnmount(stop);
</script>

<template>
	<canvas v-if="enabled" ref="canvas" class="cursor-spell" aria-hidden="true" />
</template>

<style scoped>
.cursor-spell {
	position: fixed;
	inset: 0;
	width: 100vw;
	height: 100vh;
	z-index: 9998;
	pointer-events: none;
}
</style>
