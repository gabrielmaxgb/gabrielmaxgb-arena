import * as THREE from "three";

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uBend;
uniform float uSpeed;
varying vec2 vUv;
varying float vShade;

void main() {
	vUv = uv;
	vec3 p = position;
	// Off-centre screens curl away like the inside of a cylinder
	float side = p.x * sign(uBend) + 0.5;
	float curl = abs(uBend) * side * side;
	// Fast scrolling sends a wave across the glass
	float wave = sin(p.x * 7.0 - uTime * 5.0) * uSpeed;
	vec4 world = modelMatrix * vec4(p, 1.0);
	world.z += wave * 1.1 - curl * 7.0;
	world.y += p.y * wave * 0.5;
	vShade = wave * 0.22 - curl * 0.35;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
uniform float uSpeed;
varying vec2 vUv;
varying float vShade;

void main() {
	// Slight colour split while the glass is moving
	float split = uSpeed * 0.006;
	vec3 color = vec3(
		texture2D(uMap, vUv + vec2(split, 0.0)).r,
		texture2D(uMap, vUv).g,
		texture2D(uMap, vUv - vec2(split, 0.0)).b
	);
	gl_FragColor = vec4(color * (1.0 + vShade), uAlpha);
}
`;

export function createProjectScreen(src: string, anisotropy: number) {
	const geometry = new THREE.PlaneGeometry(1, 1, 48, 16);
	const uniforms = {
		uMap: { value: null as unknown },
		uTime: { value: 0 },
		uBend: { value: 0 },
		uSpeed: { value: 0 },
		uAlpha: { value: 0 },
	};
	const material = new THREE.ShaderMaterial({
		vertexShader,
		fragmentShader,
		uniforms,
		transparent: true,
		depthTest: false,
		depthWrite: false,
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.visible = false;
	mesh.renderOrder = 1;

	const texture = new THREE.TextureLoader().load(src, () => {
		uniforms.uMap.value = texture;
	});
	texture.anisotropy = anisotropy;

	return {
		mesh,
		uniforms,
		get ready() {
			return uniforms.uMap.value !== null;
		},
		dispose() {
			geometry.dispose();
			material.dispose();
			texture.dispose();
		},
	};
}
