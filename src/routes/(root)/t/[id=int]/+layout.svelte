<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import type { LayoutData } from './$types';
	import Toasts from '$lib/components/Toasts.svelte';
	import Navigation from '$lib/components/Navigation.svelte';

	let { data, children }: { data: LayoutData; children?: Snippet } = $props();
</script>

<Navigation user={data.user} session={data.session}>
	{#snippet brand()}
		<a
			href={resolve('/(root)/t/[id=int]', {
				id: data.tournament.id.toString()
			})}
			class="overflow-hidden text-ellipsis"
		>
			{data.tournament.year}
			{data.tournament.shortName}
			{data.tournament.division}
		</a>
	{/snippet}
	{#snippet links()}
		{#if data.role.role !== 'ES'}
			{#if data.role.role === 'TD'}
				<li>
					<a
						href={resolve('/(root)/t/[id=int]/members', {
							id: data.tournament.id.toString()
						})}
					>
						Members
					</a>
				</li>
			{/if}
			<li>
				<a
					href={resolve('/(root)/t/[id=int]/events', {
						id: data.tournament.id.toString()
					})}
				>
					Events/Score Counseling
				</a>
			</li>
			{#if data.tournament.enableTracks}
				<li>
					<a
						href={resolve('/(root)/t/[id=int]/tracks', {
							id: data.tournament.id.toString()
						})}
					>
						Tracks
					</a>
				</li>
			{/if}
			<li>
				<a
					href={resolve('/(root)/t/[id=int]/teams', {
						id: data.tournament.id.toString()
					})}
				>
					Teams
				</a>
			</li>
			<li>
				<a
					href={resolve('/(root)/t/[id=int]/results', {
						id: data.tournament.id.toString()
					})}
				>
					Results
				</a>
			</li>
		{:else}
			<li><a href={resolve('/dashboard')}>My Dashboard</a></li>
		{/if}
	{/snippet}
</Navigation>

<main class="mx-auto w-full px-6 py-12 xl:max-w-7xl">
	{@render children?.()}
</main>

<Toasts />
