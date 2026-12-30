<script lang="ts">
	import type { PageData } from './$types';
	import Head from '#lib/components/Head.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import {
		divisions,
		levels,
		perEventNOptions,
		stateOrgs
	} from '#lib/data/consts.ts';
	import type { Tournament } from '#drizzle/types.ts';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { sendData } from './helpers';

	let { data }: { data: PageData } = $props();

	let showEditTournament = $state(false);
	let editTournamentData = $state<
		Omit<Partial<Tournament>, 'startDate' | 'endDate' | 'awardsDate'> & {
			startDate?: string;
			endDate?: string;
			awardsDate?: string;
		}
	>({});

	function openEditTournament() {
		showEditTournament = true;
		editTournamentData = {
			...data.tournament,
			startDate: data.tournament.startDate?.toISOString().slice(0, 10),
			endDate: data.tournament.endDate?.toISOString().slice(0, 10),
			awardsDate: data.tournament.awardsDate?.toISOString().slice(0, 10)
		};
	}

	function editTournament() {
		const parseOptionalInt = (val: unknown) => {
			const parsed = parseInt(String(val ?? ''));
			return isNaN(parsed) ? null : parsed;
		};
		const parsedYear = parseInt(String(editTournamentData.year ?? ''));
		const parsedMedals = parseInt(String(editTournamentData.medals ?? ''));
		const parsedTrophies = parseInt(String(editTournamentData.trophies ?? ''));

		const sendTournamentData = {
			name: editTournamentData.name || undefined,
			shortName: editTournamentData.shortName || undefined,
			location: editTournamentData.location || undefined,
			state: editTournamentData.state || undefined,
			level: editTournamentData.level || undefined,
			division: editTournamentData.division || undefined,
			year: isNaN(parsedYear) ? undefined : parsedYear,
			startDate: editTournamentData.startDate || undefined,
			endDate: editTournamentData.endDate || undefined,
			awardsDate: editTournamentData.awardsDate || undefined,
			enableTracks: editTournamentData.enableTracks ?? undefined,
			medals: isNaN(parsedMedals) ? undefined : parsedMedals,
			trophies: isNaN(parsedTrophies) ? undefined : parsedTrophies,
			bids: parseOptionalInt(editTournamentData.bids),
			bidsPerSchool: parseOptionalInt(editTournamentData.bidsPerSchool),
			drops: parseOptionalInt(editTournamentData.drops),
			nOffset: parseOptionalInt(editTournamentData.nOffset),
			perEventN: editTournamentData.perEventN || undefined
		};
		sendData({
			method: 'PATCH',
			body: sendTournamentData,
			msgs: {
				info: 'Updating tournament...',
				success: 'Tournament updated!',
				error: 'Failed to update tournament!'
			}
		});
		showEditTournament = false;
	}

	function requestApproval() {
		sendData({
			method: 'PATCH',
			body: { requestingApproval: true },
			msgs: {
				info: 'Requesting approval...',
				success: 'Approval requested!',
				error: 'Failed to request approval!'
			}
		});
	}

	function fmtDate(d: Date) {
		return d.toUTCString().split(' ').slice(0, 4).join(' ');
	}
</script>

<Head
	title="TD Dashboard | {data.tournament.year} {data.tournament.shortName} {data
		.tournament.division} | Duosmium Scoring"
/>

<h1 class="mb-6 text-4xl font-bold">
	{data.tournament.year}
	{data.tournament.name}
	{data.tournament.division}
</h1>

