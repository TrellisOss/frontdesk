import { SESSION_COOKIE } from '$lib/server/session.js';

// Lifts the session cookie onto locals once per request, so loaders and actions
// read `locals.sessionToken` instead of reaching for cookies themselves.
//
// This deliberately does NOT enforce auth. Enforcement lives in
// (app)/+layout.server.js, because the public routes — /login, the owner consent
// portal at /c/[token], and the summary viewer at /s/[token] — must stay
// reachable with no session at all. A blanket guard here would be one edit away
// from locking pet owners out of their own consent link.
export async function handle({ event, resolve }) {
	event.locals.sessionToken = event.cookies.get(SESSION_COOKIE) ?? null;
	return resolve(event);
}
