<script lang="ts">
	import type { PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import papaparse from 'papaparse';
	import type { Team } from '$drizzle/types';
	import SelectableTable from '$lib/components/SelectableTable.svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import { sendData } from '../helpers';
	import { states } from '$lib/data/consts';
	import { distance } from 'fastest-levenshtein';
	import { normalize } from './shared';
	import { formatSchool } from '$lib/sciolyffHelpers';
	import { SvelteSet } from 'svelte/reactivity';

	let { data }: { data: PageData } = $props();

	const stateLookup = states.reduce(
		(a, s) => a.set(s.name.toLowerCase(), s.value),
		new Map<string, string>()
	);

	function canonicalize<T>(
		teamList: {
			state: string;
			school: string;
			city: string | null;
			id: T;
		}[]
	) {
		return new Map(
			teamList.flatMap<[T, [string, string, string][]]>((t) => {
				const matched = data.canonicalNames.flatMap<
					[string, string, string] | true
				>(([n, original, city, state]) =>
					state === t.state && original === t.school && city === (t.city ?? '')
						? [true]
						: state === t.state && distance(n, normalize(t.school)) <= 2
							? [[original, city, state]]
							: []
				);
				return matched.length > 0 && matched.some((m) => m === true)
					? []
					: [[t.id, matched as [string, string, string][]]];
			})
		);
	}

	let tracks = $derived(
		[{ value: '', name: 'None' }].concat(
			data.tracks.map((track) => ({
				value: track.id.toString(),
				name: track.name
			}))
		)
	);

	let teams = $derived(data.teams);
	let selected = $state<PageData['teams']>([]);

	let nonCanonicalTeams = $derived(canonicalize(teams));
	let schools = $derived(
		new Map(
			[
				...new Set(teams.map((t) => `${t.school}|${t.city ?? ''}|${t.state}`))
			].map(
				(s, i) =>
					[
						i,
						teams.flatMap((t) =>
							s === `${t.school}|${t.city ?? ''}|${t.state}` ? [t.id] : []
						)
					] as const
			)
		)
	);
	let teamSchools = $derived(
		new Map(
			[...schools.entries()].flatMap(([i, ids]) => ids.map((id) => [id, i]))
		)
	);

	let showConfirmDelete = $state(false);
	function confirmDelete() {
		const ids = selected.map((t) => t.id.toString());
		sendData({
			method: 'DELETE',
			body: { teams: ids },
			msgs: {
				info: 'Deleting teams...',
				success: 'Teams deleted!',
				error: 'Failed to delete teams!'
			}
		}).then(() => {
			selected = [];
		});
		teams = teams.filter((t) => !ids.includes(t.id.toString()));
	}

	let showAddTeam = $state(false);
	let addTeamData = $state<
		{ [k in keyof Team]?: string } & { exhibition?: boolean }
	>({});
	let addTeamValid = $derived(
		Boolean(
			addTeamData.number &&
			addTeamData.school &&
			addTeamData.city &&
			addTeamData.state &&
			addTeamData.number.match(/\d+/) &&
			teams.every(
				(t) => t.number !== parseInt(/\d+/.exec(addTeamData.number!)?.[0] ?? '')
			) &&
			[...stateLookup.values()].find((s) => s === addTeamData.state)
		)
	);

	function openAddTeam() {
		showAddTeam = true;
	}
	function addTeam() {
		const payloadData = {
			...addTeamData,
			number: parseInt(/\d+/.exec(addTeamData.number!)?.[0] ?? ''),
			trackId: addTeamData.trackId?.toString() || null
		};
		sendData({
			method: 'PUT',
			body: [payloadData],
			msgs: {
				info: 'Adding team...',
				success: 'Team added!',
				error: 'Failed to add team!'
			}
		}).then(() => {
			addTeamData = {};
		});
		showAddTeam = false;
	}

	let showEditTeam = $state(false);
	let editTeamData = $state<
		Partial<
			Omit<Team, 'trackId' | 'number' | 'penalties'> & {
				trackId?: string;
				number?: number | string;
				penalties?: number | string | null;
			}
		>
	>({});
	function openEditTeam(teamId: bigint) {
		const found = teams.find((t) => t.id === teamId);
		if (!found) return;
		editTeamData = {
			...found,
			trackId: found.trackId?.toString()
		};
		showEditTeam = true;
	}
	function editTeam() {
		const otherTeams =
			schools
				.get(teamSchools.get(editTeamData.id ?? BigInt(-1)) ?? -1)
				?.flatMap((id) =>
					id !== editTeamData.id
						? [
								{
									id: id.toString(),
									data: {
										school: editTeamData.school?.trim(),
										abbreviation: editTeamData.abbreviation?.trim() || null,
										city: editTeamData.city?.trim() || null,
										state: editTeamData.state
									}
								}
							]
						: []
				) ?? [];

		const sendTeamData = {
			number: parseInt(String(editTeamData.number ?? '')),
			school: editTeamData.school?.trim(),
			abbreviation: editTeamData.abbreviation?.trim() || null,
			suffix: editTeamData.suffix?.trim() || null,
			city: editTeamData.city?.trim() || null,
			state: editTeamData.state,
			trackId: editTeamData.trackId || null,
			exhibition: editTeamData.exhibition,
			penalties: editTeamData.penalties
				? parseInt(String(editTeamData.penalties))
				: null
		};
		sendData({
			method: 'PATCH',
			body: [
				...otherTeams,
				{
					id: editTeamData.id?.toString(),
					data: sendTeamData
				}
			],
			multiple: true,
			msgs: {
				info: 'Updating team...',
				success: 'Team updated!',
				error: 'Failed to update team!'
			}
		});
		showEditTeam = false;
	}

	let showImportTeams = $state(false);
	let importTeamsData = $state('');
	let importGenerateNumbers = $state(true);
	let nextNumber = $derived(
		teams.reduce((acc, t) => Math.max(acc, t.number), 0) + 1
	);

	interface ParsedTeam {
		Number?: string;
		School?: string;
		Abbreviation?: string;
		Suffix?: string;
		City?: string;
		State?: string;
		Track?: string;
		Exhibition?: string;
	}

	let parsedImport = $derived.by(() => {
		const raw = papaparse.parse<ParsedTeam>(importTeamsData, {
			header: true,
			transformHeader: (h) =>
				[
					['number', 'Number'],
					['#', 'Number'],
					['school', 'School'],
					['abbrev', 'Abbreviation'],
					['suffix', 'Suffix'],
					['team', 'Suffix'],
					['city', 'City'],
					['state', 'State'],
					['track', 'Track'],
					['exhibition', 'Exhibition']
				].find((m) => h.toLowerCase().includes(m[0]))?.[1] ?? h,
			transform: (d) => d.trim()
		}).data;

		const missingFields = new SvelteSet<string>();
		const invalidStates = new SvelteSet<string>();
		const invalidTracks = new SvelteSet<string>();
		for (const t of raw) {
			if (!importGenerateNumbers && !t.Number) missingFields.add('Number');
			if (!t.School) missingFields.add('School');
			if (!t.State) missingFields.add('State');
			if (!t.City) missingFields.add('City');
			if (
				t.State &&
				!stateLookup.has(t.State.toLowerCase()) &&
				![...stateLookup.values()].includes(t.State)
			) {
				invalidStates.add(t.State);
			}
			if (
				data.tournament.enableTracks &&
				t.Track &&
				!tracks.some((track) => track.name === t.Track)
			) {
				invalidTracks.add(t.Track);
			}
		}

		let error = '';
		if (missingFields.size > 0) {
			error += `Missing fields: ${[...missingFields].join(', ')}\n`;
		}
		if (invalidStates.size > 0) {
			error = `Invalid states: ${[...invalidStates].join(', ')}\n`;
		}
		if (invalidTracks.size > 0) {
			error = `Invalid tracks: ${[...invalidTracks].join(', ')}\n`;
		}

		const normalized = error
			? raw
			: raw.map((t, i) => ({
					...t,
					Number:
						importGenerateNumbers && !t.Number
							? (nextNumber + i).toString()
							: parseInt(/\d+/.exec(t.Number ?? '')?.[0] ?? '').toString(),
					State:
						t.State && stateLookup.has(t.State.toLowerCase())
							? (stateLookup.get(t.State.toLowerCase()) ?? t.State)
							: t.State,
					Exhibition: t.Exhibition
						? ['n', 'f', 'no', 'false', 'none'].includes(
								t.Exhibition.trim().toLowerCase()
							)
							? ''
							: 'true'
						: ''
				}));

		return { parsedImportTeams: normalized, parsedError: error };
	});

	function openImportTeams() {
		showImportTeams = true;
	}
	function importTeams() {
		if (parsedImport.parsedError) return;
		sendData({
			method: 'PUT',
			body: parsedImport.parsedImportTeams.map((t) => ({
				number: parseInt(t.Number ?? ''),
				school: t.School,
				abbreviation: t.Abbreviation || null,
				suffix: t.Suffix || null,
				city: t.City || null,
				state: t.State,
				trackId: data.tournament.enableTracks
					? (tracks.find((track) => track.name === t.Track)?.value ?? null)
					: null,
				exhibition: !!t.Exhibition
			})),
			msgs: {
				info: 'Adding teams...',
				success: 'Teams added!',
				error: 'Failed to add teams!'
			}
		}).then(() => {
			importTeamsData = '';
		});
		showImportTeams = false;
	}

	let showCanonicalization = $state(false);
	let canonicalSelection = $state<Record<number, number>>({});
	function openCanonicalization() {
		canonicalSelection = {};
		showCanonicalization = true;
	}
	function saveCanonicalizations() {
		const payload = Object.entries(canonicalSelection).flatMap(
			([schoolIdx, entryIdx]) =>
				schools.get(parseInt(schoolIdx))?.flatMap((id) => {
					const chosen = nonCanonicalTeams.get(BigInt(id))?.[entryIdx];
					if (!chosen) return [];
					return [
						{
							id: id.toString(),
							data: {
								school: chosen[0],
								city: chosen[1] || null,
								state: chosen[2]
							}
						}
					];
				}) ?? []
		);
		sendData({
			method: 'PATCH',
			body: payload,
			multiple: true,
			msgs: {
				info: 'Fixing canonicalizations...',
				success: 'Canonicalizations fixed!',
				error: 'Failed to fix canonicalizations!'
			}
		});
		showCanonicalization = false;
	}
</script>

<Head
	title="Teams | {data.tournament.year} {data.tournament.shortName} {data
		.tournament.division} | Duosmium Scoring"
