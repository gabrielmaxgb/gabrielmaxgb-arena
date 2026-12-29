<script setup lang="ts">
const flame = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const route = useRoute();

onMounted(() => {
	registerPortalLayer("flame", flame.value);
	registerPortalLayer("stage", stage.value);
	window.addEventListener("click", trackPortalOrigin, { capture: true });
	void portalOpen(route.name);
});

onBeforeUnmount(() => {
	registerPortalLayer("flame", null);
	registerPortalLayer("stage", null);
	window.removeEventListener("click", trackPortalOrigin, { capture: true });
});
</script>

<template>
	<div ref="flame" class="portal-flame" aria-hidden="true" />
	<div
		ref="stage"
		class="portal-stage"
		:class="`portal-stage--${portalTitle.variant}`"
		aria-hidden="true"
	>
		<div class="portal-stage__title">
			<span
				v-for="(line, i) in portalTitle.lines"
				:key="`${line}-${i}`"
				class="portal-stage__line"
				data-portal-line
				>{{ line }}</span
			>
		</div>
	</div>
</template>
