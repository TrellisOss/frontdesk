<script>
	let { data } = $props();
	const s = $derived(data.summary);
	const r = $derived(data.request);

	let copied = $state(false);
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(data.summaryUrl);
			copied = true;
			setTimeout(() => (copied = false), 1600);
		} catch {
			copied = false;
		}
	}

	// Every extracted fact carries where it came from. Rendering that inline is
	// the whole point — a vet who can't check the source won't trust the summary,
	// and a summary nobody trusts gets ignored in favour of the 200-page PDF.
	// Meds/vaccines have no page-level attribution upstream yet: a page-less
	// source labels the document, a missing one renders nothing.
	const cite = (src) => (src ? (src.page ? `p.${src.page}` : 'doc') : '');
</script>

<svelte:head><title>{r.patient_name} · summary</title></svelte:head>

<div class="pane">
	<div class="topline">
		<a class="back" href="/requests/{r.id}"><span aria-hidden="true">←</span> Request</a>
		<div class="topline-actions">
			<button type="button" onclick={copyLink}>{copied ? 'Link copied' : 'Copy share link'}</button>
			<a href={data.summaryUrl} target="_blank" rel="noopener">Full viewer ↗</a>
		</div>
	</div>

	{#if !s || s.status !== 'ready'}
		<p class="unavailable">
			The summary couldn't be loaded. It may still be processing — the queue will update on its
			own when it's ready.
		</p>
	{:else}
		<header class="head">
			<h1>{s.patient?.name ?? r.patient_name}</h1>
			<p class="who">
				{[s.patient?.species, s.patient?.breed, s.patient?.sex, s.patient?.age]
					.filter(Boolean)
					.join(' · ')}
			</p>
			{#if s.source_clinic}
				<p class="from">
					From {s.source_clinic.name}{#if s.source_clinic.vet} · {s.source_clinic.vet}{/if}
				</p>
			{/if}
		</header>

		{#if s.documents}
			<!-- What actually arrived, before anything is claimed about it. A records
			     dump is mostly invoices, and saying so up front sets expectations. -->
			<div class="docs">
				<strong>
					{#if s.documents.total_pages}{s.documents.total_pages} pages received{:else}{s.documents
							.total_docs} {s.documents.total_docs === 1 ? 'document' : 'documents'} received{/if}
				</strong>
				{#if s.documents.breakdown?.length}
					<span
						>— {s.documents.breakdown.map((b) => `${b.count} ${b.label.toLowerCase()}`).join(', ')}</span
					>
				{/if}
			</div>
		{/if}

		{#if s.diffs?.length}
			<!-- Owner said one thing, the records say another. Loud on purpose: this
			     is the single highest-value thing on the page clinically. -->
			<section class="diffs">
				<h2>Doesn't match what the owner told us</h2>
				{#each s.diffs as d (d.field)}
					<div class="diff" class:high={d.severity === 'high'}>
						<div class="d-field">{d.field}</div>
						<div class="d-row"><span class="d-tag">Owner said</span> {d.owner_reported}</div>
						<div class="d-row"><span class="d-tag">Records say</span> {d.extracted}</div>
					</div>
				{/each}
			</section>
		{/if}

		{#if s.medications?.length}
			<section>
				<h2>Medications</h2>
				{#each s.medications as m (m.name)}
					<div class="item">
						<div class="i-top">
							<span class="i-name">{m.name}</span>
							{#if m.dose}<span class="i-dose">{m.dose}</span>{/if}
							{#if m.status}<span class="i-chip">{m.status.replace('_', ' ')}</span>{/if}
							<span class="i-cite">{cite(m.source)}</span>
						</div>
						{#if m.sig}<div class="i-sub">{m.sig}</div>{/if}
						{#if m.purpose}<div class="i-faint">{m.purpose}</div>{/if}
					</div>
				{/each}
			</section>
		{/if}

		<section>
			<h2>Allergies</h2>
			<div class="item">
				<div class="i-top">
					<span
						class="i-name"
						class:none={s.allergies?.status === 'none_reported' || s.allergies?.status === 'unknown'}
					>
						{s.allergies?.status === 'none_reported'
							? 'None reported'
							: s.allergies?.status === 'present'
								? (s.allergies.items?.join(', ') ?? 'Present')
								: 'Not in the records'}
					</span>
					<span class="i-cite">{cite(s.allergies?.source)}</span>
				</div>
				{#if s.allergies?.note}<div class="i-sub">{s.allergies.note}</div>{/if}
			</div>
		</section>

		{#if s.weight}
			<section>
				<h2>Weight</h2>
				<div class="item">
					<div class="i-top">
						<span class="i-name">{s.weight.lbs} lb ({s.weight.kg} kg)</span>
						{#if s.weight.bcs}<span class="i-chip">BCS {s.weight.bcs}</span>{/if}
						<span class="i-cite">{cite(s.weight.source)}</span>
					</div>
					{#if s.weight.date}<div class="i-faint">Recorded {s.weight.date}</div>{/if}
				</div>
			</section>
		{/if}

		{#if s.problems?.length}
			<section>
				<h2>Problems</h2>
				{#each s.problems as p (p.name)}
					<div class="item">
						<div class="i-top">
							<span class="i-name">{p.name}</span>
							{#if p.status}<span class="i-chip">{p.status}</span>{/if}
							<span class="i-cite">{cite(p.source)}</span>
						</div>
						{#if p.note}<div class="i-sub">{p.note}</div>{/if}
					</div>
				{/each}
			</section>
		{/if}

		{#if s.vaccines?.length}
			<section>
				<h2>Vaccines</h2>
				{#each s.vaccines as v (v.name)}
					<div class="item">
						<div class="i-top">
							<span class="i-name">{v.name}</span>
							{#if v.status}<span class="i-chip">{v.status}</span>{/if}
							<span class="i-cite">{cite(v.source)}</span>
						</div>
						{#if v.last_given || v.next_due}
							<div class="i-faint">
								{#if v.last_given}Given {v.last_given}{/if}{#if v.next_due} · due {v.next_due}{/if}
							</div>
						{/if}
					</div>
				{/each}
			</section>
		{/if}

		{#if s.labs?.length}
			<section>
				<h2>Labs</h2>
				{#each s.labs as l (l.test + (l.date ?? ''))}
					<div class="item">
						<div class="i-top">
							<span class="i-name" class:abnormal={l.abnormal}>{l.test}</span>
							<span class="i-dose">{l.result}</span>
							<span class="i-cite">{cite(l.source)}</span>
						</div>
						{#if l.date}<div class="i-faint">{l.date}</div>{/if}
					</div>
				{/each}
			</section>
		{/if}

		{#if s.needs_review?.length}
			<!-- Kept separate and never merged into the sections above: a
			     low-confidence extraction silently mixed in with confirmed facts is
			     how a summary becomes dangerous. -->
			<section class="review">
				<h2>Needs review</h2>
				{#each s.needs_review as n (n.label)}
					<div class="item">
						<div class="i-top">
							<span class="i-name">{n.label}</span>
							<span class="i-cite">{cite(n.source)}</span>
						</div>
						{#if n.detail}<div class="i-sub">{n.detail}</div>{/if}
						{#if n.reason}<div class="i-faint">{n.reason}</div>{/if}
					</div>
				{/each}
			</section>
		{/if}
	{/if}
</div>

<style>
	/* Measure and padding come from .pane in app.css. */

	.topline {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.1rem;
	}
	.back {
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--ink-faint);
		text-decoration: none;
	}
	.back:hover {
		color: var(--pine);
	}
	.topline-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.topline-actions button,
	.topline-actions a {
		padding: 0.38rem 0.7rem;
		font: inherit;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--ink-soft);
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		text-decoration: none;
		cursor: pointer;
	}
	.topline-actions button:hover,
	.topline-actions a:hover {
		border-color: var(--moss);
		color: var(--ink);
	}

	.head {
		margin-bottom: 1.1rem;
	}
	h1 {
		margin: 0;
		font-size: 1.5rem;
	}
	.who,
	.from {
		margin: 0.2rem 0 0;
		font-size: 0.86rem;
		color: var(--ink-soft);
	}
	.from {
		color: var(--ink-faint);
	}

	.docs {
		padding: 0.6rem 0.85rem;
		margin-bottom: 1.35rem;
		font-size: 0.84rem;
		color: var(--ink-soft);
		background: var(--mist);
		border-radius: var(--radius-sm);
	}
	.docs strong {
		color: var(--ink);
	}

	section {
		margin-bottom: 1.5rem;
	}
	h2 {
		margin: 0 0 0.5rem;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-faint);
	}

	.item {
		padding: 0.55rem 0;
		border-bottom: 1px solid var(--mist-deep);
	}
	.item:last-child {
		border-bottom: 0;
	}
	.i-top {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0.45rem;
	}
	.i-name {
		font-size: 0.94rem;
		font-weight: 600;
		color: var(--ink);
	}
	.i-name.none {
		font-weight: 500;
		color: var(--ink-soft);
	}
	.i-name.abnormal {
		color: var(--st-bad);
	}
	.i-dose {
		font-size: 0.86rem;
		color: var(--ink-soft);
	}
	.i-chip {
		padding: 0.05rem 0.4rem;
		font-size: 0.7rem;
		font-weight: 600;
		color: var(--ink-soft);
		background: var(--mist-deep);
		border-radius: 999px;
	}
	.i-cite {
		margin-left: auto;
		font-size: 0.72rem;
		color: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	.i-sub {
		margin-top: 0.15rem;
		font-size: 0.85rem;
		color: var(--ink-soft);
	}
	.i-faint {
		margin-top: 0.1rem;
		font-size: 0.79rem;
		color: var(--ink-faint);
	}

	.diffs {
		padding: 0.85rem 1rem;
		background: #fdf7f6;
		border: 1px solid #e6c4bc;
		border-radius: var(--radius);
	}
	.diffs h2 {
		color: var(--st-bad);
	}
	.diff + .diff {
		margin-top: 0.7rem;
		padding-top: 0.7rem;
		border-top: 1px solid #e6c4bc;
	}
	.d-field {
		font-size: 0.88rem;
		font-weight: 600;
		color: var(--ink);
		margin-bottom: 0.2rem;
	}
	.d-row {
		font-size: 0.84rem;
		color: var(--ink-soft);
		line-height: 1.5;
	}
	.d-tag {
		display: inline-block;
		min-width: 5.5rem;
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--ink-faint);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.review .item {
		border-left: 3px solid var(--st-wait);
		padding-left: 0.7rem;
	}

	.unavailable {
		padding: 2rem 0;
		font-size: 0.9rem;
		color: var(--ink-faint);
	}

</style>
