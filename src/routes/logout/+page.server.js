import { redirect } from '@sveltejs/kit';
import { logout } from '$lib/server/trellis.js';
import { clearSessionCookie } from '$lib/server/session.js';

// Sign-out is a POST, not a link. A GET would let any page on the internet sign
// the front desk out with an <img src="/logout"> — harmless-looking, but a real
// nuisance mid-shift. SvelteKit's origin check on form actions covers the rest.
export const actions = {
	default: async ({ fetch, cookies, locals }) => {
		// Revoke server-side first so the token is dead everywhere, not just here.
		await logout(fetch, locals.sessionToken);
		clearSessionCookie(cookies);
		redirect(303, '/login');
	}
};

// Nothing to render — hitting /logout directly just bounces to the queue, which
// will send an unauthenticated visitor to /login on its own.
export function load() {
	redirect(303, '/');
}
