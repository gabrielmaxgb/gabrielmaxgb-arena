<script setup lang="ts">
import { gsap } from "~/utils/gsap";

const { t, tm, rt, locale } = useI18n();

/** Either language opens it. Both have the same letters to fill: 5 and 6. */
const SECRETS = ["jesuscristo", "jesuschrist"];
const WORDS = [5, 6];
const SECRET_LENGTH = SECRETS[0]!.length;

const passages = computed<Passage[]>(() => {
	const say = (line: unknown) => rt(line as string);
	return (tm("trip.passages") as Record<string, unknown>[]).map((passage) => ({
		kicker: passage.kicker ? say(passage.kicker) : undefined,
		aside: passage.aside ? say(passage.aside) : undefined,
		question: passage.question ? say(passage.question) : undefined,
		verse: (passage.verse as unknown[]).map(say),
		ref: passage.ref ? say(passage.ref) : undefined,
	}));
});

const installLogs = [
	"$ sudo install jesus-christ --global",
	"",
	"> connecting to kingdom.heaven...",
	"> authenticating via blood covenant... ✓",
	"> removing sin.exe............................... ✓",
	"> patching guilt.dll.............................. ✓",
	"> installing grace@∞.............................. ✓",
	"> installing mercy@∞.............................. ✓",
	"> installing purpose.pkg.......................... ✓",
	"> writing new_identity to /soul/core.............. ✓",
	"> scheduling eternal_life.cron.................... ✓",
	"",
	"installation complete.",
	"",
	"// reboot required.",
];

type Phase =
	| "idle"
	| "error"
	| "unlocked"
	| "revealing"
	| "waiting"
	| "terminal"
	| "declined"
	| "installing"
	| "ready"
	| "shutdown"
	| "booting"
	| "rebooted";

interface BootLine {
	status?: "ok" | "failed";
	text: string;
	/** Milliseconds until the next one. */
	wait?: number;
}

/** What was installed, coming back to life. */
const BOOT_LOG: BootLine[] = [
	{ text: "[    0.000000] booting /soul/core (new_identity)", wait: 420 },
	{ text: "[    0.000033] memory check: 0 sins found", wait: 380 },
	{ text: "[    0.000070] mounting /heart read-write", wait: 380 },
	{ status: "ok", text: "Started grace.service" },
	{ status: "ok", text: "Started mercy.service" },
	{ status: "ok", text: "Loaded purpose.pkg" },
	{ status: "failed", text: "guilt.service: unit not found", wait: 420 },
	{ status: "ok", text: "Released death.lock after 3 days", wait: 380 },
	{ status: "ok", text: "Reached target eternal_life", wait: 900 },
];
const STATUS = { ok: "[  OK  ]", failed: "[FAILED]" };

const declinedLines = ref<string[]>([]);

const phase = ref<Phase>("idle");
const typed = ref("");
const passageIndex = ref(0);
const installLines = ref<string[]>([]);
const bootLines = ref<BootLine[]>([]);
const powerCut = ref<{
	off: (picture: HTMLElement | null) => Promise<void>;
	on: () => Promise<void>;
} | null>(null);
const passageView = ref<{ finish: () => void } | null>(null);
const isTouch = ref(false);
const keyboard = ref<HTMLInputElement | null>(null);

/** From the first line of the install to the last light of the screen. */
const isInstalling = computed(() =>
	["installing", "ready", "shutdown"].includes(phase.value),
);
const isReading = computed(
	() => phase.value === "revealing" || phase.value === "waiting",
);

/** How much of the name is right so far, 0..1. The embers feel it. */
const closeness = computed(() => {
	const matches = SECRETS.map((secret) => {
		let i = 0;
		while (i < typed.value.length && typed.value[i] === secret[i]) i++;
		return i;
	});
	return Math.max(...matches) / SECRET_LENGTH;
});

let revealTimer: ReturnType<typeof setTimeout> | null = null;
let errorTimer: ReturnType<typeof setTimeout> | null = null;
let installTimer: ReturnType<typeof setTimeout> | null = null;
/** The visitor left the page while the screen was going dark. */
let isGone = false;

