import { listRequests, SessionExpiredError } from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

// The queue list lives in a layout rather than a page so that it stays mounted
// while you move between requests — click through six calls in a row and the
// list never re-renders or loses scroll position. It also means the detail pane
// and the list always come from the same load, so they can't disagree about
// what state a request is in.
//
// This group covers `/` and `/requests/[id]`. `/requests/new` and `/settings`
// sit outside it on purpose: they're full-width tasks, not triage.
export async function load({ fetch, locals, cookies, url }) {
	const token = requireSession(locals, url);

	try {
		return { requests: await listRequests(fetch, token) };
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		return { requests: [], loadError: e.message ?? 'Could not reach the backend.' };
	}
}
