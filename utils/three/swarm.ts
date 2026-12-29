import * as THREE from "three";
import { type Drawing, draw } from "./drawings";
import {
	ember,
	fuse,
	interfaceShape,
	MARKERS,
	type Shape,
	SHAPES,
	tangle,
} from "./shapes";

const id = (shape: Shape) => SHAPES.indexOf(shape);

/**
 * Every particle has a position and a velocity that live in two textures and
 * are updated on the GPU, in a single pass. At any moment the swarm is on its
 * way from station A to station B: `uBlend` says how far, and each particle
 * leaves at its own time, so it pours from one to the other.
 */
const common = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D tUi;
uniform sampler2D tFuse;
uniform sampler2D tRandom;

uniform float uTime;
uniform float uSleep;
uniform float uFear;
uniform int uShapeA;
uniform int uShapeB;
uniform float uBlend;
uniform float uCalled;
uniform float uLit;
uniform float uMarks[${MARKERS}];
/** The drawings of both stations, and for how long each has been on. */
uniform sampler2D tDrawnA;
uniform sampler2D tDrawnB;
uniform vec2 uAge;
/** How much of a scene is alight: the heart, the line. */
uniform float uFill;
uniform vec2 uView;
/** Width and height of one bit, and its height in CSS pixels. */
uniform vec3 uBit;
/** x, y, width and height of each station. */
uniform vec4 uBoxA;
uniform vec4 uBoxB;

const int FIRST_SCENE = ${id("letters")};

// 1 for the particles that have left A for B
float arrived(vec4 rand) {
	return smoothstep(0.0, 1.0, clamp(uBlend * 1.8 - rand.x * 0.8, 0.0, 1.0));
}

// A second set of random numbers, unrelated to the first
vec4 shuffle(vec4 rand) {
	return fract(rand * vec4(91.7, 57.3, 23.9, 71.1) + rand.wzyx * 13.7);
}

// A few always float loose over the screen, on every page, but every bit counts
bool isDust(vec4 rand) {
	return rand.w < 0.07 && uShapeB != ${id("bits")};
}

/*
 * The wall of bits. The cross is 24 by 25: each arm and the post are a byte
 * wide, so every row is a letter and it reads JESUS in ASCII, five times over.
 */
const int WORD[5] = int[5](74, 69, 83, 85, 83);

struct Bit {
	/** Column and row, from the middle of the cross. */
	ivec2 at;
	/** 1 if it is part of the cross. */
	float isCross;
	/** 0 or 1. Particles beyond the wall have -1. */
	int value;
};

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}

// How much of the cross has been decoded where this bit is: from the top down
float decoded(Bit bit) {
	float row = (12.0 - float(bit.at.y)) / 25.0;
	return smoothstep(0.0, 0.04, uFill * 1.2 - row - 0.14 * hash(vec2(bit.at) + 5.0));
}

Bit bitOf(ivec2 cell, vec4 box) {
	int side = textureSize(tRandom, 0).x;
	int n = cell.y * side + cell.x;
	// The wall covers the screen, but it is laid from the cross outwards
	ivec2 before = ivec2(ceil((uView * 0.5 + box.xy) / uBit.xy));
	ivec2 after = ivec2(ceil((uView * 0.5 - box.xy) / uBit.xy)) + 1;
	ivec2 all = max(before + after, 1);
	Bit bit;
	bit.at = ivec2(n % all.x, n / all.x) - before;
	bit.isCross = 0.0;
	bit.value = -1;
	if (n >= all.x * all.y) return bit;

	bool isPost = bit.at.x >= -4 && bit.at.x < 4;
	bool isArm = bit.at.x >= -12 && bit.at.x < 12 && bit.at.y <= 7 && bit.at.y > 2;
	bit.isCross = float(abs(bit.at.y) <= 12 && (isPost || isArm));
	vec2 place = vec2(bit.at);
	bit.value = int(step(0.5, hash(place + floor(uTime * (1.0 + 5.0 * hash(place)) + hash(place.yx) * 9.0))));
	if (bit.isCross > 0.5 && decoded(bit) > 0.5) {
		int letter = WORD[(12 - bit.at.y) % 5];
		bit.value = (letter >> (7 - (bit.at.x + 12) % 8)) & 1;
	}
	return bit;
}

// Sparks that fly off and are born again
float sparkAge(vec4 rand) {
	return fract(uTime * (0.4 + rand.z * 0.5) + rand.w * 7.0);
}

// Fuse: 0 if this particle still waits at the burning tip, 1 once its own
// piece of the line, or its marker, has burnt.
float burnt(float code) {
	if (code >= 0.0) return 1.0;
	float at = uMarks[int(-code - 0.5)];
	return smoothstep(at - 0.002, at + 0.012, uLit);
}

// —— Scenes of /trip ——

// lub-dub
float beat(float t) {
	float x = fract(t / 1.15);
	float lub = (x - 0.08) * 13.0;
	float dub = (x - 0.31) * 13.0;
	return exp(-lub * lub) + 0.6 * exp(-dub * dub);
}

// Seconds since knock i of three; negative before it. The first one comes early
float knockAge(float age, float i) {
	return mod(age + 2.2, 3.6) - i * 0.42;
}

float knock(float age) {
	float sum = 0.0;
	for (float i = 0.0; i < 3.0; i++) {
		float since = knockAge(age, i);
		sum += step(0.0, since) * exp(-since * 10.0);
	}
	return min(sum, 1.0);
}

// The stone takes its time
float rolled(float age) {
	return smoothstep(0.9, 3.6, age);
}

// How far along its way this particle is, over and over
float cycle(float t, float rate, vec4 rand) {
	return fract(t * rate * (0.7 + rand.z * 0.6) + rand.x * 7.0 + rand.w * 3.0);
}

