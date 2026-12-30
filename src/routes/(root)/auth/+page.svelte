<script lang="ts">
	import type { EmailOtpType } from '@supabase/supabase-js';
	import { captureException } from '@sentry/sveltekit';
	import { page } from '$app/state';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { SvelteURL } from 'svelte/reactivity';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let error = $state<{ status: number; message: string } | null>(null);

	onMount(async () => {
		if (!browser) return;
		const token_hash = page.url.searchParams.get('token_hash');
		const type = page.url.searchParams.get('type') as EmailOtpType | null;

		const next = new SvelteURL(
			page.url.searchParams.get('next') ?? '/dashboard',
			page.url.origin
		);
		next.searchParams.delete('token_hash');
		next.searchParams.delete('type');
		next.searchParams.delete('next');
		const redirectTo = new SvelteURL(
			next.pathname + next.search,
			page.url.origin
		);
		if (token_hash && type) {
			const { error: authError } = await data.supabase.auth.verifyOtp({
				type,
				token_hash
			});
			if (!authError) {
				// eslint-disable-next-line svelte/no-navigation-without-resolve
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
	});
</script>

<main class="main" style="max-width: 540px;">
	{#if !error}
		<div class="flex justify-center">
			<img
				class="my-8 inline-block h-24 dark:hidden"
				src="/assets/logo_dark.png"
				alt="Duosmium Logo"
			/>
			<img
				class="my-8 hidden h-24 dark:inline-block"
				src="/assets/logo_light.png"
				alt="Duosmium Logo"
			/>
		</div>
		<h1 class="main mb-8 text-center">Loading...</h1>
	{:else}
		<h1 class="mb-4">An error occurred.</h1>
		<div role="alert" class="alert alert-error mt-4 mb-6">
			<span>{error.status}: {error.message}</span>
		</div>

		<p>
			If this error persists, please contact us at
			<a class="link" href="mailto:support@duosmium.org">
				support@duosmium.org
			</a>.
		</p>

		<p>
			<a class="link underline" href={resolve('/dashboard')}>
				Back to dashboard.
			</a>
		</p>
		<p><a class="link underline" href={resolve('/logout')}>Log Out</a></p>
	{/if}
</main>
