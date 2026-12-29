<script setup lang="ts">
import { gsap, prefersReducedMotion } from "~/utils/gsap";

interface IHeaderLink {
	icon?: string;
	labelKey: string;
	href?: string;
	gate?: GateId;
	routeName?: string;
	isLocaleSwitch?: boolean;
	subtle?: boolean;
	textNav?: boolean;
}

const route = useRoute();
const { locale, t } = useI18n();

const headerLinks: IHeaderLink[] = [
	{
		labelKey: "nav.home",
		routeName: "/",
		textNav: true,
	},
	{
		labelKey: "nav.blog",
		routeName: "blog",
		textNav: true,
	},
	// Locale switch disabled for now
	// {
	// 	icon: "ion:language-outline",
	// 	labelKey: "nav.switchLocale",
	// 	isLocaleSwitch: true,
	// },
	{
		icon: "site:github",
		labelKey: "nav.github",
		href: "https://github.com/gabrielmaxgb",
		gate: "github",
	},
	{
		icon: "site:linkedin",
		labelKey: "nav.linkedin",
		href: "https://www.linkedin.com/in/gabrielmaxgb/",
		gate: "linkedin",
	},
	{
		icon: "site:instagram",
		labelKey: "nav.instagram",
		href: "https://www.instagram.com/maxdecoyer/",
		gate: "instagram",
	},
	{
		icon: "site:fish",
		labelKey: "nav.trip",
		routeName: "trip",
		subtle: true,
	},
];

function isActive(routeName?: string) {
	if (!routeName) return false;
	if (routeName === "/") {
		return route.name === "index" || route.path === "/";
	}
	return route.name === routeName;
}

const bar = ref<HTMLElement | null>(null);
const ember = ref<HTMLElement | null>(null);

function placeEmber(animate: boolean) {
	if (!bar.value || !ember.value) return;
	const active = bar.value.querySelector<HTMLElement>("[data-nav-active]");
	if (!active) {
		gsap.to(ember.value, { opacity: 0, duration: 0.2 });
		return;
	}
	const link = active.getBoundingClientRect();
	const x = link.left + link.width / 2 - bar.value.getBoundingClientRect().left;
	gsap.to(ember.value, {
		x,
		rotation: 45,
		opacity: 1,
		duration: animate && !prefersReducedMotion() ? 0.9 : 0,
		ease: "expo.inOut",
		overwrite: true,
	});
}

const placeEmberNow = () => placeEmber(false);

onMounted(() => {
	placeEmberNow();
	void document.fonts.ready.then(placeEmberNow);
	window.addEventListener("resize", placeEmberNow, { passive: true });
});

onBeforeUnmount(() => window.removeEventListener("resize", placeEmberNow));

watch(
	() => route.name,
	() => placeEmber(true),
	{ flush: "post" },
);

useHead(() => ({
	htmlAttrs: {
		lang: locale.value === "pt-BR" ? "pt-BR" : "en",
	},
}));
</script>

<template>
	<nav
		ref="bar"
		class="fixed top-0 inset-x-0 z-50 border-b border-dashed border-[var(--color-rule)] bg-[var(--color-surface)]/80 backdrop-blur-md"
	>
		<div
			class="mx-auto flex w-full max-w-[96rem] items-center justify-between gap-2 sm:gap-4 px-[var(--page-gutter)] py-4 md:py-5"
		>
			<NuxtLink to="/" class="masthead-wordmark shrink-0">
				{{ $t("nav.wordmark") }}
			</NuxtLink>

			<div class="flex items-center gap-0.5 sm:gap-1">
				<template v-for="(link, index) in headerLinks" :key="index">
					<NuxtLink
						v-if="link.routeName && !link.isLocaleSwitch && link.textNav"
						:to="link.routeName"
						:data-nav-active="isActive(link.routeName) || undefined"
						:aria-label="t(link.labelKey)"
						:class="[
							'nav-bracket',
							isActive(link.routeName) && 'nav-bracket--active',
						]"
					>
						<i>[&nbsp;</i>{{ t(link.labelKey) }}<i>&nbsp;]</i>
					</NuxtLink>

					<NuxtLink
						v-else-if="link.routeName && !link.isLocaleSwitch"
						:to="link.routeName"
						:data-nav-active="isActive(link.routeName) || undefined"
						:aria-label="t(link.labelKey)"
						:title="t(link.labelKey)"
						:class="[
							'nav-icon',
							link.subtle && 'opacity-35 hover:opacity-70',
							isActive(link.routeName) && '!text-[var(--color-flame)]',
						]"
					>
						<UIcon :name="link.icon!" />
					</NuxtLink>

					<a
						v-else-if="link.href"
						:href="link.href"
						target="_blank"
						rel="noopener noreferrer"
						:aria-label="t(link.labelKey)"
						:title="t(link.labelKey)"
						aria-haspopup="dialog"
						class="nav-icon"
						@click="
							link.gate &&
								askToLeave($event, { id: link.gate, icon: link.icon!, href: link.href })
						"
					>
						<UIcon :name="link.icon!" />
					</a>
				</template>
			</div>
		</div>
		<span ref="ember" class="nav-ember opacity-0" aria-hidden="true" />
	</nav>
</template>