// One heartbeat on a monitor
float trace(float x) {
	float p = (x - 0.30) * 26.0;
	float q = (x - 0.42) * 60.0;
	float r = (x - 0.46) * 52.0;
	float s = (x - 0.505) * 56.0;
	float t = (x - 0.70) * 17.0;
	return 0.14 * exp(-p * p) - 0.16 * exp(-q * q) + exp(-r * r)
		- 0.34 * exp(-s * s) + 0.22 * exp(-t * t);
}
`;

const simulation = /* glsl */ `
${common}
layout(location = 0) out vec4 outPosition;
layout(location = 1) out vec4 outVelocity;

uniform sampler2D tPosition;
uniform sampler2D tVelocity;
uniform sampler2D tTangle;
uniform sampler2D tEmber;

uniform float uDt;
uniform vec2 uSpin;
/** How far each station just moved. */
uniform vec2 uMoveA;
uniform vec2 uMoveB;
/** x, y, z and radius of the vortex it becomes to travel between pages. */
uniform vec4 uCall;
uniform vec3 uMouse;
uniform vec3 uCast;
uniform vec3 uScare;
uniform float uSpawn;

const float TAU = 6.28318;

struct Spot {
	vec3 goal;
	float grip;
	float drift;
	/** 1 when it has just started over: it jumps there instead of flying. */
	float reborn;
};

mat2 turn(float a) {
	float s = sin(a), c = cos(a);
	return mat2(c, -s, s, c);
}

// Swirls without sinks, so particles drift but never pile up.
vec3 flow(vec3 p, float t) {
	return vec3(
		sin(p.z + t) + cos(p.y * 1.3 - t * 0.7),
		sin(p.x * 1.2 - t * 0.8) + cos(p.z + t * 0.6),
		sin(p.y + t * 0.5) + cos(p.x * 1.1 + t)
	);
}

