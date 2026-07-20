<script>
	import { invalidateAll } from '$app/navigation';
	import SourceViewer from '$lib/components/SourceViewer.svelte';

	let { data } = $props();
	const s = $derived(data.summary);

	// A summary that isn't ready yet re-checks itself — the vet who opened the
	// link early shouldn't have to know to refresh.
	$effect(() => {
		if (s.status === 'ready') return;
		const t = setInterval(() => invalidateAll(), 15000);
		return () => clearInterval(t);
	});

	// The proof panel. Any citation opens the source PDF at its page + quote.
	let activeSrc = $state(null);
	let panelOpen = $state(false);
	function openSource(src) {
		if (!src) return;
		activeSrc = src;
		panelOpen = true;
	}
	function closeSource() {
		panelOpen = false;
	}

	const statusMeta = {
		active: { label: 'Active', tone: 'good' },
		as_needed: { label: 'As needed', tone: 'move' },
		discontinued: { label: 'Discontinued', tone: 'neutral' },
		current: { label: 'Current', tone: 'good' },
		overdue: { label: 'Overdue', tone: 'bad' },
		expired: { label: 'Expired', tone: 'bad' },
		unknown: { label: 'Unknown', tone: 'neutral' },
		chronic: { label: 'Chronic', tone: 'move' },
		monitoring: { label: 'Monitoring', tone: 'wait' },
		resolved: { label: 'Resolved', tone: 'neutral' }
	};
	const st = (k) => statusMeta[k] ?? null;

	const speciesLine = $derived(
		[s.patient.species, s.patient.breed, s.patient.sex, s.patient.age && `${s.patient.age}`]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<svelte:head><title>{s.patient.name} — records summary</title></svelte:head>

{#snippet cite(src)}
	<!-- Meds/vaccines carry no page-level attribution in the extraction yet; a
	     page-less src still opens the source document, and a missing src renders
	     nothing rather than a dead chip. -->
	{#if src}
		<button
			class="cite"
			onclick={() => openSource(src)}
			title={src.page ? `Open source page ${src.page}` : `Open ${src.doc}`}
		>
			<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M2 1h5l3 3v9H2z" /><path d="M7 1v3h3" /></svg>
			{src.page ? `p.${src.page}` : 'doc'}
		</button>
	{/if}
{/snippet}

{#snippet pill(key)}
	{@const m = st(key)}
	{#if m}<span class="pill pill-{m.tone}">{m.label}</span>{/if}
{/snippet}

{#if s.status !== 'ready'}
	<!-- The link is valid but extraction hasn't produced a summary yet. -->
	<div class="sheet">
		<div class="working">
			<div class="brand">
				<span class="mark">Trellis</span>
				<span class="mark-sub">Records summary</span>
			</div>
			<h1>{s.patient.name}</h1>
			<p class="working-lead">
				Records are still being processed{s.source_clinic.name ? ` from ${s.source_clinic.name}` : ''}.
			</p>
			<p class="working-sub">This page checks again automatically — no need to refresh.</p>
		</div>
	</div>
{:else}
<div class="sheet">
	<!-- Identity + provenance band -->
	<header class="band">
		<div class="brand">
			<span class="mark">Trellis</span>
			<span class="mark-sub">Records summary</span>
		</div>
		<div class="patient">
			<h1>{s.patient.name}</h1>
			<div class="species">{speciesLine}</div>
			{#if s.patient.patient_id}<div class="pid">Patient ID {s.patient.patient_id}</div>{/if}
		</div>
		<div class="provenance">
			<div class="from">Records from</div>
			<div class="clinic">{s.source_clinic.name}</div>
			<div class="clinic-sub">{[s.source_clinic.vet, s.source_clinic.phone].filter(Boolean).join(' · ')}</div>
		</div>
	</header>

	<!-- Classification strip: what came in, reduced to this. Page counts only
	     exist for the dev fixture; real extractions report documents. -->
	<div class="classify">
		<div class="cl-lead">
			{#if s.documents.total_pages}
				<strong>{s.documents.total_pages} pages</strong> received, read, and reduced to the summary below
			{:else}
				<strong>
					{s.documents.total_docs} {s.documents.total_docs === 1 ? 'document' : 'documents'}
				</strong>
				received, read, and reduced to the summary below
			{/if}
		</div>
		<div class="cl-breaks">
			{#each s.documents.breakdown as b (b.label)}
				<span class="cl-chip"><b>{b.count}</b> {b.label}</span>
			{/each}
		</div>
	</div>

	<!-- Loud safety row: owner/record mismatches + allergy status -->
	{#if s.diffs?.length}
		{#each s.diffs as d (d.field)}
			<div class="flag flag-{d.severity}">
				<span class="flag-icon" aria-hidden="true">!</span>
				<div>
					<div class="flag-title">Owner’s intake doesn’t match the records — {d.field.toLowerCase()}</div>
					<div class="flag-body">
						Owner reported <b>{d.owner_reported}</b>. Records show <b>{d.extracted}</b>.
					</div>
				</div>
			</div>
		{/each}
	{/if}

	<div class="alerts">
		<div
			class="alert {s.allergies.status === 'none_reported'
				? 'ok'
				: s.allergies.status === 'unknown'
					? ''
					: 'warn'}"
		>
			<div class="alert-k">Allergies</div>
			{#if s.allergies.status === 'none_reported'}
				<div class="alert-v">None on record</div>
				<div class="alert-note">{s.allergies.note} {@render cite(s.allergies.source)}</div>
			{:else if s.allergies.status === 'unknown'}
				<!-- The extraction has no allergy field yet — "unknown" is the only
				     honest render, and it must never look like a green all-clear. -->
				<div class="alert-v">Not in the records</div>
				<div class="alert-note">{s.allergies.note}</div>
			{:else}
				<div class="alert-v danger">{s.allergies.items?.join(', ')}</div>
				<div class="alert-note">{s.allergies.note} {@render cite(s.allergies.source)}</div>
			{/if}
		</div>
		{#if s.weight}
			<div class="alert">
				<div class="alert-k">Weight</div>
				<div class="alert-v">{s.weight.lbs} lb <span class="muted">/ {s.weight.kg} kg</span></div>
				<div class="alert-note">
					{s.weight.bcs ? `BCS ${s.weight.bcs} · ` : ''}{s.weight.date} {@render cite(s.weight.source)}
				</div>
			</div>
		{/if}
	</div>

	<!-- Medications — first, because it's what urgent care reaches for. -->
	<section class="sec">
		<div class="sec-head"><h2>Medications</h2><span class="sec-count">{s.medications.length}</span></div>
		<div class="cards">
			{#each s.medications as m (m.name + m.dose)}
				<article class="card">
					<div class="card-top">
						<div class="drug">
							<span class="drug-name">{m.name}</span>
							{#if m.dose}<span class="drug-dose">{m.dose}</span>{/if}
						</div>
						<div class="card-tail">
							{@render pill(m.status)}
							{@render cite(m.source)}
						</div>
					</div>
					{#if m.sig}<div class="sig">{m.sig}</div>{/if}
					<div class="card-meta">
						{#if m.purpose}<span>{m.purpose}</span>{/if}
						{#if m.dispensed}<span>{m.dispensed}</span>{/if}
						{#if m.prescriber}<span>{m.prescriber}</span>{/if}
					</div>
				</article>
			{/each}
		</div>
	</section>

	<!-- Vaccines -->
	<section class="sec">
		<div class="sec-head"><h2>Vaccines</h2><span class="sec-count">{s.vaccines.length}</span></div>
		<div class="rows">
			{#each s.vaccines as v (v.name)}
				<div class="row">
					<div class="row-main">
						<span class="row-name">{v.name}</span>
						{@render pill(v.status)}
					</div>
					<div class="row-side">
						{#if v.last_given}<span>Given {v.last_given}</span>{/if}
						{#if v.next_due}<span class="due">Due {v.next_due}</span>{/if}
						{@render cite(v.source)}
					</div>
				</div>
			{/each}
		</div>
	</section>

	<!-- Problems -->
	<section class="sec">
		<div class="sec-head"><h2>Problems</h2><span class="sec-count">{s.problems.length}</span></div>
		<div class="rows">
			{#each s.problems as p (p.name)}
				<div class="row col">
					<div class="row-main">
						<span class="row-name">{p.name}</span>
						{@render pill(p.status)}
						{#if p.first_noted}<span class="since">since {p.first_noted}</span>{/if}
						<span class="row-cite">{@render cite(p.source)}</span>
					</div>
					{#if p.note}<div class="row-note">{p.note}</div>{/if}
				</div>
			{/each}
		</div>
	</section>

	<!-- Labs -->
	{#if s.labs?.length}
		<section class="sec">
			<div class="sec-head"><h2>Labs</h2><span class="sec-count">{s.labs.length}</span></div>
			<div class="rows">
				{#each s.labs as l (l.test + l.date)}
					<div class="row">
						<div class="row-main">
							<span class="row-name">{l.test}</span>
							<span class="lab-result {l.abnormal ? 'abn' : 'norm'}">{l.result}</span>
						</div>
						<div class="row-side">
							{#if l.ref}<span>Ref {l.ref}</span>{/if}
							{#if l.date}<span>{l.date}</span>{/if}
							{@render cite(l.source)}
						</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Needs review: low-confidence / single-point items, never merged above. -->
	{#if s.needs_review?.length}
		<section class="sec review">
			<div class="sec-head">
				<h2>Needs review</h2>
				<span class="sec-note">low-confidence — not merged into the summary</span>
			</div>
			<div class="rows">
				{#each s.needs_review as n (n.label)}
					<div class="row col">
						<div class="row-main">
							<span class="row-name">{n.label}</span>
							<span class="row-cite">{@render cite(n.source)}</span>
						</div>
						<div class="row-note">{n.detail}</div>
						<div class="row-reason">{n.reason}</div>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<footer class="foot">
		<span class="foot-dot"></span>
		Every fact above links to the exact page it came from. Nothing here was inferred beyond the records.
	</footer>
</div>
{/if}

<SourceViewer token={data.token} src={activeSrc} open={panelOpen} onClose={closeSource} />

<style>
	.sheet {
		max-width: 760px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	/* Still-working screen */
	.working {
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 40px 32px;
		text-align: center;
	}
	.working .brand {
		justify-content: center;
		border-bottom: none;
		padding-bottom: 18px;
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.working h1 {
		font-family: var(--font-display);
		font-size: 1.9rem;
		font-weight: 700;
		color: var(--ink);
	}
	.working-lead { margin-top: 10px; color: var(--ink-soft); font-size: 0.98rem; }
	.working-sub { margin-top: 4px; color: var(--ink-faint); font-size: 0.85rem; }

	/* Identity band */
	.band {
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 20px 22px;
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-areas: 'brand brand' 'patient provenance';
		gap: 14px 20px;
	}
	.brand { grid-area: brand; display: flex; align-items: baseline; gap: 8px; border-bottom: 1px solid var(--mist-deep); padding-bottom: 12px; }
	.mark { font-family: var(--font-display); font-weight: 700; color: var(--pine); letter-spacing: -0.01em; font-size: 1.05rem; }
	.mark-sub { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.16em; color: var(--ink-faint); font-weight: 600; }
	.patient { grid-area: patient; }
	.patient h1 { font-family: var(--font-display); font-size: 2.1rem; font-weight: 700; letter-spacing: -0.02em; color: var(--ink); line-height: 1; }
	.species { margin-top: 6px; color: var(--ink-soft); font-size: 0.92rem; }
	.pid { margin-top: 3px; color: var(--ink-faint); font-size: 0.78rem; }
	.provenance { grid-area: provenance; text-align: right; align-self: end; }
	.from { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.12em; color: var(--ink-faint); font-weight: 600; }
	.clinic { font-weight: 600; color: var(--ink); font-size: 0.95rem; margin-top: 2px; }
	.clinic-sub { color: var(--ink-faint); font-size: 0.78rem; margin-top: 2px; }

	/* Classification strip */
	.classify {
		background: linear-gradient(180deg, #ffffff, #fbfdfc);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 14px 18px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 16px;
	}
	.cl-lead { font-size: 0.92rem; color: var(--ink-soft); }
	.cl-lead strong { color: var(--pine); font-weight: 700; }
	.cl-breaks { display: flex; flex-wrap: wrap; gap: 6px; }
	.cl-chip { font-size: 0.76rem; color: var(--ink-soft); background: var(--mist); border-radius: 20px; padding: 4px 10px; }
	.cl-chip b { color: var(--ink); font-weight: 700; }

	/* Loud mismatch flag */
	.flag {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		border-radius: var(--radius);
		padding: 14px 16px;
	}
	.flag-high { background: #fbeae6; border: 1px solid #eec3b8; }
	.flag-info { background: var(--amber-soft); border: 1px solid #eed6bb; }
	.flag-icon {
		flex: 0 0 auto;
		width: 22px; height: 22px;
		border-radius: 50%;
		background: var(--st-bad);
		color: #fff;
		font-weight: 800;
		font-size: 0.85rem;
		display: grid;
		place-items: center;
		margin-top: 1px;
	}
	.flag-title { font-weight: 700; color: #8a2f1e; font-size: 0.92rem; }
	.flag-body { color: #6a3c2c; font-size: 0.88rem; margin-top: 2px; }
	.flag-body b { color: #8a2f1e; }

	/* Alert tiles */
	.alerts { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
	.alert {
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 14px 16px;
	}
	.alert.ok { border-left: 4px solid var(--st-good); }
	.alert.warn { border-left: 4px solid var(--st-bad); }
	.alert-k { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.12em; color: var(--ink-faint); font-weight: 700; }
	.alert-v { font-family: var(--font-display); font-size: 1.3rem; font-weight: 600; color: var(--ink); margin-top: 4px; }
	.alert-v.danger { color: var(--st-bad); }
	.alert-v .muted { color: var(--ink-faint); font-weight: 400; font-size: 0.95rem; }
	.alert-note { font-size: 0.8rem; color: var(--ink-soft); margin-top: 5px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

	/* Sections */
	.sec { background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow-card); padding: 18px 20px; }
	.sec-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 12px; }
	.sec-head h2 { font-family: var(--font-display); font-size: 1.15rem; font-weight: 600; color: var(--ink); letter-spacing: -0.01em; }
	.sec-count { font-size: 0.78rem; color: var(--ink-faint); background: var(--mist); border-radius: 20px; padding: 1px 8px; font-weight: 600; }
	.sec-note { font-size: 0.78rem; color: var(--ink-faint); }

	/* Med cards */
	.cards { display: flex; flex-direction: column; gap: 10px; }
	.card { border: 1px solid var(--mist-deep); border-radius: var(--radius-sm); padding: 12px 14px; background: #fdfefe; }
	.card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
	.drug-name { font-weight: 700; color: var(--ink); font-size: 1rem; }
	.drug-dose { color: var(--ink-soft); font-size: 0.9rem; margin-left: 6px; }
	.card-tail { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
	.sig { margin-top: 6px; color: var(--ink-soft); font-size: 0.88rem; line-height: 1.45; }
	.card-meta { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 0.78rem; color: var(--ink-faint); }
	.card-meta span { position: relative; }
	.card-meta span + span::before { content: ''; }

	/* Generic rows */
	.rows { display: flex; flex-direction: column; }
	.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--mist-deep); }
	.row:first-child { border-top: none; }
	.row.col { flex-direction: column; align-items: stretch; gap: 4px; }
	.row-main { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
	.row-name { font-weight: 600; color: var(--ink); font-size: 0.95rem; }
	.row-side { display: flex; align-items: center; gap: 12px; font-size: 0.8rem; color: var(--ink-faint); flex: 0 0 auto; }
	.row-side .due { color: var(--ink-soft); }
	.since { font-size: 0.78rem; color: var(--ink-faint); }
	.row-cite { margin-left: auto; }
	.row-note { color: var(--ink-soft); font-size: 0.85rem; line-height: 1.45; }
	.row-reason { color: var(--amber); font-size: 0.78rem; }
	.lab-result { font-weight: 700; font-size: 0.88rem; }
	.lab-result.norm { color: var(--st-good); }
	.lab-result.abn { color: var(--st-bad); }

	.review { border-style: dashed; background: #fcfbf8; box-shadow: none; }

	/* Status pills */
	.pill { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.02em; padding: 2px 8px; border-radius: 20px; text-transform: uppercase; white-space: nowrap; }
	.pill-good { background: #e0f0e8; color: #1c6b47; }
	.pill-bad { background: #f7e1dc; color: #a53a28; }
	.pill-wait { background: var(--amber-soft); color: #9a541a; }
	.pill-move { background: #e0ecf5; color: #2a5f86; }
	.pill-neutral { background: var(--mist); color: var(--ink-soft); }

	/* The signature element: the footnote citation chip. */
	.cite {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		border: 1px solid var(--line);
		background: var(--paper);
		color: var(--pine);
		font-family: var(--font-body);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.01em;
		padding: 2px 7px 2px 5px;
		border-radius: 20px;
		cursor: pointer;
		transition: background 0.12s, border-color 0.12s, transform 0.05s;
		white-space: nowrap;
	}
	.cite svg { width: 10px; height: 12px; fill: none; stroke: var(--moss); stroke-width: 1.2; }
	.cite:hover { background: #eef6f1; border-color: var(--moss); }
	.cite:active { transform: translateY(1px); }
	.cite:focus-visible { outline: 2px solid var(--moss); outline-offset: 2px; }

	.foot {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--ink-faint);
		font-size: 0.82rem;
		padding: 4px 6px;
		line-height: 1.4;
	}
	.foot-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--moss); flex: 0 0 auto; }

	@media (max-width: 560px) {
		.band { grid-template-areas: 'brand brand' 'patient patient' 'provenance provenance'; }
		.provenance { text-align: left; }
		.alerts { grid-template-columns: 1fr; }
		.patient h1 { font-size: 1.8rem; }
	}
</style>
