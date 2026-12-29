<script setup lang="ts">
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { gsap, prefersReducedMotion, SplitText } from "~/utils/gsap";
import photo from "~/public/maxdecoyer.jpg";
import GateGithub from "./GateGithub.vue";
import GateInstagram from "./GateInstagram.vue";
import GateLinkedin from "./GateLinkedin.vue";

gsap.registerPlugin(DrawSVGPlugin, ScrambleTextPlugin);

/**
 * Asks before someone leaves for one of the profiles, with a preview of what
 * is on the other side. A spark leaves the icon, opens the window like an old
 * monitor, and the embers of the page come to frame it.
 */
interface Preview {
	play: () => gsap.core.Timeline;
	idle: () => void;
}

const { t } = useI18n();
const route = useRoute();

const SCENES = {
	github: GateGithub,
	linkedin: GateLinkedin,
	instagram: GateInstagram,
};
const TRAIL = 7;

/** What is on screen: it outlives `linkGate` while the window closes. */
const gate = shallowRef<Gate | null>(null);
const address = computed(() =>
	(gate.value?.href ?? "").replace(/^https:\/\/(www\.)?|\/$/g, ""),
);

const root = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const visit = ref<HTMLAnchorElement | null>(null);
const preview = ref<Preview | null>(null);

let show: gsap.core.Timeline | null = null;
let title: SplitText | null = null;
let isLeaving = false;
let canLean = false;

/** The swarm is borrowed from whatever the page was doing with it. */
let frame: Station | null = null;
let borrowed: Station | null = null;

function callEmbers() {
	if (!fieldReady.value) return;
	borrowed = field.scene;
	frame = {
		shape: "outline",
		fits: true,
		box: () => panel.value?.getBoundingClientRect() ?? null,
		start: 0,
		end: 0,
	};
	field.scene = frame;
	document.querySelector(".three-background")?.classList.add("is-frame");
}

function releaseEmbers() {
	if (!frame) return;
	const last = frame.box();
	frame.box = () => last;
	// The page may have asked for something else in the meantime
	if (field.scene === frame) field.scene = borrowed;
	frame = borrowed = null;
}

const page = () => document.querySelector<HTMLElement>(".editorial-canvas");

/** From the middle of the window to the middle of the icon. */
function wayFromIcon() {
	const icon = gate.value!.from.getBoundingClientRect();
	return {
		x: icon.left + icon.width / 2 - window.innerWidth / 2,
		y: icon.top + icon.height / 2 - window.innerHeight / 2,
	};
}

