<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	const consent = data.consent;

	// --- wizard state ---------------------------------------------------------
	// 0 intro · 1 confirm owner · 2 prior clinic · 3 known history · 4 sign
	let step = $state(0);
	const STEPS = ['You', 'Prior clinic', 'History', 'Sign'];

	let ownerName = $state(consent?.owner_name ?? '');

	// prior-clinic discovery
	let zip = $state('');
	let searching = $state(false);
	let searched = $state(false);
	let results = $state([]);
	let searchError = $state('');
	let selected = $state(null); // { name, address, phone, email, source }
	let manualMode = $state(false);
	let manualName = $state(consent?.prior_clinic_name ?? '');
	let manualPhone = $state(consent?.prior_clinic_phone ?? '');

	// known history (optional)
	const HISTORY_TAGS = ['On medication', 'Has allergies', 'Vaccines up to date', 'Recent surgery'];
	let tags = $state([]);
	let notes = $state('');

	// signature
	let canvas;
	let ctx;
	let drawing = false;
	let hasInk = $state(false);

	let submitting = $state(false);
	const done = $derived(!!form?.done);

	const patient = consent?.patient_name ?? 'your pet';
	// The requesting clinic now rides along on the consent payload (joined off the
	// request), so this page is correct regardless of which clinic's link was opened.
	const clinicName = consent?.clinic_name ?? 'Your urgent-care clinic';

	function canContinue() {
		if (step === 1) return ownerName.trim().length > 1;
		if (step === 2) return !!selected;
		if (step === 3) return true;
		return true;
	}

	function next() {
		if (step === 2 && !selected) return;
		step += 1;
	}
	function back() {
		if (step > 0) step -= 1;
	}

	// --- clinic search --------------------------------------------------------
	async function runSearch(e) {
		e?.preventDefault();
		const z = zip.trim();
		if (!z) return;
		searching = true;
		searchError = '';
		try {
			const res = await fetch(`/c/${data.token}/clinics?zip=${encodeURIComponent(z)}`);
			const body = await res.json();
			results = body.clinics ?? [];
			if (!res.ok || body.error) searchError = 'Lookup is unavailable — enter the clinic below instead.';
		} catch {
			searchError = 'Lookup is unavailable — enter the clinic below instead.';
			results = [];
		} finally {
			searching = false;
			searched = true;
		}
	}

	function choose(c) {
		selected = { name: c.name, address: c.address, phone: c.phone, email: '', source: 'owner_zip' };
		manualMode = false;
	}
	function confirmManual() {
		if (!manualName.trim() && !manualPhone.trim()) return;
		selected = { name: manualName.trim(), phone: manualPhone.trim(), address: '', email: '', source: 'owner_phone' };
	}

	function toggleTag(t) {
		tags = tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t];
	}

	// --- signature pad --------------------------------------------------------
	function signature(node) {
		canvas = node;
		const dpr = window.devicePixelRatio || 1;
		const rect = node.getBoundingClientRect();
		node.width = Math.round(rect.width * dpr);
		node.height = Math.round(rect.height * dpr);
		ctx = node.getContext('2d');
		ctx.scale(dpr, dpr);
		ctx.lineWidth = 2.4;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = '#12211b';

		const pos = (e) => {
			const r = node.getBoundingClientRect();
			return { x: e.clientX - r.left, y: e.clientY - r.top };
		};
		const start = (e) => {
			drawing = true;
			const p = pos(e);
			ctx.beginPath();
			ctx.moveTo(p.x, p.y);
			node.setPointerCapture?.(e.pointerId);
		};
		const move = (e) => {
			if (!drawing) return;
			const p = pos(e);
			ctx.lineTo(p.x, p.y);
			ctx.stroke();
			hasInk = true;
		};
		const end = () => { drawing = false; };

		node.addEventListener('pointerdown', start);
		node.addEventListener('pointermove', move);
		window.addEventListener('pointerup', end);
		return {
			destroy() {
				node.removeEventListener('pointerdown', start);
				node.removeEventListener('pointermove', move);
				window.removeEventListener('pointerup', end);
			}
		};
	}
	function clearSignature() {
		if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
		hasInk = false;
	}

	const today = new Intl.DateTimeFormat('en-US', {
		month: 'long', day: 'numeric', year: 'numeric'
	}).format(new Date());

	const claimsJSON = $derived(
		tags.length || notes.trim() ? JSON.stringify({ tags, notes: notes.trim() }) : ''
	);
