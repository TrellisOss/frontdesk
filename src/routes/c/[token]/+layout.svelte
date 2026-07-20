<script>
	let { children } = $props();
</script>

<div class="portal">
	{@render children()}
</div>

<style>
	/* The owner portal is a phone surface: single column, thumb-first, calm.
	   Shares the pine identity but warmer and roomier than the staff dashboard. */
	:global(body) {
		background:
			radial-gradient(130% 80% at 50% -10%, #f4f9f6 0%, var(--mist) 60%) fixed;
	}
	.portal {
		min-height: 100dvh;
		display: flex;
		justify-content: center;
		padding: max(env(safe-area-inset-top), 18px) 18px
			calc(env(safe-area-inset-bottom) + 22px);
	}
</style>
