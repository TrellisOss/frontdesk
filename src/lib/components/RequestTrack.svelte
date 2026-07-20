<script>
	import { trackNodes } from '$lib/track.js';
	let { state, compact = false } = $props();
	const nodes = $derived(trackNodes(state));
</script>

<div class="track {compact ? 'compact' : ''}" role="img" aria-label="Request progress">
	{#each nodes as n, i (i)}
		{#if i > 0}
			<span class="seg {nodes[i - 1].cls === 'done' ? 'done' : ''}"></span>
		{/if}
		<span class="node {n.cls === 'upcoming' ? '' : n.cls}" title={n.label}></span>
	{/each}
</div>
