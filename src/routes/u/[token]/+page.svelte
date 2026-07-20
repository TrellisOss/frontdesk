<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	const ctx = $derived(data.ctx);

	let fileInput = $state(null);
	let picked = $state([]); // File[] queued for send
	let dragging = $state(false);
	let sending = $state(false);
	// Names of everything successfully sent this visit, across batches.
	let sentNames = $state([]);
	let formEl = $state(null);

	const ACCEPT = '.pdf,.jpg,.jpeg,.png';

	function syncPicked() {
		picked = fileInput?.files ? [...fileInput.files] : [];
	}

	function onDrop(e) {
		e.preventDefault();
		dragging = false;
		const dropped = [...(e.dataTransfer?.files ?? [])];
		if (!dropped.length) return;
		// Merge drops into the input so one plain form submit carries them all.
		const dt = new DataTransfer();
		for (const f of picked) dt.items.add(f);
		for (const f of dropped) dt.items.add(f);
		fileInput.files = dt.files;
		syncPicked();
	}

	function clearPicked() {
		if (fileInput) fileInput.value = '';
		picked = [];
	}

	const done = $derived(sentNames.length > 0 && picked.length === 0);
</script>

<svelte:head><title>Send records — {ctx.patient_name}</title></svelte:head>

<div class="wrap">
	<header class="mast">
		<span class="mark">Trellis</span>
		<span class="mark-sub">Secure records upload</span>
	</header>

	{#if ctx.status === 'closed'}
		<div class="card center">
			<h1>This request is closed</h1>
			<p class="sub">
				{ctx.clinic_name} is no longer collecting records for {ctx.patient_name} through this link.
				If you still need to send something, please call the clinic directly.
			</p>
		</div>
	{:else}
		<div class="card">
			<div class="who">
				<div class="who-eyebrow">Records requested for</div>
				<h1>{ctx.patient_name}</h1>
				<p class="sub">
					{#if ctx.species}<span class="species">{ctx.species}</span> · {/if}being seen at
					<strong>{ctx.clinic_name}</strong>. Drop the patient's records below — PDFs straight from
					your practice software are perfect.
				</p>
				{#if ctx.uploaded > 0 && !sentNames.length}
					<p class="already">{ctx.uploaded} {ctx.uploaded === 1 ? 'file' : 'files'} already received — you can add more.</p>
				{/if}
			</div>

			<form
				method="POST"
				action="?/upload"
				enctype="multipart/form-data"
				bind:this={formEl}
				use:enhance={() => {
					sending = true;
					return async ({ update, result }) => {
						await update({ reset: false });
						sending = false;
						if (result.type === 'success' && result.data?.sent) {
							sentNames = [...sentNames, ...result.data.sent];
							clearPicked();
						}
					};
				}}
			>
				<label
					class="drop {dragging ? 'over' : ''}"
					ondragover={(e) => {
						e.preventDefault();
						dragging = true;
					}}
					ondragleave={() => (dragging = false)}
					ondrop={onDrop}
				>
					<input
						bind:this={fileInput}
						type="file"
						name="documents"
						accept={ACCEPT}
						multiple
						onchange={syncPicked}
					/>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M12 16V4m0 0-4 4m4-4 4 4" />
						<path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
					</svg>
					<span class="drop-main">
						{dragging ? 'Drop to add' : 'Drag files here, or click to choose'}
					</span>
					<span class="drop-sub">PDF, JPG, or PNG · several files at once is fine</span>
				</label>

				{#if picked.length}
					<ul class="queue">
						{#each picked as f (f.name + f.size)}
							<li><span class="q-name">{f.name}</span><span class="q-size">{Math.max(1, Math.round(f.size / 1024))} KB</span></li>
						{/each}
					</ul>
				{/if}

				{#if form?.message && !sending}
					<p class="error" role="alert">{form.message}</p>
				{/if}
				{#if form?.failed?.length && sentNames.length}
					<p class="error" role="alert">
						Didn't make it: {form.failed.map((x) => x.name).join(', ')} — try those again.
					</p>
				{/if}

				<div class="actions">
					<button class="send" type="submit" disabled={sending || !picked.length}>
						{sending ? 'Sending…' : picked.length > 1 ? `Send ${picked.length} files` : 'Send records'}
					</button>
					{#if picked.length}
						<button class="ghost" type="button" onclick={clearPicked} disabled={sending}>Clear</button>
					{/if}
				</div>
			</form>

			{#if done}
				<div class="done" role="status">
					<span class="done-check" aria-hidden="true">✓</span>
					<div>
						<div class="done-title">
							{sentNames.length} {sentNames.length === 1 ? 'file' : 'files'} sent — thank you
						</div>
						<div class="done-sub">
							{ctx.clinic_name} has {ctx.patient_name}'s records. You can close this page, or add
							more files above.
						</div>
					</div>
				</div>
			{/if}

			{#if ctx.clinic_fax}
				<p class="fax">Prefer fax? Send to <strong>{ctx.clinic_fax}</strong> — this link works either way.</p>
			{/if}
		</div>

		<p class="reciprocity">
			When your patients visit an urgent clinic on Trellis, you'll receive discharge summaries back
			automatically — free.
		</p>
	{/if}
</div>

<style>
	.wrap {
		max-width: 560px;
		margin: 0 auto;
		padding: 28px 16px 48px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.mast { display: flex; align-items: baseline; gap: 8px; }
	.mark { font-family: var(--font-display); font-weight: 700; color: var(--pine); font-size: 1.05rem; letter-spacing: -0.01em; }
	.mark-sub { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.16em; color: var(--ink-faint); font-weight: 600; }

	.card {
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 24px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.card.center { text-align: center; padding: 40px 28px; }

	.who-eyebrow { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.12em; color: var(--ink-faint); font-weight: 700; }
	h1 { font-family: var(--font-display); font-size: 1.8rem; font-weight: 700; color: var(--ink); letter-spacing: -0.02em; margin-top: 2px; }
	.sub { color: var(--ink-soft); font-size: 0.92rem; line-height: 1.5; margin-top: 6px; }
	.species { text-transform: capitalize; }
	.already { margin-top: 8px; font-size: 0.84rem; color: var(--moss); font-weight: 600; }

	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding: 34px 20px;
		border: 2px dashed var(--mist-deep);
		border-radius: var(--radius);
		background: #fbfdfc;
		cursor: pointer;
		text-align: center;
		transition: border-color 0.15s, background 0.15s;
	}
	.drop:hover, .drop.over { border-color: var(--moss); background: #f2f8f4; }
	.drop input { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
	.drop svg { width: 34px; height: 34px; fill: none; stroke: var(--moss); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
	.drop-main { font-weight: 600; color: var(--ink); font-size: 0.95rem; }
	.drop-sub { font-size: 0.8rem; color: var(--ink-faint); }

	.queue { list-style: none; display: flex; flex-direction: column; }
	.queue li { display: flex; justify-content: space-between; gap: 12px; padding: 7px 2px; border-top: 1px solid var(--mist-deep); font-size: 0.87rem; }
	.queue li:first-child { border-top: none; }
	.q-name { color: var(--ink); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.q-size { color: var(--ink-faint); flex: 0 0 auto; font-size: 0.78rem; }

	.actions { display: flex; gap: 10px; align-items: center; }
	.send {
		font: inherit;
		font-weight: 700;
		font-size: 0.95rem;
		color: #fff;
		background: var(--pine);
		border: none;
		border-radius: var(--radius-sm);
		padding: 0.7rem 1.4rem;
		cursor: pointer;
	}
	.send:disabled { opacity: 0.45; cursor: default; }
	.send:not(:disabled):hover { filter: brightness(1.08); }
	.ghost { font: inherit; font-size: 0.85rem; color: var(--ink-soft); background: none; border: 1px solid var(--line); border-radius: var(--radius-sm); padding: 0.55rem 0.9rem; cursor: pointer; }

	.error { color: var(--st-bad); font-size: 0.86rem; font-weight: 500; }

	.done { display: flex; gap: 12px; align-items: flex-start; background: #e9f4ee; border: 1px solid #c4e0d0; border-radius: var(--radius-sm); padding: 14px 16px; }
	.done-check { width: 24px; height: 24px; border-radius: 50%; background: var(--st-good); color: #fff; font-weight: 800; display: grid; place-items: center; flex: 0 0 auto; font-size: 0.85rem; }
	.done-title { font-weight: 700; color: #1c6b47; font-size: 0.94rem; }
	.done-sub { color: #2f6a4e; font-size: 0.86rem; margin-top: 2px; line-height: 1.45; }

	.fax { font-size: 0.84rem; color: var(--ink-faint); border-top: 1px solid var(--mist-deep); padding-top: 14px; }
	.fax strong { color: var(--ink-soft); }

	.reciprocity { text-align: center; font-size: 0.82rem; color: var(--ink-faint); line-height: 1.5; padding: 0 20px; }
</style>
