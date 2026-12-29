<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import type { LayoutData } from './$types';
	import Toasts from '$lib/components/Toasts.svelte';
	import Navigation from '$lib/components/Navigation.svelte';

	let { data, children }: { data: LayoutData; children?: Snippet } = $props();
</script>

<Navigation user={data.user} session={data.session}>
	{#snippet links()}
		<li><a href={resolve('/dashboard')}>My Tournaments</a></li>
		<li><a href={resolve('/new')}>Create Tournament</a></li>
	{/snippet}
</Navigation>

<main class="mx-auto w-full px-6 py-12 xl:max-w-7xl">
	{@render children?.()}
</main>

<Toasts />