/** A shockwave through the embers, from the middle of the screen. */
function shake() {
	field.cast = {
		x: window.innerWidth / 2,
		y: window.innerHeight * 0.46,
		at: performance.now(),
	};
}

/** Only letters count: the space between the names is already drawn. */
function write(text: string) {
	typed.value = text
		.toLowerCase()
		.replace(/[^\p{L}]/gu, "")
		.slice(0, SECRET_LENGTH);
	if (typed.value.length < SECRET_LENGTH) return;
	keyboard.value?.blur();
	shake();
	if (closeness.value === 1) {
		// Time to see it catch fire
		phase.value = "unlocked";
		revealTimer = setTimeout(() => read(0), 700);
		return;
	}
	phase.value = "error";
	errorTimer = setTimeout(() => {
		typed.value = "";
		phase.value = "idle";
	}, 1800);
}

function read(index: number) {
	passageIndex.value = index;
	phase.value = "revealing";
}

function advance() {
	if (phase.value === "revealing") {
		passageView.value?.finish();
	} else if (phase.value === "waiting") {
		if (passageIndex.value < passages.value.length - 1) {
			read(passageIndex.value + 1);
		} else {
			phase.value = "terminal";
			startTerminalPrompt();
		}
	}
}

function answer(isYes: boolean) {
	if (phase.value !== "terminal" || !showPrompt.value) return;
	if (isYes) {
		phase.value = "installing";
		runInstall();
	} else {
		decline();
	}
}

/** Without a keyboard, touching the screen does what the space bar does. */
function onTap() {
	if (phase.value === "idle") keyboard.value?.focus();
	else if (phase.value === "ready") void reboot();
	else advance();
}

function handleKey(e: KeyboardEvent) {
	if (e.metaKey || e.ctrlKey || e.altKey) return;
	const isGo = e.key === " " || e.key === "Enter" || e.key === "ArrowRight";

	if (phase.value === "ready") {
		if (!isGo) return;
		e.preventDefault();
		if (!e.repeat) void reboot();
	} else if (phase.value === "idle") {
		// The hidden field does its own writing when it has the focus
		if (e.target === keyboard.value) return;
		if (e.key === "Backspace") typed.value = typed.value.slice(0, -1);
		if (e.key.length !== 1) return;
		if (e.key === " ") e.preventDefault();
		write(typed.value + e.key);
	} else if (isReading.value) {
		if (e.key === "ArrowLeft" && passageIndex.value > 0) {
			read(passageIndex.value - 1);
		}
		if (!isGo) return;
		e.preventDefault();
		if (!e.repeat) advance();
	} else if (phase.value === "terminal") {
		const key = e.key.toLowerCase();
		if (key === "y" || key === "s") answer(true);
		else if (key === "n") answer(false);
	}
}

const terminalLines = ref<string[]>([]);
const showPrompt = ref(false);

function startTerminalPrompt() {
	const intro = [
		"$ whoami",
		"> user: unknown",
		t("trip.terminalSoulStatus"),
		"",
		"$ ping jesus-christ",
		t("trip.terminalPong"),
		"",
		t("trip.terminalQuestion"),
	];
	let i = 0;
	function next() {
		if (i < intro.length) {
			terminalLines.value.push(intro[i]);
			i++;
			revealTimer = setTimeout(next, 190);
		} else {
			showPrompt.value = true;
		}
	}
	next();
}

/** What the embers do beside the terminal. */
const consoleShape = computed(() => {
	if (isInstalling.value) return "heart";
	return phase.value === "declined" ? "flame" : "pulse";
});

let declineTimer: ReturnType<typeof setTimeout> | null = null;

function decline() {
	phase.value = "declined";
	declinedLines.value = [];
	showPrompt.value = false;
	const msgs = ["> n", "", t("trip.declinedMsg")];
	let i = 0;
	function next() {
		if (i < msgs.length) {
			declinedLines.value.push(msgs[i]);
			i++;
			declineTimer = setTimeout(next, 200);
		} else {
			declineTimer = setTimeout(() => {
				declinedLines.value.push("", "...");
				declineTimer = setTimeout(() => {
					declinedLines.value = [];
					phase.value = "terminal";
					showPrompt.value = true;
				}, 1200);
			}, 2000);
		}
	}
	next();
}

