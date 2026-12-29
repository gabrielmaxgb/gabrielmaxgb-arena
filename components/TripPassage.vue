<script setup lang="ts">
/**
 * One passage of /trip, said phrase by phrase. When a phrase has a cue, the
 * embers change into what it says.
 */
const props = defineProps<{ passage: Passage; scene: TripScene }>();
const emit = defineEmits<{ done: [] }>();

/** Longest a drawing needs before the next one may take its place. */
const SCENE_TIME = 2700;

const shape = ref(props.scene.opening);
/** Steps already said: the opening lines, each phrase and the reference. */
const said = ref(0);
const total = computed(() => props.passage.verse.length + 2);
let timer: ReturnType<typeof setTimeout> | undefined;
let sceneSince = 0;

/** Words, each in pieces, so the comma after a marked word never wraps alone. */
function parse(phrase: string) {
	let isLit = false;
	return phrase.split(" ").map((word) =>
		word.split("*").flatMap((text, i) => {
			if (i > 0) isLit = !isLit;
			return text ? [{ text, isLit }] : [];
		}),
	);
}

const phrases = computed(() =>
	props.passage.verse.map((phrase) => ({
		plain: phrase.replaceAll("*", ""),
		words: parse(phrase),
	})),
);

const cueAt = (step: number) => props.scene.cues?.[step - 2];

function pause() {
	const { question, kicker, aside } = props.passage;
	if (said.value === 1) {
		if (question) return 1900;
		return kicker || aside ? 1500 : 700;
	}
	const { words } = phrases.value[said.value - 2]!;
	const reading = 520 + words.length * 135;
	if (!cueAt(said.value + 1)) return reading;
	return Math.max(reading, SCENE_TIME - (performance.now() - sceneSince));
}

function next() {
	said.value++;
	const cue = cueAt(said.value);
	if (cue) {
		shape.value = cue;
		sceneSince = performance.now();
	}
	if (said.value < total.value) timer = setTimeout(next, pause());
	else emit("done");
}

/** Says everything at once, for whoever is in a hurry. */
function finish() {
	clearTimeout(timer);
	const cues = Object.values(props.scene.cues ?? {});
	shape.value = cues.at(-1) ?? props.scene.opening;
	said.value = total.value;
	emit("done");
}

defineExpose({ finish });

onMounted(() => {
	if (!fieldReady.value) return finish();
	sceneSince = performance.now();
	timer = setTimeout(next, 500);
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
	<TripStage :layout="scene.layout" :shape="shape">
		<div class="passage" aria-live="polite">
			<div
				v-if="passage.kicker || passage.aside || passage.question"
				:class="['passage__intro', said >= 1 && 'is-said']"
			>
				<p v-if="passage.kicker" class="passage__kicker">{{ passage.kicker }}</p>
				<p v-if="passage.aside" class="passage__aside" lang="el">
					{{ passage.aside }}
				</p>
				<p v-if="passage.question" class="passage__question">
					{{ passage.question }}
				</p>
			</div>

			<blockquote class="passage__verse">
				<p
					v-for="(phrase, i) in phrases"
					:key="i"
					:class="['passage__phrase', said >= i + 2 && 'is-said']"
				>
					<span class="sr-only">{{ phrase.plain }}</span>
					<span aria-hidden="true">
						<template v-for="(word, w) in phrase.words" :key="w"
							>{{ w ? " " : ""
							}}<span class="passage__word" :style="{ '--word': w }"
								><span
									v-for="(piece, p) in word"
									:key="p"
									:class="piece.isLit && 'passage__lit'"
									>{{ piece.text }}</span
								></span
							></template
						>
					</span>
				</p>
			</blockquote>

			<p
				v-if="passage.ref"
				:class="['passage__ref', said >= total && 'is-said']"
			>
				{{ passage.ref }}
			</p>
		</div>
	</TripStage>
</template>

<style scoped>
.passage__intro,
.passage__ref {
	opacity: 0;
	transform: translateY(0.5rem);
	transition:
		opacity 0.9s ease,
		transform 1.1s cubic-bezier(0.16, 1, 0.3, 1);
}

.passage__intro.is-said,
.passage__ref.is-said {
	opacity: 1;
	transform: none;
}

.passage__intro {
	margin-bottom: 1.75rem;
}

.passage__kicker {
	font-family: var(--font-mono);
	font-size: 0.75rem;
	letter-spacing: 0.24em;
	color: var(--color-flame);
}

.passage__aside {
	margin-top: 0.75rem;
	font-family: Georgia, "Times New Roman", serif;
	font-size: 1.0625rem;
	letter-spacing: 0.04em;
	color: rgb(221 214 200 / 0.7);
}

.passage__question {
	font-family: var(--font-mono);
	font-size: clamp(0.875rem, 1.1vw, 1rem);
	color: rgb(221 214 200 / 0.7);
}

.passage__verse {
	font-family: var(--font-serif);
	font-size: clamp(1.7rem, 3.1vw, 3.1rem);
	font-style: italic;
	line-height: 1.2;
	letter-spacing: -0.012em;
	color: #efe8da;
	text-wrap: balance;
}

.trip-scene--around .passage__verse {
	font-size: clamp(1.7rem, 2.5vw, 2.6rem);
}

.passage__word {
	display: inline-block;
	opacity: 0;
	filter: blur(9px);
	transform: translateY(0.32em);
	transition:
		opacity 0.7s ease,
		filter 0.8s ease,
		transform 0.95s cubic-bezier(0.16, 1, 0.3, 1);
	transition-delay: calc(var(--word) * 85ms);
}

.is-said .passage__word {
	opacity: 1;
	filter: none;
	transform: none;
}

/* The word the embers are drawing right now */
.passage__lit {
	color: #ff9a5c;
	text-shadow: 0 0 1.1em rgb(224 99 47 / 0.75);
}

.passage__ref {
	margin-top: 1.75rem;
	font-family: var(--font-mono);
	font-size: 0.8125rem;
	letter-spacing: 0.08em;
	color: rgb(221 214 200 / 0.62);
}

@media (prefers-reduced-motion: reduce) {
	.passage__intro,
	.passage__ref,
	.passage__word {
		transition: none;
	}
}
</style>
