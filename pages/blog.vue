<script setup lang="ts">
const { locale, t } = useI18n();

const articlesRaw: {
	title: string;
	url: string;
	readTimeMinutes: number;
	publishedAt: string;
	language: string;
}[] = [
	{
		title: "Quero estudar programação. Pra quê Linux?",
		url: "https://medium.com/@gabriellmax/quero-estudar-programa%C3%A7%C3%A3o-pra-qu%C3%AA-linux-bb5312b02f1c",
		readTimeMinutes: 7,
		publishedAt: "2020-10-09",
		language: "pt-BR",
	},
	{
		title:
			"A Montanha Sem Placas: Quando o Front-End Ignora as Regras de Negócio",
		url: "https://medium.com/@gabrielmaxgb/a-montanha-sem-placas-quando-o-front-end-ignora-as-regras-de-neg%C3%B3cio-84bba4299a6c",
		readTimeMinutes: 6,
		publishedAt: "2025-05-03",
		language: "pt-BR",
	},
	{
		title: "The Unmarked Mountain: When Front-End Ignores Business Rules",
		url: "https://gabrielmaxgb.medium.com/the-unmarked-mountain-when-front-end-ignores-business-rules-bd5f1f55bafe",
		readTimeMinutes: 6,
		publishedAt: "2025-05-03",
		language: "en-US",
	},
	{
		title: "Princípios de Design de Software aplicados ao Front-end",
		url: "https://medium.com/@gabrielmaxgb/princ%C3%ADpios-de-design-de-software-aplicados-ao-front-end-7beb86594ca2",
		readTimeMinutes: 6,
		publishedAt: "2025-08-25",
		language: "pt-BR",
	},
];

const localeForDate = computed(() =>
	locale.value === "pt-BR" ? "pt-BR" : "en-US",
);

const dateFormatter = computed(
	() =>
		new Intl.DateTimeFormat(localeForDate.value, {
			day: "numeric",
			month: "short",
			year: "numeric",
		}),
);

const articles = computed(() =>
	[...articlesRaw]
		.sort(
			(a, b) =>
				new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
		)
		.map((article) => ({
			...article,
			publishedAtFormatted: dateFormatter.value.format(
				new Date(article.publishedAt),
			),
		})),
);

const page = ref<HTMLElement | null>(null);
useEmberPath(page);

useHead(() => ({
	title: t("blog.pageTitle"),
}));
</script>

<template>
	<div ref="page">
		<MainContainer class="gap-24 md:gap-28">
			<MainSection compact solo :show-index="false">
				<header class="section-header section-header--compact section-header--solo" data-ember="tangle" data-ember-fit>
					<p class="section-eyebrow" data-enter>{{ $t("blog.eyebrow") }}</p>
					<h1 class="display-title !text-[clamp(3.5rem,12vw,9rem)]">
						<span class="display-title__line w-fit" data-title-line>{{ $t("blog.pageTitle") }}</span>
					</h1>
					<p class="prose-muted mt-3 max-w-lg" data-enter>
						{{ $t("blog.subtitle") }}
					</p>
				</header>
			</MainSection>
	
			<MainSection :show-index="false">
				<div class="editorial-list" data-ember="line">
					<ArticleItem
						v-for="(article, index) in articles"
						:key="index"
						data-enter
						:index="index"
						:url="article.url"
						:title="article.title"
						:read-time-minutes="article.readTimeMinutes"
						:published-at="article.publishedAtFormatted"
						:language="article.language"
					/>
				</div>
			</MainSection>
		</MainContainer>
	</div>
</template>