/>

<div class="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
	<h2 class="mb-0 w-fit">Teams</h2>
	<span class="flex flex-wrap gap-3">
		<button type="button" class="btn btn-info" onclick={openImportTeams}>
			Import Teams
		</button>
		<button type="button" class="btn btn-success" onclick={openAddTeam}>
			Add Team
		</button>
	</span>
</div>

<SelectableTable items={teams} bind:selected>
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
		<th class="px-2">Team #</th>
		<th class="px-2">Team Name</th>
		<th class="px-2">Location</th>
		{#if data.tournament.enableTracks}
			<th class="px-2">Track</th>
		{/if}
		<th class="px-2">Exhibition</th>
		<th class="px-2">Penalties</th>
		<th class="px-2"><span class="sr-only">Edit</span></th>
	{/snippet}
	{#snippet row({ item: team })}
		<td class="px-2 py-2">{team.number}</td>
		<td class="px-2 py-2">
			{formatSchool(team, 45)}
			{team.suffix
				? team.suffix.slice(0, 38) + (team.suffix.length > 38 ? '…' : '')
				: ''}{#if nonCanonicalTeams.has(team.id)}
				<button
					type="button"
					class="ml-1 inline-flex cursor-pointer align-text-top"
					aria-label="Canonicalization warning"
					onclick={openCanonicalization}
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="currentColor"
						class="h-4 w-4 text-yellow-400"
					>
						<path
							fill-rule="evenodd"
							d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12ZM12 8.25a.75.75 0 0 1 .75.75v3.75a.75.75 0 0 1-1.5 0V9a.75.75 0 0 1 .75-.75Zm0 8.25a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z"
							clip-rule="evenodd"
						/>
					</svg>
				</button>
			{/if}
		</td>
		<td class="px-2 py-2">{team.city ? team.city + ', ' : ''}{team.state}</td>
		{#if data.tournament.enableTracks}
			<td class="px-2 py-2">
				{tracks.find((t) => t.value === team.trackId?.toString())?.name ??
					'None'}
			</td>
		{/if}
		<td class="px-2 py-2">{team.exhibition ? 'Exhib. Team' : 'No'}</td>
		<td class="px-2 py-2">{team.penalties ?? 'None'}</td>
		<td class="px-2 py-2">
			<button
				type="button"
				class="btn btn-link btn-sm text-primary px-1"
				onclick={() => {
					openEditTeam(team.id);
				}}
			>
				Edit
			</button>
		</td>
	{/snippet}
</SelectableTable>

<ConfirmModal
	title="Delete Teams"
	actionMessage="delete these teams"
	bind:open={showConfirmDelete}
	onConfirm={confirmDelete}
>
	Are you sure you want to delete {selected.length} team{selected.length > 1
		? 's'
		: ''}? This action cannot be undone.
</ConfirmModal>

<Modal title="Add Team" bind:open={showAddTeam} size="md">
	<p><span class="text-red-600">*</span> Indicates required field.</p>

	<div class="space-y-3">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				Team Number: <span class="text-red-600">*</span>
			</span>
			<input
				class={['input w-full', !addTeamData.number && 'ring-2 ring-red-600']}
				type="text"
				required
				bind:value={addTeamData.number}
			/>
			<span class="text-sm text-red-600 dark:text-red-400">
				{#if addTeamData.number && !addTeamData.number.match(/\d+/)}
					Team number must have a number!
				{:else if teams.some((t) => t.number === parseInt(/\d+/.exec(addTeamData.number ?? '')?.[0] ?? ''))}
					Team {addTeamData.number} already exists!
				{/if}
			</span>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				School Name: <span class="text-red-600">*</span>
			</span>
			<input
				class={['input w-full', !addTeamData.school && 'ring-2 ring-red-600']}
				type="text"
				required
				bind:value={addTeamData.school}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">School Abbreviation:</span>
			<span class="text-base-content/70 text-xs">
				Optional, only if a school has a long name and common abbreviation.
			</span>
			<input
				class="input w-full"
				type="text"
				bind:value={addTeamData.abbreviation}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Team Name:</span>
			<span class="text-base-content/70 text-xs">
				Optional if a school only has one team.
			</span>
			<input class="input w-full" type="text" bind:value={addTeamData.suffix} />
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				City: <span class="text-red-600">*</span>
			</span>
			<input
				class={['input w-full', !addTeamData.city && 'ring-2 ring-red-600']}
				type="text"
				required
				bind:value={addTeamData.city}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">
				State: <span class="text-red-600">*</span>
			</span>
			<select
				class={[
					'select select-ghost border-base-300 w-full rounded-lg border-0 border-b',
					!addTeamData.state && 'ring-2 ring-red-600'
				]}
				bind:value={addTeamData.state}
			>
				<option value={undefined} disabled>Choose option ...</option>
				{#each states as s (s.value)}
					<option value={s.value}>{s.name}</option>
				{/each}
			</select>
		</label>
		{#if data.tournament.enableTracks}
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Track:</span>
				<select
					class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
					bind:value={addTeamData.trackId}
				>
					{#each tracks as t (t.value)}
						<option value={t.value}>{t.name}</option>
					{/each}
				</select>
			</label>
		{/if}
		<label class="flex cursor-pointer items-center gap-2 pt-1">
			<input
				type="checkbox"
				class="checkbox checkbox-primary checkbox-sm"
				bind:checked={addTeamData.exhibition}
			/>
			<span>Exhibition Team</span>
		</label>
	</div>

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			disabled={!addTeamValid}
			onclick={addTeam}
		>
			Add Team
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showAddTeam = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Edit Team" bind:open={showEditTeam} size="md">
	<div class="space-y-3">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Team Number</span>
			<input
				class="input w-full"
				type="text"
				required
				bind:value={editTeamData.number}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">School Name</span>
			<input
				class="input w-full"
				type="text"
				required
				bind:value={editTeamData.school}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">School Abbreviation</span>
			<span class="text-base-content/70 text-xs">
				Optional, only if a school has a long name and common abbreviation.
			</span>
			<input
				class="input w-full"
				type="text"
				bind:value={editTeamData.abbreviation}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Team Name</span>
			<span class="text-base-content/70 text-xs">
				Optional if a school only has one team.
			</span>
			<input
				class="input w-full"
				type="text"
				bind:value={editTeamData.suffix}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">City</span>
			<input
				class="input w-full"
				type="text"
				required
				bind:value={editTeamData.city}
			/>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">State</span>
			<select
				class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
				bind:value={editTeamData.state}
			>
				{#each states as s (s.value)}
					<option value={s.value}>{s.name}</option>
				{/each}
			</select>
		</label>
		{#if data.tournament.enableTracks}
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Track</span>
				<select
					class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
					bind:value={editTeamData.trackId}
				>
					{#each tracks as t (t.value)}
						<option value={t.value}>{t.name}</option>
					{/each}
				</select>
			</label>
		{/if}
		<label class="flex cursor-pointer items-center gap-2 pt-1">
			<input
				type="checkbox"
				class="checkbox checkbox-primary checkbox-sm"
				bind:checked={editTeamData.exhibition}
			/>
			<span>Exhibition Team</span>
		</label>
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Penalties</span>
			<input
				class="input w-full"
				type="number"
				required
				bind:value={editTeamData.penalties}
			/>
		</label>
	</div>

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={editTeam}>
			Save
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showEditTeam = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Import Teams" bind:open={showImportTeams} size="lg">
	<p>
		To import teams, paste in a CSV or TSV of team data. Include the following
		headings:
	</p>
	<ul class="my-2 list-inside list-disc space-y-1">
		<li>
			<code>Number</code> <i>(Optional if using "Generate Team Numbers")</i>
		</li>
		<li>
			<code class="text-green-700 dark:text-green-300">School</code>
			<i>(Required)</i>: The school's name
		</li>
		<li>
			<code class="text-blue-700 dark:text-blue-300">Abbreviation</code>
			<i>(Optional)</i>: If a school name is long and has a common abbreviation
		</li>
		<li>
			<code class="text-pink-700 dark:text-pink-300">Suffix</code>
			<i>(Required if the school has multiple teams)</i>: A team name
		</li>
		<li>
			<code class="text-violet-700 dark:text-violet-300">City</code>
			<i>(Required)</i>: The school's city
		</li>
		<li>
			<code class="text-violet-700 dark:text-violet-300">State</code>
			<i>(Required)</i>: The school's state, 2-letter postal abbreviation
		</li>
		{#if data.tournament.enableTracks}
			<li>
				<code class="text-red-700 dark:text-red-300">Track</code>
				<i>(Optional)</i>: The name of the track the team is competing in
			</li>
		{/if}
		<li>
			<code class="text-orange-700 dark:text-orange-300">Exhibition</code>
			<i>(Optional)</i>: Whether a team is an exhibition team, leave blank for
			non exhibition teams
		</li>
	</ul>
	<label class="mt-3 flex cursor-pointer items-center gap-2">
		<input
			type="checkbox"
			class="checkbox checkbox-primary checkbox-sm"
			bind:checked={importGenerateNumbers}
		/>
		<span>Generate Team Numbers</span>
	</label>
	<label class="mt-3 flex flex-col gap-1">
		<span class="text-sm font-medium">Teams</span>
		<textarea
			class="textarea min-h-28 w-full"
			required
			bind:value={importTeamsData}></textarea>
	</label>

	<h3 class="mt-4 text-base font-semibold">Preview</h3>

	{#if parsedImport.parsedError}
		<div
			role="alert"
			class="alert alert-error alert-soft mt-2 whitespace-pre-line"
		>
			<span>{parsedImport.parsedError}</span>
		</div>
	{:else if parsedImport.parsedImportTeams.length !== 0}
		<ol class="list-inside list-decimal space-y-1">
			{#each parsedImport.parsedImportTeams as team, idx (idx)}
				<li>
					<span class="tabular-nums">#{team.Number}:</span>
					<span class="text-red-700 dark:text-red-300">
						{team.Track && data.tournament.enableTracks
							? `[${team.Track}] `
							: ''}
					</span>
					<span class="text-green-700 dark:text-green-300">{team.School}</span>
					<span class="text-blue-700 dark:text-blue-300">
						{team.Abbreviation ? ` (${team.Abbreviation})` : ''}
					</span>
					<span class="text-pink-700 dark:text-pink-300">
						{team.Suffix ? ` ${team.Suffix}` : ''}
					</span>
					<span class="text-violet-700 dark:text-violet-300">
						[{team.City ? `${team.City}, ` : ''}{team.State}]
					</span>
					<span class="text-orange-700 dark:text-orange-300">
						{team.Exhibition ? ' [Exhib.]' : ''}
					</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p>Waiting for teams input...</p>
	{/if}

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			disabled={parsedImport.parsedError.length !== 0}
			onclick={importTeams}
		>
			Save
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showImportTeams = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal
	title="Canonicalization Warnings"
	size="lg"
	bind:open={showCanonicalization}
	classFooter="justify-end"
>
	<p>
		Schools that have not appeared in Duosmium Results are listed below. This
		could be because of an error in data entry, or simply because this is the
		first time a school is competing.
	</p>
	<p>
		Similar schools are suggested; if a suggestion is a match, please select and
		fix the issue below. We prefer the more specific entry with the city, if
		possible.
	</p>
	<p>
		If there are no suggestions, double check the school name and city. If
		everything is correct, you can safely ignore these warnings.
	</p>
	<ul class="text-base-content list-disc space-y-4 pl-4">
		{#each teams as team (team.id)}
			{#if nonCanonicalTeams.has(team.id)}
				<li>
					<span class="font-bold">Team {team.number}:</span>
					<span class="text-orange-700 dark:text-orange-200">
						{team.school}, {team.city ? team.city + ', ' : ''}{team.state}
					</span>
					not found,
					{#if (nonCanonicalTeams.get(team.id)?.length ?? 0) > 0}
						did you mean:
						<ul class="ml-4">
							{#each nonCanonicalTeams.get(team.id) ?? [] as match, i (i)}
								<li class="mt-1">
									<label class="flex cursor-pointer items-center gap-2">
										<input
											type="radio"
											class="radio radio-primary radio-sm"
											name="T{team.id}"
											value={i}
											bind:group={
												canonicalSelection[teamSchools.get(team.id) ?? -1]
											}
										/>
										<span class="text-base text-green-700 dark:text-green-200">
											{match[0]}, {match[1] ? match[1] + ', ' : ''}{match[2]}
										</span>
									</label>
								</li>
							{/each}
						</ul>
					{:else}
						are you sure this is the correct name?
					{/if}
				</li>
			{/if}
		{/each}
	</ul>
	{#snippet footer()}
		{@const numSelected = Object.entries(canonicalSelection).length}
		{#if numSelected > 0}
			<button
				type="button"
				class="btn btn-success"
				onclick={saveCanonicalizations}
			>
				Save {numSelected} canonicalization{numSelected === 1 ? '' : 's'}
			</button>
		{/if}
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showCanonicalization = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>
