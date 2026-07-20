<script>
	let { children } = $props();
</script>

<div class="viewer">
	{@render children()}
</div>

<style>
	/* The summary viewer is a clinical workstation surface: calm paper, generous
	   whitespace, content capped for readability. Reads well on a phone too. */
	:global(body) {
		background: #f4f7f5;
	}
	.viewer {
		min-height: 100dvh;
		padding: max(env(safe-area-inset-top), 20px) 18px calc(env(safe-area-inset-bottom) + 48px);
	}
</style>
