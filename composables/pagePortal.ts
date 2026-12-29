import { gsap, prefersReducedMotion, ScrollTrigger, SplitText } from "~/utils/gsap";

/**
 * Page transition: the cursor's ember diamond opens from the click into the
 * Three.js void, the destination's title appears inside it, then lands on the
 * real heading of the page that was waiting underneath.
 *
 * Pages opt in with two attributes:
 *   data-title-line  a heading line the portal title should land on
 *   data-enter       an element that arrives after the title
 */

/** Read by ThreeScene on every frame. */
export const warp = { speed: 0, glow: 0, dive: 0, visibility: 1 };

/**
 * Where the swarm of embers should be while the page changes:
 *   dive  through the diamond (x, y in CSS pixels), ahead of the visitor
 *   land  out through the middle of the void
 *   still settling on the new page
 */
export const crossing: {
	phase: "still" | "dive" | "land";
	x: number;
	y: number;
} = { phase: "still", x: 0, y: 0 };

type PortalTitle = { lines: string[]; variant: "home" | "single" | "trip" };

export const portalTitle = shallowRef<PortalTitle>({
	lines: [],
	variant: "single",
});

const layers: {
	flame: HTMLElement | null;
	stage: HTMLElement | null;
	voidScene: HTMLElement | null;
} = { flame: null, stage: null, voidScene: null };

const lastPointer = { x: 0, y: 0, at: -Infinity };

let timeline: gsap.core.Timeline | null = null;
let split: SplitText | null = null;
let rescue: ReturnType<typeof setTimeout> | undefined;

export function registerPortalLayer(
	name: keyof typeof layers,
	el: HTMLElement | null,
) {
	layers[name] = el;
}

export function trackPortalOrigin(event: MouseEvent) {
	// Keyboard-triggered clicks report 0,0: start from the focused element.
	const viaKeyboard = event.detail === 0;
	const rect = viaKeyboard
		? (event.target as Element | null)?.getBoundingClientRect()
		: null;
	lastPointer.x = rect ? rect.left + rect.width / 2 : event.clientX;
	lastPointer.y = rect ? rect.top + rect.height / 2 : event.clientY;
	lastPointer.at = performance.now();
}

