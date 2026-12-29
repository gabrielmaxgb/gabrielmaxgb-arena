<script setup lang="ts">
import { gsap, prefersReducedMotion } from "~/utils/gsap";

/**
 * An old monitor losing power: the picture collapses into a line, the line
 * into a dot, and the dot goes out. `off` resolves in the dark; `on` brings
 * the light back.
 */
const isOn = ref(true);
const root = ref<HTMLElement | null>(null);
let show: gsap.core.Timeline | null = null;

async function off(picture: HTMLElement | null) {
	isOn.value = false;
	await nextTick();
	const part = gsap.utils.selector(root.value);
	show?.kill();
	show = gsap.timeline();

	if (prefersReducedMotion()) {
		show.fromTo(part(".power-cut__half"), { scaleY: 1, opacity: 0 }, { opacity: 1, duration: 0.4 });
		await show;
		return;
	}

	if (picture) {
		// The signal slips before it is gone
		show
			.to(picture, {
				keyframes: [
					{ x: -14, skewX: 5, duration: 0.05 },
					{ x: 10, skewX: -3, duration: 0.05 },
					{ x: -4, skewX: 0, y: 6, duration: 0.07 },
					{ x: 0, y: 0, duration: 0.05 },
					{ x: 22, skewX: -9, duration: 0.05 },
					{ x: 0, skewX: 0, duration: 0.04 },
				],
				ease: "none",
			})
			.to(picture, { scaleY: 0.004, scaleX: 1.06, duration: 0.34, ease: "power4.in" }, 0.36);
	}
	show
		.fromTo(
			part(".power-cut__half"),
			{ scaleY: 0 },
			{ scaleY: 1, duration: 0.34, ease: "power4.in" },
			0.36,
		)
		.fromTo(
			part(".power-cut__beam"),
			{ scaleX: 1, scaleY: 6, opacity: 0 },
			{ scaleY: 1, opacity: 1, duration: 0.16, ease: "power2.in" },
			0.54,
		)
		.to(part(".power-cut__beam"), { scaleX: 0, duration: 0.3, ease: "expo.inOut" }, 0.74)
		.fromTo(
			part(".power-cut__dot"),
			{ scale: 0 },
			{ scale: 1, duration: 0.16, ease: "power2.out" },
			0.84,
		)
		.to(part(".power-cut__dot"), { scale: 0, duration: 0.6, ease: "power3.in" })
		.to({}, { duration: 0.3 });
	await show;
	if (picture) gsap.set(picture, { clearProps: "transform" });
}

async function on() {
	show?.kill();
	show = gsap.timeline().to(root.value, { opacity: 0, duration: 0.9, ease: "power1.in" });
	await show;
	isOn.value = true;
}

onBeforeUnmount(() => show?.kill());
defineExpose({ off, on });
</script>

<template>
	<Teleport to="body">
		<div v-if="!isOn" ref="root" class="power-cut" aria-hidden="true">
			<span class="power-cut__half" />
			<span class="power-cut__half power-cut__half--low" />
			<span class="power-cut__beam" />
			<span class="power-cut__dot" />
		</div>
	</Teleport>
</template>

<style scoped>
.power-cut {
	position: fixed;
	inset: 0;
	z-index: 9990;
	overflow: hidden;
}

.power-cut__half {
	position: absolute;
	inset: 0 0 50%;
	background: #050504;
	transform: scaleY(0);
	transform-origin: top;
}

.power-cut__half--low {
	inset: 50% 0 0;
	transform-origin: bottom;
}

.power-cut__beam {
	position: absolute;
	inset: calc(50% - 1px) 0 auto;
	height: 2px;
	background: #fff3dc;
	box-shadow:
		0 0 12px 2px rgb(255 210 168 / 0.9),
		0 0 60px 8px rgb(224 99 47 / 0.7);
	opacity: 0;
}

.power-cut__dot {
	position: absolute;
	inset: calc(50% - 3rem) auto auto calc(50% - 3rem);
	width: 6rem;
	height: 6rem;
	background: radial-gradient(
		closest-side,
		#fff3dc 6%,
		rgb(255 190 130 / 0.6) 12%,
		rgb(224 99 47 / 0.22) 40%,
		transparent
	);
	transform: scale(0);
}
</style>
