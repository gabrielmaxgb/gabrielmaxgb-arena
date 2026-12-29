<script setup lang="ts">
import { gsap } from "~/utils/gsap";
import photo from "~/public/maxdecoyer.jpg";

/**
 * The iris of a camera: it opens, hunts for the subject, and shoots. The photo
 * is blurred on purpose, so nothing claims to be in focus once it is taken.
 */
const BLADES = 9;
const REACH = 900;
const OPEN = 168;

const root = ref<HTMLElement | null>(null);
const blades = ref<SVGPolygonElement[]>([]);
/** Radius of the opening, in units of the 400 x 300 view, and its rotation. */
const iris = { open: 0, turn: 0 };
/** The pointer opens and closes it a little. */
const hand = { open: 0 };
let context: gsap.Context | null = null;

function place() {
	const radius = Math.max(iris.open + hand.open, 0);
	const corner = (i: number) => {
		const angle = iris.turn + (i / BLADES) * Math.PI * 2;
		return [200 + Math.cos(angle) * radius, 150 + Math.sin(angle) * radius] as const;
	};
	// Each blade leaves its corner along the side it closes
	const along = (i: number) => {
		const angle = iris.turn + ((i - 0.5) / BLADES) * Math.PI * 2 + Math.PI / 2;
		return [Math.cos(angle) * REACH, Math.sin(angle) * REACH] as const;
	};
	blades.value.forEach((blade, i) => {
		const [x1, y1] = corner(i);
		const [x2, y2] = corner(i + 1);
		const [dx1, dy1] = along(i);
		const [dx2, dy2] = along(i + 1);
		blade.setAttribute(
			"points",
			`${x1},${y1} ${x1 + dx1},${y1 + dy1} ${x2 + dx1 + dx2},${y2 + dy1 + dy2} ${x2 + dx2},${y2 + dy2} ${x2},${y2}`,
		);
	});
}

/** One frame: the blades close and open again, and the light burns in. */
function shoot() {
	return gsap
		.timeline()
		.to(iris, { open: 0, turn: -0.5, duration: 0.09, ease: "power2.in", onUpdate: place })
		.to(iris, { open: OPEN, turn: 0, duration: 0.5, ease: "expo.out", onUpdate: place }, 0.13)
		.fromTo(
			".gate-lens__flash",
			{ opacity: 0.7 },
			{ opacity: 0, duration: 0.7, ease: "power2.out", immediateRender: false },
			0.13,
		)
		.fromTo(
			".gate-lens__photo",
			{ filter: "blur(0px) brightness(1.7) saturate(0.4)" },
			{
				filter: "blur(0px) brightness(1) saturate(1)",
				duration: 0.9,
				ease: "power2.out",
				immediateRender: false,
			},
			0.13,
		);
}

function play() {
	const timeline = gsap.timeline();
	context?.add(() => {
		const focus = ".gate-lens__focus";
		timeline
			.fromTo(
				iris,
				{ open: 0, turn: -1.6 },
				{ open: OPEN, turn: 0, duration: 1.25, ease: "expo.out", onUpdate: place },
				0,
			)
			.fromTo(
				".gate-lens__photo",
				{ scale: 1.45, filter: "blur(16px) brightness(0.8) saturate(0.6)" },
				{ scale: 1.08, duration: 2, ease: "power3.out" },
				0,
			)
			// It misses, corrects, misses less, and gets there
			.to(".gate-lens__photo", { filter: "blur(3px) brightness(1) saturate(1)", duration: 0.45 }, 0.45)
			.to(".gate-lens__photo", { filter: "blur(9px) brightness(1) saturate(1)", duration: 0.25 })
			.to(".gate-lens__photo", { filter: "blur(0px) brightness(1) saturate(1)", duration: 0.35 })
			.fromTo(
				focus,
				{ opacity: 0, scale: 1.8, xPercent: -90, yPercent: 60 },
				{ opacity: 1, scale: 1.15, xPercent: -90, yPercent: 60, duration: 0.3, ease: "power3.out" },
				0.35,
			)
			.to(focus, { xPercent: 70, yPercent: 30, duration: 0.35, ease: "power4.inOut" }, 0.75)
			.to(focus, { xPercent: 0, yPercent: 0, scale: 1, duration: 0.4, ease: "power4.inOut" }, 1.15)
			.to(focus, { opacity: 0.2, duration: 0.07, repeat: 3, yoyo: true }, 1.6)
			.to(focus, { opacity: 0, scale: 1.25, duration: 0.18, ease: "power2.in" }, 1.92)
			.add(shoot(), 1.95);
	});
	return timeline;
}

/** The iris breathes, like the camera is still looking. */
function idle() {
	context?.add(() => {
		gsap.to(iris, {
			open: "-=12",
			turn: "+=0.12",
			duration: 2.6,
			ease: "sine.inOut",
			repeat: -1,
			yoyo: true,
			onUpdate: place,
		});
	});
}

function onMove(event: PointerEvent) {
	const box = root.value!.getBoundingClientRect();
	const x = (event.clientX - box.left) / box.width - 0.5;
	const y = (event.clientY - box.top) / box.height - 0.5;
	gsap.to(hand, {
		open: 30 - Math.hypot(x, y) * 130,
		duration: 0.6,
		ease: "power3.out",
		overwrite: true,
		onUpdate: place,
	});
}

function onLeave() {
	gsap.to(hand, { open: 0, duration: 0.9, overwrite: true, onUpdate: place });
}

onMounted(() => {
	context = gsap.context(() => {}, root.value!);
	place();
});
onBeforeUnmount(() => {
	gsap.killTweensOf(hand);
	context?.revert();
});

defineExpose({ play, idle });
</script>

<template>
	<div ref="root" class="gate-lens" @pointermove="onMove" @pointerleave="onLeave">
		<img class="gate-lens__photo" :src="photo" alt="" draggable="false" >
		<span class="gate-lens__focus"><i /><i /><i /><i /></span>
		<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
			<polygon
				v-for="n in BLADES"
				:key="n"
				ref="blades"
				:fill="n % 2 ? '#15120e' : '#1a1611'"
			/>
		</svg>
		<span class="gate-lens__flash" />
	</div>
</template>

<style scoped>
.gate-lens {
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
}

.gate-lens__photo {
	width: 100%;
	height: 100%;
	object-fit: cover;
	object-position: 50% 0;
}

.gate-lens svg {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	pointer-events: none;
}

.gate-lens polygon {
	stroke: rgb(224 99 47 / 0.45);
	stroke-width: 0.8;
}

.gate-lens__focus {
	position: absolute;
	inset: 10% 24% 42% 30%;
	opacity: 0;
	pointer-events: none;
}

.gate-lens__focus i {
	position: absolute;
	width: 1.1rem;
	height: 1.1rem;
	border: solid #ffd9ae;
	border-width: 2px 0 0 2px;
}

.gate-lens__focus i:nth-child(1) {
	inset: 0 auto auto 0;
}

.gate-lens__focus i:nth-child(2) {
	inset: 0 0 auto auto;
	rotate: 90deg;
}

.gate-lens__focus i:nth-child(3) {
	inset: auto 0 0 auto;
	rotate: 180deg;
}

.gate-lens__focus i:nth-child(4) {
	inset: auto auto 0 0;
	rotate: 270deg;
}

.gate-lens__flash {
	position: absolute;
	inset: 0;
	background: #fff3dc;
	opacity: 0;
	pointer-events: none;
}
</style>
