import { gsap, ScrollTrigger, SplitText } from "~/utils/gsap";

/**
 * Scroll choreography for the home page. One idea per section, all tied to the
 * same material as the page portal: diamonds, embers and the serif italic.
 */
export function useHomeScenes(root: Ref<HTMLElement | null>) {
	const nuxtApp = useNuxtApp();
	let media: gsap.MatchMedia | null = null;

	onMounted(() => {
		if (!root.value) return;
		media = gsap.matchMedia(root.value);
		media.add("(prefers-reduced-motion: no-preference)", () => {
			heroSplitsApart();
			titlesAreWritten();
			portraitOpens();
			quoteLightsUp();
			timelineIgnites();
			contactAssembles();
			if (fieldReady.value && root.value) return embersFollow(root.value);
		});
		// Text wraps differently once the web fonts arrive.
		void document.fonts.ready.then(() => ScrollTrigger.refresh());
	});

	onBeforeUnmount(() => {
		// The page is still on screen while the portal closes over it, so hold the
		// clean-up until it is gone or everything would snap back in plain sight.
		const scenes = media;
		nuxtApp.hooks.hookOnce("page:transition:finish", () => scenes?.revert());
	});
}

/** The two halves of the name leave in opposite directions. */
function heroSplitsApart() {
	const [first, last] = gsap.utils.toArray<HTMLElement>(
		".hero-block .display-title__line",
	);
	if (!first || !last) return;
	gsap
		.timeline({
			defaults: { ease: "none" },
			scrollTrigger: {
				trigger: ".hero-block",
				start: "top top",
				end: "bottom top",
				scrub: 0.6,
			},
		})
		.to(first, { x: () => -window.innerWidth * 0.32 }, 0)
		.to(last, { x: () => window.innerWidth * 0.38 }, 0);
}

/** Section titles are revealed left to right, like handwriting. */
function titlesAreWritten() {
	for (const title of gsap.utils.toArray<HTMLElement>(".section-title")) {
		gsap.fromTo(
			title,
			// Negative insets keep the italic's overhang and descenders visible.
			{ clipPath: "inset(-20% 100% -30% -5%)" },
			{
				clipPath: "inset(-20% -5% -30% -5%)",
				duration: 1.1,
				ease: "power3.inOut",
				scrollTrigger: { trigger: title, start: "top 85%", once: true },
			},
		);
	}
}

/** The portrait opens as a diamond aperture. */
function portraitOpens() {
	gsap.fromTo(
		".about-section__image",
		{ clipPath: "polygon(50% 38%, 62% 50%, 50% 62%, 38% 50%)" },
		{
			clipPath: "polygon(50% -50%, 150% 50%, 50% 150%, -50% 50%)",
			ease: "none",
			scrollTrigger: {
				trigger: ".about-section__portrait",
				start: "top 90%",
				end: "top 25%",
				scrub: 0.6,
			},
		},
	);
}

/** The purpose statement lights up at reading pace; the button is its last word. */
function quoteLightsUp() {
	const quote = new SplitText(".pull-quote", { type: "words" });
	gsap.fromTo(
		[...quote.words, ...gsap.utils.toArray<HTMLElement>(".purpose-cta")],
		{ opacity: 0.14 },
		{
			opacity: 1,
			ease: "none",
			stagger: 0.5,
			scrollTrigger: {
				trigger: ".pull-quote",
				start: "top 80%",
				end: "bottom 50%",
				scrub: 0.4,
			},
		},
	);
}

/** A burning fuse runs down the career rail and lights each marker. */
function timelineIgnites() {
	gsap.fromTo(
		".editorial-timeline",
		{ "--fuse": 0 },
		{
			"--fuse": 1,
			ease: "none",
			scrollTrigger: {
				trigger: ".editorial-timeline",
				start: "top 60%",
				end: "bottom 60%",
				scrub: true,
			},
		},
	);
	for (const item of gsap.utils.toArray<HTMLElement>(".timeline-item")) {
		ScrollTrigger.create({
			trigger: item,
			start: "top 60%",
			// Not toggleClass: that would put the marker out at the page's end.
			onEnter: () => item.classList.add("is-lit"),
			onLeaveBack: () => item.classList.remove("is-lit"),
		});
	}
}

/** The closing call to action pulls itself together letter by letter. */
function contactAssembles() {
	const label = new SplitText(".contact-band__label", { type: "chars" });
	gsap.from(label.chars, {
		yPercent: (i) => (i % 2 ? 90 : -70),
		rotation: (i) => (i % 2 ? 28 : -22),
		opacity: 0,
		ease: "power2.out",
		stagger: 0.06,
		scrollTrigger: {
			trigger: ".contact-band",
			start: "top 95%",
			end: "bottom bottom",
			scrub: 0.6,
		},
	});
}

/**
 * What the swarm needs to know about the home page besides where to settle:
 * how much of the timeline has burnt and when the real projects take over.
 */
function embersFollow(root: HTMLElement) {
	const timeline = root.querySelector<HTMLElement>(".editorial-timeline");
	const projects = root.querySelector<HTMLElement>(".projects-scroll");

	if (timeline) {
		const measure = () => {
			const { top, height } = timeline.getBoundingClientRect();
			const inset = parseFloat(getComputedStyle(timeline, "::before").top) || 0;
			field.marks.inset = inset / height;
			timeline.querySelectorAll(".timeline-marker").forEach((marker, i) => {
				const box = marker.getBoundingClientRect();
				const middle = box.top + box.height / 2 - top;
				field.marks.at[i] = (middle - inset) / (height - inset * 2);
			});
		};
		ScrollTrigger.create({
			trigger: timeline,
			start: "top 60%",
			end: "bottom 60%",
			onUpdate: (self) => {
				field.lit = self.progress;
			},
			onRefresh: (self) => {
				measure();
				field.lit = self.progress;
			},
		});
	}

	if (projects) {
		const lead = (share: number) => () =>
			`top+=${Math.round(PROJECTS_LEAD * window.innerHeight * share)} top`;
		const reveal = (self: ScrollTrigger) => {
			field.reveal = self.progress;
			projects.style.setProperty("--reveal", self.progress.toFixed(3));
		};
		ScrollTrigger.create({
			trigger: projects,
			start: lead(0.72),
			end: lead(1),
			invalidateOnRefresh: true,
			onUpdate: reveal,
			onRefresh: reveal,
		});
	}

	return () => {
		field.reveal = 0;
		field.lit = 0;
	};
}