// The scenes of /trip. d is the drawing, in heights of the box (drawings.ts)
Spot perform(int shape, vec4 box, ivec2 cell, vec4 d, vec4 rand, float age) {
	vec4 mix_ = shuffle(rand);
	vec2 size = box.zw;
	float unit = min(size.x, size.y);
	vec3 middle = vec3(box.xy, 0.0);
	vec3 alive = 0.012 * sin(uTime * (0.8 + rand.xyz) + rand.yzw * 40.0);
	float tick = uDt * 1.5;

	if (shape == ${id("letters")}) {
		float letter = min(size.y, size.x * 0.3);
		float apart = size.x * 0.5 - letter * 0.5;
		if (d.w != 0.0) {
			vec3 p = vec3(d.xy * letter + vec2(d.w * apart, 0.0), d.z * letter * 0.3);
			return Spot(middle + p + alive * 2.0, 34.0, 0.25, 0.0);
		}
		// From the beginning to the end, and around again
		float angle = 3.14159 - 6.28318 * fract(mix_.x + uTime * 0.05 * (0.8 + 0.4 * rand.z));
		vec2 orbit = vec2(cos(angle) * apart, sin(angle) * size.y * 0.66);
		orbit += (mix_.zw - 0.5) * (mix_.y * 1.3) * letter * 0.16;
		return Spot(middle + vec3(orbit, (mix_.y - 0.5) * 1.5), 26.0, 0.5, 0.0);
	}

	if (shape == ${id("world")}) {
		vec3 p = d.xyz * unit * 0.47 * (1.0 + 0.035 * beat(uTime) + 0.004 * d.w);
		// It opens over the Atlantic, with home about to come round
		p.xz = turn(-0.55 - age * 0.15) * p.xz;
		p.xy = turn(0.3) * p.xy;
		// Shallow, so that perspective does not swell it
		p.z *= 0.3;
		return Spot(middle + p, 44.0, 0.12, 0.0);
	}

	if (shape == ${id("cross")}) {
		if (d.w > 0.5) {
			float way = cycle(uTime, 0.16, rand);
			float far = unit * (0.1 + 0.62 * way);
			vec3 p = vec3(cos(d.x) * far, sin(d.x) * far + 0.17 * unit, d.z * unit);
			return Spot(middle + p, 26.0, 0.2, step(way, tick * 0.16));
		}
		vec3 p = d.xyz * unit;
		p.xz = turn(0.42 * sin(uTime * 0.45)) * p.xz;
		return Spot(middle + p + alive, 42.0, 0.12, 0.0);
	}

	if (shape == ${id("voice")}) {
		// Bars of a recording: each word starts in the middle and travels out
		float from = abs(d.x) * 22.0;
		float words = 0.25 + 0.75 * abs(sin(uTime * 2.3 - from * 0.11) * sin(uTime * 0.9 + 1.0 - from * 0.05));
		float grain = 0.45 + 0.35 * sin(from * 1.9 - uTime * 6.0) + 0.2 * sin(from * 4.7 + uTime * 3.0);
		float fade = cos(d.x * 1.5);
		float tall = 0.012 + 0.4 * fade * fade * words * abs(grain);
		return Spot(middle + vec3(d.x * 0.5 * size.x + d.z * unit, d.y * tall * unit, 0.0), 70.0, 0.03, 0.0);
	}

	if (shape == ${id("heart")}) {
		float pumped = beat(uTime) * smoothstep(0.55, 1.0, uFill);
		vec3 p = d.xyz * unit * (1.0 + 0.085 * pumped);
		p.xz = turn(0.55 * sin(uTime * 0.5)) * p.xz;
		p.z *= 0.4;
		// Embers leave the part that burns
		float loose = step(0.94, mix_.w) * step(d.y + 0.5, uFill);
		p.y += loose * sparkAge(rand) * unit * 0.25;
		return Spot(middle + p + alive, 42.0, 0.15, 0.0);
	}

	if (shape == ${id("tomb")}) {
		float open = rolled(age);
		vec2 mouth = vec2(-0.2, -0.02);
		vec2 p = d.xy;
		if (d.w > 2.5) {
			float way = cycle(uTime, 0.3, rand);
			// Long and short beams take turns
			float long_ = 0.72 + 0.28 * sin(d.x * 14.0 + uTime * 0.7);
			float far = 0.2 + (0.05 + 0.66 * open * long_) * way;
			p = vec2(cos(d.x), sin(d.x)) * far + mouth;
			return Spot(middle + vec3(p, d.z + 0.02) * unit, 60.0, 0.0, step(way, tick * 0.3));
		}
		if (d.w > 0.5 && d.w < 1.5) {
			float path = 0.53 * open;
			p = turn(path / 0.235) * p + vec2(path, 0.0);
			// It grinds as it goes
			p.y += 0.004 * sin(age * 30.0) * open * (1.0 - open) * 4.0;
		}
		return Spot(middle + vec3(p + mouth, d.z) * unit + alive, 48.0, 0.08, 0.0);
	}

	if (shape == ${id("way")}) {
		float horizon = size.y * 0.5;
		if (d.w > 0.5) {
			float glow = 0.42 * size.y * d.y * (1.0 + 0.06 * sin(uTime * 1.1 + d.x * 5.0));
			vec2 p = vec2(cos(d.x), sin(d.x)) * glow;
			p.y = p.y * 0.8 + horizon;
			return Spot(middle + vec3(p, 0.0) + alive * 2.0, 24.0, 0.2, 0.0);
		}
		// The ground comes towards whoever is walking
		float s = 1.0 - fract(d.y + uTime * 0.05);
		float close = 1.0 / (1.0 + 13.0 * s * s + 2.0 * s);
		float bend = 0.16 * sin(s * 6.0 + 0.6) * (1.0 - close) * (0.15 + close) * 1.7;
		vec2 p = vec2((d.x * close * 0.5 + bend * smoothstep(1.0, 0.75, s)) * size.x, 0.0);
		p.y = horizon - size.y * 1.08 * (close - 0.0625) / 0.9375;
		return Spot(middle + vec3(p, 0.0) + alive, 40.0, 0.1, step(1.0 - uDt * 0.08, s));
	}

	if (shape == ${id("door")}) {
		float hit = knock(age);
		vec2 p = d.xy;
		if (d.w > 2.5) {
			// Every knock leaves the wood as a ring
			float since = max(knockAge(age, d.y), 0.0);
			float far = 0.05 + since * 0.42;
			p = vec2(cos(d.x), sin(d.x)) * (far + d.z) + vec2(0.0, 0.02);
			return Spot(middle + vec3(p * unit, 0.5), 60.0, 0.0, step(since, uDt * 1.5));
		}
		if (d.w > 1.5) {
			p = vec2(d.x * (0.24 + 0.5 * d.y), -0.455 - d.y * 0.1);
		} else {
			p += hit * 0.006 * sin(vec2(uTime * 90.0, uTime * 70.0) + d.yx * 9.0);
		}
		return Spot(middle + vec3(p, d.z) * unit + alive * 0.5, 60.0, 0.05, 0.0);
	}

	if (shape == ${id("flame")}) {
		float way = cycle(uTime, 0.62, rand);
		float wide = 0.34 * pow(way + 0.02, 0.35) * pow(1.0 - way, 1.15);
		vec2 p = vec2(d.x * wide, way - 0.5);
		p.y += 0.07 * (1.0 - way) * d.x * d.x;
		p.x += 0.09 * way * way * sin(uTime * 2.6 - way * 4.0) + 0.05 * way * sin(uTime * 5.3 + way * 9.0);
		return Spot(middle + vec3(p, d.z * wide) * size.y, 70.0, 0.1, step(way, tick * 0.62));
	}

	if (shape == ${id("bits")}) {
		Bit bit = bitOf(cell, box);
		// The ones left over wait behind the wall
		if (bit.value < 0) return Spot(vec3((d.xy - 0.5) * uView, -3.0), 12.0, 0.5, 0.0);
		vec2 p = (vec2(bit.at) + vec2(0.5, 0.0)) * uBit.xy;
		return Spot(vec3(box.xy + p, 0.0), 64.0, 0.0, 0.0);
	}

	// A monitor: flat until someone answers
	float u = d.y - 0.5;
	float height = trace(fract(d.y * 2.0)) * uFill * 0.48 + d.x * 0.007;
	height += (1.0 - uFill) * 0.012 * sin(d.y * 90.0 + uTime * 9.0) * sin(uTime * 1.7 + d.y * 7.0);
	return Spot(middle + vec3(u * size.x, (height - 0.1 * uFill) * unit, 0.0), 80.0, 0.02, 0.0);
}