function center() {
	return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

function origin() {
	// Back/forward has no click to start from.
	const recent = performance.now() - lastPointer.at < 1500;
	return recent ? { x: lastPointer.x, y: lastPointer.y } : center();
}

/** Diamond radius that covers the whole viewport from a given point. */
function coverRadius({ x, y }: { x: number; y: number }) {
	const dx = Math.max(x, window.innerWidth - x);
	const dy = Math.max(y, window.innerHeight - y);
	return dx + dy + 2;
}

function diamondPoints(x: number, y: number, r: number) {
	return `${x}px ${y - r}px, ${x + r}px ${y}px, ${x}px ${y + r}px, ${x - r}px ${y}px`;
}

function diamond(x: number, y: number, r: number) {
	return `polygon(${diamondPoints(x, y, r)})`;
}

/** Everything except the diamond. */
function diamondHole(x: number, y: number, r: number) {
	return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${diamondPoints(x, y, r)}, ${x}px ${y - r}px)`;
}

function setClip(el: HTMLElement | null, value: string) {
	if (el) el.style.clipPath = value;
}

/** The diamond grows until it covers the screen, with the void inside it. */
function diamondOpens(
	from: { x: number; y: number; r: number },
	drawFlame: (r: number) => void,
) {
	const { stage, voidScene } = layers;
	const growth = {
		r: coverRadius(from),
		duration: 0.6,
		ease: "power2.inOut",
	};
	const outer = { r: from.r };
	const inner = { r: 0 };
	return gsap
		.timeline()
		.to(outer, { ...growth, onUpdate: () => drawFlame(outer.r) }, 0)
		.to(
			inner,
			{
				...growth,
				onUpdate: () => {
					const shape = diamond(from.x, from.y, inner.r);
					setClip(voidScene, shape);
					setClip(stage, shape);
				},
			},
			0.06,
		);
}

function raise() {
	const { flame, stage, voidScene } = layers;
	if (flame) flame.style.visibility = "visible";
	if (stage) stage.style.visibility = "visible";
	voidScene?.classList.add("is-portal");
}

function lower() {
	const { flame, stage, voidScene } = layers;
	if (flame) flame.style.visibility = "hidden";
	if (stage) stage.style.visibility = "hidden";
	voidScene?.classList.remove("is-portal");
	setClip(voidScene, "");
	setClip(stage, "");
	setClip(flame, "");
}

function titleFor(routeName: unknown): PortalTitle {
	const { $i18n } = useNuxtApp();
	const t = $i18n.t as (key: string) => string;
	if (routeName === "index") {
		const [first = "", ...rest] = t("index.heroRealName").split(" ");
		return { lines: [first, rest.join(" ")], variant: "home" };
	}
	if (routeName === "blog") {
		return { lines: [t("blog.pageTitle")], variant: "single" };
	}
	if (routeName === "trip") return { lines: ["Α", "Ω"], variant: "trip" };
	return { lines: ["404"], variant: "single" };
}

function stageLines() {
	return Array.from(
		layers.stage?.querySelectorAll<HTMLElement>("[data-portal-line]") ?? [],
	);
}

async function prepareTitle(routeName: unknown) {
	split?.revert();
	split = null;
	portalTitle.value = titleFor(routeName);
	await nextTick();
	const lines = stageLines();
	gsap.set(lines, { clearProps: "all" });
	split = new SplitText(lines, { type: "chars", aria: "none" });
	gsap.set(split.chars, { yPercent: 70, rotation: 14, autoAlpha: 0 });
	return split.chars;
}

function charsIn(chars: Element[]) {
	return gsap.to(chars, {
		yPercent: 0,
		rotation: 0,
		autoAlpha: 1,
		duration: 0.5,
		ease: "back.out(1.6)",
		stagger: { amount: 0.16 },
	});
}

const nextFrame = () =>
	new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

const atMost = (ms: number, wait: Promise<unknown>) =>
	Promise.race([wait, new Promise((resolve) => setTimeout(resolve, ms))]);

let announceScene = () => {};
const sceneIsUp = new Promise<void>((resolve) => {
	announceScene = resolve;
});

/** Call it when the 3D scene is drawing, or never will. */
export const portalSceneIsUp = () => announceScene();

/** Waits for the title to finish flying, if it is. */
export async function portalAtRest() {
	while (timeline) await nextFrame();
}

/** Old page out: open the portal on top of it. */
export async function portalLeave(
	el: Element,
	done: () => void,
	routeName: unknown,
) {
	if (prefersReducedMotion() || !layers.flame || !layers.voidScene) {
		gsap.to(el, { autoAlpha: 0, duration: 0.15, onComplete: done });
		return;
	}

	// A new navigation interrupted a reveal: settle that one first.
	timeline?.progress(1);

	const { flame, stage, voidScene } = layers;
	const from = origin();
	Object.assign(crossing, { phase: "dive", ...from });

	setClip(flame, diamond(from.x, from.y, 0));
	setClip(voidScene, diamond(from.x, from.y, 0));
	setClip(stage, diamond(from.x, from.y, 0));
	raise();
	const chars = await prepareTitle(routeName);

	const box = el.getBoundingClientRect();
	clearTimeout(rescue);

	timeline = gsap
		.timeline({
			onComplete: () => {
				setClip(stage, "");
				done();
				// If the next page never mounts, do not trap the visitor in the void.
				rescue = setTimeout(() => portalEnter(document.body), 4000);
			},
		})
		.to(
			el,
			{
				scale: 0.93,
				opacity: 0.35,
				transformOrigin: `${from.x - box.left}px ${from.y - box.top}px`,
				duration: 0.6,
				ease: "power2.in",
			},
			0,
		)
		.add(
			diamondOpens({ ...from, r: 0 }, (r) =>
				setClip(flame, diamond(from.x, from.y, r)),
			),
			0,
		)
		.to(warp, { speed: 1, glow: 1, duration: 0.5, ease: "power2.in" }, 0)
		.to(warp, { dive: 1, duration: 0.8, ease: "power2.inOut" }, 0.1)
		.add(charsIn(chars), 0.28);
}

type Landing = { line: HTMLElement; target: HTMLElement };

function findLandings(root: ParentNode): Landing[] {
	const lines = stageLines();
	const targets = Array.from(
		root.querySelectorAll<HTMLElement>("[data-title-line]"),
	);
	if (!lines.length || targets.length !== lines.length) return [];

	const onScreen = targets.every((target) => {
		const { top, bottom } = target.getBoundingClientRect();
		return bottom > 0 && top < window.innerHeight;
	});
	if (!onScreen) return [];
	return lines.map((line, i) => ({ line, target: targets[i]! }));
}

/** New page in: land the title and open the void from the middle. */
export async function portalEnter(root: ParentNode, done: () => void = () => {}) {
	clearTimeout(rescue);

	if (prefersReducedMotion() || !layers.flame || !layers.voidScene) {
		lower();
		if (root instanceof Element) {
			gsap.from(root, {
				opacity: 0,
				duration: 0.15,
				clearProps: "opacity",
				onComplete: done,
			});
		} else done();
		return;
	}

	const entering = Array.from(root.querySelectorAll<HTMLElement>("[data-enter]"));
	gsap.set(entering, { autoAlpha: 0, y: 36 });

	// The router restores the scroll position a frame after the swap.
	await nextFrame();
	await nextFrame();
	ScrollTrigger.refresh();

	split?.revert();
	split = null;

	const { flame, voidScene } = layers;
	const middle = center();
	const radius = coverRadius(middle);
	const hole = { r: 0 };
	const rim = { r: 0 };
	const landings = findLandings(root);

	const flights = landings.map(({ line, target }) => {
		const a = line.getBoundingClientRect();
		const b = target.getBoundingClientRect();
		const scale =
			parseFloat(getComputedStyle(target).fontSize) /
			parseFloat(getComputedStyle(line).fontSize);
		return {
			line,
			target,
			to: {
				x: b.left - a.left,
				y: b.top - a.top + (b.height - a.height * scale) / 2,
				scale,
				opacity: Number(target.dataset.titleOpacity ?? 1),
			},
		};
	});
	const targets = landings.map(({ target }) => target);
	gsap.set(targets, { visibility: "hidden" });

	crossing.phase = "land";

	const tl = gsap.timeline({
		onComplete: () => {
			lower();
			gsap.set(targets, { clearProps: "visibility" });
			gsap.set(entering, { clearProps: "opacity,visibility,transform" });
			// The cube returns to the backdrop quietly instead of popping in.
			gsap.fromTo(
				warp,
				{ visibility: 0 },
				{ visibility: 1, duration: 1.2, ease: "power1.out" },
			);
			Object.assign(warp, { speed: 0, glow: 0, dive: 0 });
			crossing.phase = "still";
			if (timeline === tl) timeline = null;
			done();
		},
	});
	timeline = tl;

	for (const { line, to } of flights) {
		tl.to(
			line,
			{ ...to, transformOrigin: "0 0", duration: 0.85, ease: "expo.inOut" },
			0,
		);
	}
	if (!flights.length) {
		tl.to(
			stageLines(),
			{ yPercent: -60, autoAlpha: 0, duration: 0.4, ease: "power3.in" },
			0,
		);
	}

	tl.to(
		hole,
		{
			r: radius,
			duration: 0.8,
			ease: "power3.inOut",
			onUpdate: () =>
				setClip(voidScene, diamondHole(middle.x, middle.y, hole.r)),
		},
		0.08,
	)
		.to(
			rim,
			{
				r: radius,
				duration: 0.8,
				ease: "power3.inOut",
				onUpdate: () => setClip(flame, diamondHole(middle.x, middle.y, rim.r)),
			},
			0.16,
		)
		.to(warp, { speed: 0, glow: 0, duration: 0.8, ease: "power2.out" }, 0.1)
		.to(
			entering,
			{
				autoAlpha: 1,
				y: 0,
				duration: 0.7,
				ease: "expo.out",
				stagger: 0.07,
			},
			0.5,
		)
		// Hand over to the real heading as soon as the title has landed.
		.call(
			() => {
				gsap.set(targets, { clearProps: "visibility" });
				if (layers.stage) layers.stage.style.visibility = "hidden";
				if (layers.flame) layers.flame.style.visibility = "hidden";
			},
			[],
			0.97,
		);
}

/** First load: the ember of the first HTML opens into the void. */
export async function portalOpen(routeName: unknown) {
	const { stage, voidScene } = layers;
	if (prefersReducedMotion() || !voidScene) {
		lower();
		putOutEmber();
		return;
	}
	raise();
	Object.assign(warp, { speed: 1, glow: 1, dive: 0 });
	Object.assign(crossing, { phase: "dive", ...center() });

	// The landing measures glyphs, so wait for Syne, but never for long. The 3D
	// gets a moment too: when it is late, the embers come in after the opening.
	await Promise.all([
		atMost(1200, document.fonts.load('800 1em "Syne"').catch(() => undefined)),
		atMost(400, sceneIsUp),
	]);

	const chars = await prepareTitle(routeName);
	const ember = firstEmber();
	timeline = gsap
		.timeline({
			onComplete: () => {
				ember?.cover.remove();
				setClip(stage, "");
				void portalEnter(document.body);
			},
		})
		.add(charsIn(chars), 0)
		.to(warp, { dive: 1, duration: 0.8, ease: "power2.inOut" }, 0);

	if (ember) {
		setClip(voidScene, diamond(ember.x, ember.y, 0));
		setClip(stage, diamond(ember.x, ember.y, 0));
		// The cover is above everything, so it opens as a hole: the flame behind
		// it has the colour of the gem, and nobody sees one replace the other.
		timeline.add(
			diamondOpens(ember, (r) =>
				setClip(ember.cover, diamondHole(ember.x, ember.y, r)),
			),
			0,
		);
	}
}
