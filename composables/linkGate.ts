export type GateId = "github" | "linkedin" | "instagram";

export interface Gate {
	id: GateId;
	icon: string;
	href: string;
	/** What was clicked: the spark leaves from there and comes back to it. */
	from: HTMLElement;
}

/** The profile someone is about to visit, or null. LinkGate.vue shows it. */
export const linkGate = shallowRef<Gate | null>(null);

/** Asks before leaving. New-tab clicks and the like go straight through. */
export function askToLeave(event: MouseEvent, gate: Omit<Gate, "from">) {
	if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
		return;
	}
	event.preventDefault();
	linkGate.value = { ...gate, from: event.currentTarget as HTMLElement };
}