// Where this particle belongs when the swarm settles on a station
Spot settle(int shape, vec4 box, ivec2 cell, vec4 rand) {
	vec4 mix_ = shuffle(rand);
	vec2 size = box.zw;

	if (shape == ${id("interface")}) {
		vec3 ui = texelFetch(tUi, cell, 0).xyz;
		return Spot(vec3(box.xy + ui.xy * size, ui.z), 60.0, 0.15, 0.0);
	}

	if (shape == ${id("outline")}) {
		// Embers run around the frame, close to it, and a few fly upwards
		float lap = 2.0 * (size.x + size.y);
		float at = fract(mix_.x + uTime * 0.012 * (0.4 + mix_.y)) * lap;
		vec2 p;
		vec2 out_;
		if (at < size.x) { p = vec2(at, size.y); out_ = vec2(0.0, 1.0); }
		else if (at < size.x + size.y) { p = vec2(size.x, size.x + size.y - at); out_ = vec2(1.0, 0.0); }
		else if (at < 2.0 * size.x + size.y) { p = vec2(2.0 * size.x + size.y - at, 0.0); out_ = vec2(0.0, -1.0); }
		else { p = vec2(0.0, at - 2.0 * size.x - size.y); out_ = vec2(-1.0, 0.0); }
		float stray = mix_.z * mix_.z * mix_.z;
		p += out_ * (0.05 + stray * 1.1);
		p += 0.12 * sin(uTime * 0.9 + p.yx * 1.7);
		p.y += step(0.9, mix_.w) * sparkAge(rand) * 1.6;
		return Spot(vec3(box.xy - size * 0.5 + p, stray), 24.0, 0.7, 0.0);
	}

	if (shape == ${id("fuse")}) {
		// box: x, top, -, length
		vec3 spot = texelFetch(tFuse, cell, 0).xyz;
		vec2 tip = vec2(box.x, box.y - uLit * size.y);
		float age = sparkAge(rand);
		// Loose fire that travels with the tip, ahead of everything else
		vec2 flying = tip + vec2((mix_.x - 0.5) * 1.7, 0.1 + mix_.y * 1.5) * age;
		vec2 crowd = tip + (mix_.xy - 0.5) * vec2(1.3, 1.6) * mix_.z;
		vec2 goal = mix(crowd, flying, step(0.6, mix_.w));
		if (spot.z >= 0.0) {
			goal = vec2(box.x, box.y - spot.z * uLit * size.y) + spot.xy;
		} else {
			float at = uMarks[int(-spot.z - 0.5)];
			vec2 marker = vec2(box.x, box.y - at * size.y) + spot.xy;
			goal = mix(goal, marker, burnt(spot.z));
		}
		goal += 0.03 * sin(uTime * 1.7 + rand.xy * 30.0);
		return Spot(vec3(goal, 0.0), 30.0, 0.3, 0.0);
	}

	if (shape == ${id("coal")}) {
		vec3 coal = texelFetch(tEmber, cell, 0).xyz;
		coal.xz = turn(uTime * 0.35) * coal.xz;
		float rise = fract(uTime * (0.08 + rand.z * 0.16) + rand.w) * step(0.82, rand.y);
		coal.y += rise * 1.5;
		coal.x += rise * 0.25 * sin(uTime * 1.4 + rand.x * 30.0);
		return Spot(vec3(box.xy, 0.0) + coal * max(size.x, size.y) * 1.2, 38.0, 0.05, 0.0);
	}

	if (shape == ${id("line")}) {
		// Low flames along the rule under the element
		float x = mix_.x - 0.5;
		float lick = pow(mix_.z, 5.0) * (0.55 + 0.45 * sin(x * 21.0 + uTime * 1.6));
		vec2 p = vec2(x * size.x, -size.y * 0.5 + lick * 1.5 + (mix_.y - 0.5) * 0.06);
		p.y += step(0.92, mix_.w) * sparkAge(rand) * 1.3;
		return Spot(vec3(box.xy + p, 0.0), 26.0, 0.35, 0.0);
	}

	// Tangle: loose threads. They breathe and shrink in their sleep
	vec3 p = texelFetch(tTangle, cell, 0).xyz;
	p.xz = turn(uSpin.y) * p.xz;
	p.yz = turn(uSpin.x) * p.yz;
	p += 0.05 * sin(uTime * 0.5 + p.yzx * 3.0);
	p *= 1.0 - uSleep * (0.25 + 0.03 * sin(uTime * 1.3));
	p *= vec3(size * 0.5, min(6.0, size.x * 0.4));
	return Spot(vec3(box.xy, 0.0) + p, 13.0, 1.1, 0.0);
}

