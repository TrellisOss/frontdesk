<script>
	import { enhance } from '$app/forms';
	import RequestTrack from '$lib/components/RequestTrack.svelte';
	import StateBadge from '$lib/components/StateBadge.svelte';
	import { NODES } from '$lib/track.js';
	import { eventLabel, actorLabel, dateTime } from '$lib/format.js';
	import { triage } from '$lib/triage.js';

	let { data, form } = $props();
	const r = $derived(data.request);

	// Phrased as what a person would say on the phone, not as state names. That
	// "they're sending it" puts the request back into the automated nag cadence
	// with a fresh timer is an implementation detail nobody at a desk should
	// need to know.
	const OUTCOMES = [
		{ value: 'sending', label: "They're sending it", hint: "We'll chase again in 2 days" },
		{ value: 'no_records', label: "Records don't exist", hint: 'Destroyed or never held' },
		{ value: 'refused', label: 'They refused', hint: "Won't release the records" },
		{ value: 'wrong_clinic', label: 'Wrong clinic', hint: 'Owner needs to confirm where' },
		{ value: 'closed', label: 'Stop chasing', hint: 'No longer needed' }
	];

	function resolutionLabel(value) {
		return OUTCOMES.find((o) => o.value === value)?.label ?? value;
	}

	// Read the handoff back out of the event log rather than relying on the form
	// result, which survives exactly one page load. "Nothing was actually sent"
	// is a permanent fact about this request and has to render on every visit.
	const handoff = $derived.by(() => {
		const e = (r.events ?? []).filter((x) => x.event_type === 'delivered').at(-1);
		if (!e?.metadata) return null;
		try {
			const m = typeof e.metadata === 'string' ? JSON.parse(e.metadata) : e.metadata;
			return { ...m, at: e.at };
		} catch {
			return null;
		}
	});

	let outcome = $state('');
	let note = $state('');
	let logging = $state(false);
	let notifying = $state(false);
	let providerId = $state('');

	// Timeline newest-first reads better for a status check.
	const events = $derived([...(r.events ?? [])].reverse());

	const who = $derived([r.species, r.owner_name, r.owner_mobile].filter(Boolean).join(' · '));

	// Reuse the board's own classification so the detail pane can never disagree
	// with the lane the request was clicked from.
	const blocked = $derived(triage([r]).needsYou[0] ?? null);
	const dial = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

	function contactLine(req) {
		return [req.prior_clinic_phone, req.prior_clinic_fax, req.prior_clinic_email].filter(Boolean).join(' · ');
	}

	let copied = $state(false);
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(data.consentUrl);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			copied = false;
		}
	}

	let summaryCopied = $state(false);
	async function copySummary() {
		try {
			await navigator.clipboard.writeText(data.summaryUrl);
			summaryCopied = true;
			setTimeout(() => (summaryCopied = false), 1600);
		} catch {
			summaryCopied = false;
		}
	}

	let uploadCopied = $state(false);
	async function copyUpload() {
		try {
			await navigator.clipboard.writeText(data.uploadUrl);
			uploadCopied = true;
			setTimeout(() => (uploadCopied = false), 1600);
		} catch {
			uploadCopied = false;
		}
	}
</script>

