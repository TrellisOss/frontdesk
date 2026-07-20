import { fail } from '@sveltejs/kit';
import { getConsent, signConsent } from '$lib/server/trellis.js';

export async function load({ fetch, params }) {
	const consent = await getConsent(fetch, params.token).catch(() => null);
	// null => token unknown/expired at the backend. We still render a friendly
	// "link not valid" screen rather than a 404 so a mis-scanned QR isn't scary.
	return { token: params.token, consent };
}

const clean = (v) => (v ?? '').toString().trim();

export const actions = {
	sign: async ({ request, fetch, params }) => {
		const f = await request.formData();

		// owner_reported_claims arrives as a JSON string (built client-side).
		let claims;
		const rawClaims = clean(f.get('owner_reported_claims'));
		if (rawClaims) {
			try {
				claims = JSON.parse(rawClaims);
			} catch {
				claims = undefined;
			}
		}

		const payload = {
			owner_name: clean(f.get('owner_name')),
			prior_clinic_name: clean(f.get('prior_clinic_name')),
			prior_clinic_phone: clean(f.get('prior_clinic_phone')),
			prior_clinic_fax: clean(f.get('prior_clinic_fax')),
			prior_clinic_email: clean(f.get('prior_clinic_email')),
			prior_clinic_source: clean(f.get('prior_clinic_source')) || 'owner',
			signature_data_url: clean(f.get('signature_data_url'))
		};
		if (claims && (claims.notes || (claims.tags && claims.tags.length))) {
			payload.owner_reported_claims = claims;
		}

		const res = await signConsent(fetch, params.token, payload);
		if (!res.ok) return fail(400, { message: res.message });
		return { done: true };
	}
};
