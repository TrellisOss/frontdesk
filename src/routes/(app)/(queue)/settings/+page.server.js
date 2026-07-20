import { fail } from '@sveltejs/kit';
import {
	getClinic,
	updateClinic,
	listProviders,
	createProvider,
	updateProvider,
	deleteProvider,
	SessionExpiredError
} from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

export async function load({ fetch, locals, cookies, url }) {
	const token = requireSession(locals, url);
	try {
		return {
			clinic: await getClinic(fetch, token),
			providers: await listProviders(fetch, token).catch(() => [])
		};
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		return { clinic: null, providers: [] };
	}
}

const clean = (v) => (v ?? '').toString().trim();

export const actions = {
	save: async ({ request, fetch, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();

		// Every field is submitted every time — the backend treats this as a full
		// replace, so a cleared input clears the column. That's deliberate: there's
		// no other way for staff to remove a fax number they no longer have.
		//
		// One exception the backend enforces: email can't be cleared once the
		// clinic has a password, because it's the login identity.
		const payload = {
			name: clean(f.get('name')),
			address_line1: clean(f.get('address_line1')),
			address_line2: clean(f.get('address_line2')),
			city: clean(f.get('city')),
			state: clean(f.get('state')),
			postal_code: clean(f.get('postal_code')),
			phone: clean(f.get('phone')),
			fax: clean(f.get('fax')),
			email: clean(f.get('email')),
			website: clean(f.get('website')),
			timezone: clean(f.get('timezone'))
		};

		try {
			const res = await updateClinic(fetch, token, payload);
			if (!res.ok) {
				// Hand the typed values back so a validation error doesn't wipe the form.
				return fail(400, { message: res.message, values: payload });
			}
			return { saved: true, clinic: res.clinic };
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
	}
,

	// --- Providers: the clinic's own vets, who finished summaries get handed to.

	addProvider: async ({ request, fetch, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();
		const payload = {
			name: clean(f.get('name')),
			mobile: clean(f.get('mobile')),
			email: clean(f.get('email'))
		};
		try {
			const res = await createProvider(fetch, token, payload);
			if (!res.ok) return fail(400, { providerMessage: res.message, providerValues: payload });
			return { providerAdded: true };
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
	},

	editProvider: async ({ request, fetch, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();
		const id = clean(f.get('id'));
		const payload = {
			name: clean(f.get('name')),
			mobile: clean(f.get('mobile')),
			email: clean(f.get('email'))
		};
		try {
			const res = await updateProvider(fetch, token, id, payload);
			if (!res.ok) return fail(400, { providerMessage: res.message });
			return { providerSaved: true };
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
	},

	removeProvider: async ({ request, fetch, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();
		try {
			const res = await deleteProvider(fetch, token, clean(f.get('id')));
			if (!res.ok) return fail(400, { providerMessage: res.message });
			return { providerRemoved: true };
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
	}
};
