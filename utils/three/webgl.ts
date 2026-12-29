/**
 * Opens the canvas of the 3D scene, or nothing if this device cannot run the
 * swarm. Light on purpose: it answers before three.js is even downloaded.
 */
export function openWebgl() {
	const gl = document.createElement("canvas").getContext("webgl2", {
		alpha: true,
		antialias: true,
	});
	// The swarm keeps positions in textures, so it has to write decimals there
	const canSwarm =
		gl?.getExtension("EXT_color_buffer_float") ||
		gl?.getExtension("EXT_color_buffer_half_float");
	return canSwarm ? gl : null;
}
