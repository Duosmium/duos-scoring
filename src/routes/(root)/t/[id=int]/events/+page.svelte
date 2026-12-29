<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import type { TrialStatus } from '$drizzle/types';
	import { addToastMessage } from '$lib/components/Toasts.svelte';
	import SelectableTable from '$lib/components/SelectableTable.svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';

	import checklists from '$lib/checklists';
	import currentEvents from '$lib/data/currentEvents';
	import { sendData } from '../helpers';

	let { data }: { data: PageData } = $props();

	const trialStatusOptions = [
		{ value: 'SCORING', name: 'Scoring' },
		{ value: 'TRIAL', name: 'Trial' },
		{ value: 'TRIALED', name: 'Trialed' }
	];
	const highScoringOptions = [
		{ value: 'true', name: 'High Score Wins' },
		{ value: 'false', name: 'Low Score Wins' }
	];

	let events = $derived(data.events);
	let selected = $state<PageData['events']>([]);

	let showConfirmDelete = $state(false);
	function confirmDelete() {
		const ids = selected.map((ev) => ev.id.toString());
		events = events.filter((ev) => !ids.includes(ev.id.toString()));
		sendData({
			method: 'DELETE',
			body: { events: ids },
			msgs: {
				info: 'Deleting events...',
				success: 'Events deleted!',
				error: 'Failed to delete events!'
			}
		});
	}

	function changeTrialStatus(id: bigint) {
		return (e: Event) => {
			const newStatus = (e.target as HTMLSelectElement).value;
			if (!newStatus) return;

			events = events.map((ev) =>
				ev.id === id ? { ...ev, trialStatus: newStatus as TrialStatus } : ev
			);

			sendData({
				method: 'PATCH',
				body: {
					event: id.toString(),
					trialStatus: newStatus
				},
				msgs: {
					info: 'Updating event status...',
					success: 'Event status updated!',
					error: 'Failed to update event status!'
				}
			});
		};
	}

	let showAddAll = $state(false);
	function addAllEvents() {
		if (data.tournament.division == 'A') {
			addToastMessage('Cannot add all events to division A!', 'error');
			return;
		}
		sendData({
			method: 'PUT',
			multiple: true,
			body: currentEvents[data.tournament.division].map(
				([eventName, highScoring]) => ({
					name: eventName,
					trialStatus: 'SCORING',
					highScoring: highScoring.toString()
				})
			),
			msgs: {
				info: 'Adding events...',
				success: 'Events added!',
				error: 'Failed to add events!'
			}
		});
		showAddAll = false;
	}

	let showAddEvent = $state(false);
	let addEventName = $state('');
	let addEventTrialStatus = $state('SCORING');
	let addHighScoring = $state('true');
	let addEnableChecklist = $state(false);
	let addEventMedals = $state('');
	function openAddEvent() {
		addEventName = '';
		addEventTrialStatus = 'SCORING';
		addHighScoring = 'true';
		addEnableChecklist = false;
		addEventMedals = '';
		showAddEvent = true;
	}
	function addEvent() {
		sendData({
			method: 'PUT',
			body: {
				name: addEventName,
				trialStatus: addEventTrialStatus,
				highScoring: addHighScoring,
				enableChecklist: addEnableChecklist,
				medals: parseInt(addEventMedals) || undefined
			},
			msgs: {
				info: 'Adding event...',
				success: 'Event added!',
				error: 'Failed to add event!'
			}
		});
		showAddEvent = false;
	}

	let showEditEvent = $state(false);
	let editEventName = $state('');
	let editEventTrialStatus = $state<TrialStatus>('SCORING');
	let editHighScoring = $state('true');
	let editEnableChecklist = $state(false);
	let editEventMedals = $state('');
	let editEventId = $state<bigint | null>(null);
	let editEventLocked = $state(false);
	function openEditEvent(eventId: bigint) {
		const ev = events.find((e) => e.id === eventId);
		if (!ev) return;
		editEventId = ev.id;
		editEventName = ev.name;
		editEventTrialStatus = ev.trialStatus;
		editHighScoring = ev.highScoring ? 'true' : 'false';
		editEnableChecklist = ev.enableChecklist;
		editEventMedals = ev.medals?.toString() || '';
		editEventLocked = ev.locked;
		showEditEvent = true;
	}
	function editEvent() {
		if (editEventId === null) return;
		const id = editEventId;
		events = events.map((ev) =>
			ev.id === id
				? {
						...ev,
						name: editEventName,
						trialStatus: editEventTrialStatus,
						highScoring: ev.locked
							? ev.highScoring
							: editHighScoring === 'true',
						enableChecklist: ev.locked
							? ev.enableChecklist
							: editEnableChecklist,
						medals: parseInt(editEventMedals) || null
					}
				: ev
		);
		sendData({
			method: 'PATCH',
			body: {
				event: id.toString(),
				name: editEventName,
				trialStatus: editEventTrialStatus,
				highScoring: editEventLocked ? undefined : editHighScoring,
				enableChecklist: editEventLocked ? undefined : editEnableChecklist,
				medals: parseInt(editEventMedals) || undefined
			},
			msgs: {
				info: 'Updating event...',
				success: 'Event edited!',
				error: 'Failed to edit event!'
			}
		});
		showEditEvent = false;
	}
