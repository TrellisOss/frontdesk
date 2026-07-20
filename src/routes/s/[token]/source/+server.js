import { summarySourceResponse } from '$lib/server/trellis.js';

// Same-origin proxy for the cited PDF so PDF.js can fetch it without CORS and
// the token never has to be handled client-side beyond the URL. Streams bytes
// straight through with the upstream content type. ?doc= selects which of the
// request's documents to stream; the backend scopes it to the token's request.
export async function GET({ fetch, params, url }) {
	const upstream = await summarySourceResponse(fetch, params.token, url.searchParams.get('doc'));
	if (!upstream.ok) {
		return new Response('not found', { status: upstream.status });
	}
	return new Response(upstream.body, {
		headers: {
			'Content-Type': upstream.headers.get('content-type') ?? 'application/pdf',
			'Cache-Control': 'private, max-age=300'
		}
	});
}
