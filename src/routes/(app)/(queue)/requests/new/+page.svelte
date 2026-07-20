<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let submitting = $state(false);
	const values = $derived(form?.values ?? {});

	// Keep the disclosure open if the front desk had already entered clinic info
	// (e.g. a validation error round-tripped their values).
	const hasPriorClinic = $derived(
		!!(
			values.prior_clinic_name ||
			values.prior_clinic_phone ||
			values.prior_clinic_fax ||
			values.prior_clinic_email
		)
	);
</script>

<svelte:head><title>New request · Trellis front desk</title></svelte:head>

<div class="pane">
	<a class="back" href="/">← Queue</a>

	<div class="head">
		<h1>New records request</h1>
		<p class="sub">
			Four fields is enough. The owner picks their prior clinic when they sign.
		</p>
	</div>

	{#if data.clinic && !data.clinic.packet_ready}
		<!-- The packet can't be sent without letterhead, so warn here rather than
		     letting them fill this in and hit a wall at dispatch. -->
		<p class="setup-warn">
			Your clinic profile is incomplete, so requests can't be faxed out yet.
			<a href="/settings">Finish setup →</a>
		</p>
	{/if}

	<form
		class="form"
		method="POST"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		}}
	>
		<div class="field">
			<!-- svelte-ignore a11y_autofocus -->
			<label for="patient_name">Patient</label>
			<input
				id="patient_name"
				name="patient_name"
				placeholder="e.g. Luna"
				autofocus
				value={values.patient_name ?? ''}
			/>
		</div>

		<div class="row">
			<div class="field">
				<label for="species">Species</label>
				<input id="species" name="species" placeholder="Canine, feline…" value={values.species ?? ''} />
			</div>
			<div class="field">
				<label for="owner_mobile">Owner mobile</label>
				<input
					id="owner_mobile"
					name="owner_mobile"
					inputmode="tel"
					placeholder="+1 512 555 0142"
					value={values.owner_mobile ?? ''}
				/>
			</div>
		</div>

		<div class="field">
			<label for="owner_name">Owner name</label>
			<input
				id="owner_name"
				name="owner_name"
				placeholder="e.g. Maria Reyes"
				value={values.owner_name ?? ''}
			/>
		</div>

		<details class="disclosure" open={hasPriorClinic}>
			<summary>
				<span class="disc-label">Prior clinic details</span>
				<span class="disc-sub">Optional — the owner picks their clinic when they sign</span>
				<span class="disc-chevron" aria-hidden="true">›</span>
			</summary>
			<div class="disc-body">
				<div class="field">
					<label for="prior_clinic_name">Clinic name</label>
					<input
						id="prior_clinic_name"
						name="prior_clinic_name"
						placeholder="e.g. Riverside Animal Hospital"
						value={values.prior_clinic_name ?? ''}
					/>
				</div>
				<div class="row">
					<div class="field">
						<label for="prior_clinic_phone">Phone</label>
						<input
							id="prior_clinic_phone"
							name="prior_clinic_phone"
							inputmode="tel"
							placeholder="Phone"
							value={values.prior_clinic_phone ?? ''}
						/>
					</div>
					<div class="field">
						<label for="prior_clinic_fax">Fax</label>
						<input
							id="prior_clinic_fax"
							name="prior_clinic_fax"
							inputmode="tel"
							placeholder="Fax"
							value={values.prior_clinic_fax ?? ''}
						/>
					</div>
				</div>
				<div class="field">
					<label for="prior_clinic_email">Email</label>
					<input
						id="prior_clinic_email"
						name="prior_clinic_email"
						inputmode="email"
						placeholder="records@clinic.com"
						value={values.prior_clinic_email ?? ''}
					/>
				</div>
			</div>
		</details>

		<div class="seen">
			<span aria-hidden="true">◷</span> Seen today — the request goes out with a same-day urgency line.
		</div>

		{#if form?.message}
			<p class="err">{form.message}</p>
		{/if}

		<div class="actions">
			<button class="btn" type="submit" disabled={submitting}>
				{submitting ? 'Sending…' : 'Send request'}
				{#if !submitting}<span aria-hidden="true">→</span>{/if}
			</button>
			<span class="note">Owner gets a text to sign consent.</span>
		</div>
	</form>
</div>

<style>
	/* Padding and left edge come from .pane (app.css). Only the measure is
	   narrowed — four fields don't want a 46rem line — and it must stay a
	   max-width, never a re-centring, or this screen drifts sideways relative to
	   the request detail you were just looking at. */
	.pane {
		max-width: 38rem;
	}

	.back {
		display: inline-block;
		margin-bottom: 1.1rem;
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--ink-faint);
		text-decoration: none;
	}
	.back:hover {
		color: var(--pine);
	}

	.head {
		margin-bottom: 1.5rem;
	}
	h1 {
		margin: 0;
		font-size: 1.35rem;
	}
	.sub {
		margin: 0.35rem 0 0;
		font-size: 0.88rem;
		color: var(--ink-faint);
	}

	.setup-warn {
		margin: 0 0 1.3rem;
		padding: 0.7rem 0.9rem;
		font-size: 0.85rem;
		color: var(--amber);
		background: var(--amber-soft);
		border: 1px solid #e8d4b8;
		border-radius: var(--radius-sm);
	}
	.setup-warn a {
		color: var(--amber);
		font-weight: 600;
		white-space: nowrap;
	}

	/* .form, .field, .row, .disclosure, .seen, .err, .actions, .btn and .note all
	   come from app.css — this page reuses the existing form styling wholesale so
	   it stays in step with settings. */
	.form {
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 1.5rem;
	}
</style>