void main() {
	ivec2 cell = ivec2(gl_FragCoord.xy);
	vec4 rand = texelFetch(tRandom, cell, 0);
	vec3 p = texelFetch(tPosition, cell, 0).xyz;
	vec3 v = texelFetch(tVelocity, cell, 0).xyz;

	if (uSpawn > 0.5) {
		// It comes out of the depth of the void
		vec3 out_ = normalize(rand.yzw - 0.5 + 0.0001);
		outPosition = vec4(out_ * vec3(5.0, 3.0, 9.0) * rand.x + vec3(0.0, 0.0, -26.0), 1.0);
		outVelocity = vec4(out_ * 6.0, 0.0);
		return;
	}

	float b = arrived(rand);
	Spot from;
	if (uShapeA < FIRST_SCENE) from = settle(uShapeA, uBoxA, cell, rand);
	else from = perform(uShapeA, uBoxA, cell, texelFetch(tDrawnA, cell, 0), rand, uAge.x);
	Spot to;
	if (uShapeB < FIRST_SCENE) to = settle(uShapeB, uBoxB, cell, rand);
	else to = perform(uShapeB, uBoxB, cell, texelFetch(tDrawnB, cell, 0), rand, uAge.y);
	float reborn = mix(from.reborn, to.reborn, step(0.5, b)) * step(0.98, abs(b * 2.0 - 1.0));
	vec3 goal = mix(from.goal, to.goal, b);
	float grip = mix(from.grip, to.grip, b);
	float drift = mix(from.drift, to.drift, b);
	vec2 carry = mix(uMoveA, uMoveB, b);

	// In flight it is a loose stream, not a shape
	float flight = sin(3.14159 * b);
	goal.xy += flight * (rand.yz - 0.5) * 3.6;
	goal.z += flight * rand.w * 4.0;
	grip *= 1.0 - 0.62 * flight;
	drift += 3.2 * flight;

	if (isDust(rand)) {
		vec4 mix_ = shuffle(rand);
		goal = vec3((mix_.xy - 0.5) * 1.24 * uView, -9.0 + 13.0 * mix_.z);
		goal.xy += 0.5 * sin(uTime * 0.12 * (0.5 + rand.zw) + rand.xy * 30.0);
		grip = 7.0;
		drift = 0.6;
		carry = vec2(0.0);
		reborn = 0.0;
	}

	// Between pages the whole swarm is one vortex, ahead of the visitor
	float angle = rand.x * TAU + uTime * (1.2 + rand.z);
	// A wide one leaves room for the title; a small one is embers on the floor
	float isWide = step(5.0, uCall.w);
	float radius = uCall.w * mix(rand.y * 1.7, 0.45 + rand.y * 0.75, isWide);
	vec3 vortex = uCall.xyz + vec3(
		cos(angle) * radius,
		sin(angle) * radius * mix(0.16, 0.62, isWide),
		(rand.z - 0.5) * uCall.w * 1.6
	);
	goal = mix(goal, vortex, uCalled);
	grip = mix(grip, 34.0, uCalled);
	drift = mix(drift, 2.0, uCalled);
	carry *= 1.0 - uCalled;

	grip *= mix(1.0, 0.3, uFear);
	drift *= 1.0 - 0.6 * uSleep;
	vec3 force = grip * (goal - p) + drift * flow(p * 0.45, uTime * 0.5);

	// It notices the pointer: the closest part, the further one leans over
	vec2 away = p.xy - uMouse.xy;
	float reach = uView.y * 0.12;
	float far = length(away) / reach;
	vec2 dir = away / max(length(away), 0.001);
	float push = exp(-far * far);
	float lean = exp(-(far - 2.0) * (far - 2.0) * 1.6);
	force.xy += (dir * 22.0 + vec2(-dir.y, dir.x) * 16.0) * push * uMouse.z;
	force.xy -= dir * lean * 5.0 * uMouse.z * (1.0 - uSleep);

	// A spell sends one ring outwards; formations are shaken but hold
	vec2 fromCast = p.xy - uCast.xy;
	float range = length(fromCast);
	float ring = range - uCast.z * uView.y * 0.85;
	float wave = exp(-ring * ring * 0.3) * exp(-uCast.z * 2.4) * step(uCast.z, 2.0);
	force.xy += fromCast / max(range, 0.001) * wave * 170.0;
	force.z += wave * 90.0;

	v += force * uDt;
	v *= exp(-1.75 * sqrt(grip) * uDt);

	// A fright is a single blow
	vec2 fled = p.xy - uScare.xy;
	vec3 burst = vec3(fled / max(length(fled), 0.001), 0.0) + (rand.yzw - 0.5) * 1.6;
	v += burst * uScare.z * exp(-dot(fled, fled) * 0.012) * 17.0 * (0.35 + rand.x);

	v *= min(1.0, 90.0 / max(length(v), 0.001));
	p += v * uDt;
	p.xy += carry;

	if (reborn > 0.5 && uCalled < 0.05) {
		p = goal;
		v = vec3(0.0);
	}

	outPosition = vec4(p, 1.0);
	outVelocity = vec4(v, wave);
}
`;

const pointsVertex = /* glsl */ `
${common}
uniform sampler2D tPosition;
uniform sampler2D tVelocity;

uniform float uPixel;
uniform float uDense;
uniform float uReveal;
uniform float uFrame;
uniform float uAlpha;
/** Opacity that suits how crowded each station is. */
uniform float uGlowA;
uniform float uGlowB;

out float vHeat;
out float vGlow;
out float vAlpha;
/** 0 a round ember, 1 a digit; and which digit. */
out float vDigit;
flat out int vBit;

