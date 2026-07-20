import { fail, redirect } from '@sveltejs/kit';
import { createRequest, SessionExpiredError } from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

const clean = (v) => (v ?? '').toString().trim();

export const actions = {
	default: async ({ request, fetch, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();

		const payload = {
			patient_name: clean(f.get('patient_name')),
			species: clean(f.get('species')),
			owner_name: clean(f.get('owner_name')),
			owner_mobile: clean(f.get('owner_mobile')),
			prior_clinic_name: clean(f.get('prior_clinic_name')),
			prior_clinic_phone: clean(f.get('prior_clinic_phone')),
			prior_clinic_fax: clean(f.get('prior_clinic_fax')),
			prior_clinic_email: clean(f.get('prior_clinic_email'))
		};

		let res;
		try {
			res = await createRequest(fetch, token, payload);
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
		if (!res.ok) return fail(400, { message: res.message, values: payload });

		// Straight to the new request's detail page — that's where the consent QR
		// lives, which is the very next thing the front desk needs if the owner is
		// standing at the counter.
		redirect(303, `/requests/${res.request.id}`);
	}
};
