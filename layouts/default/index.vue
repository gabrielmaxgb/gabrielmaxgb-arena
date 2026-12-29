<script setup lang="ts"></script>

<template>
	<ClientOnly>
		<ThreeScene />
		<div class="editorial-canvas relative z-10 w-full min-h-dvh pt-0 pb-16 md:pb-24">
			<TopNavigationBar />
			<slot />
		</div>
		<LinkGate />
		<PagePortal />
		<CursorSpell />
		<CustomCursor />
	</ClientOnly>
</template>
