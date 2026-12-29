<script setup lang="ts">
const router = useRouter();

const portal = {
	mode: "out-in" as const,
	css: false,
	onLeave: (el: Element, done: () => void) =>
		void portalLeave(el, done, router.currentRoute.value.name),
	onEnter: (el: Element, done: () => void) => void portalEnter(el, done),
};
</script>

<template>
	<UApp>
		<NuxtLayout>
			<NuxtPage :transition="portal" />
		</NuxtLayout>
	</UApp>
</template>
