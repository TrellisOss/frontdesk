import { error } from '@sveltejs/kit';
import { getRequest, getSummary, SessionExpiredError } from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

// The front desk's own view of a finished summary, rendered inside the queue
// pane instead of bouncing to the public /s/[token] page.
//
// Note the two credentials in play: the *request* is fetched with the clinic
// session (so tenancy is enforced), and the summary itself is then fetched with
// that request's own summary token. The backend's summary endpoint is
// token-only by design — it has to be, because the same link is what gets
// shared with a vet who has no account. Reading the token from a request we
// already proved belongs to this clinic keeps that safe.
export async function load({ fetch, params, url, locals, cookies }) {
	const token = requireSession(locals, url);

	let request;
	try {
		request = await getRequest(fetch, token, params.id);
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		throw e;
	}
	if (!request) error(404, 'Request not found');
	if (!request.summary_token) error(404, 'No summary for this request yet');

	const summary = await getSummary(fetch, request.summary_token).catch(() => null);

	return {
		request,
		summary,
		// The shareable link, for handing to a vet who isn't at this terminal.
		summaryUrl: `${url.origin}/s/${request.summary_token}`
	};
}
