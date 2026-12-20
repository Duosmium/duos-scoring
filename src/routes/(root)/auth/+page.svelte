<script lang="ts">
	import type { EmailOtpType } from '@supabase/supabase-js';
	import { captureException } from '@sentry/sveltekit';
	import { page } from '$app/stores';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	export let data: PageData;

	let error: { status: number; message: string } | null = null;
	if (browser) {
		(async () => {
			const token_hash = $page.url.searchParams.get('token_hash');
			const type = $page.url.searchParams.get('type') as EmailOtpType | null;

			const next = new URL($page.url.searchParams.get('next') ?? '/dashboard');
			next.searchParams.delete('token_hash');
			next.searchParams.delete('type');
			next.searchParams.delete('next');
			const redirectTo = new URL(next.pathname + next.search, $page.url.origin);
			if (token_hash && type) {
				const { error: authError } = await data.supabase.auth.verifyOtp({
					type,
					token_hash
				});
				if (!authError) {
					await goto(redirectTo, { invalidateAll: true });
					return;
				}

				if (!authError.status || authError.status >= 500) {
					captureException(authError);
				}
				error = {
					status: authError.status || 500,
					message: authError.message
				};
			} else {
				error = {
					status: 400,
					message: 'Missing token or type'
				};
			}
		})();
	}
</script>

<main class="main">
	{#if !error}
		<div class="logo">
			<img
				class="dark:hidden inline-block"
				src="/assets/logo_dark.png"
				alt="Duosmium Logo"
			/>
			<img
				class="dark:inline-block hidden"
				src="/assets/logo_light.png"
				alt="Duosmium Logo"
			/>
		</div>
		<h1 class="main">Loading...</h1>
	{:else}
		<h1>An error occurred.</h1>
		<p class="error">{error.status}: {error.message}</p>

		<p>
			If this error persists, please contact us at <a
				href="mailto:support@duosmium.org">support@duosmium.org</a
			>.
		</p>

		<p><a class="underline" href="/dashboard">Back to dashboard.</a></p>
		<p><a class="underline" href="/logout">Log Out</a></p>
	{/if}
</main>

<style>
	main.main {
		max-width: 540px;
	}
	div.logo {
		display: flex;
		justify-content: center;
	}
	img {
		height: 96px;
		margin: 32px 0;
	}
	h1.main {
		margin-bottom: 32px;
		text-align: center;
	}
</style>
