<script setup lang="ts">
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { gsap } from "~/utils/gsap";

gsap.registerPlugin(DrawSVGPlugin, ScrambleTextPlugin);

/** The real career, from the first job to the current one, as a climb. */
const { t } = useI18n();

const JOBS = 8;
const jobs = Array.from({ length: JOBS }, (_, i) => {
	const index = JOBS - 1 - i;
	const [role, company] = t(`index.job${index}Title`).split("@");
	const period = t(`index.job${index}Period`);
	return {
		role: role!.trim(),
		company: company!.trim(),
		period,
		year: period.match(/\d{4}/)![0],
	};
});

const GROUND = 378;
const LEFT = 26;
const TREAD = 58.5;
const steps = jobs.map((job, i) => ({
	...job,
	x: LEFT + (i + 0.5) * TREAD,
	y: 344 - i * 36,
}));
const stairs = steps
	.map(({ x, y }, i) => `${i ? "V" : `M${LEFT} ${y} V`}${y}H${x + TREAD / 2}`)
	.join("");

const root = ref<SVGSVGElement | null>(null);
const line = ref<SVGPathElement | null>(null);
const ember = ref<SVGGElement | null>(null);
const year = ref<HTMLElement | null>(null);
const company = ref<HTMLElement | null>(null);
const role = ref<HTMLElement | null>(null);
const climb = { at: 0 };
let current = -1;
let context: gsap.Context | null = null;

function show(index: number, duration = 0.35) {
	if (index === current) return;
	const isUp = index > current;
	current = index;
	const job = steps[index]!;
	context?.add(() => {
		const say = (el: HTMLElement | null, text: string, chars: string) =>
			gsap.to(el, {
				duration,
				ease: "none",
				scrambleText: { text, chars, speed: 0.8 },
				overwrite: true,
			});
		say(year.value, job.year, "0123456789");
		say(company.value, job.company, "lowerCase");
		say(role.value, job.role, "lowerCase");

		const part = gsap.utils.selector(root.value);
		gsap.to(part(".gate-climb__step"), {
			opacity: (i: number) => (i <= index ? 1 : 0.18),
			duration: 0.25,
			overwrite: true,
		});
		gsap.fromTo(
			part(".gate-climb__mark")[index]!,
			{ scale: isUp ? 0 : 1.7 },
			{ scale: 1, duration: 0.8, ease: "elastic.out(1.1, 0.45)", overwrite: true },
		);
	});
}

function follow() {
	if (!line.value || !ember.value) return;
	const at = line.value.getPointAtLength(line.value.getTotalLength() * climb.at);
	gsap.set(ember.value, { x: at.x, y: at.y });
	const step = steps.findLastIndex(({ x }) => at.x >= x - 4);
	if (step >= 0) show(step, 0.22);
}

function play() {
	const timeline = gsap.timeline();
	context?.add(() => {
		const part = gsap.utils.selector(root.value);
		timeline
			.fromTo(
				part(".gate-climb__ground"),
				{ drawSVG: "0% 0%" },
				{ drawSVG: "0% 100%", duration: 0.7, ease: "expo.out" },
				0,
			)
			.fromTo(
				climb,
				{ at: 0 },
				{ at: 1, duration: 2.1, ease: "power2.inOut", onUpdate: follow },
				0.1,
			)
			.fromTo(
				line.value,
				{ drawSVG: "0% 0%" },
				{ drawSVG: "0% 100%", duration: 2.1, ease: "power2.inOut" },
				0.1,
			)
			.fromTo(ember.value, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.1);
	});
	return timeline;
}

/** The ember rests at the top, still alight. */
function idle() {
	context?.add(() => {
		gsap.to(gsap.utils.selector(root.value)(".gate-climb__glow"), {
			scale: 1.5,
			opacity: 0.4,
			duration: 1.3,
			ease: "sine.inOut",
			repeat: -1,
			yoyo: true,
			transformOrigin: "50% 50%",
		});
	});
}

function onMove(event: PointerEvent) {
	if (climb.at < 1) return;
	const box = root.value!.getBoundingClientRect();
	const x = ((event.clientX - box.left) / box.width) * 520;
	show(gsap.utils.clamp(0, JOBS - 1, Math.floor((x - LEFT) / TREAD)));
}

function onLeave() {
	if (climb.at === 1) show(JOBS - 1);
}

onMounted(() => {
	context = gsap.context(() => {});
});
onBeforeUnmount(() => context?.revert());

defineExpose({ play, idle });
</script>

<template>
	<div class="gate-climb" @pointermove="onMove" @pointerleave="onLeave">
		<div class="gate-climb__job">
			<span ref="year" class="gate-climb__year" />
			<span ref="company" class="gate-climb__company" />
			<span ref="role" class="gate-climb__role" />
		</div>
		<svg ref="root" viewBox="0 0 520 400" preserveAspectRatio="xMidYMax meet">
			<line
				class="gate-climb__ground"
				:x1="LEFT"
				:y1="GROUND"
				:x2="LEFT + TREAD * JOBS"
				:y2="GROUND"
			/>
			<g v-for="step in steps" :key="step.x" class="gate-climb__step" opacity="0.18">
				<line :x1="step.x" :y1="step.y + 14" :x2="step.x" :y2="GROUND" />
				<g :transform="`translate(${step.x} ${step.y})`">
					<rect class="gate-climb__mark" x="-5" y="-5" width="10" height="10" />
				</g>
			</g>
			<path ref="line" class="gate-climb__line" :d="stairs" />
			<g ref="ember" opacity="0">
				<circle class="gate-climb__glow" r="16" />
				<circle r="4" fill="#fff3dc" />
			</g>
		</svg>
	</div>
</template>

<style scoped>
.gate-climb {
	position: relative;
	width: 100%;
	height: 100%;
}

.gate-climb svg {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	overflow: visible;
}

.gate-climb__job {
	position: absolute;
	inset: 7% auto auto 7%;
	display: flex;
	flex-direction: column;
	max-width: 62%;
}

.gate-climb__year {
	font-family: var(--font-serif);
	font-size: clamp(2.75rem, 6vw, 4.75rem);
	line-height: 0.95;
	letter-spacing: -0.02em;
	color: #efe8da;
	font-variant-numeric: lining-nums tabular-nums;
}

.gate-climb__company {
	margin-top: 0.6rem;
	font-size: 1.0625rem;
	line-height: 1.25;
	color: var(--color-flame);
}

.gate-climb__role {
	font-size: 0.9375rem;
	line-height: 1.35;
	color: var(--color-cream-muted);
}

.gate-climb line {
	stroke: rgb(221 214 200 / 0.22);
	stroke-dasharray: 2 5;
}

.gate-climb__ground {
	stroke-dasharray: none;
}

.gate-climb__line {
	fill: none;
	stroke: var(--color-flame);
	stroke-width: 2.5;
}

.gate-climb__mark {
	fill: #0b0a08;
	stroke: var(--color-flame);
	stroke-width: 2;
	rotate: 45deg;
	transform-box: fill-box;
	transform-origin: center;
}

.gate-climb__glow {
	fill: rgb(224 99 47 / 0.35);
}
</style>
