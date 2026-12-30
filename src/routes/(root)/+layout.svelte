<script lang="ts">
	import '../../app.css';

	import { invalidate, beforeNavigate } from '$app/navigation';
	import { navigating, updated } from '$app/state';
	import { fly } from 'svelte/transition';
	import { quintOut } from 'svelte/easing';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';
	import DarkMode from '#lib/components/DarkMode.svelte';

	let { data, children }: { data: LayoutData; children?: Snippet } = $props();
	let supabase = $derived(data.supabase);
	let session = $derived(data.session);

	let pageWidth = $state(0);

	$effect(() => {
		const { data: authData } = supabase.auth.onAuthStateChange(
			(_, newSession) => {
				if (newSession?.expires_at !== session?.expires_at) {
					invalidate('supabase:auth');
				}
			}
		);

		return () => authData.subscription.unsubscribe();
	});

	beforeNavigate(({ willUnload, to, shallow, type }) => {
		if (shallow && type === 'goto') return;

		if (updated.current && !willUnload && to?.url) {
			location.href = to.url.href;
		}
	});
</script>

<svelte:window bind:outerWidth={pageWidth} />

<div class="bg-canvas text-base-content min-h-screen pb-2">
	{#if navigating.to && navigating.from?.url.pathname !== navigating.to?.url.pathname}
		<div
			in:fly={{
				x: (-pageWidth * 2) / 3,
				duration: 3000,
				easing: quintOut,
				opacity: 1
			}}
			out:fly={{
				x: (pageWidth * 4) / 3,
				duration: 500,
				easing: quintOut,
				opacity: 1
			}}
			class="bar bg-primary z-40 -translate-x-1/3 animate-pulse bg-none"
		></div>
	{:else}
		<div class="bar"></div>
	{/if}
	{@render children?.()}
</div>
<footer>Duosmium Scoring System</footer>

<DarkMode />

<style>
	footer {
		display: grid;
		place-items: center;
		background-color: #1f1b35;
		color: #f5f5f4;
		padding: 64px;
		font-size: 1.1rem;
	}
</style>