function runInstall() {
	showPrompt.value = false;
	let i = 0;
	function next() {
		if (i < installLogs.length) {
			installLines.value.push(installLogs[i]);
			i++;
			const delay = installLogs[i - 1]?.includes("...") ? 460 : 140;
			installTimer = setTimeout(next, delay);
		} else {
			phase.value = "ready";
		}
	}
	installTimer = setTimeout(next, 900);
}

/** The power goes, the machine starts again, and it knows who is there now. */
async function reboot() {
	if (phase.value !== "ready") return;
	phase.value = "shutdown";
	shake();
	await powerCut.value?.off(page.value);
	if (isGone) return;
	bootLines.value = [];
	phase.value = "booting";
	installTimer = setTimeout(boot, 700);
	void powerCut.value?.on();
}

function boot() {
	const line = BOOT_LOG[bootLines.value.length];
	if (line) {
		bootLines.value.push(line);
		installTimer = setTimeout(boot, line.wait ?? 170);
		return;
	}
	phase.value = "rebooted";
	// The cross is decoded row by row
	if (fieldReady.value) {
		gsap.fromTo(field, { fill: 0 }, { fill: 1, duration: 2.8, delay: 0.5, ease: "none" });
	}
}

watch(locale, () => {
	if (phase.value === "idle") typed.value = "";
});

const page = ref<HTMLElement | null>(null);
useEmberPath(page);

/** Threads that close in on the name as it is being written. */
const waiting: Station = {
	shape: "tangle",
	fits: true,
	box: () => {
		const { innerWidth: w, innerHeight: h } = window;
		const size = 1 - 0.74 * closeness.value;
		const width = 2 * Math.min(w * 0.4, h * 0.62) * size;
		const height = 1.5 * Math.min(h * 0.36, w * 0.55) * size;
		return new DOMRect((w - width) / 2, h * 0.46 - height / 2, width, height);
	},
	start: 0,
	end: 0,
};

watchEffect(() => {
	// The page is solemn until the name is said
	field.quiet = phase.value === "idle" && closeness.value === 0;

	if (phase.value === "terminal") {
		field.fill = terminalLines.value.includes(t("trip.terminalPong")) ? 1 : 0;
	} else if (phase.value === "installing") {
		field.fill = installLines.value.length / installLogs.length;
	} else if (["shutdown", "booting"].includes(phase.value)) {
		field.fill = 0;
	} else if (phase.value === "rebooted") {
		// See boot()
	} else {
		field.fill = 1;
	}
});

onMounted(() => {
	window.addEventListener("keydown", handleKey);
	isTouch.value = window.matchMedia("(hover: none)").matches;
	if (!fieldReady.value) return;
	field.scene = waiting;
	field.upcoming = [...TRIP_DRAWINGS];
});
onUnmounted(() => {
	field.quiet = false;
	field.scene = null;
	field.upcoming = [];
	field.fill = 1;
	window.removeEventListener("keydown", handleKey);
	if (revealTimer) clearTimeout(revealTimer);
	if (errorTimer) clearTimeout(errorTimer);
	if (installTimer) clearTimeout(installTimer);
	if (declineTimer) clearTimeout(declineTimer);
	gsap.killTweensOf(field);
	isGone = true;
});
</script>