</script>

<main class="card">
	{#if !consent}
		<!-- unknown / expired token -->
		<div class="state-screen">
			<div class="glyph muted" aria-hidden="true">⧖</div>
			<h1>This link isn't active</h1>
			<p>It may have expired or already been used. Ask the clinic to text you a new one.</p>
		</div>
	{:else if done || consent.status === 'signed'}
		<div class="state-screen">
			<div class="glyph good" aria-hidden="true">✓</div>
			<h1>Thank you, {ownerName.split(' ')[0] || 'and done'}.</h1>
			<p><strong>{clinicName}</strong> will now retrieve {patient}'s records from your prior clinic. You don't need to do anything else.</p>
			<div class="reciprocity">A copy of {patient}'s visit summary goes back to your prior clinic too — free.</div>
		</div>
	{:else if consent.status === 'expired'}
		<div class="state-screen">
			<div class="glyph muted" aria-hidden="true">⧖</div>
			<h1>This request has expired</h1>
			<p>Ask the front desk at {clinicName} to send a fresh link.</p>
		</div>
	{:else}
		<!-- brand + progress -->
		<div class="brandline">
			<span class="brand"><span class="brand-mark" aria-hidden="true"></span>trellis</span>
			<span class="secure" aria-hidden="true">🔒 Secure</span>
		</div>

		{#if step > 0}
			<div class="progress" role="list" aria-label="Progress">
				{#each STEPS as label, i (label)}
					<div class="node {i < step ? 'done' : ''} {i === step - 1 ? 'now' : ''}" role="listitem">
						<span class="pip" aria-hidden="true"></span>
						<span class="plabel">{label}</span>
					</div>
				{/each}
			</div>
		{/if}

		{#if step === 0}
			<!-- INTRO -->
			<section class="screen intro">
				<p class="eyebrow">Records request</p>
				<h1><strong>{clinicName}</strong> needs {patient}'s medical history</h1>
				<p class="lede">You're authorizing your previous vet to share {patient}'s complete records so the team can treat {patient} safely today. Takes about a minute.</p>
				<ul class="assure">
					<li>You choose which clinic to request from</li>
					<li>You sign once — nothing to download or print</li>
					<li>Your link is private to this one request</li>
				</ul>
			</section>
		{:else if step === 1}
			<!-- CONFIRM OWNER -->
			<section class="screen">
				<h2>First, confirm it's you</h2>
				<p class="sub">You'll sign the authorization for {patient}.</p>
				<label class="field">
					<span>Your full name</span>
					<input bind:value={ownerName} placeholder="e.g. Dana Lee" autocomplete="name" />
				</label>
				<div class="patient-chip">
					<span class="pc-label">Patient</span>
					<span class="pc-name">{patient}{#if consent.species} · {consent.species}{/if}</span>
				</div>
			</section>
		{:else if step === 2}
			<!-- PRIOR CLINIC (the star) -->
			<section class="screen">
				<h2>Where has {patient} been seen before?</h2>
				<p class="sub">Enter your zip and pick the clinic — we'll send the request there.</p>

				<form class="zip-row" onsubmit={runSearch}>
					<input
						bind:value={zip}
						inputmode="numeric"
						maxlength="10"
						placeholder="Zip code"
						aria-label="Zip code"
					/>
					<button class="zip-go" type="submit" disabled={searching || !zip.trim()}>
						{searching ? '…' : 'Find'}
					</button>
				</form>

				{#if searched}
					<div class="results">
						{#each results as c (c.name + c.address)}
							<button
								class="clinic-row {selected?.name === c.name && selected?.source === 'owner_zip' ? 'picked' : ''}"
								type="button"
								onclick={() => choose(c)}
							>
								<span class="ci">{c.name.slice(0, 1)}</span>
								<span class="cbody">
									<span class="cname">{c.name}</span>
									<span class="caddr">{c.address}</span>
									{#if c.phone}<span class="cphone">{c.phone}</span>{/if}
								</span>
								{#if c.distance_mi}<span class="cdist">{c.distance_mi} mi</span>{/if}
							</button>
						{/each}
						{#if results.length === 0 && !searchError}
							<p class="noresults">No clinics found for that zip.</p>
						{/if}
					</div>
				{/if}

				{#if searchError}<p class="inline-warn">{searchError}</p>{/if}

				<button class="manual-toggle" type="button" onclick={() => (manualMode = !manualMode)}>
					{manualMode ? '– Hide manual entry' : "Can't find it? Enter the clinic"}
				</button>

				{#if manualMode}
					<div class="manual">
						<label class="field">
							<span>Clinic name</span>
							<input bind:value={manualName} placeholder="Clinic name" />
						</label>
						<label class="field">
							<span>Clinic phone</span>
							<input bind:value={manualPhone} inputmode="tel" placeholder="Phone number" />
						</label>
						<button class="use-manual" type="button" onclick={confirmManual}>Use this clinic</button>
					</div>
				{/if}

				{#if selected}
					<div class="selected-banner">
						<span class="sb-check" aria-hidden="true">✓</span>
						<span><strong>{selected.name || 'Clinic'}</strong>{#if selected.phone} · {selected.phone}{/if}</span>
					</div>
				{/if}
			</section>
		{:else if step === 3}
			<!-- KNOWN HISTORY (optional) -->
			<section class="screen">
				<h2>Anything we should know about {patient}?</h2>
				<p class="sub">Optional — it helps us double-check the records we get back.</p>
				<div class="chips">
					{#each HISTORY_TAGS as t (t)}
						<button class="chip {tags.includes(t) ? 'on' : ''}" type="button" onclick={() => toggleTag(t)}>{t}</button>
					{/each}
				</div>
				<label class="field">
					<span>Notes (optional)</span>
					<textarea bind:value={notes} rows="3" placeholder="e.g. on gabapentin for arthritis"></textarea>
				</label>
			</section>
		{:else if step === 4}
			<!-- SIGN -->
			<section class="screen">
				<h2>Authorize & sign</h2>
				<div class="scope">
					<p>I, <strong>{ownerName || 'the owner'}</strong>, authorize the release of <strong>{patient}'s complete medical records</strong> to {clinicName}, and pre-authorize reasonable duplication fees.</p>
					<p class="scope-date">Signed {today}</p>
				</div>

				<div class="sigwrap">
					<canvas class="sigpad" use:signature aria-label="Signature pad"></canvas>
					<div class="sigfoot">
						<span class="sigx" aria-hidden="true">✕ ————</span>
						<button class="sig-clear" type="button" onclick={clearSignature} disabled={!hasInk}>Clear</button>
					</div>
				</div>
				{#if !hasInk}<p class="sig-hint">Sign above with your finger</p>{/if}

				{#if form?.message}<p class="inline-warn">{form.message}</p>{/if}
			</section>
		{/if}

		<!-- action bar -->
		<div class="actionbar">
			{#if step === 0}
				<button class="primary" type="button" onclick={() => (step = 1)}>Get started</button>
			{:else if step < 4}
				<div class="nav">
					<button class="ghost" type="button" onclick={back}>Back</button>
					{#if step === 3}
						<button class="primary" type="button" onclick={next}>Continue</button>
					{:else}
						<button class="primary" type="button" onclick={next} disabled={!canContinue()}>Continue</button>
					{/if}
				</div>
				{#if step === 3}<button class="skip" type="button" onclick={next}>Skip — nothing to add</button>{/if}
			{:else}
				<form
					method="POST"
					action="?/sign"
					use:enhance={({ formData }) => {
						// Write the canvas straight into the outgoing FormData — a Svelte
						// state update wouldn't reach the hidden input before submit.
						formData.set('signature_data_url', canvas ? canvas.toDataURL('image/png') : '');
						submitting = true;
						return async ({ update }) => {
							await update();
							submitting = false;
						};
					}}
				>
					<input type="hidden" name="owner_name" value={ownerName} />
					<input type="hidden" name="prior_clinic_name" value={selected?.name ?? ''} />
					<input type="hidden" name="prior_clinic_phone" value={selected?.phone ?? ''} />
					<input type="hidden" name="prior_clinic_email" value={selected?.email ?? ''} />
					<input type="hidden" name="prior_clinic_source" value={selected?.source ?? 'owner'} />
					<input type="hidden" name="owner_reported_claims" value={claimsJSON} />
					<input type="hidden" name="signature_data_url" value="" />
					<div class="nav">
						<button class="ghost" type="button" onclick={back} disabled={submitting}>Back</button>
						<button class="primary" type="submit" disabled={submitting || !hasInk}>
							{submitting ? 'Signing…' : 'Sign & authorize'}
						</button>
					</div>
				</form>
			{/if}
		</div>
	{/if}
</main>

<style>
	.card {
		width: 100%;
		max-width: 460px;
		align-self: flex-start;
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: 22px;
		box-shadow: var(--shadow-card);
		padding: 22px 22px 18px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	/* brand + progress */
	.brandline {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.02rem;
		letter-spacing: -0.02em;
		color: var(--pine-deep);
	}
	.brand-mark {
		width: 14px;
		height: 14px;
		transform: rotate(45deg);
		border: 2px solid var(--moss);
		border-radius: 3px;
	}
	.secure {
		font-size: 0.72rem;
		color: var(--ink-faint);
		font-weight: 500;
	}

	.progress {
		display: flex;
		gap: 6px;
	}
	.node {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	.pip {
		width: 100%;
		height: 4px;
		border-radius: 3px;
		background: var(--mist-deep);
		transition: background 0.25s ease;
	}
	.node.done .pip,
	.node.now .pip {
		background: var(--moss);
	}
	.plabel {
		font-size: 0.66rem;
		letter-spacing: 0.02em;
		color: var(--ink-faint);
		font-weight: 500;
	}
	.node.now .plabel {
		color: var(--pine-deep);
		font-weight: 600;
	}

	/* screens */
	.screen {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.eyebrow {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.14em;
		color: var(--moss);
		font-weight: 600;
		margin: 0;
	}
	h1 {
		font-family: var(--font-display);
		font-weight: 600;
		font-size: 1.62rem;
		line-height: 1.12;
		letter-spacing: -0.02em;
		color: var(--ink);
		margin: 0;
	}
	h1 strong { color: var(--pine); font-weight: 700; }
	h2 {
		font-family: var(--font-display);
		font-weight: 600;
		font-size: 1.34rem;
		line-height: 1.16;
		letter-spacing: -0.02em;
		color: var(--ink);
		margin: 0;
	}
	.lede { margin: 0; color: var(--ink-soft); line-height: 1.5; font-size: 0.98rem; }
	.sub { margin: -4px 0 4px; color: var(--ink-soft); line-height: 1.45; font-size: 0.92rem; }

	.assure {
		list-style: none;
		margin: 4px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.assure li {
		position: relative;
		padding-left: 26px;
		color: var(--ink-soft);
		font-size: 0.92rem;
		line-height: 1.35;
	}
	.assure li::before {
		content: '✓';
		position: absolute;
		left: 0;
		top: -1px;
		color: var(--moss);
		font-weight: 700;
	}

	/* fields */
	.field { display: flex; flex-direction: column; gap: 6px; }
	.field > span { font-size: 0.82rem; font-weight: 600; color: var(--ink-soft); }
	input,
	textarea {
		width: 100%;
		font: inherit;
		font-size: 1.02rem;
		color: var(--ink);
		background: var(--paper);
		border: 1.5px solid var(--line);
		border-radius: 12px;
		padding: 13px 14px;
		transition: border-color 0.15s ease, box-shadow 0.15s ease;
	}
	textarea { resize: vertical; line-height: 1.4; }
	input:focus,
	textarea:focus {
		outline: none;
		border-color: var(--moss);
		box-shadow: 0 0 0 3px rgba(63, 143, 107, 0.16);
	}

	.patient-chip {
		display: flex;
		align-items: center;
		justify-content: space-between;
		background: var(--mist);
		border-radius: 12px;
		padding: 12px 14px;
	}
	.pc-label { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--ink-faint); font-weight: 600; }
	.pc-name { font-weight: 600; color: var(--ink); }

	/* clinic search */
	.zip-row { display: flex; gap: 8px; }
	.zip-row input { flex: 1; }
	.zip-go {
		flex: 0 0 auto;
		padding: 0 20px;
		border-radius: 12px;
		border: none;
		background: var(--pine);
		color: #fff;
		font-weight: 600;
		font-size: 0.98rem;
		cursor: pointer;
	}
	.zip-go:disabled { opacity: 0.5; }

	.results { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
	.clinic-row {
		display: flex;
		align-items: center;
		gap: 12px;
		text-align: left;
		background: var(--paper);
		border: 1.5px solid var(--line);
		border-radius: 13px;
		padding: 11px 12px;
		cursor: pointer;
		transition: border-color 0.15s ease, background 0.15s ease;
	}
	.clinic-row:hover { border-color: var(--moss); }
	.clinic-row.picked { border-color: var(--pine); background: var(--mist); }
	.ci {
		flex: 0 0 auto;
		width: 38px; height: 38px;
		border-radius: 10px;
		background: var(--mist-deep);
		color: var(--pine-deep);
		display: grid; place-items: center;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.05rem;
	}
	.cbody { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
	.cname { font-weight: 600; color: var(--ink); font-size: 0.96rem; }
	.caddr { font-size: 0.8rem; color: var(--ink-faint); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.cphone { font-size: 0.78rem; color: var(--ink-faint); }
	.cdist { flex: 0 0 auto; font-size: 0.78rem; color: var(--ink-faint); font-weight: 500; }
	.noresults { color: var(--ink-faint); font-size: 0.9rem; margin: 4px 0; }

	.manual-toggle {
		align-self: flex-start;
		background: none;
		border: none;
		color: var(--pine);
		font: inherit;
		font-weight: 600;
		font-size: 0.9rem;
		cursor: pointer;
		padding: 2px 0;
	}
	.manual { display: flex; flex-direction: column; gap: 10px; }
	.use-manual {
		align-self: flex-start;
		background: var(--mist);
		border: 1.5px solid var(--line);
		border-radius: 10px;
		padding: 9px 14px;
		font: inherit;
		font-weight: 600;
		font-size: 0.9rem;
		color: var(--pine-deep);
		cursor: pointer;
	}
	.selected-banner {
		display: flex;
		align-items: center;
		gap: 9px;
		background: #eaf4ee;
		border: 1px solid #cfe6da;
		border-radius: 12px;
		padding: 11px 13px;
		font-size: 0.92rem;
		color: var(--pine-deep);
	}
	.sb-check {
		flex: 0 0 auto;
		width: 20px; height: 20px;
		border-radius: 50%;
		background: var(--pine);
		color: #fff;
		display: grid; place-items: center;
		font-size: 0.7rem;
	}
	.inline-warn { margin: 0; color: var(--amber); font-size: 0.86rem; }

	/* chips */
	.chips { display: flex; flex-wrap: wrap; gap: 8px; }
	.chip {
		background: var(--paper);
		border: 1.5px solid var(--line);
		border-radius: 999px;
		padding: 9px 15px;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 500;
		color: var(--ink-soft);
		cursor: pointer;
		transition: all 0.15s ease;
	}
	.chip.on { background: var(--pine); border-color: var(--pine); color: #fff; }

	/* signature */
	.scope {
		background: var(--mist);
		border-radius: 13px;
		padding: 14px;
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--ink-soft);
	}
	.scope p { margin: 0; }
	.scope strong { color: var(--ink); }
	.scope-date { margin-top: 8px !important; font-size: 0.8rem; color: var(--ink-faint); }
	.sigwrap {
		border: 1.5px dashed var(--line);
		border-radius: 14px;
		background: repeating-linear-gradient(0deg, #fff, #fff 27px, #f3f7f4 27px, #f3f7f4 28px);
		padding: 6px;
	}
	.sigpad {
		display: block;
		width: 100%;
		height: 168px;
		touch-action: none;
		cursor: crosshair;
	}
	.sigfoot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 8px 4px;
	}
	.sigx { color: var(--ink-faint); font-size: 0.8rem; letter-spacing: -1px; }
	.sig-clear {
		background: none;
		border: none;
		color: var(--pine);
		font: inherit;
		font-size: 0.86rem;
		font-weight: 600;
		cursor: pointer;
	}
	.sig-clear:disabled { color: var(--ink-faint); cursor: default; }
	.sig-hint { margin: 0; text-align: center; color: var(--ink-faint); font-size: 0.86rem; }

	/* action bar */
	.actionbar { display: flex; flex-direction: column; gap: 10px; margin-top: 2px; }
	.nav { display: flex; gap: 10px; }
	.primary {
		flex: 1;
		background: var(--pine);
		color: #fff;
		border: none;
		border-radius: 13px;
		padding: 15px;
		font: inherit;
		font-size: 1.02rem;
		font-weight: 600;
		cursor: pointer;
		transition: background 0.15s ease, transform 0.05s ease;
	}
	.primary:hover { background: var(--pine-deep); }
	.primary:active { transform: translateY(1px); }
	.primary:disabled { background: var(--ink-faint); opacity: 0.55; cursor: default; }
	.ghost {
		flex: 0 0 auto;
		background: none;
		border: 1.5px solid var(--line);
		border-radius: 13px;
		padding: 15px 20px;
		font: inherit;
		font-weight: 600;
		color: var(--ink-soft);
		cursor: pointer;
	}
	.skip {
		background: none;
		border: none;
		color: var(--ink-faint);
		font: inherit;
		font-size: 0.9rem;
		cursor: pointer;
		padding: 4px;
	}

	/* state screens */
	.state-screen {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 14px;
		padding: 26px 8px 18px;
	}
	.state-screen h1 { font-size: 1.5rem; }
	.state-screen p { margin: 0; color: var(--ink-soft); line-height: 1.5; }
	.glyph {
		width: 62px; height: 62px;
		border-radius: 50%;
		display: grid; place-items: center;
		font-size: 1.7rem;
		font-weight: 700;
	}
	.glyph.good { background: #eaf4ee; color: var(--pine); }
	.glyph.muted { background: var(--mist); color: var(--ink-faint); }
	.reciprocity {
		margin-top: 4px;
		background: var(--amber-soft);
		border-radius: 12px;
		padding: 12px 14px;
		font-size: 0.88rem;
		color: var(--amber);
		line-height: 1.4;
	}

	@media (prefers-reduced-motion: reduce) {
		.pip, .primary { transition: none; }
	}
</style>