// Heat, opacity and gold of the scenes of /trip
vec3 lookOfScene(int shape, float crowd, vec4 box, ivec2 cell, vec4 d, vec4 rand, vec3 at, float age) {
	vec4 mix_ = shuffle(rand);
	float shine = 0.55 + 0.9 * mix_.y * mix_.y;
	// What is behind a solid thing is barely seen
	float front = smoothstep(-0.25, 0.7, at.z);

	if (shape == ${id("letters")}) {
		if (d.w == 0.0) return vec3(1.0, 0.55 * crowd, 0.25);
		return vec3(0.6 + 0.4 * step(0.25, mix_.z), crowd * shine, 0.3 * mix_.x);
	}
	if (shape == ${id("world")}) {
		float love = beat(uTime);
		if (d.w > 1.5) return vec3(1.0, 1.5 * crowd * mix(0.05, 1.0, front), 0.9);
		float land = step(0.5, d.w);
		return vec3(mix(0.25, 1.0, land), crowd * mix(0.4, shine, land) * mix(0.09, 1.0, front) * (1.0 + 0.5 * love), 0.25 * love * land);
	}
	if (shape == ${id("cross")}) {
		float way = cycle(uTime, 0.16, rand);
		if (d.w > 0.5) return vec3(1.0, 0.75 * crowd * sin(3.14159 * way), 0.5 * (1.0 - way));
		return vec3(1.0, crowd * shine * 1.2, 0.35 + 0.4 * mix_.x);
	}
	if (shape == ${id("voice")}) {
		float tip = smoothstep(0.8, 1.0, abs(d.y));
		return vec3(1.0, crowd * mix(0.75, 1.0, tip) * (1.1 - 0.7 * abs(d.x)), 0.15 + 0.6 * tip);
	}
	if (shape == ${id("heart")}) {
		// Ash above, fire below, brightest where one becomes the other
		float edge = uFill * 1.12 - 0.05 - (d.y + 0.5);
		float lit = smoothstep(-0.02, 0.05, edge);
		float rim = exp(-edge * edge * 500.0) * step(uFill, 0.99);
		float pumped = beat(uTime) * smoothstep(0.55, 1.0, uFill);
		float alpha = mix(0.3, shine * (0.85 + 0.7 * pumped), lit) + rim;
		return vec3(lit, crowd * alpha * mix(0.25, 1.0, front), 0.3 * pumped + rim);
	}
	if (shape == ${id("tomb")}) {
		float open = rolled(age);
		if (d.w > 2.5) {
			float way = cycle(uTime, 0.3, rand);
			return vec3(1.0, crowd * (0.1 + 1.7 * open) * smoothstep(0.0, 0.15, way) * (1.0 - way), 0.35 + 0.6 * (1.0 - way) * open);
		}
		if (d.w > 1.5) return vec3(1.0, crowd * 3.0 * open, 1.0);
		if (d.w > 0.5) return vec3(0.3 + 0.5 * mix_.z, crowd * shine * 0.95, 0.0);
		return vec3(0.75, crowd * shine * (0.55 + 0.45 * open), 0.2 * open);
	}
	if (shape == ${id("way")}) {
		if (d.w > 0.5) return vec3(1.0, crowd * 1.5 * (1.0 - d.y * 0.85), 1.0 - d.y);
		float s = 1.0 - fract(d.y + uTime * 0.05);
		float seen = smoothstep(1.0, 0.8, s) * smoothstep(0.0, 0.06, s);
		return vec3(0.85, crowd * seen * (0.25 + 0.75 * d.z) * shine, 0.65 * s * s);
	}
	if (shape == ${id("door")}) {
		float hit = knock(age);
		if (d.w > 2.5) {
			float since = knockAge(age, d.y);
			return vec3(1.0, crowd * step(0.0, since) * exp(-since * 1.5) * 1.7, 0.45);
		}
		if (d.w > 1.5) return vec3(1.0, crowd * (0.35 + 0.8 * hit) * (1.0 - 0.8 * d.y), 0.5);
		if (d.w > 0.5) return vec3(1.0, crowd * (0.8 + 1.6 * hit), 0.75 + 0.25 * hit);
		return vec3(0.9, crowd * shine * 0.75, 0.2 * hit);
	}
	if (shape == ${id("flame")}) {
		float way = cycle(uTime, 0.62, rand);
		float core = exp(-d.x * d.x * 9.0);
		return vec3(1.0, crowd * smoothstep(0.0, 0.08, way) * (1.0 - way) * (0.35 + core), core * (1.0 - way * 1.1));
	}
	if (shape == ${id("bits")}) {
		Bit bit = bitOf(cell, box);
		if (bit.value < 0) return vec3(1.0, 0.0, 0.0);
		// Every column falls at its own pace
		float column = hash(vec2(float(bit.at.x), 3.0));
		float fall = fract(uTime * (0.10 + 0.16 * column) + column * 17.0 + float(bit.at.y) / (22.0 + 26.0 * column));
		float tail = pow(fall, 5.0);
		float tip = smoothstep(0.955, 0.985, fall);
		// Quieter far from the cross, where the text is
		vec2 off = vec2(bit.at) * uBit.xy / (box.zw * vec2(1.15, 0.95));
		float near_ = exp(-dot(off, off) * 1.4);
		float rain = (0.05 + 0.6 * tail + 0.35 * tip) * mix(0.3, 1.0, near_);
		float lit = bit.isCross * decoded(bit);
		// The row being decoded burns white, and then a glow runs down the word
		float edge = lit * exp(-max(uFill * 1.2 - (12.0 - float(bit.at.y)) / 25.0 - 0.1, 0.0) * 9.0) * step(uFill, 0.995);
		float sweep = pow(0.5 + 0.5 * sin(uTime * 1.5 + float(bit.at.y) * 0.32), 8.0);
		float ink = 0.62 + 0.3 * float(bit.value) + 0.25 * sweep;
		return vec3(1.0, mix(rain * (1.0 - 0.35 * bit.isCross * uFill), ink, lit), mix(0.5 * tip, 0.42 + 0.4 * sweep + edge, lit));
	}
	// The beam draws it from left to right
	float behind = fract(uTime * 0.32 - d.y);
	float ends = smoothstep(0.0, 0.08, d.y) * smoothstep(1.0, 0.92, d.y);
	return vec3(1.0, crowd * ends * (0.12 + exp(-behind * 3.2)), exp(-behind * 14.0));
}

// Heat and opacity of this particle when it is settled on a station
vec2 look(int shape, float crowd, ivec2 cell, vec4 rand) {
	vec4 mix_ = shuffle(rand);

	if (shape == ${id("interface")}) {
		// Once the real project is in place only its window stays drawn
		float isFrame = texelFetch(tFuse, cell, 0).w;
		float drawn = mix(0.8, 0.6 * isFrame * uFrame, uReveal);
		return vec2(texelFetch(tUi, cell, 0).w, drawn);
	}
	if (shape == ${id("outline")}) {
		float spark = step(0.9, mix_.w);
		float fade = mix(1.0, 1.0 - sparkAge(rand), spark);
		return vec2(0.45 + 0.55 * step(0.3, mix_.y), crowd * (1.25 - mix_.z) * fade * (1.0 + spark));
	}
	if (shape == ${id("fuse")}) {
		vec3 spot = texelFetch(tFuse, cell, 0).xyz;
		float near = 0.3 * exp(-dot(spot.xy, spot.xy) * 6.0) + 0.05;
		// The same particles share a short line at first and a long one later
		float room = clamp(uLit * 2.4, 0.06, 1.0);
		if (spot.z >= 0.0) return vec2(1.0, near * 0.55 * crowd * room);
		float isFlying = step(0.6, mix_.w);
		float waiting = mix(0.045, 0.24 * sin(3.14159 * sparkAge(rand)), isFlying);
		return vec2(1.0, mix(waiting, near, burnt(spot.z)) * crowd);
	}
	if (shape == ${id("coal")}) {
		float rise = fract(uTime * (0.08 + rand.z * 0.16) + rand.w) * step(0.82, rand.y);
		return vec2(1.0, crowd * (1.0 - rise));
	}
	if (shape == ${id("line")}) {
		float spark = step(0.92, mix_.w);
		float fade = mix(1.0, 1.0 - sparkAge(rand), spark);
		float ends = smoothstep(0.5, 0.36, abs(mix_.x - 0.5));
		return vec2(0.55 + 0.45 * step(0.25, mix_.y), crowd * ends * fade * (1.0 + 2.0 * spark));
	}
	return vec2(0.35 + 0.65 * step(0.45, rand.w), (0.26 + 0.34 * rand.y) * crowd);
}

