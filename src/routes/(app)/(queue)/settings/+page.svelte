<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let submitting = $state(false);

	// Providers: the clinic's own vets, who finished summaries get handed to.
	// Not accounts — they never sign in, they receive a link.
	let editingId = $state(null);
	const pv = $derived(form?.providerValues ?? {});

	// After a save the action returns the saved clinic; before that, the loaded
	// one. A failed save returns the typed values so nothing is lost.
	const clinic = $derived(form?.values ?? form?.clinic ?? data.clinic ?? {});
	const ready = $derived((form?.clinic ?? data.clinic)?.packet_ready ?? false);

	// The zones a US clinic will actually pick. Free text would invite typos, and
	// a wrong zone silently corrupts the packet's "seen TODAY at {time}" line.
	const ZONES = [
		['America/New_York', 'Eastern'],
		['America/Chicago', 'Central'],
		['America/Denver', 'Mountain'],
		['America/Phoenix', 'Arizona (no DST)'],
		['America/Los_Angeles', 'Pacific'],
		['America/Anchorage', 'Alaska'],
		['Pacific/Honolulu', 'Hawaii']
	];
</script>

<div class="pane">
	<section class="panel primary">
		<div class="panel-head">
			<h2>Clinic details</h2>
			<span class="hint">{ready ? 'Ready to send' : 'Setup incomplete'}</span>
		</div>

		<div class="panel-body">
		<!-- This is not vanity data. Every field here prints on page 1 of the
		     records packet that a stranger's records clerk has to trust enough to
		     act on. Says so plainly, so it gets filled in properly once. -->
		<p class="lede">
			These appear on the letterhead of every records request you send, and tell the
			other clinic where to send records back.
		</p>

		{#if !ready}
			<p class="setup-warn">
				Add your address, phone, and a fax or email before sending requests — a packet
				without a return address usually gets ignored.
			</p>
		{/if}

		<form
			class="form"
			method="POST"
			action="?/save"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			}}
		>
			<div class="field">
				<label for="name">Clinic name</label>
				<input id="name" name="name" placeholder="e.g. Riverbend Animal Hospital"
					value={clinic.name ?? ''} />
			</div>

			<div class="field">
				<label for="address_line1">Street address</label>
				<input id="address_line1" name="address_line1" placeholder="1420 Riverside Dr"
					value={clinic.address_line1 ?? ''} />
			</div>
			<div class="field">
				<label for="address_line2">Suite / unit <span class="opt">optional</span></label>
				<input id="address_line2" name="address_line2" placeholder="Suite 200"
					value={clinic.address_line2 ?? ''} />
			</div>

			<div class="row row3">
				<div class="field">
					<label for="city">City</label>
					<input id="city" name="city" placeholder="Austin" value={clinic.city ?? ''} />
				</div>
				<div class="field">
					<label for="state">State</label>
					<input id="state" name="state" placeholder="TX" maxlength="2" value={clinic.state ?? ''} />
				</div>
				<div class="field">
					<label for="postal_code">ZIP</label>
					<input id="postal_code" name="postal_code" inputmode="numeric" placeholder="78704"
						value={clinic.postal_code ?? ''} />
				</div>
			</div>

			<div class="row">
				<div class="field">
					<label for="phone">Phone</label>
					<input id="phone" name="phone" inputmode="tel" placeholder="+1 512 555 0142"
						value={clinic.phone ?? ''} />
				</div>
				<div class="field">
					<label for="fax">Fax</label>
					<input id="fax" name="fax" inputmode="tel" placeholder="+1 512 555 0143"
						value={clinic.fax ?? ''} />
					<!-- Called out under the field rather than in the label: clinics routinely
					     publish a voice line they cannot receive faxes on, and records come
					     back by fax constantly. As a label suffix it wrapped to two lines and
					     knocked this input out of line with Phone. -->
					<span class="field-note">Where records come back.</span>
				</div>
			</div>

			<div class="row">
				<div class="field">
					<label for="email">Records email</label>
					<input id="email" name="email" inputmode="email" placeholder="records@yourclinic.com"
						value={clinic.email ?? ''} />
				</div>
				<div class="field">
					<label for="website">Website <span class="opt">optional</span></label>
					<input id="website" name="website" placeholder="yourclinic.com"
						value={clinic.website ?? ''} />
				</div>
			</div>

			<div class="field">
				<label for="timezone">Timezone</label>
				<select id="timezone" name="timezone">
					{#each ZONES as [zone, label] (zone)}
						<option value={zone} selected={clinic.timezone === zone}>{label} — {zone}</option>
					{/each}
				</select>
				<span class="field-note">
					Sets the “being seen today at 4:15 PM” line on outgoing requests.
				</span>
			</div>

			{#if form?.message}
				<p class="err">{form.message}</p>
			{/if}
			{#if form?.saved}
				<p class="ok">Saved.</p>
			{/if}

			<div class="actions">
				<button class="btn" type="submit" disabled={submitting}>
					{submitting ? 'Saving…' : 'Save details'}
				</button>
				<a class="note back" href="/">Back to queue</a>
			</div>
		</form>
		</div>
	</section>

	<section class="providers">
		<div class="p-head">
			<h2>Providers</h2>
			<p>Who finished summaries get handed to. They never sign in — they just get a link.</p>
		</div>

		{#if data.providers?.length}
			<ul class="p-list">
				{#each data.providers as p (p.id)}
					<li class="p-item">
						{#if editingId === p.id}
							<form
								class="p-edit"
								method="POST"
								action="?/editProvider"
								use:enhance={() => async ({ update }) => {
									await update();
									editingId = null;
								}}
							>
								<input type="hidden" name="id" value={p.id} />
								<input name="name" value={p.name} placeholder="Name" required />
								<input name="mobile" value={p.mobile} placeholder="Mobile" inputmode="tel" />
								<input name="email" value={p.email} placeholder="Email" inputmode="email" />
								<button class="p-save" type="submit">Save</button>
								<button class="p-cancel" type="button" onclick={() => (editingId = null)}>
									Cancel
								</button>
							</form>
						{:else}
							<div class="p-row">
								<span class="p-name">{p.name}</span>
								<span class="p-dest">{p.mobile || p.email}</span>
								<button class="p-link" type="button" onclick={() => (editingId = p.id)}>Edit</button>
								<form
									method="POST"
									action="?/removeProvider"
									use:enhance
								>
									<input type="hidden" name="id" value={p.id} />
									<button class="p-link danger" type="submit">Remove</button>
								</form>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="p-empty">
				No providers yet. Add your vets so records can be handed off in one tap.
			</p>
		{/if}

		<form
			class="p-add"
			method="POST"
			action="?/addProvider"
			use:enhance={() => async ({ update }) => await update()}
		>
			<input name="name" placeholder="Dr. Alvarez" value={pv.name ?? ''} required />
			<input name="mobile" placeholder="Mobile" inputmode="tel" value={pv.mobile ?? ''} />
			<input name="email" placeholder="Email" inputmode="email" value={pv.email ?? ''} />
			<button type="submit">Add</button>
		</form>

		{#if form?.providerMessage}<p class="p-err">{form.providerMessage}</p>{/if}
	</section>
</div>

<style>
	.lede {
		margin: 0 0 1rem;
		color: var(--ink-soft);
		font-size: 0.9rem;
		line-height: 1.5;
		max-width: 54ch;
	}

	.setup-warn {
		margin: 0 0 1.1rem;
		padding: 0.7rem 0.9rem;
		border-radius: 10px;
		background: #fdf3e0;
		border: 1px solid #f0d9ae;
		color: #8a5a12;
		font-size: 0.85rem;
		line-height: 1.5;
	}

	/* Global .form .row is a 2-up grid; city/state/ZIP wants 3 uneven columns.
	   Qualified with .form so it outranks the global rule regardless of the order
	   the stylesheets happen to land in. */
	.form .row3 {
		grid-template-columns: 2fr 0.7fr 1fr;
	}

	.opt {
		font-weight: 400;
		color: var(--ink-faint);
		font-size: 0.78rem;
		margin-left: 0.35rem;
	}

	/* .field-note and the select's box now come from app.css, so the timezone
	   picker matches the inputs above it instead of being 1px off with its own
	   radius and font-size. */

	.ok {
		color: var(--moss);
		font-size: 0.85rem;
		font-weight: 600;
	}

	/* Stacked under the clinic card, not beside it. This used to sit in column 2
	   of a two-column .workspace grid that predated the split view — inside the
	   pane it just made the two cards start at different heights. */
	.providers {
		margin-top: 1.25rem;
		padding: 1.35rem 1.5rem 1.5rem;
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
	}
	.p-head h2 {
		margin: 0;
		font-size: 1.02rem;
	}
	.p-head p {
		margin: 0.25rem 0 1rem;
		font-size: 0.84rem;
		color: var(--ink-faint);
	}
	.p-list {
		list-style: none;
		margin: 0 0 1rem;
		padding: 0;
	}
	.p-item {
		border-bottom: 1px solid var(--mist-deep);
	}
	.p-row {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		padding: 0.55rem 0;
	}
	.p-name {
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink);
	}
	.p-dest {
		flex: 1;
		font-size: 0.82rem;
		color: var(--ink-faint);
	}
	.p-link {
		padding: 0;
		font: inherit;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--ink-soft);
		background: none;
		border: 0;
		cursor: pointer;
	}
	.p-link:hover {
		color: var(--pine);
		text-decoration: underline;
	}
	.p-link.danger:hover {
		color: var(--st-bad);
	}
	.p-add,
	.p-edit {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding: 0.55rem 0;
	}
	.p-add input,
	.p-edit input {
		flex: 1;
		min-width: 8rem;
		padding: 0.5rem 0.65rem;
		font: inherit;
		font-size: 0.85rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
	}
	.p-add button,
	.p-save {
		flex: none;
		padding: 0.5rem 1rem;
		font: inherit;
		font-size: 0.85rem;
		font-weight: 600;
		color: #fff;
		background: var(--pine);
		border: 0;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.p-cancel {
		flex: none;
		padding: 0.5rem 0.8rem;
		font: inherit;
		font-size: 0.85rem;
		color: var(--ink-soft);
		background: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.p-empty {
		margin: 0 0 1rem;
		font-size: 0.85rem;
		color: var(--ink-faint);
	}
	.p-err {
		margin: 0.5rem 0 0;
		font-size: 0.84rem;
		color: var(--st-bad);
	}

	.back {
		text-decoration: none;
	}
</style>
