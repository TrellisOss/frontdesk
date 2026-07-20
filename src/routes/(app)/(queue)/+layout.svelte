<script>
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import { triage } from '$lib/triage.js';
	import { agoShort, shortDate } from '$lib/format.js';

	let { data, children } = $props();

	const board = $derived(triage(data.requests));
	const selectedId = $derived(page.params.id ?? null);

	// Lanes in the order a shift actually works them: what's blocked, what's
	// finished and wanted now, what's moving on its own, what's closed.
	const lanes = $derived([
		{ key: 'needsYou', label: 'Needs you', tone: 'bad', rows: board.needsYou },
		{ key: 'ready', label: 'Ready', tone: 'good', rows: board.ready },
		{ key: 'inFlight', label: 'In flight', tone: 'neutral', rows: board.inFlight },
		{ key: 'done', label: 'Delivered', tone: 'muted', rows: board.done }
	]);

	// The second line of each row: the single most useful fact for that lane.
	// In needs-you that's what's wrong; everywhere else it's who we're waiting on.
	function subtitle(r, laneKey) {
		if (laneKey === 'needsYou') return r.headline;
		if (laneKey === 'ready') return r.prior_clinic_name || 'Records received';
		if (laneKey === 'done') return r.prior_clinic_name || '';
		return r.waiting;
	}

	// This screen lives open on a shared terminal for a whole shift. Without a
	// refresh it silently becomes a screenshot — a request goes ready and nobody
	// finds out until someone reloads.
	let refreshing = $state(false);
	let lastSync = $state(Date.now());

	onMount(() => {
		const REFRESH_MS = 20_000;

		async function sync() {
			// Don't poll a screen nobody is looking at, and don't stack requests if
			// one is already in flight.
			if (document.hidden || refreshing) return;
			refreshing = true;
			try {
				await invalidateAll();
				lastSync = Date.now();
			} finally {
				refreshing = false;
			}
		}

		const timer = setInterval(sync, REFRESH_MS);
		// Coming back to the tab should feel instant rather than waiting out the
		// rest of the interval.
		const onVisible = () => {
			if (!document.hidden) sync();
		};
		document.addEventListener('visibilitychange', onVisible);

		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});
</script>

