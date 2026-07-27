// Server-only client for the Go backend. Credentials live here and never cross
// to the browser.
//
// This app is a backend-for-frontend: the browser talks only to SvelteKit, and
// SvelteKit talks to Go. The clinic's session token is held in an HttpOnly
// cookie on *this* origin and replayed to Go as a Bearer header, which is why
// there is no cross-origin credential, no CORS AllowCredentials, and no session
// token anywhere in client-side JavaScript.
import { env } from '$env/dynamic/private';

const base = () => env.TRELLIS_API_URL ?? 'http://localhost:8080';

// Thrown when the backend rejects our session — expired, signed out from another
// terminal, or revoked by a password reset. Loaders and actions catch this and
// bounce to /login rather than rendering a broken page.
export class SessionExpiredError extends Error {
	constructor() {
		super('session expired');
		this.name = 'SessionExpiredError';
	}
}

// Every authenticated call goes through here, so the 401 → sign-out rule is
// enforced in exactly one place.
async function authed(fetch, token, path, { method = 'GET', body } = {}) {
	if (!token) throw new SessionExpiredError();

	const headers = { Authorization: `Bearer ${token}` };
	if (body !== undefined) headers['Content-Type'] = 'application/json';

	const res = await fetch(`${base()}${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body)
	});

	if (res.status === 401) throw new SessionExpiredError();
	return res;
}

// ---- Sign in / sign out -----------------------------------------------------

// Returns { ok, token, expires_at, clinic } or { ok: false, message }.
// The caller is responsible for putting the token in a cookie — this module
// deliberately does not touch cookies, so the one place that mints a session is
// the login action.
export async function login(fetch, { email, password, userAgent }) {
	const res = await fetch(`${base()}/v1/clinic/sessions`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			// Passed through so the backend can label the session in a
			// "signed-in terminals" list.
			...(userAgent ? { 'User-Agent': userAgent } : {})
		},
		body: JSON.stringify({ email, password })
	});
	const body = await res.json().catch(() => ({}));

	if (!res.ok) {
		return {
			ok: false,
			// 429 carries a real message worth showing; everything else is
			// deliberately the same "incorrect email or password".
			message: body.message ?? 'Could not sign in. Please try again.',
			retryAfter: Number(res.headers.get('Retry-After')) || 0
		};
	}
	return { ok: true, ...body };
}

// Best-effort revocation. A failure here is not worth blocking sign-out over —
// the cookie gets cleared regardless, so the terminal is signed out locally
// either way; the row just lingers until it expires.
export async function logout(fetch, token) {
	if (!token) return;
	try {
		await fetch(`${base()}/v1/clinic/sessions`, {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` }
		});
	} catch {
		// swallowed on purpose — see above
	}
}

// ---- Clinic profile (the front desk's own identity) -------------------------

// The calling clinic, resolved from the session alone — there is no clinic ID in
// the path, so this can only ever return our own tenant. Source of truth for the
// app chrome and, later, the packet's letterhead.
export async function getClinic(fetch, token) {
	const res = await authed(fetch, token, '/v1/clinic');
	if (!res.ok) throw new Error(`backend ${res.status}`);
	return res.json();
}

// Returns { ok, clinic } or { ok: false, message } for inline error rendering.
export async function updateClinic(fetch, token, payload) {
	const res = await authed(fetch, token, '/v1/clinic', { method: 'PATCH', body: payload });
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not save your clinic details.' };
	return { ok: true, clinic: body };
}

// ---- Requests ---------------------------------------------------------------

export async function listRequests(fetch, token) {
	const res = await authed(fetch, token, '/v1/requests');
	if (!res.ok) throw new Error(`backend ${res.status}`);
	const body = await res.json();
	return body.data ?? [];
}

export async function getRequest(fetch, token, id) {
	const res = await authed(fetch, token, `/v1/requests/${encodeURIComponent(id)}`);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`backend ${res.status}`);
	return res.json();
}

// Returns { ok, request } or { ok: false, message } so form actions can render
// the backend's validation message inline.
export async function createRequest(fetch, token, payload) {
	const res = await authed(fetch, token, '/v1/requests', { method: 'POST', body: payload });
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not create the request.' };
	return { ok: true, request: body };
}