async function open(next: Gate) {
	finish();
	gate.value = next;
	await nextTick();
	if (!root.value || !panel.value) return;
	page()?.setAttribute("inert", "");
	visit.value?.focus({ preventScroll: true });

	const part = gsap.utils.selector(root.value);
	if (prefersReducedMotion()) {
		show = gsap.timeline().fromTo(root.value, { opacity: 0 }, { opacity: 1, duration: 0.2 });
		preview.value?.play().progress(1);
		gsap.set(part(".link-gate__spark, .link-gate__seam"), { display: "none" });
		return;
	}

	callEmbers();
	title = SplitText.create(part(".link-gate__title"), { type: "words,chars" });
	const from = wayFromIcon();
	const url = address.value;
	const sparks = part(".link-gate__spark");

	show = gsap
		.timeline({ onComplete: rest })
		.fromTo(part(".link-gate__dark"), { opacity: 0 }, { opacity: 1, duration: 0.7 }, 0)
		.fromTo(
			next.from.firstElementChild,
			{ scale: 1 },
			{ scale: 0.3, color: "#ffd2a8", duration: 0.25, ease: "back.in(3)" },
			0,
		)
		// Two eases, one for each axis, bend its way to the middle
		.fromTo(
			sparks,
			{ x: from.x },
			{ x: 0, duration: 0.55, ease: "power3.in", stagger: 0.022 },
			0.08,
		)
		.fromTo(
			sparks,
			{ y: from.y },
			{ y: 0, duration: 0.55, ease: "sine.out", stagger: 0.022 },
			0.08,
		)
		.fromTo(
			sparks,
			{ rotation: 45, scale: (i: number) => 1 - i / TRAIL, opacity: (i: number) => 1 - i / TRAIL },
			{ rotation: 405, duration: 0.55, ease: "power1.in", stagger: 0.022 },
			0.08,
		)
		.set(sparks, { opacity: 0 }, 0.68)
		// A dot, a line, a picture
		.fromTo(
			part(".link-gate__seam"),
			{ scaleX: 0, opacity: 1 },
			{ scaleX: 1, duration: 0.32, ease: "expo.out" },
			0.62,
		)
		.fromTo(
			panel.value,
			{ clipPath: "inset(50% 0% 50% 0%)", rotationX: -24, scale: 0.92, y: 34 },
			{
				clipPath: "inset(0% 0% 0% 0%)",
				rotationX: 0,
				scale: 1,
				y: 0,
				duration: 0.85,
				ease: "expo.out",
			},
			0.8,
		)
		.to(part(".link-gate__seam"), { opacity: 0, duration: 0.35, ease: "power1.in" }, 0.8)
		.fromTo(
			part(".link-gate__edge rect"),
			{ drawSVG: "50% 50%" },
			{ drawSVG: "0% 100%", duration: 1.1, ease: "power3.inOut" },
			0.85,
		)
		.fromTo(
			part(".link-gate__scene"),
			{ scale: 1.25 },
			{ scale: 1, duration: 1.4, ease: "expo.out" },
			0.8,
		)
		.add(preview.value!.play(), 0.9)
		.fromTo(
			title.chars,
			{ opacity: 0, y: 30, rotationX: -80, filter: "blur(8px)" },
			{
				opacity: 1,
				y: 0,
				rotationX: 0,
				filter: "blur(0px)",
				duration: 0.75,
				ease: "back.out(1.7)",
				stagger: 0.018,
			},
			1,
		)
		.fromTo(
			part(".link-gate__say"),
			{ opacity: 0, x: 24 },
			{ opacity: 1, x: 0, duration: 0.7, ease: "power3.out", stagger: 0.08 },
			1.25,
		)
		.fromTo(
			part(".link-gate__url"),
			{ scrambleText: { text: url.replace(/./g, "0"), chars: "01" } },
			{
				duration: 1,
				ease: "none",
				scrambleText: { text: url, chars: "01", speed: 0.7, revealDelay: 0.15 },
			},
			1.25,
		)
		.fromTo(
			part(".link-gate__fill"),
			{ scaleX: 0 },
			{ scaleX: 1, duration: 0.6, ease: "expo.inOut" },
			1.35,
		)
		.fromTo(
			part(".link-gate__visit span, .link-gate__stay"),
			{ opacity: 0 },
			{ opacity: 1, duration: 0.3, stagger: 0.12 },
			1.7,
		);
}

function rest() {
	canLean = window.matchMedia("(hover: hover)").matches;
	preview.value?.idle();
}

/** Closes the window. `isGoing` when they chose to visit the profile. */
function close(isGoing = false) {
	if (!gate.value || isLeaving) return;
	isLeaving = true;
	canLean = false;
	show?.kill();
	releaseEmbers();
	const icon = gate.value.from;
	if (prefersReducedMotion() || !root.value) {
		finish();
		icon.focus({ preventScroll: true });
		return;
	}

	const part = gsap.utils.selector(root.value);
	const sparks = part(".link-gate__spark");
	// The page is free again as soon as the window is gone; the icon still wobbles
	show = gsap.timeline({
		onComplete: () => {
			finish();
			icon.focus({ preventScroll: true });
			gsap.fromTo(
				icon.firstElementChild,
				{ scale: isGoing ? 0.5 : 1.9 },
				{ scale: 1, duration: 0.7, ease: "elastic.out(1.1, 0.4)", clearProps: "transform" },
			);
		},
	});
	if (isGoing) {
		// Through the picture, to the other side
		show
			.to(panel.value, { scale: 1.5, rotationX: 0, rotationY: 0, duration: 0.6, ease: "power3.in" }, 0)
			.to(part(".link-gate__scene"), { scale: 1.7, duration: 0.6, ease: "power3.in" }, 0)
			.to(part(".link-gate__side"), { opacity: 0, duration: 0.25 }, 0)
			.to(panel.value, { opacity: 0, duration: 0.3 }, 0.32)
			.to(part(".link-gate__dark"), { opacity: 0, duration: 0.5 }, 0.35);
	} else {
		const to = wayFromIcon();
		show
			.set(part(".link-gate__seam"), { scaleX: 1, scaleY: 1, opacity: 0 }, 0)
			.to(
				panel.value,
				{
					clipPath: "inset(50% 0% 50% 0%)",
					rotationX: 14,
					rotationY: 0,
					duration: 0.36,
					ease: "power4.in",
				},
				0,
			)
			.to(part(".link-gate__seam"), { opacity: 1, duration: 0.08 }, 0.28)
			.to(part(".link-gate__seam"), { scaleX: 0, duration: 0.26, ease: "expo.in" }, 0.34)
			.set(sparks, { x: 0, y: 0, scale: 1, opacity: (i: number) => 1 - i / TRAIL }, 0.56)
			.to(sparks, { x: to.x, duration: 0.42, ease: "power2.out", stagger: 0.018 }, 0.57)
			.to(sparks, { y: to.y, duration: 0.42, ease: "power2.in", stagger: 0.018 }, 0.57)
			.to(part(".link-gate__dark"), { opacity: 0, duration: 0.55 }, 0.45)
			.to(sparks, { opacity: 0, duration: 0.08 }, 0.98);
	}
}

