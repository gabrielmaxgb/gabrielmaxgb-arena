import * as THREE from "three";
import { field, type ProjectScreen, type Station } from "~/composables/emberField";
import { crossing, warp } from "~/composables/pagePortal";
import { createMood } from "./mood";
import { createProjectScreen } from "./projectScreen";
import type { Drawing } from "./drawings";
import { isDrawing, SHAPES } from "./shapes";
import { createSwarm } from "./swarm";

/** Distance from the resting camera to the plane where the page "lives". */
const CAMERA_DISTANCE = 20;

const clamp = (v: number, min: number, max: number) =>
	Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Light per area of each scene, so big and small drawings look as bright. */
const SCENE_LIGHT: Record<Drawing, number> = {
	letters: 0.03,
	world: 0.05,
	cross: 0.035,
	voice: 0.04,
	heart: 0.055,
	tomb: 0.05,
	way: 0.018,
	door: 0.04,
	flame: 0.05,
	pulse: 0.03,
	bits: 0.03,
};

/**
 * The swarm that travels with the visitor through every page, and the project
 * screens of the home page. Everything is measured in CSS pixels and
 * converted, so 3D objects sit exactly on top of the DOM boxes they stand for.
 */
export function createLivingField(
	container: HTMLElement,
	camera: InstanceType<typeof THREE.PerspectiveCamera>,
	renderer: InstanceType<typeof THREE.WebGLRenderer>,
	scene: InstanceType<typeof THREE.Scene>,
) {
	const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
	const swarm = createSwarm(renderer, isSmall ? 96 : 144);
	const mood = createMood();
	scene.add(swarm.points);

	const screens = new Map<
		ProjectScreen,
		ReturnType<typeof createProjectScreen>
	>();

	const { uniforms } = swarm;
	const eased = { alpha: 0, presence: 0, reveal: 0, called: 0, way: 0, fill: 1 };
	const pointer = { x: 0, y: 0, active: 0 };
	const smooth = { x: 0, y: 0, active: 0 };
	const rail = { left: null as number | null, speed: 0 };
	/** Where each station was in the last frame. */
	const lastSeen = new Map<Station, { x: number; y: number; frame: number }>();
	/** The scene on stage, the one before it, and how far between them. */
	const play = {
		from: null as Station | null,
		to: null as Station | null,
		blend: 0,
		ages: [0, 0] as [number, number],
	};
	let lastRehearsal = 0;
	let route: Station[] | null = null;
	let synced: ProjectScreen[] | null = null;
	let frame = 0;
	/** Scene units the page moved in this frame. */
	let scrolled = 0;
	let spin = 0;
	let raised = false;
	let lastInput = performance.now();
	let lastCast = field.cast.at;
	let phase = crossing.phase;
	let phaseAge = 0;

	const onInput = () => {
		lastInput = performance.now();
	};
	const onPointer = (event: PointerEvent) => {
		onInput();
		if (event.pointerType === "touch") return;
		pointer.x = event.clientX;
		pointer.y = event.clientY;
		pointer.active = 1;
	};
	const onPointerLeave = () => {
		pointer.active = 0;
	};
	const passive = { passive: true };
	window.addEventListener("pointermove", onPointer, passive);
	window.addEventListener("pointerdown", onPointer, passive);
	window.addEventListener("scroll", onInput, passive);
	window.addEventListener("keydown", onInput, passive);
	document.documentElement.addEventListener("pointerleave", onPointerLeave);

	function syncScreens() {
		synced = field.screens;
		for (const [item, screen] of screens) {
			if (field.screens.includes(item)) continue;
			scene.remove(screen.mesh);
			screen.dispose();
			screens.delete(item);
		}
		for (const item of field.screens) {
			if (screens.has(item)) continue;
			const screen = createProjectScreen(
				item.src,
				renderer.capabilities.getMaxAnisotropy(),
			);
			screens.set(item, screen);
			scene.add(screen.mesh);
		}
	}

	/** While diving, the canvas rises over the page through the screen's box. */
	function clipToScreen(box: DOMRect | null) {
		// The page portal owns the canvas while it is open.
		if (warp.speed > 0) return;
		if (!box) {
			if (raised) {
				container.classList.remove("is-portal");
				container.style.clipPath = "";
			}
			raised = false;
			return;
		}
		raised = true;
		container.classList.add("is-portal");
		const right = container.clientWidth - box.right;
		const bottom = container.clientHeight - box.bottom;
		container.style.clipPath = `inset(${box.top}px ${right}px ${bottom}px ${box.left}px)`;
	}

	/** Pixels to scene units, on the plane where the page lives. */
	function ruler() {
		const width = container.clientWidth;
		const height = container.clientHeight;
		const viewHeight =
			2 * CAMERA_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
		const unit = viewHeight / height;
		return {
			unit,
			viewWidth: width * unit,
			viewHeight,
			toX: (px: number) => (px - width / 2) * unit,
			toY: (px: number) => (height / 2 - px) * unit,
		};
	}
	type Ruler = ReturnType<typeof ruler>;

	/** Station the swarm should be at: 1.4 is 40% of the way from 1 to 2. */
	function wayToGo() {
		if (field.called !== null) return field.called;
		return field.stations.reduce((sum, { start, end }, i) => {
			if (i === 0) return sum;
			return sum + clamp((window.scrollY - start) / Math.max(end - start, 1), 0, 1);
		}, 0);
	}

	/** One bit big enough for the cross to fill its box and the wall the screen. */
	function layBits(
		box: DOMRect | null,
		viewWidth: number,
		viewHeight: number,
		unit: number,
	) {
		const slim = 0.72;
		const fits = box ? Math.min(box.height / 25, box.width / (24 * slim)) * unit : 0;
		// Each bit is one particle, and there are only so many
		const enough = Math.sqrt((viewWidth * viewHeight) / (slim * swarm.count * 0.9));
		const height = Math.max(fits, enough);
		uniforms.uBit.value.set(height * slim, height, height / unit);
	}

	/** Tells the shader what a station is and where it is right now. */
	function point(side: "A" | "B", station: Station, { unit, ...view }: Ruler) {
		const { toX, toY, viewWidth, viewHeight } = view;
		const at = side === "A" ? uniforms.uBoxA.value : uniforms.uBoxB.value;
		const move = side === "A" ? uniforms.uMoveA.value : uniforms.uMoveB.value;
		const shape = side === "A" ? uniforms.uShapeA : uniforms.uShapeB;
		const glow = side === "A" ? uniforms.uGlowA : uniforms.uGlowB;
		shape.value = SHAPES.indexOf(station.shape);
		if (station.shape === "bits") layBits(station.box(), viewWidth, viewHeight, unit);
		if (isDrawing(station.shape)) {
			const drawn = side === "A" ? uniforms.tDrawnA : uniforms.tDrawnB;
			drawn.value = swarm.drawing(station.shape);
		}

		const box = station.box();
		if ((station.shape === "tangle" && !station.fits) || !box) {
			// Stays on screen until the next station calls. On narrow screens the
			// text below the title needs quiet
			const isTall = viewWidth < viewHeight;
			at.set(
				0,
				viewHeight * (isTall ? 0.12 : 0.04),
				2 * Math.min(viewWidth * 0.4, viewHeight * 0.62),
				2 * Math.min(viewHeight * 0.36, viewWidth * 0.55),
			);
			move.set(0, 0);
			glow.value = 1;
			return;
		}

		let x = toX(box.left + box.width / 2);
		let y = toY(box.top + box.height / 2);
		let height = box.height;
		// Pixels to cover, shared by all the particles
		let room = 2 * (box.width + box.height) * 1.8;
		let [faintest, brightest] = [0.05, 0.4];
		if (station.shape === "interface") {
			// The window waits in the middle while the projects slide through it
			x = toX(document.documentElement.clientWidth / 2);
		} else if (station.shape === "fuse") {
			// The line leaves this much out at each end (see main.css)
			const inset = box.height * field.marks.inset;
			x = toX(box.left + 0.5);
			y = toY(box.top + inset);
			height -= inset * 2;
			room = 14000;
			[faintest, brightest] = [0.7, 1.6];
			uniforms.uMarks.value.set(field.marks.at);
		} else if (station.shape === "coal") {
			// The glow adds up: a small coal has to be fainter to show the arrow
			const size = Math.max(box.width, box.height) * 1.2;
			room = size * size * 0.55;
			[faintest, brightest] = [0.07, 0.55];
		} else if (station.shape === "line") {
			room = box.width * 2.2;
		} else if (station.shape === "tangle") {
			height *= 1.3;
			[faintest, brightest] = [0.6, 0.6];
		} else if (isDrawing(station.shape)) {
			room = box.width * box.height * SCENE_LIGHT[station.shape];
			[faintest, brightest] = [0.16, 0.95];
		}
		at.set(x, y, box.width * unit, height * unit);
		glow.value = clamp(room / swarm.count, faintest, brightest);

		// A shape rides along with its box instead of chasing it
		const last = lastSeen.get(station);
		const isSteady = last?.frame === frame - 1;
		if (station.shape === "line") {
			// It may have jumped to another child: only the scroll carries it
			move.set(0, scrolled);
		} else move.set(isSteady ? x - last.x : 0, isSteady ? y - last.y : 0);
		lastSeen.set(station, { x, y, frame });
	}

	/** Where the page needs the whole swarm, whatever the scroll says. */
	function callSwarm({ viewHeight, toX, toY }: Ruler) {
		const call = uniforms.uCall.value;
		if (phase === "dive") {
			// Into the diamond first, then ahead of the visitor in the void
			if (phaseAge < 0.3) call.set(toX(crossing.x), toY(crossing.y), -1, 1.4);
			else call.set(0, viewHeight * 0.02, -12, 11);
			return true;
		}
		if (phase === "land") {
			call.set(0, 0, -90, 2);
			return true;
		}
		return false;
	}

	/** Where the scroll says the swarm should be, to the nearest station. */
	const stationHere = () => field.stations[Math.round(eased.way)];

	/** Takes the swarm from the scene it is in to the one the page asks for. */
	function direct(scene: Station, dt: number, view: Ruler) {
		if (play.to !== scene) {
			const isHalfway = play.to && play.blend < 0.5;
			if (!isHalfway) {
				play.from = play.to ?? stationHere() ?? scene;
				play.ages[0] = play.ages[1];
			}
			play.to = scene;
			play.blend = 0;
			play.ages[1] = 0;
		}
		play.blend = Math.min(play.blend + dt / 1.5, 1);
		play.ages[0] += dt;
		play.ages[1] += dt;
		point("A", play.from!, view);
		point("B", scene, view);
		uniforms.uBlend.value = THREE.MathUtils.smootherstep(play.blend, 0, 1);
		uniforms.uAge.value.set(...play.ages);
	}

	function update(dt: number, time: number, scrolledPx: number) {
		if (field.screens !== synced) syncScreens();
		frame++;
		const now = performance.now();
		const view = ruler();
		const { unit, viewWidth, viewHeight, toX, toY } = view;

		scrolled = scrolledPx * unit;
		phaseAge += dt;
		if (phase !== crossing.phase) {
			phase = crossing.phase;
			phaseAge = 0;
			lastInput = now;
			if (phase === "still") {
				// It arrives on the new page out of the void it has just crossed
				uniforms.uSpawn.value = 1;
				eased.called = 0;
			}
		}

		const { stations } = field;
		if (route !== stations) {
			route = stations;
			lastSeen.clear();
			eased.way = wayToGo();
		}
		const isCalled = callSwarm(view);
		eased.called = lerp(eased.called, isCalled ? 1 : 0, 1 - Math.exp(-dt * 7));
		eased.way = lerp(eased.way, wayToGo(), 1 - Math.exp(-dt * 6));
		// After a scene it flies back to its station instead of jumping there
		if (phase !== "still") play.to = null;
		const home = play.to && stationHere();
		const isBack = play.to === home && play.blend === 1;
		if (field.scene) {
			direct(field.scene, dt, view);
		} else if (home && !isBack) {
			direct(home, dt, view);
		} else if (stations.length) {
			play.to = null;
			const last = stations.length - 1;
			const from = clamp(Math.floor(eased.way + 0.0005), 0, last);
			point("A", stations[from]!, view);
			point("B", stations[Math.min(from + 1, last)]!, view);
			uniforms.uBlend.value = clamp(eased.way - from, 0, 1);
		}

		const isHere = phase !== "land" && (stations.length > 0 || phase === "dive");
		const target = (isHere ? 1 : 0) * (field.quiet ? 0.6 : 1);
		eased.alpha = lerp(
			eased.alpha,
			target,
			1 - Math.exp(-dt * (phase === "land" ? 9 : 4)),
		);
		eased.presence = lerp(
			eased.presence,
			stations.length && !field.quiet ? 1 : 0,
			1 - Math.exp(-dt * 4),
		);
		eased.reveal = lerp(eased.reveal, field.reveal, 1 - Math.exp(-dt * 7));
		eased.fill = lerp(eased.fill, field.fill, 1 - Math.exp(-dt * 3.5));
		if (field.upcoming.length && now - lastRehearsal > 250) {
			lastRehearsal = now;
			if (!swarm.rehearse(field.upcoming)) field.upcoming = [];
		}
		updateScreens(dt, time, eased.presence * (1 - warp.glow), unit, toX, toY);
		feel(dt, now, isCalled, view);

		uniforms.uTime.value = time;
		// A slow frame must not make the springs explode
		uniforms.uDt.value = Math.min(dt, 0.045);
		uniforms.uPixel.value = renderer.getPixelRatio();
		uniforms.uView.value.set(viewWidth, viewHeight);
		uniforms.uCalled.value = eased.called;
		uniforms.uReveal.value = eased.reveal;
		// Not eased: the sparks belong to the very tip of the line
		uniforms.uLit.value = field.lit;
		uniforms.uFill.value = eased.fill;
		uniforms.uAlpha.value = eased.alpha * (1 - field.dive.amount);

		spin += (dt * 0.07 + scrolledPx * 0.0004) * (1 - 0.7 * mood.sleep);
		uniforms.uSpin.value.set(
			Math.sin(time * 0.09) * 0.3 - (smooth.y / viewHeight) * 0.35 * smooth.active,
			spin + (smooth.x / viewHeight) * 0.3 * smooth.active,
		);

		// The camera flies through the void and the swarm flies ahead of it
		swarm.points.position.z = camera.position.z - CAMERA_DISTANCE;
		swarm.points.visible = eased.alpha > 0.004;
		if (swarm.points.visible) swarm.step();
	}

	function feel(
		dt: number,
		now: number,
		isCalled: boolean,
		{ toX, toY }: Ruler,
	) {
		const follow = 1 - Math.exp(-dt * 7);
		const x = toX(pointer.x);
		const y = toY(pointer.y);
		smooth.x = lerp(smooth.x, x, follow);
		smooth.y = lerp(smooth.y, y, follow);
		smooth.active = lerp(smooth.active, isCalled ? 0 : pointer.active, follow);
		uniforms.uMouse.value.set(smooth.x, smooth.y, smooth.active);

		mood.update(
			dt,
			pointer.active ? { x, y } : null,
			// It stays awake while there is a scene to play
			field.scene ? 0 : (now - lastInput) / 1000,
			isCalled,
		);
		if (mood.fright.strength) {
			const { x: fromX, y: fromY, strength } = mood.fright;
			uniforms.uScare.value.set(fromX, fromY, strength);
			mood.fright.strength = 0;
		}
		uniforms.uFear.value = mood.fear;
		uniforms.uSleep.value = mood.sleep;

		if (field.cast.at !== lastCast) {
			lastCast = field.cast.at;
			lastInput = now;
		}
		uniforms.uCast.value.set(
			toX(field.cast.x),
			toY(field.cast.y),
			Math.min((now - field.cast.at) / 1000, 99),
		);
	}

	function updateScreens(
		dt: number,
		time: number,
		shown: number,
		unit: number,
		toX: (px: number) => number,
		toY: (px: number) => number,
	) {
		const { dive } = field;
		const width = document.documentElement.clientWidth;
		const height = container.clientHeight;
		const visible = shown * eased.reveal > 0.004;

		const boxes = visible
			? field.screens.map((item) => item.el.getBoundingClientRect())
			: [];
		// The ember window lets go while one project makes way for the next.
		const nearest = Math.min(
			...boxes.map((box) => Math.abs(box.left + box.width / 2 - width / 2)),
		);
		uniforms.uFrame.value = boxes.length
			? 1 - clamp((nearest / width) * 7, 0, 1)
			: 1;

		const left = boxes[0]?.left ?? null;
		const moved = left !== null && rail.left !== null ? left - rail.left : 0;
		rail.left = left;
		const target = clamp(moved / width / Math.max(dt, 0.001) / 2.2, -1, 1);
		rail.speed = lerp(rail.speed, target, 1 - Math.exp(-dt * 6));

		let diving: DOMRect | null = null;
		field.screens.forEach((item, i) => {
			const screen = screens.get(item);
			if (!screen) return;
			let box = boxes[i];
			const isDiving = dive.index === i && dive.amount > 0;
			screen.mesh.visible = Boolean(
				box && screen.ready && (isDiving || (box.right > 0 && box.left < width)),
			);
			if (!box || !screen.mesh.visible) return;

			if (isDiving) {
				const ratio = box.width / box.height;
				const w = Math.max(width, height * ratio) * 1.02;
				const h = w / ratio;
				const t = dive.amount;
				box = diving = new DOMRect(
					lerp(box.left, (width - w) / 2, t),
					lerp(box.top, (height - h) / 2, t),
					lerp(box.width, w, t),
					lerp(box.height, h, t),
				);
			}

			const offset = (box.left + box.width / 2 - width / 2) / width;
			const calm = isDiving ? 1 - dive.amount : 1;
			screen.mesh.renderOrder = isDiving ? 3 : 1;
			screen.mesh.position.set(
				toX(box.left + box.width / 2),
				toY(box.top + box.height / 2),
				0,
			);
			screen.mesh.scale.set(box.width * unit, box.height * unit, 1);
			screen.uniforms.uTime.value = time;
			screen.uniforms.uBend.value = clamp(offset * 1.2, -1, 1) * calm;
			screen.uniforms.uSpeed.value = rail.speed * calm;
			screen.uniforms.uAlpha.value =
				shown * eased.reveal * lerp(1, 0.4, clamp(Math.abs(offset) * 1.6, 0, 1));
		});
		clipToScreen(diving);
	}

	return {
		update,
		/** Lighter version, for devices that cannot keep up. */
		setShare: swarm.setShare,
		/** 0..1, so the backdrop can step aside while the swarm is on. */
		get presence() {
			return eased.presence;
		},
		dispose() {
			window.removeEventListener("pointermove", onPointer);
			window.removeEventListener("pointerdown", onPointer);
			window.removeEventListener("scroll", onInput);
			window.removeEventListener("keydown", onInput);
			document.documentElement.removeEventListener("pointerleave", onPointerLeave);
			swarm.dispose();
			for (const screen of screens.values()) screen.dispose();
		},
	};
}
