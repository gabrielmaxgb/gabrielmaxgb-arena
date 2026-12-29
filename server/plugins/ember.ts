/**
 * The first HTML draws an ember on its own (assets/ember.html), but a stylesheet
 * in the head holds every pixel back until it arrives. Moved to the end of the
 * body, it only holds the scripts, and the ember lights up with the HTML.
 */
const STYLESHEET = /<link rel="stylesheet"[^>]*>\n?/g;

export default defineNitroPlugin((nitro) => {
	nitro.hooks.hook("render:html", (html) => {
		const sheets = html.head.flatMap((part) => part.match(STYLESHEET) ?? []);
		html.head = html.head.map((part) => part.replace(STYLESHEET, ""));
		html.bodyAppend.unshift(...sheets);
	});
});
