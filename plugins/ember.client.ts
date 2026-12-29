/** The opening removes the ember. If it never comes, nobody stays locked behind it. */
export default defineNuxtPlugin((nuxtApp) => {
	nuxtApp.hook("app:error", putOutEmber);
	nuxtApp.hook("app:suspense:resolve", () => {
		setTimeout(putOutEmber, 5000);
	});
});
