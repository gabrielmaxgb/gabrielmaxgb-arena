import type { Drawing } from "~/utils/three/drawings";

/** Where the embers perform, relative to the text. See TripStage.vue. */
export type StageLayout = "around" | "beside" | "mirrored" | "below" | "centre";

export interface TripScene {
	layout: StageLayout;
	/** What is on stage before the first phrase of the verse. */
	opening: Drawing;
	/** Phrase of the verse that brings each new drawing. */
	cues?: Record<number, Drawing>;
}

/** One scene per passage, in the order of `trip.passages` in the locales. */
export const TRIP_SCENES: TripScene[] = [
	{ layout: "around", opening: "letters" },
	{ layout: "beside", opening: "world", cues: { 1: "cross" } },
	{ layout: "mirrored", opening: "voice", cues: { 2: "heart", 3: "tomb" } },
	{ layout: "below", opening: "way" },
	{ layout: "beside", opening: "door" },
	{ layout: "centre", opening: "flame" },
];

/** Everything the page draws, in the order it will be needed. */
export const TRIP_DRAWINGS: Drawing[] = [
	"letters",
	"world",
	"cross",
	"voice",
	"heart",
	"tomb",
	"way",
	"door",
	"flame",
	"pulse",
	"bits",
];

export interface Passage {
	kicker?: string;
	aside?: string;
	question?: string;
	/** Phrases. *Asterisks* mark the word the embers are drawing. */
	verse: string[];
	ref?: string;
}
