<script>
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let signingIn = $state(false);
</script>

<svelte:head><title>Sign in · Trellis front desk</title></svelte:head>

<main class="shell">
	<div class="card">
		<div class="brand">
			<span class="mark" aria-hidden="true">
				<svg width="22" height="22" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5">
					<path d="M9 1 L17 9 L9 17 L1 9 Z" />
					<path d="M9 1 V17 M1 9 H17" />
				</svg>
			</span>
			<span class="name">trellis <span class="sub">front desk</span></span>
		</div>

		{#if data.expired}
			<p class="notice" role="status">
				You were signed out. Sign in again to get back to the queue.
			</p>
		{/if}

		<form
			method="POST"
			use:enhance={() => {
				signingIn = true;
				return async ({ update }) => {
					await update();
					signingIn = false;
				};
			}}
		>
			<input type="hidden" name="next" value={data.next} />

			<label for="email">Clinic email</label>
			<input
				id="email"
				name="email"
				type="email"
				autocomplete="username"
				required
				value={form?.email ?? ''}
				placeholder="frontdesk@yourclinic.vet"
			/>

			<label for="password">Password</label>
			<input
				id="password"
				name="password"
				type="password"
				autocomplete="current-password"
				required
			/>

			{#if form?.message}
				<p class="err" role="alert">{form.message}</p>
			{/if}

			<button type="submit" disabled={signingIn}>
				{signingIn ? 'Signing in…' : 'Sign in'}
			</button>
		</form>

		<!-- There is no self-service reset: the email on file *is* the login
		     identity, so a clinic that lost access to it can't be verified by
		     email either. Onboarding is human, and so is recovery. -->
		<p class="help">
			One shared sign-in per clinic. Forgot it? Contact Trellis support to have it reset.
		</p>
	</div>
</main>

<style>
	.shell {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 2rem 1.25rem;
	}

	.card {
		width: 100%;
		max-width: 25rem;
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: var(--shadow-card);
		padding: 2rem 1.85rem 1.6rem;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 1.75rem;
	}
	.mark {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: var(--radius-sm);
		background: var(--pine);
		color: #fff;
	}
	.name {
		font-family: var(--font-display);
		font-size: 1.15rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		color: var(--ink);
	}
	.sub {
		color: var(--ink-faint);
		font-weight: 500;
	}

	.notice {
		margin: 0 0 1.15rem;
		padding: 0.7rem 0.85rem;
		border-radius: var(--radius-sm);
		background: var(--amber-soft);
		border: 1px solid #e8d4b8;
		color: var(--amber);
		font-size: 0.86rem;
	}

	label {
		display: block;
		font-size: 0.82rem;
		font-weight: 600;
		color: var(--ink-soft);
		margin-bottom: 0.35rem;
	}

	input {
		width: 100%;
		box-sizing: border-box;
		padding: 0.65rem 0.75rem;
		margin-bottom: 1.05rem;
		font: inherit;
		color: var(--ink);
		background: var(--paper);
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
	}
	input:focus-visible {
		outline: 2px solid var(--moss);
		outline-offset: 1px;
		border-color: var(--moss);
	}

	.err {
		margin: -0.35rem 0 0.9rem;
		font-size: 0.85rem;
		color: var(--st-bad);
	}

	button {
		width: 100%;
		padding: 0.72rem 1rem;
		font: inherit;
		font-weight: 600;
		color: #fff;
		background: var(--pine);
		border: 0;
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	button:hover:not(:disabled) {
		background: var(--pine-deep);
	}
	button:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.help {
		margin: 1.4rem 0 0;
		padding-top: 1.1rem;
		border-top: 1px solid var(--mist-deep);
		font-size: 0.8rem;
		line-height: 1.5;
		color: var(--ink-faint);
	}
</style>
