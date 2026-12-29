import type { Ref } from "vue";
import { ScrollTrigger } from "~/utils/gsap";
import { type Shape, SHAPES } from "~/utils/three/shapes";
import type { Station } from "./emberField";

/**
 * The way the swarm takes through a page. Mark the elements where it should
 * settle, in reading order, and it flows from one to the next with the scroll:
 *
 *   data-ember="tangle"     threads behind the whole screen
 *   data-ember="outline"    a burning frame around the element
 *   data-ember="line"       a burning rule under the active child
 *   data-ember="fuse"       fire along the timeline
 *   data-ember="coal"       a glowing coal behind the element
 *   data-ember="interface"  the window of the active project
 *
 * data-ember-fit keeps the tangle around its element, for pages with text
 * right below the title.
 *
 * data-ember-arrive="0.95 0.5" sets where the top of the element is, in
 * viewports, when the swarm starts to arrive and when it has settled.
 */
export function useEmberPath(root: Ref<HTMLElement | null>) {
	let stations: Station[] = [];
	let elements: HTMLElement[] = [];
	let observer: ResizeObserver | null = null;
	const cleanUp: (() => void)[] = [];

	function measure() {
		const view = window.innerHeight;
		const bottom = document.documentElement.scrollHeight - view;
		let settled = view * 0.05;
		stations.forEach((station, i) => {
			// The first one is where it already is when the page opens
			if (i === 0) return;
			const el = elements[i]!;
			const top = el.getBoundingClientRect().top + window.scrollY;
			const [from = 0.95, to = 0.5] = (el.dataset.emberArrive ?? "")
				.split(" ")
				.filter(Boolean)
				.map(Number);
			station.start = Math.max(top - view * from, settled);
			station.end = Math.max(top - view * to, station.start + view * 0.3);
			// The end of the page may come before the element gets that high
			if (station.end > bottom) {
				station.end = Math.max(bottom, 1);
				station.start = Math.min(station.start, station.end - view * 0.3);
			}
			station.start = Math.max(station.start, 0);
			settled = station.end;
		});
	}

	/** The child being pointed at, or the one the visitor is reading. */
	function activeChild(list: HTMLElement, index: number) {
		let pointed: HTMLElement | null = null;
		const onOver = (event: PointerEvent) => {
			if (event.pointerType === "touch") return;
			const target = event.target as Node;
			pointed =
				(Array.from(list.children) as HTMLElement[]).find((child) =>
					child.contains(target),
				) ?? pointed;
			field.called = index;
		};
		const onLeave = () => {
			pointed = null;
			field.called = null;
		};
		list.addEventListener("pointerover", onOver);
		list.addEventListener("pointerleave", onLeave);
		cleanUp.push(() => {
			list.removeEventListener("pointerover", onOver);
			list.removeEventListener("pointerleave", onLeave);
		});
		return () => {
			if (pointed) return pointed.getBoundingClientRect();
			const reading = window.innerHeight * 0.5;
			const boxes = Array.from(list.children, (child) =>
				child.getBoundingClientRect(),
			);
			const distance = (box: DOMRect) =>
				Math.abs(box.top + box.height / 2 - reading);
			return boxes.reduce<DOMRect | null>(
				(best, box) => (best && distance(best) <= distance(box) ? best : box),
				null,
			);
		};
	}

	onMounted(() => {
		if (!fieldReady.value || !root.value) return;
		elements = [
			...(root.value.matches("[data-ember]") ? [root.value] : []),
			...root.value.querySelectorAll<HTMLElement>("[data-ember]"),
		].filter((el) => SHAPES.includes(el.dataset.ember as Shape));
		stations = elements.map((el, i) => {
			const shape = el.dataset.ember as Shape;
			const own = () => el.getBoundingClientRect();
			let box: Station["box"] = own;
			if (shape === "line") box = activeChild(el, i);
			if (shape === "interface") {
				box = () => field.frame?.getBoundingClientRect() ?? own();
			}
			return { shape, box, fits: "emberFit" in el.dataset, start: 0, end: 0 };
		});
		field.stations = stations;
		field.called = null;

		measure();
		observer = new ResizeObserver(measure);
		observer.observe(document.body);
		ScrollTrigger.addEventListener("refresh", measure);
	});

	onBeforeUnmount(() => {
		observer?.disconnect();
		ScrollTrigger.removeEventListener("refresh", measure);
		cleanUp.forEach((undo) => undo());
		if (field.stations === stations) field.stations = [];
		field.called = null;
	});
}
