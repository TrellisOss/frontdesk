<script>
	// Staff (front desk) chrome.
	let { children, data } = $props();
</script>

<header class="topbar">
	<a class="wordmark" href="/">
		<span class="mark" aria-hidden="true">
			<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5">
				<path d="M9 1 L17 9 L9 17 L1 9 Z" />
				<path d="M9 1 V17 M1 9 H17" />
			</svg>
		</span>
		trellis <span class="sub">front desk</span>
	</a>
	<nav class="chrome">
		<!-- The profile drives the packet letterhead, so an incomplete one is a
		     blocking problem the front desk should see before they hit send —
		     not something they discover from a bounced fax. -->
		{#if data.clinic && !data.clinic.packet_ready}
			<a class="warn" href="/settings">Finish clinic setup</a>
		{/if}
		<a class="settings" href="/settings" aria-label="Clinic settings">
			<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<circle cx="12" cy="12" r="3" />
				<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.14.36.42.65.77.83H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
			</svg>
		</a>
		<div class="clinic"><span class="dot"></span>{data.clinic?.name ?? 'Front desk'}</div>
		<!-- POST, not a link: a GET sign-out can be triggered by any page that
		     manages to load a URL, which would log the desk out mid-shift. -->
		<form method="POST" action="/logout">
			<button class="signout" type="submit">Sign out</button>
		</form>
	</nav>
</header>

<style>
	.signout {
		display: block;
		padding: 0.3rem 0.55rem;
		font: inherit;
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--ink-faint);
		background: none;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.signout:hover {
		color: var(--ink);
		border-color: var(--line);
	}
</style>

{@render children()}
