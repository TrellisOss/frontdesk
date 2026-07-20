import { getClinic, SessionExpiredError } from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

// The auth boundary for the whole staff app. Every page under (app) inherits
// this load, so there is exactly one place that decides "is this terminal signed
// in" — and the public routes (/login, the owner consent portal at /c/[token],
// the summary viewer at /s/[token]) sit outside the group and are unaffected.
//
// The clinic comes from the backend, resolved from the session alone — that's
// what lets one deploy serve any clinic and gives the settings screen something
// real to edit.
export async function load({ fetch, locals, cookies, url }) {
	const token = requireSession(locals, url);

	try {
		// Doubles as session validation: if the backend rejects the token this is
		// where we find out, before rendering chrome that implies a signed-in clinic.
		return { clinic: await getClinic(fetch, token) };
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		// A backend that is *down* is a different problem from one that rejected
		// us. Don't sign the front desk out over an outage they can't fix — fall
		// back to a neutral label and let the pages surface the error.
		return { clinic: null, clinicError: 'Could not reach the backend.' };
	}
}