<div class="split" class:has-detail={!!selectedId}>
	<aside class="list" aria-label="Records queue">
		<div class="list-head">
			<div class="lh-top">
				<h1>Records queue</h1>
				<a class="new" href="/requests/new"><span aria-hidden="true">+</span> New</a>
			</div>
			<p class="lh-stats">
				{#if board.needsYou.length}
					<strong class="bad">{board.needsYou.length}</strong> need a call ·
				{/if}
				{board.inFlight.length} in flight · {board.ready.length} ready
			</p>
		</div>

		<div class="list-scroll">
			{#if data.loadError}
				<p class="list-error">Backend unreachable — {data.loadError}</p>
			{:else if board.total === 0}
				<p class="list-empty">No requests yet.</p>
			{:else}
				{#each lanes as lane (lane.key)}
					{#if lane.rows.length}
						<div class="lane-head {lane.tone}">
							{lane.label}<span class="lane-count">{lane.rows.length}</span>
						</div>
						{#each lane.rows as r (r.id)}
							<a
								class="row {lane.tone}"
								class:selected={r.id === selectedId}
								class:stale={r.stale}
								href="/requests/{r.id}"
								aria-current={r.id === selectedId ? 'page' : undefined}
							>
								<span class="row-main">
									<span class="row-top">
										<span class="name">{r.patient_name}</span>
										{#if r.species}<span class="species">{r.species}</span>{/if}
									</span>
									<span class="row-sub">{subtitle(r, lane.key)}</span>
								</span>
								<span class="row-meta">
									<span class="age">{agoShort(r.created_at)}</span>
									<span class="date">{shortDate(r.created_at)}</span>
								</span>
							</a>
						{/each}
					{/if}
				{/each}
			{/if}
		</div>
	</aside>

	<main class="detail-pane">
		{@render children()}
	</main>
</div>

<style>
	.split {
		display: grid;
		grid-template-columns: 21rem minmax(0, 1fr);
		/* Fill the viewport below the topbar so each column scrolls on its own —
		   the list must not scroll away while you read a request. */
		height: calc(100dvh - 3.25rem);
	}

	/* ---- list ---- */

	.list {
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-right: 1px solid var(--line);
		background: var(--paper);
	}

	.list-head {
		flex: none;
		padding: 1rem 1rem 0.8rem;
		border-bottom: 1px solid var(--line);
	}
	.lh-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	h1 {
		margin: 0;
		font-size: 1.02rem;
	}
	.new {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.36rem 0.7rem;
		font-size: 0.82rem;
		font-weight: 600;
		color: #fff;
		background: var(--pine);
		border-radius: var(--radius-sm);
		text-decoration: none;
	}
	.new:hover {
		background: var(--pine-deep);
	}
	.lh-stats {
		margin: 0.4rem 0 0;
		font-size: 0.79rem;
		color: var(--ink-faint);
	}
	.lh-stats .bad {
		color: var(--st-bad);
	}

	.list-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.lane-head {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.5rem 1rem 0.35rem;
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-faint);
		background: var(--mist);
		border-bottom: 1px solid var(--line);
	}
	.lane-head.bad {
		color: var(--st-bad);
	}
	.lane-head.good {
		color: var(--st-good);
	}
	.lane-count {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--ink-soft);
		letter-spacing: 0;
	}

	/* Rows, not cards: ~52px each, so a full shift's queue fits without scrolling.
	   State is carried by a 3px left edge rather than a coloured panel — twelve
	   red panels is just noise, twelve red edges still scans. */
	.row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.5rem 0.9rem 0.5rem 0.75rem;
		border-left: 3px solid transparent;
		border-bottom: 1px solid var(--mist-deep);
		text-decoration: none;
		color: inherit;
	}
	.row:hover {
		background: var(--mist);
	}
	.row.bad {
		border-left-color: var(--st-bad);
	}
	.row.good {
		border-left-color: var(--st-good);
	}
	.row.neutral {
		border-left-color: var(--line);
	}
	.row.stale {
		border-left-color: var(--st-wait);
	}
	.row.muted {
		opacity: 0.62;
	}

	.row.selected {
		background: var(--mist-deep);
	}
	.row.selected .name {
		color: var(--pine-deep);
	}

	.row-main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
	}
	.row-top {
		display: flex;
		align-items: baseline;
		gap: 0.35rem;
		min-width: 0;
	}
	.name {
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.species {
		flex: none;
		font-size: 0.72rem;
		color: var(--ink-faint);
	}
	.row-sub {
		font-size: 0.775rem;
		color: var(--ink-soft);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.row.bad .row-sub {
		color: var(--st-bad);
	}

	.row-meta {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.1rem;
		font-variant-numeric: tabular-nums;
	}
	.age {
		font-size: 0.76rem;
		color: var(--ink-soft);
	}
	.date {
		font-size: 0.69rem;
		color: var(--ink-faint);
	}

	.list-error,
	.list-empty {
		margin: 0;
		padding: 1.5rem 1rem;
		font-size: 0.84rem;
		color: var(--ink-faint);
	}
	.list-error {
		color: var(--st-bad);
	}

	/* ---- detail ---- */

	.detail-pane {
		min-width: 0;
		overflow-y: auto;
	}

	/* Below this the two panes can't coexist: show the list, and let a selected
	   request take over the screen (the detail pane has its own back link). */
	@media (max-width: 860px) {
		.split {
			display: block;
			height: auto;
		}
		.list {
			border-right: 0;
		}
		.list-scroll {
			overflow: visible;
		}
		.split.has-detail .list {
			display: none;
		}
	}
</style>
