import { fail, redirect } from '@sveltejs/kit';
import { login } from '$lib/server/trellis.js';
import { setSessionCookie } from '$lib/server/session.js';

// Only allow redirects back into our own app. Without this check, a link like
// /login?next=https://evil.example would bounce a freshly-signed-in receptionist
// straight off-site — an open redirect, and a convincing phishing hop because
// the journey started on the real login page.
function safeNext(next) {
	if (typeof next !== 'string') return '/';
	if (!next.startsWith('/') || next.startsWith('//')) return '/';
	return next;
}

export async function load({ locals, url }) {
	// Already signed in — no reason to show a login form.
	if (locals.sessionToken) redirect(303, safeNext(url.searchParams.get('next')));

	return {
		expired: url.searchParams.get('expired') === '1',
		next: safeNext(url.searchParams.get('next'))
	};
}

export const actions = {
	default: async ({ request, fetch, cookies, url }) => {
		const form = await request.formData();
		const email = (form.get('email') ?? '').toString().trim();
		const password = (form.get('password') ?? '').toString();
		const next = safeNext(form.get('next')?.toString() ?? url.searchParams.get('next'));

		if (!email || !password) {
			// Echo the email back but never the password — a re-rendered form must
			// not put the password in the HTML.
			return fail(400, { message: 'Enter your clinic email and password.', email });
		}

		const res = await login(fetch, {
			email,
			password,
			userAgent: request.headers.get('user-agent') ?? ''
		});

		if (!res.ok) {
			return fail(res.retryAfter ? 429 : 401, { message: res.message, email });
		}

		setSessionCookie(cookies, res.token);
		redirect(303, next);
	}
};
