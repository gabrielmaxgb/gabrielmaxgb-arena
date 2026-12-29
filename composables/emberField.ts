import type { Drawing } from "~/utils/three/drawings";
import { MARKERS, type Shape } from "~/utils/three/shapes";

/**
 * Shared state between the pages and the Three.js scene. The pages write here;
 * ThreeScene reads it on every frame.
 *
 * One swarm of embers travels with the visitor. Each page lists the elements
 * where it settles (see emberPath.ts) and it flows from one to the next.
 */

export interface Station {
	shape: Shape;
	/** Tangle only: keep to the element instead of filling the screen. */
	fits: boolean;
	/** The box it settles on, read on every frame. */
	box: () => DOMRect | null;
	/** Scroll positions between which the swarm arrives from the last station. */
	start: number;
	end: number;
}

export interface ProjectScreen {
	/** Box the 3D screen is glued to. */
	el: HTMLElement;
	src: string;
}

export const field = {
	stations: [] as Station[],
	/** Index of a station that wants the swarm now, wherever the scroll is. */
	called: null as number | null,
	/** A scene the page directs by itself, instead of the scroll. */
	scene: null as Station | null,
	/** Drawings that will be needed soon. */
	upcoming: [] as Drawing[],
	/** How much of the scene is alight, 0..1 (heart, pulse). */
	fill: 1,
	/** 0: particles draw the interface. 1: the real project took over. */
	reveal: 0,
	/** How much of the timeline has burnt. */
	lit: 0,
	/** Markers along the timeline, and the gap at its ends, as shares of it. */
	marks: { inset: 0, at: new Float32Array(MARKERS) },
	/** Window of the active project, which the interface is drawn on. */
	frame: null as HTMLElement | null,
	screens: [] as ProjectScreen[],
	/** Screen the camera is diving into, and how far. */
	dive: { index: -1, amount: 0 },
	/** Last spell cast by the cursor, in CSS pixels and performance.now() time. */
	cast: { x: 0, y: 0, at: -Infinity },
	/** A solemn page: the swarm stays dim. */
	quiet: false,
};

/** True while WebGL works and the visitor accepts motion. */
export const fieldReady = ref(false);

/** Extra viewports of scroll in which the particles assemble the interface. */
export const PROJECTS_LEAD = 1;