{#if data.role.role !== 'ES'}
	<div class="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
		<div class="card border-base-300 bg-base-200 border">
			<div class="card-body gap-2">
				<p class="mb-0 text-2xl">{data.teams?.length} Teams</p>
				<p class="mb-0 text-2xl">
					{data.events?.filter((e) => e.scores.length > 0)?.length} / {data
						.events?.length} Events With Scores
				</p>
				<p class="mb-0 text-2xl">
					{data.events?.filter((e) => e.locked)?.length} / {data.events?.length} Events
					Done Grading
				</p>
				<p class="mb-0 text-2xl">
					{data.events?.filter((e) => e.audited != null)?.length} / {data.events
						?.length} Events Audited
				</p>
			</div>
		</div>

		<div class="card border-base-300 bg-base-200 border">
			<div class="card-body">
				<h2 class="mb-2 text-2xl font-semibold">Scores In</h2>
				<ul class="list-inside list-disc space-y-1">
					{#each data.events ?? [] as event (event.id)}
						{const color = $derived(
							event.audited
								? 'text-green-700 dark:text-green-400'
								: event.scores.length === data.teams?.length
									? 'text-blue-700 dark:text-blue-400'
									: event.scores.length > 0
										? 'text-amber-600 dark:text-amber-400'
										: 'text-red-700 dark:text-red-400'
						)}
						<li class={color}>
							{event.name}: {event.scores.length} / {data.teams?.length}
						</li>
					{:else}
						<li>No events!</li>
					{/each}
				</ul>
			</div>
		</div>

		<div class="card border-base-300 bg-base-200 border">
			<div class="card-body">
				<div class="flex flex-row items-start justify-between gap-2">
					<h2 class="mb-2 w-fit text-2xl font-semibold">About Tournament</h2>
					<div class="flex flex-wrap gap-2">
						{#if (data.role.role === 'TD' || data.role.role === 'SM') && !data.tournament.approved && !data.tournament.requestingApproval}
							<button
								type="button"
								class="btn btn-success btn-sm"
								onclick={requestApproval}
							>
								Request Approval
							</button>
						{/if}
						{#if data.role.role === 'TD'}
							<button
								type="button"
								class="btn btn-primary btn-sm"
								onclick={openEditTournament}
							>
								Edit
							</button>
						{/if}
					</div>
				</div>
				<dl class="divide-base-300 divide-y text-sm">
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Approval Status</dt>
						<dd class="font-semibold">
							{data.tournament.approved
								? 'Approved'
								: data.tournament.requestingApproval
									? 'Pending'
									: 'Not Requested'}
						</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Name</dt>
						<dd class="font-semibold">{data.tournament.name}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Short Name</dt>
						<dd class="font-semibold">{data.tournament.shortName}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Location</dt>
						<dd class="font-semibold">{data.tournament.location}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">State</dt>
						<dd class="font-semibold">{data.tournament.state}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Level</dt>
						<dd class="font-semibold">
							{data.tournament.level[0] +
								data.tournament.level.slice(1).toLowerCase()}
						</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Division</dt>
						<dd class="font-semibold">{data.tournament.division}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Year</dt>
						<dd class="font-semibold">{data.tournament.year}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Start Date</dt>
						<dd class="font-semibold">{fmtDate(data.tournament.startDate)}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">End Date</dt>
						<dd class="font-semibold">{fmtDate(data.tournament.endDate)}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Awards Date</dt>
						<dd class="font-semibold">{fmtDate(data.tournament.awardsDate)}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Tracks Enabled?</dt>
						<dd class="font-semibold">
							{data.tournament.enableTracks ? 'Yes' : 'No'}
						</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Medals</dt>
						<dd class="font-semibold">{data.tournament.medals}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Trophies</dt>
						<dd class="font-semibold">{data.tournament.trophies}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Bids</dt>
						<dd class="font-semibold">{data.tournament.bids ?? 'None'}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Bids Per School</dt>
						<dd class="font-semibold">
							{data.tournament.bidsPerSchool ?? 'None'}
						</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Drops</dt>
						<dd class="font-semibold">{data.tournament.drops ?? 'None'}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">N Offset</dt>
						<dd class="font-semibold">{data.tournament.nOffset ?? 'None'}</dd>
					</div>
					<div class="flex flex-col py-2">
						<dt class="text-base-content/65">Per-event N</dt>
						<dd class="font-semibold">
							{data.tournament.perEventN[0] +
								data.tournament.perEventN.slice(1).toLowerCase()}
						</dd>
					</div>
				</dl>
			</div>
		</div>
	</div>

	<Modal title="Edit Tournament Info" bind:open={showEditTournament} size="md">
		<div class="space-y-3">
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Name</span>
				<input
					class="input w-full"
					type="text"
					name="name"
					bind:value={editTournamentData.name}
					required
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Short Name</span>
				<input
					class="input w-full"
					type="text"
					name="shortName"
					bind:value={editTournamentData.shortName}
					required
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Location</span>
				<input
					class="input w-full"
					type="text"
					name="location"
					bind:value={editTournamentData.location}
					required
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">State</span>
				<select
					class="select w-full"
					name="state"
					bind:value={editTournamentData.state}
					required
				>
					{#each stateOrgs as org (org.value)}
						<option value={org.value}>{org.name}</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Level</span>
				<select
					class="select w-full"
					name="level"
					bind:value={editTournamentData.level}
					required
				>
					{#each levels as lvl (lvl.value)}
						<option value={lvl.value}>{lvl.name}</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Division</span>
				<select
					class="select w-full"
					name="division"
					bind:value={editTournamentData.division}
					required
				>
					{#each divisions as div (div.value)}
						<option value={div.value}>{div.name}</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Year</span>
				<input
					class="input w-full"
					type="number"
					name="year"
					bind:value={editTournamentData.year}
					required
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Start Date</span>
				<input
					class="input w-full"
					type="date"
					name="startDate"
					bind:value={editTournamentData.startDate}
					required
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">End Date</span>
				<input
					class="input w-full"
					type="date"
					name="endDate"
					bind:value={editTournamentData.endDate}
					required
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Awards Date</span>
				<input
					class="input w-full"
					type="date"
					name="awardsDate"
					bind:value={editTournamentData.awardsDate}
					required
				/>
			</label>
			<label class="flex cursor-pointer items-center gap-2 py-1">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					name="enableTracks"
					bind:checked={editTournamentData.enableTracks}
				/>
				<span class="text-sm font-medium">Enable Tracks</span>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Medals</span>
				<input
					class="input w-full"
					type="number"
					name="medals"
					bind:value={editTournamentData.medals}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Trophies</span>
				<input
					class="input w-full"
					type="number"
					name="trophies"
					bind:value={editTournamentData.trophies}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Bids</span>
				<input
					class="input w-full"
					type="number"
					name="bids"
					bind:value={editTournamentData.bids}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Bids Per School</span>
				<input
					class="input w-full"
					type="number"
					name="bidsPerSchool"
					bind:value={editTournamentData.bidsPerSchool}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Drops</span>
				<input
					class="input w-full"
					type="number"
					name="drops"
					bind:value={editTournamentData.drops}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">N-Offset</span>
				<input
					class="input w-full"
					type="number"
					name="nOffset"
					bind:value={editTournamentData.nOffset}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Per-event N (Optional)</span>
				<select
					class="select w-full"
					name="perEventN"
					bind:value={editTournamentData.perEventN}
				>
					{#each perEventNOptions as opt (opt.value)}
						<option value={opt.value}>{opt.name}</option>
					{/each}
				</select>
			</label>
		</div>

		{#snippet footer()}
			<button type="button" class="btn btn-success" onclick={editTournament}>
				Save
			</button>
			<button
				type="button"
				class="btn btn-ghost"
				onclick={() => {
					showEditTournament = false;
				}}
			>
				Cancel
			</button>
		{/snippet}
	</Modal>
{:else if data.role}
	<h2 class="mb-4 text-2xl font-semibold">Your Events</h2>
	<ul class="list-inside list-disc space-y-1">
		{#each data.role.supEvents as event (event.id)}
			<li>
				<a
					class="link link-primary"
					href={resolve('/(root)/t/[id=int]/events/[event=int]', {
						id: page.params.id ?? '',
						event: event.id.toString()
					})}
				>
					{event.name}
				</a>
			</li>
		{:else}
			<p>
				You have not yet been assigned to any events! Contact the tournament
				director if you believe this is an error.
			</p>
		{/each}
	</ul>
{:else}
	<p>
		You have not yet been assigned to any events! Contact the tournament
		director if you believe this is an error.
	</p>
{/if}
