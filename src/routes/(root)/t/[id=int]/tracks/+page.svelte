<script lang="ts">
	import type { PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import SelectableTable from '$lib/components/SelectableTable.svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import { sendData } from '../helpers';

	let { data }: { data: PageData } = $props();

	let tracks = $derived(data.tracks);
	let selected = $state<PageData['tracks']>([]);

	let showConfirmDelete = $state(false);
	function confirmDelete() {
		const ids = selected.map((t) => t.id.toString());
		sendData({
			method: 'DELETE',
			body: { tracks: ids },
			msgs: {
				info: 'Deleting tracks...',
				success: 'Tracks deleted!',
				error: 'Failed to delete tracks!'
			}
		}).then(() => {
			selected = [];
		});
	}

	let showAddTrack = $state(false);
	let addTrackData = $state<{
		name?: string;
		medals?: number | string | null;
		trophies?: number | string | null;
	}>({});

	function openAddTrack() {
		addTrackData = {};
		showAddTrack = true;
	}

	function parseNullableInt(val: unknown): number | null {
		if (val === '' || val == null) return null;
		const parsed = parseInt(String(val));
		return isNaN(parsed) ? null : parsed;
	}

	function addTrack() {
		sendData({
			method: 'PUT',
			body: [
				{
					name: addTrackData.name ?? '',
					medals: parseNullableInt(addTrackData.medals),
					trophies: parseNullableInt(addTrackData.trophies)
				}
			],
			msgs: {
				info: 'Adding track...',
				success: 'Track added!',
				error: 'Failed to add track!'
			}
		}).then(() => {
			addTrackData = {};
		});
		showAddTrack = false;
	}

	let showEditTrack = $state(false);
	let editTrackData = $state<{
		id?: bigint;
		name?: string;
		medals?: number | string | null;
		trophies?: number | string | null;
	}>({});

	function openEditTrack(trackId: bigint) {
		const found = tracks.find((t) => t.id === trackId);
		if (!found) return;
		editTrackData = {
			id: found.id,
			name: found.name,
			medals: found.medals,
			trophies: found.trophies
		};
		showEditTrack = true;
	}

	function editTrack() {
		const sendTrackData = {
			name: editTrackData.name,
			medals: parseNullableInt(editTrackData.medals),
			trophies: parseNullableInt(editTrackData.trophies)
		};
		sendData({
			method: 'PATCH',
			body: { id: editTrackData.id?.toString(), data: sendTrackData },
			msgs: {
				info: 'Updating track...',
				success: 'Track updated!',
				error: 'Failed to update track!'
			}
		});
		showEditTrack = false;
	}
</script>

<Head
	title="Tracks | {data.tournament.year} {data.tournament.shortName} {data
		.tournament.division} | Duosmium Scoring"
/>

<div class="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
	<h2 class="mb-0 w-fit">Tracks</h2>
	<button type="button" class="btn btn-success" onclick={openAddTrack}>
		Add Track
	</button>
</div>

<SelectableTable items={tracks} bind:selected>
	{#snippet buttons()}
		<button
			type="button"
			class="btn btn-error btn-sm"
			onclick={() => {
				showConfirmDelete = true;
			}}
		>
			Delete
		</button>
	{/snippet}
	{#snippet headers()}
		<th class="px-2">Track Name</th>
		<th class="px-2">Medals</th>
		<th class="px-2">Trophies</th>
		<th class="px-2"># Teams</th>
		<th class="px-2">
			<span class="sr-only">Edit</span>
		</th>
	{/snippet}
	{#snippet row({ item: track })}
		<td class="px-2 py-4">{track.name}</td>
		<td class="px-2 py-4">{track.medals ?? 'Default'}</td>
		<td class="px-2 py-4">{track.trophies ?? 'Default'}</td>
		<td class="px-2 py-4">{track.teams.length}</td>
		<td class="px-2 py-4">
			<button
				type="button"
				class="link link-primary link-hover cursor-pointer px-1 text-sm font-medium"
				onclick={() => {
					openEditTrack(track.id);
				}}
			>
				Edit
			</button>
		</td>
	{/snippet}
</SelectableTable>

<ConfirmModal
	title="Delete Tracks"
	actionMessage="delete these tracks"
	bind:open={showConfirmDelete}
	onConfirm={confirmDelete}
>
	Are you sure you want to delete {selected.length} track{selected.length > 1
		? 's'
		: ''}? This action cannot be undone.
</ConfirmModal>

<Modal title="Add Track" bind:open={showAddTrack} size="sm">
	<p><span class="text-red-600">*</span> Indicates required field.</p>

	<div class="space-y-4">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				Track Name: <span class="text-red-600">*</span>
			</span>
			<input class="input w-full" type="text" bind:value={addTrackData.name} />
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Number of Medals:</span>
			<span class="text-base-content/70 text-xs">
				Optional, overrides tournament level setting
			</span>
			<input
				class="input w-full"
				type="number"
				bind:value={addTrackData.medals}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Number of Trophies</span>
			<span class="text-base-content/70 text-xs">
				Optional, overrides tournament level setting
			</span>
			<input
				class="input w-full"
				type="number"
				bind:value={addTrackData.trophies}
			/>
		</label>
	</div>

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={addTrack}>
			Add Track
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showAddTrack = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Edit Track" bind:open={showEditTrack} size="sm">
	<div class="space-y-4">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Track Name</span>
			<span class="text-base-content/70 text-xs">Required</span>
			<input class="input w-full" type="text" bind:value={editTrackData.name} />
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Number of Medals</span>
			<span class="text-base-content/70 text-xs">Optional</span>
			<input
				class="input w-full"
				type="number"
				bind:value={editTrackData.medals}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Number of Trophies</span>
			<span class="text-base-content/70 text-xs">Optional</span>
			<input
				class="input w-full"
				type="number"
				bind:value={editTrackData.trophies}
			/>
		</label>
	</div>

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={editTrack}>
			Save
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showEditTrack = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>