/** Leaves everything as it was, at any moment. */
function finish() {
	show?.kill();
	show = null;
	releaseEmbers();
	title?.revert();
	title = null;
	document.querySelector(".three-background")?.classList.remove("is-frame");
	page()?.removeAttribute("inert");
	const icon = gate.value?.from.firstElementChild;
	if (icon) {
		gsap.killTweensOf(icon);
		gsap.set(icon, { clearProps: "transform,color" });
	}
	isLeaving = canLean = false;
	gate.value = null;
	linkGate.value = null;
}

function onKey(event: KeyboardEvent) {
	// /trip listens to the whole keyboard
	event.stopPropagation();
	if (event.key === "Escape") {
		event.preventDefault();
		close();
	} else if (event.key === " " && event.target === visit.value) {
		event.preventDefault();
		visit.value?.click();
	} else if (event.key === "Tab" && panel.value) {
		const stops = [...panel.value.querySelectorAll<HTMLElement>("a, button")];
		const at = stops.indexOf(document.activeElement as HTMLElement);
		event.preventDefault();
		stops.at((at + (event.shiftKey ? -1 : 1)) % stops.length)?.focus();
	}
}

/** The window leans towards the pointer. */
function onMove(event: PointerEvent) {
	if (!canLean || !panel.value) return;
	const x = event.clientX / window.innerWidth - 0.5;
	const y = event.clientY / window.innerHeight - 0.5;
	gsap.to(panel.value, {
		rotationY: x * 9,
		rotationX: y * -7,
		duration: 0.9,
		ease: "power3.out",
		overwrite: "auto",
	});
}

// The iris must not open on an empty frame
onNuxtReady(() => {
	new Image().src = photo;
});

watch(linkGate, (next) => next && void open(next));
watch(() => route.fullPath, finish);
onBeforeUnmount(finish);
</script>

<template>
	<div v-if="gate" ref="root" @keydown="onKey" @pointermove="onMove" @wheel.prevent>
		<div class="link-gate__dark" />
		<div class="link-gate" @click.self="close()">
		<div
			ref="panel"
			:class="['link-gate__panel', `link-gate__panel--${gate.id}`]"
			role="dialog"
			aria-modal="true"
			aria-labelledby="link-gate-title"
			aria-describedby="link-gate-text"
			tabindex="-1"
		>
			<div class="link-gate__window" aria-hidden="true">
				<div class="link-gate__scene">
					<component :is="SCENES[gate.id]" ref="preview" />
				</div>
			</div>
			<div class="link-gate__side">
				<h2 id="link-gate-title" class="link-gate__title">
					{{ t(`gate.${gate.id}.title`) }}
				</h2>
				<div id="link-gate-text">
					<p class="link-gate__text link-gate__say">{{ t(`gate.${gate.id}.text`) }}</p>
					<p class="link-gate__address link-gate__say">
						<UIcon :name="gate.icon" />
						<span class="link-gate__url">{{ address }}</span>
					</p>
				</div>
				<div class="link-gate__answers">
					<a
						ref="visit"
						:href="gate.href"
						target="_blank"
						rel="noopener noreferrer"
						class="link-gate__visit"
						data-cursor="venture"
						@click="close(true)"
					>
						<i class="link-gate__fill" />
						<span>{{ t("gate.visit", { name: t(`nav.${gate.id}`) }) }}</span>
					</a>
					<button type="button" class="link-gate__stay" data-cursor="stay" @click="close()">
						{{ t("gate.stay") }}
					</button>
				</div>
				<p class="link-gate__note link-gate__say">{{ t("gate.newTab") }}</p>
			</div>
			<svg class="link-gate__edge" aria-hidden="true">
				<rect x="0.5" y="0.5" width="100%" height="100%" />
			</svg>
		</div>
		<span class="link-gate__seam" aria-hidden="true" />
		<span v-for="n in TRAIL" :key="n" class="link-gate__spark" aria-hidden="true" />
		</div>
	</div>
</template>

<style scoped>
/* The embers go between the dark (90) and the window (92): see is-frame */
.link-gate {
	position: fixed;
	inset: 0;
	z-index: 92;
	display: grid;
	place-items: center;
	padding: 1.25rem;
	perspective: 1500px;
	touch-action: none;
}

