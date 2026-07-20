<script>
	import { statusOf } from '$lib/track.js';
	let { state } = $props();
	const s = $derived(statusOf(state));
</script>

<span class="badge {s.tone}"><span class="tick"></span>{s.label}</span>
