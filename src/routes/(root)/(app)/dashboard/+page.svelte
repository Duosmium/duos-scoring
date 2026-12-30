<script lang="ts">
	import type { PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import { page } from '$app/state';
	import { addToastMessage } from '$lib/components/Toasts.svelte';
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { SvelteURL } from 'svelte/reactivity';
	import TournamentCard from './TournamentCard.svelte';
	import { seasonYear } from '$lib/sciolyffHelpers';

	let { data }: { data: PageData } = $props();

	onMount(() => {
		const errorParam = page.url.searchParams.get('error');
		if (errorParam && browser) {
			const cleanUrl = new SvelteURL(page.url);
			cleanUrl.searchParams.delete('error');
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(cleanUrl, { replaceState: true, keepFocus: true });
			addToastMessage(errorParam, 'error');
		}
	});

	let sortedRoles = $derived(
		[...data.user.roles].sort(
			(a, b) =>
				b.tournament.startDate.valueOf() - a.tournament.startDate.valueOf() ||
				a.tournament.name.localeCompare(b.tournament.name) ||
				a.tournament.division.localeCompare(b.tournament.division)
		)
	);
	let upcoming = $derived(
		sortedRoles
			.filter((r) => r.tournament.startDate > new Date(Date.now() - 172800000))
			.sort(
				(a, b) =>
					a.tournament.startDate.valueOf() - b.tournament.startDate.valueOf()
			)
	);
	let thisSeason = $derived(
		sortedRoles.filter(
			(r) =>
				r.tournament.startDate <= new Date(Date.now() - 129600000) &&
				r.tournament.year === seasonYear(new Date())
		)
	);
	let pastSeasons = $derived(
		sortedRoles.filter((r) => r.tournament.year < seasonYear(new Date()))
	);
</script>

<Head title="Dashboard | Duosmium Scoring" />

<h1 class="mb-12">Welcome, {data.user.name}!</h1>

{#if sortedRoles.length === 0}
	<p>
		You have no tournaments. You can create a new tournament with the above
		link, or contact your tournament director for an invite to an existing
		tournament.
	</p>
{:else}
	<h2 class="mb-8">Upcoming Tournaments</h2>
	<div class="t-grid">
		{#each upcoming as role (role.id)}
			<TournamentCard {role} />
		{:else}
			<p>No upcoming tournaments!</p>
		{/each}
	</div>

	<h2 class="my-8">Past Tournaments</h2>
	<div class="t-grid">
		{#each thisSeason as role (role.id)}
			<TournamentCard {role} />
		{:else}
			<p>No past tournaments!</p>
		{/each}
	</div>

	<h2 class="mt-8 mb-4">Past Seasons</h2>
	<details>
		<summary class="mb-4 cursor-pointer">Expand</summary>
		<div class="t-grid">
			{#each pastSeasons as role (role.id)}
				<TournamentCard {role} />
			{:else}
				<p>No past tournaments!</p>
			{/each}
		</div>
	</details>
{/if}

<style>
	.t-grid {
		display: grid;
		gap: 16px;
		grid-template-columns: repeat(auto-fill, minmax(min(400px, 100%), 1fr));
	}
</style>
