import { gsap } from "~/utils/gsap";

/**
 * The ember burning in the first HTML (assets/ember.html) while the code
 * downloads. Its cover hides the page until the opening grows out of the gem.
 */
const emberCover = () => document.querySelector<HTMLElement>(".ember");

/** The cover, with the centre and the radius of its diamond at this instant. */
export function firstEmber() {
	const cover = emberCover();
	const gem = cover?.querySelector(".ember__gem")?.getBoundingClientRect();
	if (!cover || !gem) return null;
	return {
		cover,
		x: gem.left + gem.width / 2,
		y: gem.top + gem.height / 2,
		r: gem.width / 2,
	};
}

/** No opening this time: the cover just fades. */
export function putOutEmber() {
	const cover = emberCover();
	if (!cover) return;
	cover.style.pointerEvents = "none";
	gsap.to(cover, {
		opacity: 0,
		duration: 0.15,
		onComplete: () => cover.remove(),
	});
}
