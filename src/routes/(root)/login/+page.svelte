<script lang="ts">
	import Head from '$lib/components/Head.svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import type { PageData } from './$types';

	let errorMessage = $state('');
	let successMessage = $state('');
	let view = $state<'sign_in' | 'sign_up' | 'forgot_pass' | 'pass_reset'>(
		'sign_in'
	);

	const buttonText = {
		sign_in: 'Log In',
		sign_up: 'Sign Up',
		forgot_pass: 'Reset Password',
		pass_reset: 'Reset Password'
	};

	const headingText = {
		sign_in: 'Duosmium Scoring Login',
		sign_up: 'Create a Duosmium Scoring Account',
		forgot_pass: 'Reset Password',
		pass_reset: 'Reset Password'
	};

	let { data }: { data: PageData } = $props();
	let supabase = $derived(data.supabase);

	let invite = $state<string | null>(null);

	onMount(() => {
		const reset = page.url.searchParams.get('reset');
		invite = page.url.searchParams.get('invite');

		if (reset !== null) {
			view = 'pass_reset';
		}
	});

	let loading = $state(false);
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');

	let passwordMismatch = $derived(
		(view === 'sign_up' || view === 'pass_reset') &&
			confirmPassword.length > 0 &&
			password !== confirmPassword
	);

	const handleLogin = async (e: SubmitEvent) => {
		e.preventDefault();
		if (
			(view === 'sign_up' || view === 'pass_reset') &&
			password !== confirmPassword
		) {
			errorMessage = 'Passwords do not match!';
			return;
		}

		errorMessage = '';
		successMessage = '';
		try {
			loading = true;

			switch (view) {
				case 'sign_in': {
					const { error } = await supabase.auth.signInWithPassword({
						email,
						password
					});
					if (error) throw error;
					await goto(
						invite
							? resolve('/(root)/(app)/invite/[invite]', { invite })
							: resolve('/dashboard'),
						{
							invalidateAll: true
						}
					);
					break;
				}
				case 'sign_up': {
					const { error } = await supabase.auth.signUp({
						email,
						password,
						options: {
							data: { name: name.trim() },
							emailRedirectTo: invite
								? `https://scoring.duosmium.org/invite/${invite}`
								: 'https://scoring.duosmium.org/dashboard'
						}
					});
					if (error) throw error;
					successMessage = 'Check your email for a confirmation link!';
					break;
				}
				case 'forgot_pass': {
					const { error } = await supabase.auth.resetPasswordForEmail(email, {
						redirectTo:
							'https://scoring.duosmium.org/login?reset' +
							(invite ? `&invite=${invite}` : '')
					});
					if (error) throw error;
					successMessage = 'Check your email for a password reset link!';
					break;
				}
				case 'pass_reset': {
					const { error } = await supabase.auth.updateUser({ password });
					if (error) throw error;
					await goto(
						invite
							? resolve('/(root)/(app)/invite/[invite]', { invite })
							: resolve('/dashboard'),
						{
							invalidateAll: true
						}
					);
					break;
				}
			}
		} catch (error) {
			if (error instanceof Error) {
				errorMessage = error.message;
			}
		} finally {
			loading = false;
		}
	};
</script>

<Head title="Login | Duosmium Scoring" />

<main class="main" style="max-width: 540px;">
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
	<h1 class="mb-8">{headingText[view]}</h1>
	{#if !successMessage}
		<form onsubmit={handleLogin} class="space-y-6">
			{#if view === 'sign_up'}
				<label class="flex flex-col gap-1.5">
					<span class="text-sm font-medium">Preferred Full Name</span>
					<input class="input w-full" required type="text" bind:value={name} />
				</label>
			{/if}

			{#if view === 'sign_in' || view === 'sign_up' || view === 'forgot_pass'}
				<label class="flex flex-col gap-1.5">
					<span class="text-sm font-medium">Email</span>
					<input
						class="input w-full"
						required
						type="email"
						bind:value={email}
					/>
				</label>
			{/if}

			{#if view === 'sign_in' || view === 'sign_up' || view === 'pass_reset'}
				<label class="flex flex-col gap-1.5">
					<span class="text-sm font-medium">Password</span>
					<input
						class="input w-full"
						required
						type="password"
						bind:value={password}
					/>
				</label>
			{/if}

			{#if view === 'sign_up' || view === 'pass_reset'}
				<label class="flex flex-col gap-1.5">
					<span class="text-sm font-medium">Confirm Password</span>
					<input
						class="input w-full"
						required
						type="password"
						bind:value={confirmPassword}
					/>
				</label>
			{/if}

			<button
				class="btn btn-outline"
				type="submit"
				aria-live="polite"
				disabled={loading}
			>
				{#if loading}
					<span class="loading loading-spinner loading-sm"></span>
					Loading
				{:else}
					{buttonText[view]}
				{/if}
			</button>
		</form>
	{/if}

	{#if passwordMismatch || errorMessage}
		<div role="alert" class="alert alert-error alert-soft mt-8">
			<span>{passwordMismatch ? 'Passwords do not match!' : errorMessage}</span>
		</div>
	{/if}

	{#if successMessage}
		<div role="alert" class="alert alert-success alert-soft mt-8">
			<span>{successMessage}</span>
		</div>
	{/if}

	{#if view === 'sign_in'}
		<div class="text-base-content/75 mt-8 space-y-2">
			<button
				type="button"
				class="block cursor-pointer underline"
				onclick={() => {
					view = 'sign_up';
					errorMessage = '';
				}}
			>
				Don't have an account?
			</button>
			<button
				type="button"
				class="block cursor-pointer underline"
				onclick={() => {
					view = 'forgot_pass';
					errorMessage = '';
				}}
			>
				Forgot password?
			</button>
		</div>
	{/if}
	{#if view === 'sign_up'}
		<div class="text-base-content/75 mt-8">
			<button
				type="button"
				class="block cursor-pointer underline"
				onclick={() => {
					view = 'sign_in';
					errorMessage = '';
				}}
			>
				Already have an account?
			</button>
		</div>
	{/if}
</main>
