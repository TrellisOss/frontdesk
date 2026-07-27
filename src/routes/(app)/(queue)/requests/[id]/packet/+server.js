import { packetPdfResponse, SessionExpiredError } from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

// Same-origin proxy for the request packet PDF (cover letter + QR + short URL,
// then the signed authorization as page 2). The browser never talks to the Go
// API and the session token stays in the HttpOnly cookie. ?refresh=1 forces a
// re-render after a letterhead edit; a 409 upstream (owner unsigned, or clinic
// profile not packet-ready) is passed through so the page can explain why.
export async function GET({ fetch, params, locals, cookies, url }) {
	const token = requireSession(locals, url);
	try {
		const refresh = url.searchParams.get('refresh') !== null;
		const upstream = await packetPdfResponse(fetch, token, params.id, { refresh });
		if (!upstream.ok) {
			const msg = await upstream.text().catch(() => 'unavailable');
			return new Response(msg, { status: upstream.status });
		}
		return new Response(upstream.body, {
			headers: {
				'Content-Type': 'application/pdf',
				'Content-Disposition': 'inline; filename="request-packet.pdf"',
				'Cache-Control': 'private, max-age=300'
			}
		});
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		throw e;
	}
}
