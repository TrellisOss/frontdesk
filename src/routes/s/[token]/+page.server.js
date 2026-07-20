import { error } from '@sveltejs/kit';
import { getSummary } from '$lib/server/trellis.js';

export async function load({ fetch, params }) {
	const summary = await getSummary(fetch, params.token).catch(() => null);
	if (!summary) throw error(404, 'This summary link is no longer valid.');
	return { token: params.token, summary };
}
