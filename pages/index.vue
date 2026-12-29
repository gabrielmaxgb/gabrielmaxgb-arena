<script setup lang="ts">
import p4nLogo from "~/public/p4n-logo.svg";
import guardainLogo from "~/public/guardadin-logo.png";
import minhaChurchLogo from "~/public/minhachurch-logo.png";
import profileImage from "~/public/profile.webp";
import p4nScreenshot from "~/public/projects/pros4noobs.png";
import guardadinScreenshot from "~/public/projects/guardadin.png";
import minhaChurchScreenshot from "~/public/projects/minhachurch.png";

const { t } = useI18n();

const badgeItems = computed(() => [
	{ label: t("index.badgeYears") },
	{ label: t("index.badgeLead") },
]);

const projects = computed(() => [
	{
		name: "Pros4Noobs",
		domain: "pros4noobs.com",
		href: "https://pros4noobs.com",
		logo: p4nLogo,
		screenshot: p4nScreenshot,
		description: t("index.projectP4n"),
	},
	{
		name: "Guardadin",
		domain: "guardadin.com.br",
		href: "https://guardadin.com.br",
		logo: guardainLogo,
		screenshot: guardadinScreenshot,
		description: t("index.projectGuardadin"),
	},
	{
		name: "Minha Church",
		domain: "minhachurch.com",
		href: "https://www.minhachurch.com/",
		logo: minhaChurchLogo,
		screenshot: minhaChurchScreenshot,
		description: t("index.projectMinhaChurch"),
	},
]);

const currentWork = computed(() => [
	{
		name: "Selby Lane Digital",
		href: "https://selbylane.com/",
		active: true,
	},
	{
		name: "Wizhats",
		href: "",
		active: false,
	},
]);

const journeyCount = 8;

/** Projects are parked for now: flip this to bring the section back. */
const showProjects = false;

/** Digits only, with country and area code: 55 61 9XXXXXXXX. */
const WHATSAPP = "";
const whatsappHref = computed(
	() =>
		`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t("index.mentorshipMessage"))}`,
);
/** Without a number the link goes nowhere, so visitors never see it. */
const showWhatsapp = WHATSAPP !== "" || import.meta.dev;

const page = ref<HTMLElement | null>(null);
useHomeScenes(page);
useEmberPath(page);

function jobKey(index: number, field: "Period" | "Title" | "Description") {
	return `index.job${index}${field}` as const;
}
</script>