<template>
	<div
		ref="page"
		class="fixed inset-0 overflow-y-auto overflow-x-hidden select-none"
		data-ember="tangle"
		@click="onTap"
	>
		<!-- the name -->
		<Transition name="fade">
			<div
				v-if="['idle', 'error', 'unlocked'].includes(phase)"
				:class="['trip-name', phase === 'error' && 'trip-name--wrong']"
				:style="{ '--close': closeness }"
			>
				<div class="trip-name__letters">
					<span data-title-line data-title-opacity="0.16">Α</span>
					<span class="trip-name__therefore">∴</span>
					<span data-title-line data-title-opacity="0.16">Ω</span>
				</div>
				<p class="trip-name__hint uppercase">{{ $t("trip.idleHint1") }}</p>
				<p class="trip-name__riddle">{{ $t("trip.idleHint2") }}</p>
				<!-- one gap for each letter -->
				<div class="trip-name__slots" aria-hidden="true">
					<span
						v-for="(length, word) in WORDS"
						:key="word"
						class="trip-name__word"
					>
						<span
							v-for="n in length"
							:key="n"
							:class="[
								'trip-slot',
								typed[word * WORDS[0]! + n - 1] && 'trip-slot--on',
								phase === 'idle' &&
									word * WORDS[0]! + n - 1 === typed.length &&
									'trip-slot--next',
							]"
							>{{ typed[word * WORDS[0]! + n - 1] }}</span
						>
					</span>
				</div>
				<p class="trip-name__denied uppercase" role="status">
					{{ phase === "error" ? $t("trip.accessDenied") : "" }}
				</p>
				<input
					ref="keyboard"
					:value="typed"
					class="trip-name__keyboard"
					type="text"
					autocapitalize="none"
					autocomplete="off"
					autocorrect="off"
					spellcheck="false"
					:aria-label="$t('trip.typeName')"
					@input="write(($event.target as HTMLInputElement).value)"
				>
			</div>
		</Transition>

		<!-- the passages -->
		<Transition name="scene" mode="out-in">
			<TripPassage
				v-if="isReading"
				ref="passageView"
				:key="passageIndex"
				:passage="passages[passageIndex]!"
				:scene="TRIP_SCENES[passageIndex]!"
				@done="phase = 'waiting'"
			/>

			<!-- terminal + install -->
			<TripStage
				v-else-if="isInstalling || ['terminal', 'declined'].includes(phase)"
				key="console"
				layout="beside"
				:shape="consoleShape"
			>
				<div class="trip-console">
					<TransitionGroup
						v-if="!isInstalling"
						name="line"
						tag="div"
						class="flex flex-col gap-1"
					>
						<p
							v-for="(line, i) in terminalLines"
							:key="`term-${i}`"
							:class="[
								'whitespace-pre-wrap',
								line.startsWith('$') && 'text-[var(--color-flame)]',
								line.startsWith('>') && 'text-[var(--color-cream)]/70',
								line === '' && 'h-3',
								i === terminalLines.length - 1 &&
									terminalLines.length > 7 &&
									'trip-console__question',
							]"
						>
							{{ line }}
						</p>
					</TransitionGroup>

					<Transition name="fade">
						<div
							v-if="showPrompt && phase === 'terminal'"
							class="trip-console__answers"
						>
							<button type="button" data-cursor="open" @click.stop="answer(true)">
								<kbd>Y</kbd> {{ $t("trip.yes") }}
							</button>
							<button type="button" @click.stop="answer(false)">
								<kbd>N</kbd> {{ $t("trip.no") }}
							</button>
						</div>
					</Transition>

					<TransitionGroup name="line" tag="div" class="flex flex-col gap-1">
						<p
							v-for="(line, i) in installLines"
							:key="`install-${i}`"
							:class="[
								'trip-console__log',
								/^(\$|\/\/)/.test(line) && 'trip-console__log--flame',
								line.includes('✓') && 'trip-console__log--done',
								line === 'installation complete.' && 'trip-console__log--done mt-2',
								line === '' && 'h-2',
							]"
						>
							<span class="trip-console__step">{{ line.replace(" ✓", "") }}</span
							><span v-if="line.includes('✓')">&nbsp;✓</span>
						</p>
					</TransitionGroup>

					<Transition name="fade">
						<div
							v-if="phase === 'ready' || phase === 'shutdown'"
							class="trip-console__answers"
						>
							<button type="button" data-cursor="open" @click.stop="reboot">
								<template v-if="isTouch">{{ $t("trip.rebootTouch") }}</template>
								<template v-else
									><kbd>{{ $t("trip.continueKey") }}</kbd>
									{{ $t("trip.reboot") }}</template
								>
							</button>
						</div>
					</Transition>

					<TransitionGroup
						name="line"
						tag="div"
						class="flex flex-col gap-1 mt-4"
					>
						<p
							v-for="(line, i) in declinedLines"
							:key="`declined-${i}`"
							:class="[
								'whitespace-pre-wrap text-[var(--color-cream)]/60',
								i === 2 && 'text-[var(--color-cream)]/90',
								line === '' && 'h-2',
							]"
						>
							{{ line }}
						</p>
					</TransitionGroup>
				</div>
			</TripStage>

			<!-- the machine starts again -->
			<TripStage
				v-else-if="phase === 'booting' || phase === 'rebooted'"
				key="reboot"
				layout="beside"
				shape="bits"
			>
				<div class="trip-console trip-boot">
					<Transition name="fade" mode="out-in">
						<div v-if="phase === 'booting'" role="log">
							<p v-for="line in bootLines" :key="line.text" class="trip-boot__line">
								<span
									v-if="line.status"
									:class="`trip-boot__status trip-boot__status--${line.status}`"
									>{{ STATUS[line.status] }}</span
								>{{ line.text }}
							</p>
							<span class="trip-boot__caret" />
						</div>

						<div v-else :class="['trip-hello', fieldReady && 'trip-hello--live']">
							<p v-if="!fieldReady" class="trip-hello__cross" aria-hidden="true">✝</p>
							<p class="trip-hello__kicker uppercase">{{ $t("trip.rebootedKicker") }}</p>
							<p class="text-[var(--color-flame)]">$ whoami</p>
							<p>{{ $t("trip.rebootedUser") }}</p>
							<p>{{ $t("trip.rebootedSoul") }}</p>
							<p class="trip-hello__welcome">{{ $t("trip.rebootedMsg") }}</p>
							<p class="trip-hello__verse">{{ $t("trip.rebootedVerse") }}</p>
							<p class="text-[var(--color-flame)]" aria-hidden="true">
								$ <span class="trip-boot__caret" />
							</p>
						</div>
					</Transition>
				</div>
			</TripStage>
		</Transition>

		<Transition name="fade">
			<div v-if="isReading" class="trip-bar">
				<div class="trip-bar__marks" aria-hidden="true">
					<span
						v-for="(_, i) in passages"
						:key="i"
						:class="['trip-bar__mark', i <= passageIndex && 'trip-bar__mark--on']"
					/>
				</div>
				<p :class="['trip-bar__hint', phase === 'waiting' && 'is-ready']">
					<template v-if="isTouch">{{ $t("trip.continueTouch") }}</template>
					<template v-else
						><span class="text-[var(--color-flame)]">{{
							$t("trip.continueKey")
						}}</span>
						{{ $t("trip.continue") }}</template
					>
				</p>
			</div>
		</Transition>

		<PowerCut ref="powerCut" />
	</div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
	transition: opacity 0.6s ease;
}
.fade-enter-from,
.fade-leave-to {
	opacity: 0;
}