.link-gate__dark {
	position: fixed;
	inset: 0;
	z-index: 90;
	background: radial-gradient(
		ellipse at center,
		rgb(24 13 8 / 0.86),
		rgb(8 7 5 / 0.94) 65%
	);
}

.link-gate__panel {
	position: relative;
	display: grid;
	grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
	width: min(62rem, 100%);
	max-height: calc(100dvh - 2.5rem);
	background: #100e0b;
	outline: none;
	will-change: transform;
}

.link-gate__window {
	position: relative;
	aspect-ratio: 13 / 11;
	min-height: 100%;
	overflow: hidden;
	background: radial-gradient(ellipse at 50% 70%, #1c120c, #0a0907 70%);
}

.link-gate__scene {
	position: absolute;
	inset: 0;
}

.link-gate__side {
	display: flex;
	flex-direction: column;
	justify-content: center;
	padding: clamp(1.5rem, 3vw, 2.75rem);
}

.link-gate__title {
	font-family: var(--font-serif);
	font-size: clamp(2rem, 3.6vw, 3.25rem);
	font-style: italic;
	font-weight: 400;
	line-height: 1.02;
	letter-spacing: -0.015em;
	color: #f3ecdd;
	perspective: 600px;
}

.link-gate__text {
	margin-top: 1.1rem;
	font-size: 1.0625rem;
	line-height: 1.5;
	color: rgb(221 214 200 / 0.78);
}

.link-gate__address {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	margin-top: 1.4rem;
	font-family: var(--font-mono);
	font-size: 0.8125rem;
	color: var(--color-flame);
}

.link-gate__url {
	overflow-wrap: anywhere;
}

.link-gate__answers {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.75rem 1.5rem;
	margin-top: 2rem;
}

.link-gate__visit,
.link-gate__stay {
	position: relative;
	min-height: 2.75rem;
	font-family: var(--font-mono);
	font-size: 0.875rem;
}

.link-gate__visit {
	display: inline-flex;
	align-items: center;
	padding: 0 1.4rem;
	overflow: hidden;
	color: #140d08;
	font-weight: 500;
}

.link-gate__visit span {
	position: relative;
}

.link-gate__fill {
	position: absolute;
	inset: 0;
	background: var(--color-flame);
	transform-origin: left;
	transition: background 0.25s ease;
}

.link-gate__visit:hover .link-gate__fill {
	background: #ffb27a;
}

.link-gate__stay {
	color: rgb(221 214 200 / 0.75);
	text-decoration: underline;
	text-decoration-color: rgb(221 214 200 / 0.3);
	text-underline-offset: 0.35em;
	transition: color 0.2s ease;
}

.link-gate__stay:hover {
	color: #f3ecdd;
}

.link-gate__visit:focus-visible,
.link-gate__stay:focus-visible {
	outline: 2px solid #ffd2a8;
	outline-offset: 3px;
}

.link-gate__note {
	margin-top: 1rem;
	font-size: 0.875rem;
	color: rgb(221 214 200 / 0.5);
}

.link-gate__edge {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	pointer-events: none;
}

.link-gate__edge rect {
	width: calc(100% - 1px);
	height: calc(100% - 1px);
	fill: none;
	stroke: rgb(224 99 47 / 0.6);
}

.link-gate__seam {
	position: absolute;
	top: calc(50% - 1px);
	left: calc(50% - min(31rem, 50% - 1.25rem));
	width: min(62rem, 100% - 2.5rem);
	height: 2px;
	background: #fff3dc;
	box-shadow: 0 0 22px 3px rgb(224 99 47 / 0.9);
	opacity: 0;
	pointer-events: none;
}

.link-gate__spark {
	position: absolute;
	top: calc(50% - 6px);
	left: calc(50% - 6px);
	width: 12px;
	height: 12px;
	background: #ffd2a8;
	box-shadow: 0 0 18px 3px rgb(224 99 47 / 0.9);
	opacity: 0;
	pointer-events: none;
}

@media (max-width: 767px) {
	.link-gate__panel {
		grid-template-columns: minmax(0, 1fr);
		width: min(28rem, 100%);
	}

	.link-gate__window {
		aspect-ratio: auto;
		height: min(38dvh, 20rem);
		min-height: 0;
	}

	.link-gate__side {
		padding: 1.5rem;
	}

	.link-gate__answers {
		margin-top: 1.5rem;
	}
}

/* A phone lying down */
@media (max-height: 480px) {
	.link-gate__window {
		aspect-ratio: auto;
	}

	.link-gate__title {
		font-size: 1.625rem;
	}

	.link-gate__text,
	.link-gate__address {
		margin-top: 0.6rem;
	}

	.link-gate__answers {
		margin-top: 1rem;
	}

	.link-gate__note {
		display: none;
	}
}
</style>
