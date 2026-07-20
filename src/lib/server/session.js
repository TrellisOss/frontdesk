import { redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';

// The front desk's session cookie. Held on this origin only; the backend never
// sets or reads a cookie, it just sees the token as a Bearer header.
export const SESSION_COOKIE = 'trellis_session';

// Matches the backend's SessionTTL (internal/api/session_handlers.go). The
// backend slides its own expiry on every authenticated request; this is the
// cookie's independent lifetime, refreshed on each load so the two stay roughly
// in step. If they ever drift, the backend wins — it is the source of truth and
// the cookie merely stops carrying a token that would be rejected anyway.
const MAX_AGE = 30 * 24 * 60 * 60;

export function setSessionCookie(cookies, token) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true, // never readable from client JS, so XSS cannot exfiltrate it
		sameSite: 'lax', // blocks cross-site POSTs while keeping normal navigation working
		secure: !dev, // dev runs on plain http://localhost
		maxAge: MAX_AGE
	});
}

export function clearSessionCookie(cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

// Guard for every page under (app). Returns the token, or throws a redirect to
// /login carrying where the user was headed so they land there after signing in.
export function requireSession(locals, url) {
	if (!locals.sessionToken) {
		const next = url.pathname + url.search;
		const target = next && next !== '/' ? `/login?next=${encodeURIComponent(next)}` : '/login';
		redirect(303, target);
	}
	return locals.sessionToken;
}

// Called when the backend rejects our token mid-session — expired, signed out
// elsewhere, or revoked by a password reset. Clear the dead cookie so the login
// page doesn't bounce in a loop, and say what happened rather than dumping the
// user at a bare sign-in form.
export function endDeadSession(cookies, url) {
	clearSessionCookie(cookies);
	const next = url.pathname + url.search;
	const params = new URLSearchParams({ expired: '1' });
	if (next && next !== '/') params.set('next', next);
	redirect(303, `/login?${params}`);
}
