<script setup lang="ts">
import type { Drawing } from "~/utils/three/drawings";

/**
 * A scene of /trip: the text and, next to it, the empty box where the swarm
 * performs. Changing `shape` sends the embers into the next drawing.
 */
const props = defineProps<{ layout: StageLayout; shape: Drawing }>();

/** Without the embers there is nothing to leave room for. */
const place = computed(() => (fieldReady.value ? props.layout : "centre"));

const box = ref<HTMLElement | null>(null);
let station: Station | null = null;

/** The scene that leaves stays where it was, whatever the page does next. */
function freeze() {
	if (!station) return;
	const last = station.box();
	station.box = () => last;
}

function play() {
	if (!fieldReady.value) return;
	freeze();
	station = {
		shape: props.shape,
		fits: true,
		box: () => box.value?.getBoundingClientRect() ?? null,
		start: 0,
		end: 0,
	};
	field.scene = station;
}

onMounted(play);
watch(() => props.shape, play);
onBeforeUnmount(freeze);
</script>

<template>
	<section :class="['trip-scene', `trip-scene--${place}`]">
		<div class="trip-scene__text">
			<slot />
		</div>
		<div
			v-if="fieldReady"
			ref="box"
			class="trip-scene__stage"
			aria-hidden="true"
		>
			<span :class="['trip-scene__halo', `trip-scene__halo--${shape}`]" />
		</div>
	</section>
</template>

<style scoped>
.trip-scene {
	position: relative;
	display: grid;
	align-content: center;
	min-height: 100dvh;
	padding: 7.5rem var(--page-gutter);
}

.trip-scene__stage {
	position: relative;
	pointer-events: none;
}

/* The light the scene throws on the dark around it */
.trip-scene__halo {
	position: absolute;
	inset: -30%;
	background: radial-gradient(
		closest-side,
		rgb(224 99 47 / 0.2),
		rgb(224 99 47 / 0.07) 45%,
		transparent
	);
	opacity: 0.3;
	transition: opacity 1.8s ease;
}

.trip-scene__halo--letters {
	opacity: 0;
}

.trip-scene__halo--cross,
.trip-scene__halo--heart {
	opacity: 0.8;
}

.trip-scene__halo--bits {
	opacity: 0.6;
}

/* Out of the opening, and only once the stone has moved */
.trip-scene__halo--tomb {
	inset: -30% 10% -30% -50%;
	opacity: 1;
	transition-delay: 1.4s;
}

.trip-scene__halo--way {
	inset: -45% 15% 45%;
	opacity: 1;
}

.trip-scene--around {
	justify-items: center;
	text-align: center;
}

.trip-scene--around .trip-scene__stage {
	position: absolute;
	inset: 50% var(--page-gutter) auto;
	height: min(44vh, 26vw);
	transform: translateY(-50%);
}

.trip-scene--around .trip-scene__text {
	max-width: 38vw;
}

.trip-scene--beside,
.trip-scene--mirrored {
	grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
	align-items: center;
	column-gap: 4vw;
}

.trip-scene--mirrored {
	grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
}

.trip-scene--mirrored .trip-scene__text {
	order: 2;
}

.trip-scene--beside .trip-scene__stage,
.trip-scene--mirrored .trip-scene__stage {
	height: min(62vh, 40vw);
}

.trip-scene--below {
	align-content: start;
	justify-items: center;
	padding-top: max(8rem, 18vh);
	text-align: center;
}

.trip-scene--below .trip-scene__stage {
	position: absolute;
	inset: auto 0 0;
	height: 44vh;
}

.trip-scene--centre {
	justify-items: center;
	text-align: center;
}

.trip-scene--centre .trip-scene__stage {
	order: -1;
	width: min(34vh, 60vw);
	height: 34vh;
	margin-bottom: 2.5rem;
}

@media (max-width: 767px) {
	.trip-scene {
		padding-top: 6rem;
	}

	.trip-scene--below {
		padding-top: 8.5rem;
	}

	.trip-scene--around,
	.trip-scene--beside,
	.trip-scene--mirrored {
		grid-template-columns: minmax(0, 1fr);
		row-gap: 2rem;
	}

	.trip-scene--around .trip-scene__stage,
	.trip-scene--beside .trip-scene__stage,
	.trip-scene--mirrored .trip-scene__stage {
		position: relative;
		inset: auto;
		order: -1;
		width: 100%;
		height: 34vh;
		transform: none;
	}

	.trip-scene--around .trip-scene__stage {
		height: 24vh;
	}

	.trip-scene--around .trip-scene__text {
		max-width: none;
	}
}
</style>