/* The outgoing scene leaves before the next one lays itself out */
.scene-enter-active {
	transition: opacity 0.6s ease;
}
.scene-leave-active {
	transition: opacity 0.35s ease;
}
.scene-enter-from,
.scene-leave-to {
	opacity: 0;
}

.trip-name {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 1rem;
	padding: 4rem 1.25rem 0;
	/* A pool of dark, so the threads never cross the letters */
	background: radial-gradient(
		ellipse min(30rem, 62vw) 17rem at 50% 54%,
		rgb(14 13 10 / 0.86) 45%,
		transparent
	);
	font-family: var(--font-mono);
	text-align: center;
}

/* It warms up with every right letter */
.trip-name__letters {
	display: flex;
	align-items: center;
	gap: 1.5rem;
	margin-bottom: 1.5rem;
	font-family: var(--font-serif);
	font-size: 4.5rem;
	line-height: 1;
	letter-spacing: 0.1em;
	color: color-mix(
		in srgb,
		color-mix(in srgb, #ffb27a calc(var(--close) * 100%), var(--color-cream))
			calc(16% + var(--close) * 84%),
		transparent
	);
	text-shadow: 0 0 0.6em rgb(224 99 47 / calc(var(--close) * 0.9));
	transition:
		color 0.5s ease,
		text-shadow 0.5s ease;
}

.trip-name__therefore {
	font-family: var(--font-mono);
	font-size: 0.75rem;
}

.trip-name__hint {
	font-size: 0.75rem;
	letter-spacing: 0.24em;
	color: rgb(221 214 200 / 0.5);
}

.trip-name__riddle {
	font-family: var(--font-serif);
	font-size: clamp(1.75rem, 3vw, 2.75rem);
	font-style: italic;
	line-height: 1.2;
	color: #efe8da;
}

.trip-name__slots {
	display: flex;
	gap: clamp(1.1rem, 3vw, 2.25rem);
	margin-top: 1.75rem;
}

.trip-name__word {
	display: flex;
	gap: clamp(0.3rem, 0.8vw, 0.6rem);
}

.trip-slot {
	position: relative;
	display: grid;
	place-items: center;
	width: clamp(1.3rem, 3vw, 2.4rem);
	height: clamp(2.1rem, 4.4vw, 3.4rem);
	border-bottom: 2px solid rgb(221 214 200 / 0.38);
	font-size: clamp(1.25rem, 2.4vw, 1.9rem);
	line-height: 1;
	color: #ffd2a8;
	transition: border-color 0.3s ease;
}

.trip-slot--on {
	border-color: var(--color-flame);
	text-shadow: 0 0 0.8em rgb(224 99 47 / 0.8);
}

/* The caret waits in the first empty gap */
.trip-slot--next {
	border-color: var(--color-flame);
}

.trip-slot--next::after {
	content: "";
	width: 2px;
	height: 58%;
	background: var(--color-flame);
	animation: trip-caret 1.1s steps(1) infinite;
}

@keyframes trip-caret {
	50% {
		opacity: 0;
	}
}

.trip-name--wrong .trip-slot {
	border-color: rgb(240 128 108 / 0.6);
	color: #f0806c;
	text-shadow: none;
}

.trip-name__denied {
	/* Keeps its place, so nothing jumps when it speaks */
	height: 1.5rem;
	margin-top: 0.5rem;
	font-size: 0.9375rem;
	letter-spacing: 0.1em;
	color: #f0806c;
}

/* Brings up the phone's keyboard. 16px keeps iOS from zooming */
.trip-name__keyboard {
	position: absolute;
	top: 50%;
	width: 1px;
	height: 1px;
	font-size: 16px;
	opacity: 0;
	pointer-events: none;
}

.trip-console {
	text-align: left;
	font-family: var(--font-mono);
	font-size: clamp(0.875rem, 1.15vw, 1.0625rem);
	line-height: 1.55;
	color: var(--color-cream);
}

.trip-console__question {
	margin-top: 0.75rem;
	font-family: var(--font-serif);
	font-size: clamp(1.6rem, 2.7vw, 2.6rem);
	font-style: italic;
	line-height: 1.2;
	color: #efe8da;
}

.trip-console__log {
	display: flex;
	font-size: clamp(0.75rem, 1vw, 0.9375rem);
	color: rgb(221 214 200 / 0.7);
	white-space: pre;
}

/* On narrow screens the dots give way, never the tick */
.trip-console__step {
	overflow: hidden;
}

.trip-console__log--flame {
	color: var(--color-flame);
}

.trip-console__log--done {
	color: rgb(140 214 176 / 0.9);
}

.trip-console__answers {
	display: flex;
	gap: 1rem;
	margin-top: 2rem;
}

.trip-console__answers button {
	padding: 0.75rem 1.5rem;
	border: 1px dashed rgb(221 214 200 / 0.35);
	letter-spacing: 0.08em;
	transition:
		border-color 0.3s ease,
		background 0.3s ease;
}

.trip-console__answers button:first-child {
	border-color: var(--color-flame);
	background: rgb(224 99 47 / 0.12);
}

.trip-console__answers button:hover {
	border-color: var(--color-flame);
	background: rgb(224 99 47 / 0.24);
}

.trip-console__answers kbd {
	margin-right: 0.5rem;
	color: var(--color-flame);
}

.trip-bar {
	position: fixed;
	inset: auto 0 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.9rem;
	padding-bottom: max(2rem, env(safe-area-inset-bottom));
	font-family: var(--font-mono);
	pointer-events: none;
}

.trip-bar__marks {
	display: flex;
	gap: 0.85rem;
}

.trip-bar__mark {
	width: 0.4rem;
	height: 0.4rem;
	border: 1px solid rgb(221 214 200 / 0.4);
	transform: rotate(45deg);
	transition:
		background 0.6s ease,
		border-color 0.6s ease;
}

.trip-bar__mark--on {
	border-color: var(--color-flame);
	background: var(--color-flame);
}

.trip-bar__hint {
	font-size: 0.75rem;
	letter-spacing: 0.14em;
	color: rgb(221 214 200 / 0.75);
	opacity: 0;
	transition: opacity 0.6s ease;
}

.trip-bar__hint.is-ready {
	opacity: 1;
}

/* A pool of dark, so the rain never crosses the letters */
.trip-boot {
	position: relative;
	z-index: 1;
}

.trip-boot::before {
	content: "";
	position: absolute;
	inset: -5rem -5rem -5rem -14rem;
	z-index: -1;
	background: radial-gradient(closest-side, rgb(14 13 10 / 0.9) 60%, transparent);
}

.trip-boot__line {
	font-size: clamp(0.75rem, 1vw, 0.9375rem);
	white-space: pre-wrap;
	color: rgb(221 214 200 / 0.75);
}

.trip-boot__status {
	margin-right: 1ch;
	white-space: pre;
}

.trip-boot__status--ok {
	color: rgb(140 214 176);
}

.trip-boot__status--failed {
	color: #f0806c;
}

.trip-boot__caret {
	display: inline-block;
	width: 0.6em;
	height: 1.15em;
	vertical-align: text-bottom;
	background: var(--color-flame);
	animation: trip-caret 1.1s steps(1) infinite;
}

.trip-hello__cross {
	font-family: var(--font-serif);
	font-size: 2.5rem;
	color: rgb(221 214 200 / 0.6);
}

.trip-hello__kicker {
	margin-bottom: 1.5rem;
	font-size: 0.75rem;
	letter-spacing: 0.3em;
	color: rgb(140 214 176 / 0.9);
}

.trip-hello__welcome {
	margin-top: 1.75rem;
	font-family: var(--font-serif);
	font-size: clamp(2rem, 3.9vw, 3.75rem);
	font-style: italic;
	line-height: 1.1;
	color: #fff8ea;
}

.trip-hello__verse {
	margin: 1rem 0 1.75rem;
	font-size: 0.875rem;
	color: rgb(221 214 200 / 0.75);
}

.trip-hello--live > * {
	animation: trip-print 0.01s steps(1) backwards;
}

.trip-hello--live > :nth-child(2) {
	animation-delay: 0.5s;
}

.trip-hello--live > :nth-child(3) {
	animation-delay: 1s;
}

.trip-hello--live > :nth-child(4) {
	animation-delay: 1.25s;
}

.trip-hello--live > .trip-hello__welcome {
	animation: trip-arrive 1.4s cubic-bezier(0.16, 1, 0.3, 1) 2.2s backwards;
}

.trip-hello--live > .trip-hello__verse {
	animation: trip-arrive 1.4s cubic-bezier(0.16, 1, 0.3, 1) 2.6s backwards;
}

.trip-hello--live > :last-child {
	animation-delay: 3.4s;
}

@keyframes trip-print {
	from {
		opacity: 0;
	}
}

@keyframes trip-arrive {
	from {
		opacity: 0;
		filter: blur(10px);
		transform: translateY(14px);
	}
}

.line-enter-active {
	transition: all 0.3s ease;
}
.line-enter-from {
	opacity: 0;
	transform: translateX(-8px);
}
</style>
