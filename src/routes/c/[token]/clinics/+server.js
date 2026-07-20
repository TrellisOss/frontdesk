import { json } from '@sveltejs/kit';
import { searchClinics } from '$lib/server/trellis.js';

// Browser-facing proxy for the owner's zip -> nearby-clinics lookup. Keeps the
// call server-side (no CORS, backend URL stays private).
export async function GET({ fetch, params, url }) {
	const zip = url.searchParams.get('zip') ?? '';
	const q = url.searchParams.get('q') ?? '';
	try {
		const clinics = await searchClinics(fetch, params.token, { zip, q });
		return json({ clinics });
	} catch {
		return json({ clinics: [], error: 'lookup_unavailable' }, { status: 502 });
	}
}