// Records what a phone call to the prior clinic produced. This is the half of
// the loop that used to be missing — the system could push a request into a
// state that demanded a call, but nothing could record that the call happened.
export async function logOutcome(fetch, token, id, { outcome, note }) {
	const res = await authed(fetch, token, `/v1/requests/${encodeURIComponent(id)}/outcome`, {
		method: 'POST',
		body: { outcome, note }
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not save that outcome.' };
	return { ok: true, request: body };
}

// Hands a finished summary to one of the clinic's vets. The response carries
// `sent`, which is false whenever carrier dispatch is stubbed — the UI must
// surface that rather than implying the vet was messaged.
export async function notifyProvider(fetch, token, id, providerId) {
	const res = await authed(fetch, token, `/v1/requests/${encodeURIComponent(id)}/notify`, {
		method: 'POST',
		body: { provider_id: providerId }
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not notify that provider.' };
	return { ok: true, ...body };
}

// ---- Providers (the clinic's own vets) --------------------------------------

export async function listProviders(fetch, token) {
	const res = await authed(fetch, token, '/v1/providers');
	if (!res.ok) throw new Error(`backend ${res.status}`);
	const body = await res.json();
	return body.data ?? [];
}

export async function createProvider(fetch, token, payload) {
	const res = await authed(fetch, token, '/v1/providers', { method: 'POST', body: payload });
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not add that provider.' };
	return { ok: true, provider: body };
}

export async function updateProvider(fetch, token, id, payload) {
	const res = await authed(fetch, token, `/v1/providers/${encodeURIComponent(id)}`, {
		method: 'PATCH',
		body: payload
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not save that provider.' };
	return { ok: true, provider: body };
}

export async function deleteProvider(fetch, token, id) {
	const res = await authed(fetch, token, `/v1/providers/${encodeURIComponent(id)}`, {
		method: 'DELETE'
	});
	if (!res.ok && res.status !== 204) return { ok: false, message: 'Could not remove that provider.' };
	return { ok: true };
}

// ---- Owner consent portal (token-gated; NO clinic credential) ---------------

// The consent endpoints authenticate by the URL token alone, so we deliberately
// send no clinic credential here. These pages are opened by pet owners on their
// own phones — they have no session and must never need one.
export async function getConsent(fetch, token) {
	const res = await fetch(`${base()}/v1/consent/${encodeURIComponent(token)}`);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`backend ${res.status}`);
	return res.json();
}

export async function searchClinics(fetch, token, { zip = '', q = '' }) {
	const params = new URLSearchParams();
	if (zip) params.set('zip', zip);
	if (q) params.set('q', q);
	const res = await fetch(`${base()}/v1/consent/${encodeURIComponent(token)}/clinics?${params}`);
	if (!res.ok) throw new Error(`backend ${res.status}`);
	const body = await res.json();
	return body.data ?? [];
}

// Returns { ok } or { ok: false, message } for inline error rendering.
export async function signConsent(fetch, token, payload) {
	const res = await fetch(`${base()}/v1/consent/${encodeURIComponent(token)}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok) return { ok: false, message: body.message ?? 'Could not save your consent.' };
	return { ok: true };
}

// ---- Summary viewer (token-gated; NO clinic credential) ---------------------

// The vet's one-time link to the finished, cited summary. Token in the URL is
// the only credential.
export async function getSummary(fetch, token) {
	const res = await fetch(`${base()}/v1/summary/${encodeURIComponent(token)}`);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`backend ${res.status}`);
	return res.json();
}

// Streams a cited source PDF through our origin (avoids CORS + keeps the token
// server-side). Returns the raw Response so the caller can pipe the body.
// `doc` names which of the request's documents the citation points at; the
// backend only resolves it within the token's own request.
export function summarySourceResponse(fetch, token, doc) {
	const q = doc ? `?doc=${encodeURIComponent(doc)}` : '';
	return fetch(`${base()}/v1/summary/${encodeURIComponent(token)}/source${q}`);
}

// Streams the signed release-authorization PDF for a request (clinic-authed).
// Returns the raw Response so the caller can pipe the body.
export function authorizationPdfResponse(fetch, token, requestId) {
	return authed(fetch, token, `/v1/requests/${encodeURIComponent(requestId)}/authorization.pdf`);
}

// Streams the full request packet (cover letter + QR + short URL, then the
// signed authorization as page 2). Returns the raw Response so the caller can
// pipe the body. `refresh` re-renders after a letterhead edit. 409 here means
// the owner hasn't signed yet or the clinic profile isn't packet-ready.
export function packetPdfResponse(fetch, token, requestId, { refresh = false } = {}) {
	const q = refresh ? '?refresh=1' : '';
	return authed(fetch, token, `/v1/requests/${encodeURIComponent(requestId)}/packet.pdf${q}`);
}

// ---- Sender upload (public, token-gated) ------------------------------------

// The sender's magic-link read: patient name for confirmation + fax fallback.
export async function uploadContext(fetch, token) {
	const res = await fetch(`${base()}/v1/upload/${encodeURIComponent(token)}`);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`backend ${res.status}`);
	return res.json();
}

// Forwards one sender-uploaded file to the backend. `file` is a File from the
// action's FormData; re-wrapped so the multipart field name matches the API.
export async function uploadDocument(fetch, token, file) {
	const fd = new FormData();
	fd.append('document', file, file.name);
	const res = await fetch(`${base()}/v1/upload/${encodeURIComponent(token)}`, {
		method: 'POST',
		body: fd
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok) {
		return { ok: false, message: body.message ?? 'Upload failed — please try again.' };
	}
	return { ok: true, filename: body.filename };
}
