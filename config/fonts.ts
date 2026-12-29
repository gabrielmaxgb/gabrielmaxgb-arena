import type { providers, ResolveFontOptions } from "unifont";

export type Google = typeof providers.google;

/** Accents and all: everything English and Portuguese need. */
const isLatin = (font: { unicodeRange?: string[] }) =>
	Boolean(font.unicodeRange?.some((range) => range.startsWith("U+0000")));

/** Signs used on the site that only the whole files have: → ↗ ∞ ✓ */
const SIGNS = ["U+2192", "U+2197", "U+221E", "U+2713"];

/**
 * Google answers twice: small woff2 files, one per alphabet, and whole files in
 * an old format. @nuxt/fonts declares the old ones last, so they would win and
 * the browser would download them all. Here they only answer for the signs, and
 * are downloaded where one shows up.
 */
export function lighterFonts(google: Google): Google {
	return (options) => {
		const provider = google(options);
		const filtered = async (context: Parameters<typeof provider>[0]) => {
			const fonts = await provider(context);
			if (!fonts) return;
			return {
				...fonts,
				async resolveFont(family: string, wanted: ResolveFontOptions) {
					const found = await fonts.resolveFont(family, wanted);
					if (!found) return;
					const small = found.fonts.filter((font) => font.unicodeRange);
					// `preload` takes the first one
					small.sort((a, b) => Number(isLatin(b)) - Number(isLatin(a)));
					const signs = found.fonts
						.filter((font) => !font.unicodeRange)
						.map((font) => ({ ...font, unicodeRange: SIGNS }));
					return { ...found, fonts: [...small, ...signs] };
				},
			};
		};
		return Object.assign(filtered, { _name: provider._name });
	};
}
