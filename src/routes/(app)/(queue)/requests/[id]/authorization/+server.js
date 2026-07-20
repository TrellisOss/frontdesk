import { authorizationPdfResponse, SessionExpiredError } from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

// Same-origin proxy for the signed release-authorization PDF: the browser never
// talks to the Go API, and the session token stays in the HttpOnly cookie.
export async function GET({ fetch, params, locals, cookies, url }) {
	const token = requireSession(locals, url);
	try {
		const upstream = await authorizationPdfResponse(fetch, token, params.id);
		if (!upstream.ok) {
			return new Response('not found', { status: upstream.status });
		}
		return new Response(upstream.body, {
			headers: {
				'Content-Type': 'application/pdf',
				'Content-Disposition': 'inline; filename="authorization.pdf"',
				'Cache-Control': 'private, max-age=300'
			}
		});
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		throw e;
	}
}