<template>
	<div ref="page" class="page-home">
		<MainContainer class="page-home__hero-wrap">
			<MainSection
				class="hero-block section--silent"
				:data-edition="$t('index.heroEdition')"
				:show-index="false"
			>
				<div class="hero-block__top" data-enter>
					<p class="hero-role">
						{{ $t("index.heroRole") }}
					</p>
					<p class="hero-edition meta-text">
						{{ $t("index.heroEdition") }}
					</p>
				</div>

				<div class="hero-block__name" data-ember="tangle">
					<h1 class="display-title">
						<span class="display-title__line" data-title-line>{{ $t("index.heroRealName").split(" ")[0] }}</span>
						<span class="display-title__line display-title__line--offset" data-title-line>{{ $t("index.heroRealName").split(" ").slice(1).join(" ") }}</span>
					</h1>
					<p class="hero-real-name" data-enter>
						{{ $t("index.heroName") }}
					</p>
				</div>

				<div class="hero-block__bottom">
					<div data-enter>
						<p class="lead-text">
							{{ $t("index.heroHeadline") }}
						</p>
						<p class="prose-muted mt-5 max-w-md">
							{{ $t("index.heroSupport") }}
						</p>
					</div>

					<div class="hero-block__actions" data-enter>
						<div class="flex flex-wrap items-center gap-x-5 gap-y-4">
							<a href="mailto:gmaxgomes@gmail.com" class="btn-primary">
								{{ $t("index.ctaEmail") }}
							</a>
							<a
								href="https://www.linkedin.com/in/gabrielmaxgb/"
								target="_blank"
								rel="noopener noreferrer"
								class="btn-ghost"
							>
								linkedin
							</a>
						</div>

						<div class="meta-text mt-8 flex flex-wrap items-center gap-x-3 gap-y-2">
							<a
								target="_blank"
								rel="noopener noreferrer"
								href="https://www.google.com/maps/place/Bras%C3%ADlia+-+DF/@-15.7756577,-48.1267645,137253m/data=!3m2!1e3!4b1!4m6!3m5!1s0x935a3d18e45b91a3:0x24e8d3620bd85d7f!8m2!3d-15.7975174!4d-47.8918881!16s%2Fg%2F1ypvssh2c?entry=ttu&g_ep=EgoyMDI1MDUyOC4wIKXMDSoASAFQAw%3D%3D"
								class="hover:text-[var(--color-cream-muted)] transition-colors"
							>
								{{ $t("index.intro10") }}
							</a>
							<span aria-hidden="true">·</span>
							<span
								v-for="(item, index) in badgeItems"
								:key="index"
								class="contents"
							>
								<span>{{ item.label }}</span>
								<span v-if="index < badgeItems.length - 1" aria-hidden="true">·</span>
							</span>
						</div>
					</div>
				</div>
			</MainSection>
		</MainContainer>

		<ProjectCarousel v-if="showProjects" :projects="projects" />

		<div class="page-home__rest">
			<MainContainer>
				<MainSection
					class="about-section"
					:eyebrow="$t('index.aboutEyebrow')"
					:title="$t('index.aboutTitle')"
				>
					<div class="about-section__layout">
						<figure class="about-section__portrait" data-ember="outline">
							<img
								:src="profileImage"
								:alt="$t('index.profileAlt')"
								class="about-section__image"
								width="682"
								height="1024"
								loading="lazy"
							>
							<figcaption class="about-section__caption meta-text">
								Gabriel Max · Brasília
							</figcaption>
						</figure>

						<div class="about-section__copy prose-muted">
							<p class="about-section__lead">{{ $t("index.intro5") }}</p>
							<p>
								{{ $t("index.introPhoto") }}
								<a
									href="https://www.maxdecoyer.com/"
									target="_blank"
									rel="noopener noreferrer"
									class="prose-link"
								>
									{{ $t("index.introPhotoName") }}
								</a>
								.
							</p>
							<p>
								{{ $t("index.intro6") }}
						<NuxtLink to="/blog" class="prose-link whitespace-nowrap">
							{{ $t("index.intro7") }}
						</NuxtLink>
								.
							</p>
						</div>
					</div>
				</MainSection>

				<MainSection
					class="purpose-section"
					:eyebrow="$t('index.purposeEyebrow')"
					:title="$t('index.purposeTitle')"
				>
					<div data-ember="line">
						<blockquote class="pull-quote">
							{{ $t("index.purpose") }}
						</blockquote>
					</div>
					<div v-if="showWhatsapp" class="purpose-cta">
						<a
							:href="whatsappHref"
							target="_blank"
							rel="noopener noreferrer"
							class="btn-primary"
						>
							<UIcon name="site:whatsapp" class="size-4 shrink-0" />
							{{ $t("index.ctaMentorship") }}
						</a>
					</div>
				</MainSection>

				<MainSection
					class="current-section"
					:eyebrow="$t('index.pushingEyebrow')"
					:title="$t('index.pushingTitle')"
				>
					<ul class="editorial-list current-list" data-ember="line">
						<li v-for="(item, index) in currentWork" :key="item.name">
							<a
								v-if="item.active"
								:href="item.href"
								target="_blank"
								rel="noopener noreferrer"
								class="list-row group"
							>
								<span class="list-index" aria-hidden="true">
									{{ String(index + 1).padStart(2, "0") }}
								</span>
								<span class="status-dot status-dot--live" aria-hidden="true" />
								<span class="current-list__name group-hover:text-[var(--color-accent)]">
									{{ item.name }}
								</span>
								<UIcon
									name="site:arrow-top-right"
									class="size-6 text-[var(--color-parchment-faint)] group-hover:text-[var(--color-accent)] transition-all shrink-0"
								/>
							</a>
							<div
								v-else
								class="list-row opacity-45 cursor-default"
							>
								<span class="list-index" aria-hidden="true">
									{{ String(index + 1).padStart(2, "0") }}
								</span>
								<span class="status-dot status-dot--idle" aria-hidden="true" />
								<span class="current-list__name text-[var(--color-parchment-muted)]">
									{{ item.name }}
								</span>
								<span class="meta-text uppercase tracking-[0.18em]">
									{{ $t("index.comingSoon") }}
								</span>
							</div>
						</li>
					</ul>
				</MainSection>

				<MainSection
					class="journey-section"
					:eyebrow="$t('index.journeyEyebrow')"
					:title="$t('index.journeyTitle')"
				>
					<div class="journey-layout">
						<div class="journey-intro prose-muted">
							<p>{{ $t("index.journey1") }}</p>
							<p>{{ $t("index.journey2") }}</p>
							<p>
								{{ $t("index.journey3") }}
								<a
									href="https://www.linkedin.com/in/gabrielmaxgb/"
									class="prose-link"
									target="_blank"
									rel="noopener noreferrer"
								>{{ $t("index.journey4") }}</a>{{ $t("index.journeyProfile") }}
							</p>
						</div>

						<div class="journey-roles">
							<p class="section-eyebrow mb-8">{{ $t("index.briefSummary") }}</p>

							<ol class="editorial-timeline" data-ember="fuse" data-ember-arrive="0.95 0.6">
								<li
									v-for="i in journeyCount"
									:key="i"
									class="timeline-item"
								>
									<span class="timeline-marker" aria-hidden="true" />
									<p class="meta-text timeline-item__period">
										{{ $t(jobKey(i - 1, "Period")) }}
									</p>
									<div class="timeline-item__body">
										<h3 class="timeline-item__title">
											{{ $t(jobKey(i - 1, "Title")) }}
										</h3>
										<p class="prose-muted timeline-item__desc">
											{{ $t(jobKey(i - 1, "Description")) }}
										</p>
									</div>
								</li>
							</ol>
						</div>
					</div>
				</MainSection>

				<section class="contact-band section--silent" aria-label="Contact">
					<p class="section-eyebrow">contact</p>
					<a href="mailto:gmaxgomes@gmail.com" class="contact-band__link">
						<span class="contact-band__label">{{ $t("index.ctaEmail") }}</span>
						<span class="contact-band__arrow" data-ember="coal" aria-hidden="true">↗</span>
					</a>
					<div class="contact-band__meta meta-text">
						<a href="mailto:gmaxgomes@gmail.com">gmaxgomes@gmail.com</a>
						<span>{{ $t("index.intro10") }}</span>
					</div>
				</section>
			</MainContainer>
		</div>
	</div>
</template>