</script>

<Head
	title="Events | {data.tournament.year} {data.tournament.shortName} {data
		.tournament.division} | Duosmium Scoring"
/>

<div class="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
	<h2 class="mb-0 w-fit">Events</h2>
	<span class="flex flex-wrap gap-3">
		{#if events.length === 0 && data.tournament.division !== 'A'}
			<button
				type="button"
				class="btn btn-info"
				onclick={() => {
					showAddAll = true;
				}}
			>
				Add All Events
			</button>
		{/if}
		<button type="button" class="btn btn-success" onclick={openAddEvent}>
			Add Event
		</button>
	</span>
</div>

<SelectableTable items={events} bind:selected>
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
		<th class="px-2">Event Name</th>
		<th class="px-2">Medals</th>
		<th class="px-2">Trial Status</th>
		<th class="px-2">Locked</th>
		<th class="px-2">Audited</th>
		<th class="px-2">Scores In</th>
		<th class="px-2">ES &amp; Volunteers</th>
		<th class="px-2"><span class="sr-only">Edit</span></th>
		<th class="px-2"><span class="sr-only">View</span></th>
	{/snippet}
	{#snippet row({ item: event })}
		{@const scoreColor = event.audited
			? 'text-green-700 dark:text-green-400'
			: event.scores.length === data.teams?.length
				? 'text-blue-700 dark:text-blue-400'
				: event.scores.length > 0
					? 'text-amber-600 dark:text-amber-400'
					: 'text-red-700 dark:text-red-400'}
		<td class="px-2 py-2">
			<a
				class="hover:underline"
				href={resolve('/(root)/t/[id=int]/events/[event=int]', {
					id: data.tournament.id.toString(),
					event: event.id.toString()
				})}
			>
				{event.name}
			</a>
		</td>
		<td class="px-2 py-2">{event.medals ?? data.tournament.medals}</td>
		<td class="px-2 py-2">
			<label>
				<span class="sr-only">Trial Status</span>
				<select
					class={[
						'select select-ghost select-sm min-w-[6.5rem] border-0',
						event.trialStatus === 'TRIALED' &&
							'text-orange-600 dark:text-orange-400',
						event.trialStatus === 'TRIAL' && 'text-blue-700 dark:text-blue-400'
					]}
					value={event.trialStatus}
					onchange={changeTrialStatus(event.id)}
				>
					{#each trialStatusOptions as opt (opt.value)}
						<option value={opt.value}>{opt.name}</option>
					{/each}
				</select>
			</label>
		</td>
		<td
			class={['px-2 py-2', !event.locked && 'text-red-700 dark:text-red-400']}
		>
			{event.locked ? 'Yes' : 'No'}
		</td>
		<td class="px-2 py-2">
			{#if event.audited}
				<Avatar name={event.audited.name} size="sm" tooltip />
			{:else}
				<span class="text-red-700 dark:text-red-400">No</span>
			{/if}
		</td>
		<td class={['px-2 py-2', scoreColor]}>
			{event.scores.length} / {data.teams.length}
		</td>
		<td class="px-2 py-2">
			{#if event.supervisors.length > 0}
				<div class="avatar-group -space-x-3 overflow-visible">
					{#each event.supervisors as { user } (user.id)}
						<Avatar name={user.name} size="sm" tooltip />
					{/each}
				</div>
			{:else}
				<span>Not Assigned</span>
			{/if}
		</td>
		<td class="px-2 py-2">
			<button
				type="button"
				class="btn btn-link btn-sm text-primary px-1"
				onclick={() => {
					openEditEvent(event.id);
				}}
			>
				Edit
			</button>
		</td>
		<td class="px-2 py-2">
			<a
				href={resolve('/(root)/t/[id=int]/events/[event=int]', {
					id: data.tournament.id.toString(),
					event: event.id.toString()
				})}
				class="link link-primary link-hover text-sm font-medium"
			>
				View
			</a>
		</td>
	{/snippet}
</SelectableTable>

<ConfirmModal
	title="Delete Events"
	actionMessage="delete these events"
	bind:open={showConfirmDelete}
	onConfirm={confirmDelete}
>
	Are you sure you want to delete {selected.length} event{selected.length > 1
		? 's'
		: ''}? This action cannot be undone.
</ConfirmModal>

<Modal title="Add Events" bind:open={showAddEvent} size="sm">
	<p><span class="text-red-600">*</span> Indicates required field.</p>

	<div class="space-y-4">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				Event Name <span class="text-red-600">*</span>
			</span>
			<input
				class="input w-full"
				type="text"
				required
				placeholder="Anatomy and Physiology"
				bind:value={addEventName}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Trial Status</span>
			<select
				class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
				bind:value={addEventTrialStatus}
			>
				{#each trialStatusOptions as opt (opt.value)}
					<option value={opt.value}>{opt.name}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">High Scoring</span>
			<select
				class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
				bind:value={addHighScoring}
			>
				{#each highScoringOptions as opt (opt.value)}
					<option value={opt.value}>{opt.name}</option>
				{/each}
			</select>
		</label>
		{#if checklists[data.tournament.year]?.[addEventName] != undefined}
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={addEnableChecklist}
				/>
				<span class="text-sm font-medium">Enable Digital Checklists</span>
			</label>
		{/if}
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				Number of Medals (Optional, overrides tournament level setting)
			</span>
			<input class="input w-full" type="text" bind:value={addEventMedals} />
		</label>
	</div>

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			disabled={addEventName === ''}
			onclick={addEvent}
		>
			Add Event
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showAddEvent = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Add All Events" bind:open={showAddAll} size="md">
	{#if data.tournament.division === 'A'}
		<p>Adding all events is not supported for Division A.</p>
	{:else}
		<p>
			The following events for this season will be added to this tournament. You
			can edit the trial status and medal counts later.
		</p>
		<ul class="list-inside list-disc space-y-1">
			{#each currentEvents[data.tournament.division] as [eventName] (eventName)}
				<li>{eventName}</li>
			{/each}
		</ul>
	{/if}

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			disabled={data.tournament.division === 'A'}
			onclick={addAllEvents}
		>
			Add All Events
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showAddAll = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Edit Event" bind:open={showEditEvent} size="sm">
	<div class="space-y-4">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Event Name</span>
			<input
				class="input w-full"
				type="text"
				required
				placeholder="Anatomy and Physiology"
				bind:value={editEventName}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Trial Status</span>
			<select
				class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
				bind:value={editEventTrialStatus}
			>
				{#each trialStatusOptions as opt (opt.value)}
					<option value={opt.value}>{opt.name}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">High Scoring</span>
			<select
				class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
				disabled={editEventLocked}
				bind:value={editHighScoring}
			>
				{#each highScoringOptions as opt (opt.value)}
					<option value={opt.value}>{opt.name}</option>
				{/each}
			</select>
		</label>
		{#if checklists[data.tournament.year]?.[editEventName] != undefined}
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={editEnableChecklist}
					disabled={editEventLocked}
				/>
				<span class="text-sm font-medium">Enable Digital Checklists</span>
			</label>
		{/if}
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Medals (Optional)</span>
			<input class="input w-full" type="text" bind:value={editEventMedals} />
		</label>
	</div>

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={editEvent}>
			Save
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showEditEvent = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>