<div class="pane detail">
	<!-- Only needed on narrow screens: on desktop the list is already beside this. -->
	<a class="back mobile-only" href="/"><span aria-hidden="true">←</span> All requests</a>

	<div class="detail-head">
		<div>
			<h1>{r.patient_name}</h1>
			<div class="meta">{who}</div>
			<div class="meta">
				From {r.prior_clinic_name || 'prior clinic'}{#if contactLine(r)} · {contactLine(r)}{/if}
			</div>
			<div class="meta faint">Opened {dateTime(r.created_at)}</div>
		</div>
		<StateBadge state={r.state} />
	</div>

	<!-- When the loop is stuck, the number to dial is the entire job of this
	     screen. It goes above the timeline, not buried under it. -->
	{#if blocked}
		<div class="blocked">
			<div class="bl-body">
				<div class="bl-headline">{blocked.headline}</div>
				<div class="bl-action">{blocked.action}</div>
			</div>
			{#if blocked.contact}
				<a class="bl-call" href={dial(blocked.contact.phone)}>
					<span class="bl-call-label">Call {blocked.contact.label}</span>
					<span class="bl-call-number">{blocked.contact.phone}</span>
				</a>
			{:else}
				<div class="bl-call missing">
					<span class="bl-call-label">No number on file</span>
				</div>
			{/if}
		</div>

		<!-- ...and once they've made the call, somewhere to put the answer. Every
		     one of these states used to be a dead end: you could learn the records
		     were destroyed and have nowhere to record it, so the row stayed red
		     forever. -->
		<form
			class="outcome"
			method="POST"
			action="?/outcome"
			use:enhance={() => {
				logging = true;
				return async ({ update }) => {
					await update();
					logging = false;
					note = '';
				};
			}}
		>
			<div class="oc-head">What did they say?</div>
			<div class="oc-choices">
				{#each OUTCOMES as o (o.value)}
					<label class="oc-choice" class:picked={outcome === o.value}>
						<input type="radio" name="outcome" value={o.value} bind:group={outcome} />
						<span class="oc-label">{o.label}</span>
						<span class="oc-hint">{o.hint}</span>
					</label>
				{/each}
			</div>

			<input
				class="oc-note"
				name="note"
				bind:value={note}
				placeholder="Optional — who you spoke to, what they said"
			/>

			{#if form?.message}<p class="err">{form.message}</p>{/if}

			<button class="oc-submit" type="submit" disabled={!outcome || logging}>
				{logging ? 'Saving…' : 'Log this call'}
			</button>
		</form>
	{/if}

	{#if r.resolved_at && r.resolution}
		<!-- Already dealt with. Shown so nobody re-does a call that's been made. -->
		<div class="resolved">
			<span class="rs-label">Handled — {resolutionLabel(r.resolution)}</span>
			{#if r.resolution_note}<span class="rs-note">"{r.resolution_note}"</span>{/if}
			<span class="rs-when">{dateTime(r.resolved_at)}</span>
		</div>
	{/if}

	{#if data.consentQr}
		<div class="consent-panel">
			<div class="cp-qr">
				<img src={data.consentQr} alt="QR code to open the consent form" />
			</div>
			<div class="cp-body">
				<div class="cp-eyebrow">Awaiting owner consent</div>
				<h2>Have {r.owner_name?.split(' ')[0] || 'the owner'} scan to sign</h2>
				<p>Opens a 1-minute consent form on their phone — they confirm details, pick {r.patient_name}'s prior clinic, and sign. No app, no login.</p>
				<div class="cp-link">
					<code>{data.consentUrl}</code>
					<button type="button" onclick={copyLink}>{copied ? 'Copied' : 'Copy'}</button>
				</div>
			</div>
		</div>
	{/if}

	{#if r.has_authorization_pdf}
		<!-- Owner has signed → the full request packet exists: cover letter
		     (letterhead, TODAY urgency, upload QR + short URL, reciprocity) plus the
		     signed authorization as page 2. This is what gets faxed/emailed to the
		     prior clinic; the authorization-only link stays as a secondary option. -->
		<div class="packet">
			<div class="packet-head">
				<span class="authz-check" aria-hidden="true">✓</span>
				<span>Owner consent signed — the request packet for {r.prior_clinic_name || 'the prior clinic'} is ready.</span>
			</div>
			{#if data.clinic?.packet_ready}
				<div class="packet-actions">
					<a class="packet-cta" href="/requests/{r.id}/packet" target="_blank" rel="noopener">
						Open request packet (PDF)
					</a>
					<a class="packet-alt" href="/requests/{r.id}/authorization" target="_blank" rel="noopener">
						signed authorization only
					</a>
				</div>
				<p class="packet-note">2 pages, fax- and email-ready. Page 1 carries the upload QR and short link; page 2 is the signed authorization.</p>
			{:else}
				<p class="packet-note packet-warn">
					Add your clinic's address, phone, and a fax or email in
					<a href="/settings">Settings</a> to generate the packet — it needs a
					letterhead a records clerk will trust.
				</p>
			{/if}
		</div>
	{/if}

	{#if data.uploadUrl && !data.summaryUrl}
		<!-- What staff give the prior clinic on a call. No login on their end —
		     the link IS the credential, scoped to this one request. -->
		<div class="upload-link">
			<div class="ul-eyebrow">Sender upload link</div>
			<p>
				If {r.prior_clinic_name || 'the prior clinic'} is on the phone, give them this — it opens a
				drag-and-drop page for {r.patient_name}'s records. No account needed on their end.
			</p>
			<div class="ul-row">
				<code>{data.uploadUrl}</code>
				<button type="button" onclick={copyUpload}>{uploadCopied ? 'Copied' : 'Copy'}</button>
			</div>
		</div>
	{/if}

	{#if data.summaryUrl}
		<a class="summary-cta" href="/requests/{r.id}/summary">
			<div class="sc-body">
				<div class="sc-eyebrow">Records are in · summary ready</div>
				<div class="sc-title">Read {r.patient_name}'s cited summary</div>
				<div class="sc-sub">Meds, allergies, labs — every fact linked to its source page.</div>
			</div>
			<span class="sc-arrow" aria-hidden="true">→</span>
		</a>
	{/if}

	<!-- The handoff. `ready -> delivered` existed in the state machine from the
	     start with nothing able to fire it, so finished summaries sat in the
	     queue forever and the front desk's actual job — getting records to the
	     vet who is with the patient — had no button. -->
	{#if r.state === 'ready'}
		<form
			class="notify"
			method="POST"
			action="?/notify"
			use:enhance={() => {
				notifying = true;
				return async ({ update }) => {
					await update();
					notifying = false;
				};
			}}
		>
			<div class="nt-head">Hand off to a provider</div>

			{#if data.providers.length === 0}
				<p class="nt-empty">
					No providers saved yet. <a href="/settings">Add your vets in Settings</a> so you can send
					summaries in one tap.
				</p>
			{:else}
				<div class="nt-choices">
					{#each data.providers as p (p.id)}
						<label class="nt-choice" class:picked={providerId === p.id}>
							<input type="radio" name="provider_id" value={p.id} bind:group={providerId} />
							<span class="nt-name">{p.name}</span>
							<span class="nt-dest">{p.mobile || p.email}</span>
						</label>
					{/each}
				</div>

				{#if form?.message}<p class="err">{form.message}</p>{/if}

				<div class="nt-actions">
					<button class="nt-submit" type="submit" disabled={!providerId || notifying}>
						{notifying ? 'Sending…' : 'Send summary'}
					</button>
					<button class="nt-copy" type="button" onclick={copySummary}>
						{summaryCopied ? 'Link copied' : 'Copy link'}
					</button>
				</div>
			{/if}
		</form>
	{/if}

	{#if handoff}
		<!-- Say what actually happened, every time — not just once. Carrier
		     dispatch is still stubbed, and a record implying a vet was texted when
		     nothing left the building is worse than no record at all. -->
		<div class="notified" class:unsent={!handoff.sent}>
			{#if handoff.sent}
				Summary sent to <strong>{handoff.provider_name}</strong> by {handoff.channel} ·
				{dateTime(handoff.at)}
			{:else}
				Marked delivered to <strong>{handoff.provider_name}</strong> on {dateTime(handoff.at)} —
				but <strong>nothing was actually sent</strong>: no SMS/email carrier is configured yet.
				{#if data.summaryUrl}
					<button class="nt-inline-copy" type="button" onclick={copySummary}>
						{summaryCopied ? 'Link copied' : 'Copy the link'}
					</button> and pass it along.
				{/if}
			{/if}
		</div>
	{/if}

	<div class="detail-track">
		<RequestTrack state={r.state} />
		<div class="labels">
			{#each NODES as n (n)}<span>{n}</span>{/each}
		</div>
	</div>

	<ul class="timeline">
		{#each events as e (e.at + e.event_type)}
			<li class="tl-item">
				<span class="tl-time">{dateTime(e.at)}</span>
				<span class="tl-rail"><span class="tl-dot"></span></span>
				<div class="tl-body">
					<div class="to">{eventLabel(e.event_type)}</div>
					{#if e.from_state}<div class="desc">{e.from_state} → {e.to_state}</div>{/if}
					<div class="actor">{actorLabel(e.actor)}</div>
				</div>
			</li>
		{/each}
	</ul>
</div>

<style>
	/* Measure and padding come from .pane in app.css — shared with every other
	   screen in this pane so they all sit on the same left edge. */
	.mobile-only {
		display: none;
	}
	@media (max-width: 860px) {
		.mobile-only {
			display: inline-block;
		}
	}

	.meta.faint {
		color: var(--ink-faint);
		font-size: 0.8rem;
	}

	.blocked {
		display: flex;
		align-items: stretch;
		gap: 0;
		margin: 0.9rem 0 1.15rem;
		background: #fdf7f6;
		border: 1px solid #e6c4bc;
		border-radius: var(--radius);
		overflow: hidden;
	}
	.bl-body {
		flex: 1;
		min-width: 0;
		padding: 0.85rem 1rem;
	}
	.bl-headline {
		font-size: 0.94rem;
		font-weight: 600;
		color: var(--st-bad);
	}
	.bl-action {
		margin-top: 0.15rem;
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	.bl-call {
		flex: none;
		display: grid;
		align-content: center;
		gap: 0.12rem;
		padding: 0.85rem 1.15rem;
		text-align: right;
		text-decoration: none;
		background: #fbeeeb;
		border-left: 1px solid #e6c4bc;
	}
	.bl-call:hover {
		background: #f7e2dd;
	}
	.bl-call-label {
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--st-bad);
	}
	.bl-call-number {
		font-size: 1rem;
		font-weight: 600;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.bl-call.missing {
		background: var(--mist);
		border-left-color: var(--line);
	}
	.bl-call.missing .bl-call-label {
		color: var(--ink-faint);
	}
	@media (max-width: 560px) {
		.blocked {
			flex-direction: column;
		}
		.bl-call {
			border-left: 0;
			border-top: 1px solid #e6c4bc;
			text-align: left;
		}
	}

	/* ---- log a call outcome ---- */

	.outcome {
		margin: 0 0 1.15rem;
		padding: 1rem 1.1rem 1.1rem;
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}
	.oc-head {
		font-size: 0.88rem;
		font-weight: 600;
		color: var(--ink);
		margin-bottom: 0.7rem;
	}
	.oc-choices {
		display: grid;
		gap: 0.4rem;
		margin-bottom: 0.75rem;
	}
	.oc-choice {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: baseline;
		gap: 0.15rem 0.55rem;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.oc-choice:hover {
		background: var(--mist);
	}
	.oc-choice.picked {
		border-color: var(--pine);
		background: var(--mist);
	}
	.oc-choice input {
		margin: 0;
		accent-color: var(--pine);
	}
	.oc-label {
		font-size: 0.87rem;
		font-weight: 500;
		color: var(--ink);
	}
	.oc-hint {
		grid-column: 2;
		font-size: 0.76rem;
		color: var(--ink-faint);
	}

	.oc-note {
		width: 100%;
		box-sizing: border-box;
		padding: 0.55rem 0.7rem;
		font: inherit;
		font-size: 0.85rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		margin-bottom: 0.7rem;
	}
	.oc-note:focus-visible {
		outline: 2px solid var(--moss);
		outline-offset: 1px;
	}

	.oc-submit,
	.nt-submit {
		padding: 0.55rem 1rem;
		font: inherit;
		font-size: 0.87rem;
		font-weight: 600;
		color: #fff;
		background: var(--pine);
		border: 0;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.oc-submit:hover:not(:disabled),
	.nt-submit:hover:not(:disabled) {
		background: var(--pine-deep);
	}
	.oc-submit:disabled,
	.nt-submit:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.resolved {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0 0 1.15rem;
		padding: 0.7rem 0.9rem;
		font-size: 0.84rem;
		background: var(--mist);
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
	}
	.rs-label {
		font-weight: 600;
		color: var(--ink);
	}
	.rs-note {
		color: var(--ink-soft);
		font-style: italic;
	}
	.rs-when {
		margin-left: auto;
		color: var(--ink-faint);
		font-size: 0.78rem;
	}

	/* ---- hand off to a provider ---- */

	.notify {
		margin: 0 0 1.15rem;
		padding: 1rem 1.1rem 1.1rem;
		background: var(--paper);
		border: 1px solid #bfe0cf;
		border-radius: var(--radius);
	}
	.nt-head {
		font-size: 0.88rem;
		font-weight: 600;
		color: var(--ink);
		margin-bottom: 0.7rem;
	}
	.nt-empty {
		margin: 0;
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	.nt-choices {
		display: grid;
		gap: 0.4rem;
		margin-bottom: 0.75rem;
	}
	.nt-choice {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: baseline;
		gap: 0.55rem;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.nt-choice:hover {
		background: var(--mist);
	}
	.nt-choice.picked {
		border-color: var(--st-good);
		background: #f6fbf8;
	}
	.nt-choice input {
		margin: 0;
		accent-color: var(--st-good);
	}
	.nt-name {
		font-size: 0.87rem;
		font-weight: 500;
		color: var(--ink);
	}
	.nt-dest {
		font-size: 0.78rem;
		color: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}

	.nt-actions {
		display: flex;
		gap: 0.5rem;
	}
	.nt-copy {
		padding: 0.55rem 0.9rem;
		font: inherit;
		font-size: 0.87rem;
		font-weight: 500;
		color: var(--ink-soft);
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.nt-copy:hover {
		border-color: var(--moss);
		color: var(--ink);
	}

	.notified {
		margin: 0 0 1.15rem;
		padding: 0.7rem 0.9rem;
		font-size: 0.85rem;
		line-height: 1.45;
		border-radius: var(--radius-sm);
		background: #f6fbf8;
		border: 1px solid #bfe0cf;
		color: var(--ink-soft);
	}
	.notified.unsent {
		background: var(--amber-soft);
		border-color: #e8d4b8;
	}
	.nt-inline-copy {
		padding: 0;
		font: inherit;
		font-size: inherit;
		font-weight: 600;
		color: var(--amber);
		background: none;
		border: 0;
		text-decoration: underline;
		cursor: pointer;
	}

	.err {
		margin: 0 0 0.7rem;
		font-size: 0.84rem;
		color: var(--st-bad);
	}

	.upload-link {
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 16px 18px;
		margin-bottom: 1rem;
	}
	.ul-eyebrow {
		font-size: 0.66rem;
		text-transform: uppercase;
		letter-spacing: 0.14em;
		font-weight: 700;
		color: var(--pine);
	}
	.upload-link p {
		margin: 6px 0 10px;
		font-size: 0.86rem;
		color: var(--ink-soft);
		line-height: 1.5;
	}
	.ul-row { display: flex; gap: 8px; align-items: center; }
	.ul-row code {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.78rem;
		background: var(--mist);
		border-radius: var(--radius-sm);
		padding: 0.5rem 0.65rem;
		color: var(--ink-soft);
	}
	.ul-row button {
		font: inherit;
		font-size: 0.8rem;
		font-weight: 600;
		padding: 0.45rem 0.8rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--paper);
		color: var(--ink-soft);
		cursor: pointer;
	}
	.ul-row button:hover { border-color: var(--moss); color: var(--ink); }

	.authz {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.65rem 0.9rem;
		margin-bottom: 1rem;
		font-size: 0.85rem;
		color: var(--ink-soft);
		background: var(--mist);
		border-radius: var(--radius-sm);
	}
	.authz-check {
		color: var(--st-good);
		font-weight: 700;
		flex: 0 0 auto;
	}
	.authz a {
		color: var(--pine);
		font-weight: 600;
	}

	.packet {
		padding: 0.75rem 0.9rem;
		margin-bottom: 1rem;
		background: var(--mist);
		border-radius: var(--radius-sm);
	}
	.packet-head {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	.packet-actions {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		margin-top: 0.6rem;
	}
	.packet-cta {
		display: inline-block;
		padding: 0.4rem 0.85rem;
		background: var(--pine);
		color: var(--paper);
		font-size: 0.85rem;
		font-weight: 600;
		border-radius: var(--radius-sm);
		text-decoration: none;
	}
	.packet-cta:hover { background: var(--ink); }
	.packet-alt {
		color: var(--pine);
		font-size: 0.8rem;
		font-weight: 600;
	}
	.packet-note {
		margin: 0.55rem 0 0;
		font-size: 0.78rem;
		color: var(--ink-soft);
	}
	.packet-warn { color: var(--st-warn, #9a6a00); }
	.packet-warn a { color: var(--pine); font-weight: 600; }

	.consent-panel {
		display: flex;
		gap: 20px;
		align-items: center;
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 20px;
		margin: 6px 0 18px;
	}
	.cp-qr {
		flex: 0 0 auto;
		padding: 8px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 12px;
		line-height: 0;
	}
	.cp-qr img { width: 128px; height: 128px; display: block; }
	.cp-body { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
	.cp-eyebrow {
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		font-weight: 600;
		color: var(--amber);
	}
	.cp-body h2 {
		font-family: var(--font-display);
		font-weight: 600;
		font-size: 1.14rem;
		letter-spacing: -0.01em;
		color: var(--ink);
		margin: 0;
	}
	.cp-body p { margin: 0; color: var(--ink-soft); font-size: 0.9rem; line-height: 1.45; }
	.cp-link {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 4px;
	}
	.cp-link code {
		flex: 1;
		min-width: 0;
		background: var(--mist);
		border-radius: 8px;
		padding: 8px 10px;
		font-size: 0.78rem;
		color: var(--ink-soft);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cp-link button {
		flex: 0 0 auto;
		background: var(--pine);
		color: #fff;
		border: none;
		border-radius: 8px;
		padding: 8px 14px;
		font: inherit;
		font-size: 0.82rem;
		font-weight: 600;
		cursor: pointer;
	}
	@media (max-width: 560px) {
		.consent-panel { flex-direction: column; text-align: center; }
		.cp-link { flex-direction: column; }
		.cp-link code { width: 100%; }
	}

	.summary-cta {
		display: flex;
		align-items: center;
		gap: 16px;
		text-decoration: none;
		background: linear-gradient(135deg, var(--pine), var(--pine-deep));
		border-radius: var(--radius);
		padding: 16px 20px;
		margin: 6px 0 18px;
		box-shadow: var(--shadow-card);
	}
	.sc-body { flex: 1; min-width: 0; }
	.sc-eyebrow { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.14em; font-weight: 700; color: rgba(255, 255, 255, 0.72); }
	.sc-title { font-family: var(--font-display); font-weight: 600; font-size: 1.14rem; color: #fff; margin-top: 3px; letter-spacing: -0.01em; }
	.sc-sub { color: rgba(255, 255, 255, 0.78); font-size: 0.85rem; margin-top: 4px; }
	.sc-arrow { flex: 0 0 auto; color: #fff; font-size: 1.4rem; transition: transform 0.14s; }
	.summary-cta:hover .sc-arrow { transform: translateX(4px); }

</style>