void main() {
	// position holds the cell of the particle
	ivec2 cell = ivec2(position.xy);
	vec4 rand = texelFetch(tRandom, cell, 0);
	vec4 v = texelFetch(tVelocity, cell, 0);
	vec3 at = texelFetch(tPosition, cell, 0).xyz;
	vec4 view = modelViewMatrix * vec4(at, 1.0);
	gl_Position = projectionMatrix * view;

	float b = arrived(rand);
	vec3 seen = mix(
		uShapeA < FIRST_SCENE
			? vec3(look(uShapeA, uGlowA, cell, rand), 0.0)
			: lookOfScene(uShapeA, uGlowA, uBoxA, cell, texelFetch(tDrawnA, cell, 0), rand, at, uAge.x),
		uShapeB < FIRST_SCENE
			? vec3(look(uShapeB, uGlowB, cell, rand), 0.0)
			: lookOfScene(uShapeB, uGlowB, uBoxB, cell, texelFetch(tDrawnB, cell, 0), rand, at, uAge.y),
		b
	);
	// The stream between two stations has to be seen
	seen = mix(seen, vec3(0.75, 0.42, 0.0), 0.8 * sin(3.14159 * b));
	seen = mix(seen, vec3(0.7, 0.16 + 0.42 * rand.y, 0.0), uCalled);
	if (isDust(rand)) seen = vec3(0.25, 0.3 * (1.0 - uCalled) * step(0.4, rand.y), 0.0);

	// Moving fast fans the embers, and now and then a thought crosses them
	float fanned = clamp(length(v.xyz) * 0.035, 0.0, 1.0);
	float thought = pow(0.5 + 0.5 * sin(at.x * 0.42 + at.y * 0.27 - uTime * mix(1.3, 0.5, uSleep)), 14.0);
	float breath = 0.5 + 0.5 * sin(uTime * 1.3);

	vHeat = clamp(seen.x + fanned * 0.6 + v.w * 1.5, 0.0, 1.0);
	vGlow = clamp(seen.z + thought * 0.55 * rand.y + uFear * 0.6 * fanned + v.w, 0.0, 1.0);
	float alpha = seen.y * (1.0 + fanned * 0.4 + thought * 0.5 + v.w * 2.5);
	alpha *= mix(1.0, 0.4 + 0.3 * breath, uSleep);
	vAlpha = min(1.0, alpha) * uAlpha;

	float size = 1.1 + rand.z * rand.z * 2.1;
	float near_ = clamp(20.0 / -view.z, 0.3, 2.2);
	gl_PointSize = size * uDense * uPixel * near_;

	vDigit = 0.0;
	vBit = 0;
	if (uShapeB == ${id("bits")}) {
		// An ember that lands on the wall turns into a digit
		vBit = max(bitOf(cell, uBoxB).value, 0);
		vDigit = smoothstep(0.9, 1.0, b) * (1.0 - smoothstep(0.0, 0.3, uCalled));
		vDigit *= 1.0 - smoothstep(4.0, 12.0, length(v.xyz));
		gl_PointSize = mix(gl_PointSize, uBit.z * uPixel * near_, vDigit);
	}
}
`;

const pointsFragment = /* glsl */ `
precision highp float;
in float vHeat;
in float vGlow;
in float vAlpha;
in float vDigit;
flat in int vBit;
out vec4 outColor;

// 3 by 5 pixels each, a row per octal digit
const int DIGITS[2] = int[2](075557, 026227);

float digit(vec2 at) {
	ivec2 p = ivec2(floor(at * 8.0 - vec2(2.5, 1.5)));
	if (p.x < 0 || p.x > 2 || p.y < 0 || p.y > 4) return 0.0;
	return float((DIGITS[vBit] >> ((4 - p.y) * 3 + (2 - p.x))) & 1);
}

