import { error, fail } from '@sveltejs/kit';
import QRCode from 'qrcode';
import {
	getRequest,
	listProviders,
	logOutcome,
	notifyProvider,
	SessionExpiredError
} from '$lib/server/trellis.js';
import { requireSession, endDeadSession } from '$lib/server/session.js';

export async function load({ fetch, params, url, locals, cookies }) {
	const token = requireSession(locals, url);

	let request, providers;
	try {
		request = await getRequest(fetch, token, params.id);
		// Needed for the "notify provider" picker. A backend hiccup here must not
		// take down the whole request view — the picker just renders empty.
		providers = await listProviders(fetch, token).catch(() => []);
	} catch (e) {
		if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
		throw e;
	}
	if (!request) error(404, 'Request not found');

	// While the owner hasn't signed, the front desk can hand them a QR that opens
	// the consent portal on their phone. Built from this app's own origin.
	let consentUrl = null;
	let consentQr = null;
	if (request.consent_token && request.consent_status === 'pending') {
		consentUrl = `${url.origin}/c/${request.consent_token}`;
		consentQr = await QRCode.toDataURL(consentUrl, {
			margin: 1,
			width: 320,
			color: { dark: '#12211b', light: '#ffffff' }
		}).catch(() => null);
	}

	// The vet-facing summary link is only surfaced once records are actually back
	// and processed — i.e. the request reached ready/delivered.
	const READY_STATES = new Set(['ready', 'delivered']);
	const summaryUrl =
		request.summary_token && READY_STATES.has(request.state)
			? `${url.origin}/s/${request.summary_token}`
			: null;

	// The sender's magic upload link — what staff read out on a follow-up call
	// ("I'll text you a link") until the packet carries it as QR + short URL.
	// Only shown while the backend would actually accept an upload.
	const UPLOADABLE = new Set(['dispatched', 'nagging', 'escalation_pending', 'received', 'extracting', 'ready']);
	const uploadUrl =
		request.upload_token && UPLOADABLE.has(request.state)
			? `${url.origin}/u/${request.upload_token}`
			: null;

	return { request, providers, consentUrl, consentQr, summaryUrl, uploadUrl };
}

const clean = (v) => (v ?? '').toString().trim();

export const actions = {
	// Record what a phone call to the prior clinic produced.
	outcome: async ({ request, fetch, params, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();

		try {
			const res = await logOutcome(fetch, token, params.id, {
				outcome: clean(f.get('outcome')),
				note: clean(f.get('note'))
			});
			if (!res.ok) return fail(400, { message: res.message });
			return { logged: true, state: res.request.state };
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
	},

	// Hand the finished summary to one of the clinic's vets.
	notify: async ({ request, fetch, params, locals, cookies, url }) => {
		const token = requireSession(locals, url);
		const f = await request.formData();
		const providerId = clean(f.get('provider_id'));
		if (!providerId) return fail(400, { message: 'Pick a provider to notify.' });

		try {
			const res = await notifyProvider(fetch, token, params.id, providerId);
			if (!res.ok) return fail(400, { message: res.message });
			// `sent` is false whenever carrier dispatch is stubbed. Pass it through
			// so the UI can say what actually happened instead of implying a text
			// went out.
			return { notified: true, sent: res.sent, provider: res.provider, channel: res.channel };
		} catch (e) {
			if (e instanceof SessionExpiredError) endDeadSession(cookies, url);
			throw e;
		}
	}
};
