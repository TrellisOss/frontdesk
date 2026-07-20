<script>
	import { triage } from '$lib/triage.js';

	let { data } = $props();
	const board = $derived(triage(data.requests));
</script>

<svelte:head><title>Records queue · Trellis front desk</title></svelte:head>

<div class="placeholder">
	{#if board.needsYou.length}
		<!-- Don't render a neutral "pick something" when there is a specific,
		     answerable question on screen. Say what's blocked. -->
		<p class="lead">
			<strong>{board.needsYou.length}</strong>
			request{board.needsYou.length === 1 ? '' : 's'} can't move without a phone call.
		</p>
		<p class="sub">Pick one from the list to see who to call and what's already been tried.</p>
	{:else if board.total === 0}
		<p class="lead">Nothing in the queue yet.</p>
		<p class="sub">Start a request and it'll appear on the left as it moves.</p>
		<a class="cta" href="/requests/new">+ New request</a>
	{:else}
		<p class="lead">Nothing needs a call right now.</p>
		<p class="sub">
			{board.inFlight.length} in flight · {board.ready.length} ready to view. Select a request to
			see its timeline.
		</p>
	{/if}
</div>

<style>
	.placeholder {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 0.35rem;
		min-height: 100%;
		padding: 3rem 2rem;
		text-align: center;
	}
	.lead {
		margin: 0;
		font-family: var(--font-display);
		font-size: 1.05rem;
		color: var(--ink);
	}
	.lead strong {
		color: var(--st-bad);
	}
	.sub {
		margin: 0;
		max-width: 26rem;
		font-size: 0.88rem;
		line-height: 1.5;
		color: var(--ink-faint);
	}
	.cta {
		margin-top: 1rem;
		padding: 0.6rem 1.05rem;
		font-size: 0.9rem;
		font-weight: 600;
		color: #fff;
		background: var(--pine);
		border-radius: var(--radius-sm);
		text-decoration: none;
	}
	.cta:hover {
		background: var(--pine-deep);
	}

	/* On mobile the list is stacked above this, so a full-height empty state
	   would push it off-screen for no reason. */
	@media (max-width: 860px) {
		.placeholder {
			min-height: 0;
			padding: 2rem 1.5rem;
		}
	}
</style>
