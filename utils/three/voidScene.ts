import * as THREE from "three";
import { warp } from "~/composables/pagePortal";
import { createLivingField } from "./livingField";
import { createQualityGuard, QUALITY } from "./quality";

/**
 * Everything drawn behind the pages. ThreeScene downloads this file on its own,
 * so the text never waits for three.js: import it nowhere else.
 */
export function startVoidScene(
	container: HTMLElement,
	gl: WebGL2RenderingContext,
	reducedMotion: MediaQueryList,
) {
	const scene = new THREE.Scene();

	const camera = new THREE.PerspectiveCamera(
		60,
		container.clientWidth / container.clientHeight,
		0.1,
		1000
	);
	camera.position.z = 20;

	const renderer = new THREE.WebGLRenderer({
		canvas: gl.canvas as HTMLCanvasElement,
		context: gl,
	});
	renderer.setSize(container.clientWidth, container.clientHeight);
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	container.appendChild(renderer.domElement);

	// Cubo central
	const geometry = new THREE.BoxGeometry(8, 8, 8);
	const edges = new THREE.EdgesGeometry(geometry);
	const material = new THREE.LineBasicMaterial({
		color: "#e0632f",
		transparent: true,
		opacity: 0.12,
	});
	const wireframe = new THREE.LineSegments(edges, material);
	scene.add(wireframe);

	// Partículas que voam livremente
	const particleCount = 300;
	const positions = new Float32Array(particleCount * 3);
	const velocities = new Float32Array(particleCount * 3);

	for (let i = 0; i < particleCount; i++) {
		const i3 = i * 3;
		positions[i3 + 0] = Math.random() * 60 - 30;
		positions[i3 + 1] = Math.random() * 30 - 15;
		positions[i3 + 2] = Math.random() * 60 - 30;

		velocities[i3 + 0] = (Math.random() - 0.5) * 0.05;
		velocities[i3 + 1] = (Math.random() - 0.5) * 0.03;
		velocities[i3 + 2] = (Math.random() - 0.5) * 0.02;
	}

	const particlesGeometry = new THREE.BufferGeometry();
	particlesGeometry.setAttribute(
		"position",
		new THREE.BufferAttribute(positions, 3)
	);

	const particlesMaterial = new THREE.PointsMaterial({
		color: 0xddd6c8,
		size: 0.06,
		transparent: true,
		opacity: 0.18,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
	});
	// Round specks: the ones that drift close to the camera were squares
	particlesMaterial.onBeforeCompile = (shader: { fragmentShader: string }) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <map_particle_fragment>",
			"diffuseColor.a *= smoothstep( 0.5, 0.2, length( gl_PointCoord - 0.5 ) );",
		);
	};
	const particles = new THREE.Points(particlesGeometry, particlesMaterial);
	scene.add(particles);

	// Rastros de luz: só aparecem durante a travessia do portal
	const streakCount = 260;
	const streakPositions = new Float32Array(streakCount * 6);
	for (let i = 0; i < streakCount; i++) {
		// Anel em volta do centro, para nada passar por cima da câmera
		const angle = Math.random() * Math.PI * 2;
		const radius = 2.5 + Math.random() * 16;
		const z = Math.random() * 80 - 60;
		streakPositions.set(
			[
				Math.cos(angle) * radius,
				Math.sin(angle) * radius,
				z,
				Math.cos(angle) * radius,
				Math.sin(angle) * radius,
				z,
			],
			i * 6
		);
	}
	const streakGeometry = new THREE.BufferGeometry();
	streakGeometry.setAttribute(
		"position",
		new THREE.BufferAttribute(streakPositions, 3)
	);
	const streakMaterial = new THREE.LineBasicMaterial({
		color: 0xddd6c8,
		transparent: true,
		opacity: 0,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
	});
	const streaks = new THREE.LineSegments(streakGeometry, streakMaterial);
	streaks.frustumCulled = false;
	streaks.visible = false;
	scene.add(streaks);

	// A criatura, em todas as páginas, e a história contada na home
	const living = createLivingField(container, camera, renderer, scene);

	// Freio de qualidade: menos partículas e resolução se o aparelho sofrer
	const mountedAt = performance.now();
	const quality = createQualityGuard((level) => {
		const { share, pixelRatio } = QUALITY[level]!;
		living.setShare(share);
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatio));
	});

	// Scroll para rotação do cubo
	const velocity = { x: 0, y: 0 };
	let lastScrollY = window.scrollY;
	const friction = 0.85;

	const onScroll = () => {
		const delta = window.scrollY - lastScrollY;
		lastScrollY = window.scrollY;
		velocity.y += delta * 0.0006;
		velocity.x += delta * 0.0003;
	};
	window.addEventListener("scroll", onScroll);

	// Loop de animação
	let frame = 0;
	let lastTime = performance.now();
	let lastFrameScroll = window.scrollY;
	let needsStill = true;
	const animate = (now = performance.now()) => {
		frame = requestAnimationFrame(animate);

		// Movimento reduzido: um quadro parado, redesenhado só ao redimensionar
		if (reducedMotion.matches) {
			if (needsStill) renderer.render(scene, camera);
			needsStill = false;
			return;
		}
		needsStill = true;

		const gap = Math.max(now - lastTime, 0);
		quality.sample(gap, warp.speed > 0 || now - mountedAt < 4000);
		const dt = Math.min(gap / 1000, 0.5);
		lastTime = now;
		const scrolled = window.scrollY - lastFrameScroll;
		lastFrameScroll = window.scrollY;

		// Portal: a câmera mergulha no cubo enquanto a página troca
		camera.position.z = 20 - warp.dive * 19;
		if (dt > 0) {
			living.update(dt, now / 1000, Math.min(Math.max(scrolled, -160), 160));
		}
		material.opacity =
			(0.12 * (1 - living.presence) + warp.glow * 0.78) * warp.visibility;
		wireframe.rotation.z = warp.dive * 0.9;
		streaks.visible = warp.speed > 0.01;
		if (streaks.visible) {
			streakMaterial.opacity = warp.speed * 0.55;
			for (let i = 0; i < streakCount; i++) {
				const head = i * 6 + 2;
				let z = streakPositions[head]! + warp.speed * 1.1;
				if (z > 20) z -= 80;
				streakPositions[head] = z;
				streakPositions[head + 3] = z - warp.speed * 5;
			}
			streakGeometry.attributes.position!.needsUpdate = true;
		}

		// Roda o cubo
		wireframe.rotation.x += velocity.x + 0.001;
		wireframe.rotation.y += velocity.y + 0.001;
		velocity.x *= friction;
		velocity.y *= friction;

		// Atualiza partículas (voo aleatório contínuo)
		const pos = particlesGeometry.attributes.position.array as Float32Array;
		for (let i = 0; i < particleCount; i++) {
			const i3 = i * 3;

			pos[i3 + 0] += velocities[i3 + 0];
			pos[i3 + 1] +=
				velocities[i3 + 1] + Math.sin(Date.now() * 0.001 + i) * 0.001;
			pos[i3 + 2] +=
				velocities[i3 + 2] + Math.cos(Date.now() * 0.001 + i) * 0.001;

			// Reposiciona se sair da área visível (simula retorno natural)
			if (Math.abs(pos[i3 + 0]) > 35) pos[i3 + 0] = -pos[i3 + 0];
			if (Math.abs(pos[i3 + 1]) > 20) pos[i3 + 1] = -pos[i3 + 1];
			if (Math.abs(pos[i3 + 2]) > 35) pos[i3 + 2] = -pos[i3 + 2];
		}
		particlesGeometry.attributes.position.needsUpdate = true;

		renderer.render(scene, camera);
	};
	animate();

	const onResize = () => {
		camera.aspect = container.clientWidth / container.clientHeight;
		camera.updateProjectionMatrix();
		renderer.setSize(container.clientWidth, container.clientHeight);
		needsStill = true;
	};
	window.addEventListener("resize", onResize);

	return () => {
		window.removeEventListener("scroll", onScroll);
		window.removeEventListener("resize", onResize);
		cancelAnimationFrame(frame);
		living.dispose();
		renderer.dispose();
	};
}