void main() {
	float d = length(gl_PointCoord - 0.5);
	float a = smoothstep(0.5, 0.12, d);
	if (vDigit > 0.0) a = mix(a, digit(gl_PointCoord), vDigit);
	a *= vAlpha;
	if (a < 0.004) discard;
	vec3 cream = vec3(0.867, 0.839, 0.784);
	vec3 flame = vec3(0.95, 0.40, 0.17);
	vec3 gold = vec3(1.0, 0.82, 0.52);
	outColor = vec4(mix(mix(cream, flame, vHeat), gold, vGlow), a);
}
`;

type Renderer = InstanceType<typeof THREE.WebGLRenderer>;

export function createSwarm(renderer: Renderer, side: number) {
	const count = side * side;
	const precise = renderer.extensions.has("EXT_color_buffer_float");

	/** Packs a shape, plus an optional fourth value, in a texture. */
	const texture = (
		size: number,
		read: (i: number, channel: number) => number,
	) => {
		const data = new Float32Array(count * 4);
		for (let i = 0; i < count; i++) {
			for (let c = 0; c < size; c++) data[i * 4 + c] = read(i, c);
		}
		const map = new THREE.DataTexture(
			data,
			side,
			side,
			THREE.RGBAFormat,
			THREE.FloatType,
		);
		map.needsUpdate = true;
		return map;
	};
	const ui = interfaceShape(count);
	const shapes = {
		tangle: tangle(count),
		fuse: fuse(count),
		ember: ember(count),
	};
	const xyz = (data: Float32Array) => (i: number, c: number) => data[i * 3 + c]!;
	const maps = {
		tTangle: texture(3, xyz(shapes.tangle)),
		tUi: texture(4, (i, c) => (c < 3 ? ui.position[i * 3 + c]! : ui.meta[i * 2]!)),
		// The fourth value belongs to the interface: is it part of the window?
		tFuse: texture(4, (i, c) =>
			c < 3 ? shapes.fuse[i * 3 + c]! : ui.meta[i * 2 + 1]!,
		),
		tEmber: texture(3, xyz(shapes.ember)),
		tRandom: texture(4, () => Math.random()),
	};

	const target = () =>
		new THREE.WebGLRenderTarget(side, side, {
			count: 2,
			type: precise ? THREE.FloatType : THREE.HalfFloatType,
			format: THREE.RGBAFormat,
			minFilter: THREE.NearestFilter,
			magFilter: THREE.NearestFilter,
			depthBuffer: false,
			generateMipmaps: false,
		});
	let read = target();
	let write = target();

	const uniforms = {
		...(Object.fromEntries(
			Object.entries(maps).map(([name, value]) => [name, { value }]),
		) as Record<keyof typeof maps, { value: unknown }>),
		tPosition: { value: read.textures[0] },
		tVelocity: { value: read.textures[1] },

		uTime: { value: 0 },
		uDt: { value: 0 },
		uView: { value: new THREE.Vector2(1, 1) },
		uSpin: { value: new THREE.Vector2() },
		uShapeA: { value: 0 },
		uShapeB: { value: 0 },
		uBoxA: { value: new THREE.Vector4(0, 0, 1, 1) },
		uBoxB: { value: new THREE.Vector4(0, 0, 1, 1) },
		uMoveA: { value: new THREE.Vector2() },
		uMoveB: { value: new THREE.Vector2() },
		uGlowA: { value: 0 },
		uGlowB: { value: 0 },
		uBlend: { value: 0 },
		uCall: { value: new THREE.Vector4(0, 0, 0, 1) },
		uCalled: { value: 0 },
		uLit: { value: 0 },
		tDrawnA: { value: maps.tEmber },
		tDrawnB: { value: maps.tEmber },
		uAge: { value: new THREE.Vector2() },
		uFill: { value: 1 },
		uBit: { value: new THREE.Vector3(1, 1, 1) },
		uMarks: { value: new Float32Array(MARKERS) },
		uReveal: { value: 0 },
		uFrame: { value: 1 },
		uMouse: { value: new THREE.Vector3() },
		/** x, y and seconds since the last spell */
		uCast: { value: new THREE.Vector3(0, 0, 99) },
		/** x, y and strength, for one frame */
		uScare: { value: new THREE.Vector3() },
		uSleep: { value: 0 },
		uFear: { value: 0 },
		/** 1 for one frame: everything starts again from the void */
		uSpawn: { value: 1 },
		uPixel: { value: 1 },
		uDense: { value: 1 },
		uAlpha: { value: 0 },
	};

	// One triangle that covers the whole texture
	const quad = new THREE.BufferGeometry();
	quad.setAttribute(
		"position",
		new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
	);
	const stepper = new THREE.ShaderMaterial({
		glslVersion: THREE.GLSL3,
		vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
		fragmentShader: simulation,
		uniforms,
		blending: THREE.NoBlending,
		depthTest: false,
		depthWrite: false,
	});
	const lab = new THREE.Scene();
	const triangle = new THREE.Mesh(quad, stepper);
	triangle.frustumCulled = false;
	lab.add(triangle);
	const eye = new THREE.Camera();

	const look = new THREE.ShaderMaterial({
		glslVersion: THREE.GLSL3,
		vertexShader: pointsVertex,
		fragmentShader: pointsFragment,
		uniforms,
		transparent: true,
		depthTest: false,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
	});
	const drawings = new Map<Drawing, ReturnType<typeof texture>>();

	const cells = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		cells[i * 3] = i % side;
		cells[i * 3 + 1] = Math.floor(i / side);
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute("position", new THREE.BufferAttribute(cells, 3));
	const points = new THREE.Points(geometry, look);
	// Positions only exist on the GPU, so the bounding sphere is meaningless.
	points.frustumCulled = false;
	points.visible = false;
	points.renderOrder = 2;
	let rows = side;

	return {
		points,
		uniforms,
		/** Particles in use. */
		get count() {
			return rows * side;
		},
		/** The texture of a drawing, made the first time it is needed. */
		drawing(name: Drawing) {
			let map = drawings.get(name);
			if (!map) {
				const data = draw(name, count);
				map = texture(4, (i, c) => data[i * 4 + c]!);
				drawings.set(name, map);
			}
			return map;
		},
		/** Makes one of these in advance. True if there was one to make. */
		rehearse(names: Drawing[]) {
			const next = names.find((name) => !drawings.has(name));
			if (next) renderer.initTexture(this.drawing(next));
			return Boolean(next);
		},
		/** Draws and simulates only a share of the particles. */
		setShare(share: number) {
			rows = Math.round(side * share);
			geometry.setDrawRange(0, rows * side);
			uniforms.uDense.value = Math.pow(share, -0.25);
		},
		/** Moves everything one step forward. */
		step() {
			write.scissor.set(0, 0, side, rows);
			write.scissorTest = true;
			const { autoClear } = renderer;
			renderer.autoClear = false;
			renderer.setRenderTarget(write);
			renderer.render(lab, eye);
			renderer.setRenderTarget(null);
			renderer.autoClear = autoClear;
			[read, write] = [write, read];
			uniforms.tPosition.value = read.textures[0];
			uniforms.tVelocity.value = read.textures[1];
			uniforms.uSpawn.value = 0;
			uniforms.uScare.value.z = 0;
		},
		dispose() {
			read.dispose();
			write.dispose();
			for (const map of Object.values(maps)) map.dispose();
			for (const map of drawings.values()) map.dispose();
			quad.dispose();
			stepper.dispose();
			look.dispose();
			geometry.dispose();
		},
	};
}
