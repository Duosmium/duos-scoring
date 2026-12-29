<script lang="ts">
	import { resolve } from '$app/paths';
	import SelectableTable from '$lib/components/SelectableTable.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { sendData } from '../../t/[id=int]/helpers.js';
	import Head from '$lib/components/Head.svelte';

	let { data } = $props();

	let pending = $derived(
		[...data.pending].sort(
			(a, b) => a.startDate.valueOf() - b.startDate.valueOf()
		)
	);
	let selectedPending = $state<typeof pending>([]);

	let upcoming = $derived(
		[...data.upcoming].sort(
			(a, b) => a.startDate.valueOf() - b.startDate.valueOf()
		)
	);
	let selectedUpcoming = $state<typeof upcoming>([]);

	let approved = $derived(
		[...data.approved].sort(
			(a, b) => b.startDate.valueOf() - a.startDate.valueOf()
		)
	);
	let selectedApproved = $state<typeof approved>([]);

	let selected = $state<typeof pending>([]);
	let action = $state<'approve' | 'unapprove' | 'archive'>('approve');
	let showConfirm = $state(false);

	function confirmAction() {
		const ids = selected.map((t) => t.id.toString());
		sendData({
			method: 'PATCH',
			body: { ids, action },
			msgs: {
				info: `${action[0].toUpperCase() + action.slice(1, -1) + 'ing'} tournaments...`,
				success: `Tournaments ${action}d!`,
				error: `Failed to ${action} tournaments!`
			}
		});
		selectedPending = [];
		selectedApproved = [];
		showConfirm = false;
	}

	function fmtDate(date: Date): string {
		return date.toUTCString().split(' ').slice(0, 4).join(' ');
	}
</script>

<Head title="Admin Dashboard | Duosmium Scoring" />

<h1 class="mb-6">Admin Dashboard</h1>

<h2 class="mb-4 w-fit">Pending Approval</h2>
<SelectableTable items={pending} bind:selected={selectedPending}>
	{#snippet buttons()}
		<button
			type="button"
			class="btn btn-success btn-sm"
			onclick={() => {
				action = 'approve';
				selected = selectedPending;
				showConfirm = true;
			}}
		>
			Approve
		</button>
		<button
			type="button"
			class="btn btn-warning btn-sm"
			onclick={() => {
				action = 'archive';
				selected = selectedPending;
				showConfirm = true;
			}}
		>
			Archive
		</button>
	{/snippet}
	{#snippet headers()}
		<th class="px-2">Tournament Directors</th>
		<th class="px-2">Name</th>
		<th class="px-2">Attributes</th>
	{/snippet}
	{#snippet row({ item: t })}
		<td class="px-2 py-2">
			<ul class="list-inside list-disc space-y-1">
				{#each t.roles.filter((r) => r.role === 'TD') as r (r.id)}
					<li>{r.user.name} ({data.emails.get(r.userId)})</li>
				{/each}
			</ul>
		</td>
		<td class="px-2 py-2">
			<a
				class="link link-primary"
				href={resolve('/(root)/t/[id=int]', { id: t.id.toString() })}
			>
				{t.year}
				{t.name}
				{t.division}
			</a>
		</td>
		<td class="px-2 py-2">
			<ul class="attr-list list-inside list-disc space-y-0.5 text-sm">
				<li><span>Short Name:</span> {t.shortName}</li>
				<li><span>Level:</span> {t.level}</li>
				<li><span>Division:</span> {t.division}</li>
				<li><span>State:</span> {t.state}</li>
				<li><span>Location:</span> {t.location}</li>
				<li><span>Year:</span> {t.year}</li>
				<li>
					<span>Dates:</span>
					{fmtDate(t.startDate)} to {fmtDate(t.endDate)}
				</li>
				<li><span>Awards:</span> {fmtDate(t.awardsDate)}</li>
				<li><span>Medals:</span> {t.medals}</li>
				<li><span>Trophies:</span> {t.trophies}</li>
				<li><span>Bids:</span> {t.bids}</li>
				<li><span>Bids Per School:</span> {t.bidsPerSchool}</li>
				<li><span>Drops:</span> {t.drops}</li>
				<li><span>Tracks:</span> {t.enableTracks}</li>
				<li><span>N Offset:</span> {t.nOffset}</li>
				<li><span>Event Count:</span> {t.events}</li>
				<li><span>Team Count:</span> {t.teams}</li>
			</ul>
		</td>
	{/snippet}
</SelectableTable>

<h2 class="mt-12 mb-4 w-fit">Upcoming Tournaments</h2>
<SelectableTable items={upcoming} bind:selected={selectedUpcoming}>
	{#snippet headers()}
		<th class="px-2">Tournament Directors</th>
		<th class="px-2">Name</th>
		<th class="px-2">Dates</th>
	{/snippet}
	{#snippet row({ item: t })}
		<td class="px-2 py-2">
			<ul class="list-inside list-disc space-y-1">
				{#each t.roles.filter((r) => r.role === 'TD') as r (r.id)}
					<li>{r.user.name} ({data.emails.get(r.userId)})</li>
				{/each}
			</ul>
		</td>
		<td class="px-2 py-2">
			<a
				class="link link-primary"
				href={resolve('/(root)/t/[id=int]', { id: t.id.toString() })}
			>
				{t.year}
				{t.name}
				{t.division}
			</a>
		</td>
		<td class="px-2 py-2">{fmtDate(t.startDate)} to {fmtDate(t.endDate)}</td>
	{/snippet}
</SelectableTable>

<h2 class="mt-12 mb-4 w-fit">Approved Tournaments</h2>
<SelectableTable items={approved} bind:selected={selectedApproved}>
	{#snippet buttons()}
		<button
			type="button"
			class="btn btn-success btn-sm"
			onclick={() => {
				action = 'unapprove';
				selected = selectedApproved;
				showConfirm = true;
			}}
		>
			Unapprove
		</button>
		<button
			type="button"
			class="btn btn-warning btn-sm"
			onclick={() => {
				action = 'archive';
				selected = selectedApproved;
				showConfirm = true;
			}}
		>
			Archive
		</button>
	{/snippet}
	{#snippet headers()}
		<th class="px-2">Tournament Directors</th>
		<th class="px-2">Name</th>
		<th class="px-2">Dates</th>
	{/snippet}
	{#snippet row({ item: t })}
		<td class="px-2 py-2">
			<ul class="list-inside list-disc space-y-1">
				{#each t.roles.filter((r) => r.role === 'TD') as r (r.id)}
					<li>{r.user.name} ({data.emails.get(r.userId)})</li>
				{/each}
			</ul>
		</td>
		<td class="px-2 py-2">
			<a
				class="link link-primary"
				href={resolve('/(root)/t/[id=int]', { id: t.id.toString() })}
			>
				{t.year}
				{t.name}
				{t.division}
			</a>
		</td>
		<td class="px-2 py-2">{fmtDate(t.startDate)} to {fmtDate(t.endDate)}</td>
	{/snippet}
</SelectableTable>

<Modal title="Confirm Action" bind:open={showConfirm} size="sm">
	<p class="text-base-content/75 text-base leading-relaxed">
		Are you sure you want to {action}
		{selected.length}
		tournament{selected.length > 1 ? 's' : ''}?
	</p>
	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={confirmAction}>
			Yes!
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showConfirm = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<style lang="postcss">
	@reference '#app.css';
	.attr-list li span {
		@apply text-green-600 dark:text-green-400;
	}
</style>
