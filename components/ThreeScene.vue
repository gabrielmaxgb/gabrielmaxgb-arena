<script setup lang="ts">
import { openWebgl } from "~/utils/three/webgl";

const canvasRef = ref<HTMLDivElement | null>(null);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Decidido no setup: a página pergunta antes de o 3D terminar de baixar.
// Sem WebGL: fica só o fundo, e a home usa a versão em HTML dos projetos
const gl = openWebgl();
const code = gl && import("~/utils/three/voidScene");
fieldReady.value = Boolean(gl) && !reducedMotion.matches;

let stop: (() => void) | null = null;
let isGone = false;

async function start(container: HTMLElement) {
	if (!gl || !code) return;
	try {
		const { startVoidScene } = await code;
		// Montar a cena trava a tela por um instante: nunca no meio da abertura
		await portalAtRest();
		if (!isGone) stop = startVoidScene(container, gl, reducedMotion);
	} catch {
		fieldReady.value = false;
	}
}

onMounted(() => {
	if (!canvasRef.value) return;
	registerPortalLayer("voidScene", canvasRef.value);
	void start(canvasRef.value).then(portalSceneIsUp);
});

onBeforeUnmount(() => {
	isGone = true;
	registerPortalLayer("voidScene", null);
	fieldReady.value = false;
	stop?.();
});
</script>

<template>
	<div ref="canvasRef" class="three-background" />
</template>

<style scoped>
.three-background {
	position: fixed;
	top: 0;
	left: 0;
	width: 100vw;
	height: 100vh;
	z-index: -1;
	pointer-events: none;
	background: radial-gradient(
		ellipse 85% 75% at 30% 35%,
		#151310 0%,
		#0e0d0a 70%
	);
}

/* Vira o interior do portal: sobe acima da página durante a transição */
.three-background.is-portal {
	z-index: 20;
	pointer-events: auto;
}

/* Between the page and the window of LinkGate: only the embers show */
.three-background.is-frame {
	z-index: 91;
	background: none;
}
</style>
