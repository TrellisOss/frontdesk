import { error, fail } from '@sveltejs/kit';
import { uploadContext, uploadDocument } from '$lib/server/trellis.js';

// The sender upload page. Public and token-gated: no login, no account, ever —
// the whole design bet is that the records clerk at the prior clinic does not
// have to adopt anything. See the product spec's sender commandment.
export async function load({ fetch, params }) {
	const ctx = await uploadContext(fetch, params.token).catch(() => null);
	if (!ctx) throw error(404, 'This upload link is no longer valid.');
	return { ctx };
}

export const actions = {
	upload: async ({ request, fetch, params }) => {
		const form = await request.formData();
		const files = form.getAll('documents').filter((f) => f && typeof f === 'object' && f.size > 0);
		if (!files.length) {
			return fail(400, { message: 'Choose at least one file to send.' });
		}

		// Forward sequentially; report per-file outcomes so a clerk sending a
		// batch knows exactly which ones made it.
		const sent = [];
		const failed = [];
		for (const file of files) {
			const res = await uploadDocument(fetch, params.token, file).catch(() => ({
				ok: false,
				message: 'network error'
			}));
			if (res.ok) sent.push(file.name);
			else failed.push({ name: file.name, message: res.message });
		}
		if (!sent.length) {
			return fail(502, { message: failed[0]?.message ?? 'Upload failed — please try again.', failed });
		}
		return { sent, failed };
	}
};
