<script lang="ts">
	import Head from '#lib/components/Head.svelte';
	import Step from '#lib/components/Step.svelte';

	import type { Tournament } from '#drizzle/types.ts';
	import type { Snapshot } from './$types';
	import {
		divisions,
		levels,
		perEventNOptions,
		stateOrgs
	} from '#lib/data/consts.ts';
	import { seasonYear, shortName } from '#lib/sciolyffHelpers.ts';
	import { addToastMessage, clearToasts } from '#lib/components/Toasts.svelte';
	import { setContext, tick } from 'svelte';
	import { writable } from 'svelte/store';
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	const defaults = {
		medals: 6,
		trophies: 3,
		enableTracks: false,
		bidsPerSchool: 1,
		perEventN: 'NONE' as const
	};

	let fields = $state<Partial<Omit<Tournament, 'id'>>>({ ...defaults });
	let dirty = $state<{ [k in keyof Tournament]?: boolean }>({});
	let step = $state(0);

	const renumberFuncs: (() => void)[] = [];
	setContext('renumber', renumberFuncs);
	const stepStore = writable(0);
	setContext('step', stepStore);

	function renumber() {
		dirty = { level: true };
		fields = { level: fields.level, ...defaults };
		commit();
		stepStore.set(step - 1);
		renumberFuncs.forEach((r) => r());
	}

	function commit() {
		fields.shortName = dirty.shortName
			? fields.shortName
			: shortName(fields.name);
		fields.startDate = dirty.startDate ? fields.startDate : fields.endDate;
		fields.endDate = dirty.endDate ? fields.endDate : fields.startDate;
		fields.awardsDate = dirty.awardsDate ? fields.awardsDate : fields.endDate;
		fields.year = dirty.year
			? fields.year
			: fields.startDate &&
				seasonYear(new Date(fields.startDate || Date.now()));

		if (fields.level === 'NATIONAL') {
			fields.name = 'National Tournament';
			fields.shortName = 'Nationals';
		}
		if (fields.level === 'STATE') {
			fields.name = `${stateOrgs.find((s) => s.value === fields.state)?.name} Science Olympiad State Tournament`;
			fields.shortName = `${fields.state} States`;
		}

		step = Object.values(fields).filter((v) => v != undefined).length;
	}

	export const snapshot: Snapshot<typeof fields> = {
		capture: () => $state.snapshot(fields),
		restore: (value) => {
			fields = value;
		}
	};

	let creating = $state(false);
	async function createTournament() {
		if (creating || invalid) return;
		creating = true;
		addToastMessage('Creating tournament...', 'info');
		const formData = new FormData();
		for (const [key, value] of Object.entries(fields)) {
			formData.append(key, value?.toString() ?? '');
		}

		const resp = await fetch(resolve('new'), {
			method: 'POST',
			body: formData
		});

		creating = false;
		if (resp.ok) {
			goto(resolve('dashboard'), { invalidateAll: true });
			clearToasts();
			addToastMessage('Tournament created!', 'success');
		} else {
			clearToasts();
			addToastMessage('Failed to create tournament!', 'error');
		}
	}

	let invalid = $state(false);
	$effect(() => {
		void $state.snapshot(fields);
		void $state.snapshot(dirty);
		tick().then(() => {
			invalid = browser && document.querySelectorAll('.err').length > 0;
		});
	});
</script>

<Head title="Create Tournament | Duosmium Scoring" />

<h1 class="text-center">Create a new tournament!</h1>

<ol class="border-base-300 relative mx-auto mt-14 max-w-3xl border-l">
	<Step {step} title="First, what type of tournament is this?">
		<ul
			class="border-base-300 bg-base-100 divide-base-300 w-full items-center divide-y rounded-lg border sm:flex sm:divide-x sm:divide-y-0"
		>
			{#each levels as { value, name } (value)}
				<li class="w-full">
					<label class="flex cursor-pointer items-center gap-2 p-3">
						<input
							type="radio"
							class="radio radio-primary radio-sm"
							name="tournament-level"
							{value}
							bind:group={fields.level}
							onchange={() => {
								renumber();
							}}
						/>
						<span>{name}</span>
					</label>
				</li>
			{/each}
		</ul>
	</Step>

	<Step {step} title="In which state is this tournament being held?">
		{#if fields.level === 'INVITATIONAL'}
			<p>
				For virtual invitationals, this is the state organization that the
				tournament is registered under.
			</p>
		{:else if fields.level === 'NATIONAL'}
			<p>This should be the state of the hosting university.</p>
		{/if}
		<select
			class="select w-full"
			bind:value={fields.state}
			onchange={() => {
				dirty.state = true;
				commit();
			}}
		>
			<option value={undefined} disabled>Choose option ...</option>
			{#each stateOrgs as org (org.value)}
				<option value={org.value}>{org.name}</option>
			{/each}
		</select>
		{#if dirty.state && !fields.state}
			<p class="err">State is required!</p>
		{/if}
	</Step>
	<Step
		{step}
		hide={fields.level === 'STATE' || fields.level === 'NATIONAL'}
		title="Now for a name."
	>
		{#if fields.level === 'INVITATIONAL'}
			<p>
				Names should be title case and should end in "Science Olympiad
				Invitational".
			</p>
		{:else}
			<p>
				Names should be title case, and should end in "Regional Tournament".
			</p>
		{/if}
		<input
			class="input w-full"
			type="text"
			bind:value={fields.name}
			placeholder={fields.level === 'INVITATIONAL'
				? 'Local School Science Olympiad Invitational'
				: 'Local County Regional Tournament'}
			onchange={() => {
				dirty.name = true;
				commit();
			}}
		/>
		{#if dirty.name && !fields.name}
			<p class="err">Name is required!</p>
		{/if}
		{#if dirty.name && fields.level === 'INVITATIONAL' && !fields.name?.endsWith('Science Olympiad Invitational')}
			<p class="warn">Name should end in 'Science Olympiad Invitational'!</p>
		{/if}
		{#if dirty.name && fields.level === 'REGIONAL' && !fields.name?.endsWith('Regional Tournament')}
			<p class="warn">Name should end in 'Regional Tournament'!</p>
		{/if}
		{#if dirty.name && /^\d{2,4}/.test(fields.name ?? '')}
			<p class="warn">Name should not start with the year!</p>
		{/if}
	</Step>
	<Step
		{step}
		hide={fields.level === 'STATE' || fields.level === 'NATIONAL'}
		title="Optional Short Name"
	>
		<p>
			If your tournament goes by a shorter common name, enter it here. We've
			generated one based on the full name.
		</p>
		<input
			class="input w-full"
			type="text"
			bind:value={fields.shortName}
			onchange={() => {
				dirty.shortName = true;
				commit();
			}}
		/>
		{#if (fields.shortName?.length ?? 0) > (fields.name?.length ?? 0)}
			<p class="err">Your short name should be shorter than the full name!</p>
		{/if}
	</Step>
	<Step {step} title="Tournament Location">
		<p>
			This is typically the name of the school or university physically hosting
			the tournament. For virtual tournaments, put "Online".
		</p>
		<input
			class="input w-full"
			type="text"
			bind:value={fields.location}
			onchange={() => {
				dirty.location = true;
				commit();
			}}
		/>
		{#if dirty.location && !fields.location}
			<p class="err">Location is required!</p>
		{/if}
	</Step>
	<Step {step} title="Division">
		<p>
			If your tournament is running multiple divisions, you'll have to create a
			new tournament for each division.
		</p>
		<select
			class="select w-full"
			bind:value={fields.division}
			onchange={() => {
				dirty.division = true;
				commit();
			}}
		>
			<option value={undefined} disabled>Choose option ...</option>
			{#each divisions as div (div.value)}
				<option value={div.value}>{div.name}</option>
			{/each}
		</select>
		{#if dirty.division && !fields.division}
			<p class="err">Division is required!</p>
		{/if}
	</Step>

	<Step {step} fieldCount={2} title="When does your tournament start and end?">
		<p>If your tournament is one day, set them to the same day.</p>

		<div class="flex flex-wrap items-center gap-4">
			<input
				class="input flex-1"
				type="date"
				bind:value={fields.startDate}
				onchange={() => {
					dirty.startDate = true;
					commit();
				}}
			/>
			<span>to</span>
			<input
				class="input flex-1"
				type="date"
				bind:value={fields.endDate}
				onchange={() => {
					dirty.endDate = true;
					commit();
				}}
			/>
		</div>
		{#if (fields.startDate ?? 0) > (fields.endDate ?? Infinity)}
			<p class="err">Tournament should start before it ends!</p>
		{/if}
		{#if (dirty.startDate && !fields.startDate) || (dirty.endDate && !fields.endDate)}
			<p class="err">Dates are required!</p>
		{/if}
	</Step>

	<Step {step} title="What day is your awards ceremony?">
		<input
			class="input w-full"
			type="date"
			bind:value={fields.awardsDate}
			onchange={() => {
				dirty.awardsDate = true;
				commit();
			}}
		/>
		{#if (fields.endDate ?? 0) > (fields.awardsDate ?? Infinity)}
			<p class="err">Awards should come after the tournament ends!</p>
		{/if}
		{#if dirty.awardsDate && !fields.awardsDate}
			<p class="err">Dates are required!</p>
		{/if}
	</Step>

	<Step {step} title="Season Year">
		<p>This is the year of the Rules Manual your tournament is using.</p>

		<input
			class="input w-full"
			type="number"
			bind:value={fields.year}
			onchange={() => {
				dirty.year = true;
				commit();
			}}
		/>
		{#if dirty.year && !fields.year}
			<p class="err">Season year is required!</p>
		{/if}
	</Step>
	<Step
		{step}
		hide={fields.level === 'NATIONAL' || fields.level === 'INVITATIONAL'}
		title="How many teams are progressing to the {fields.level === 'STATE'
			? 'National'
			: 'State'} Tournament from this competition?"
	>
		<p>
			If multiple teams from the same school can progress, change the "Bids Per
			School" option.
		</p>
		<div class="flex flex-wrap items-center gap-4">
			<label class="flex flex-1 flex-col gap-1">
				<span class="text-sm font-medium">Bids:</span>
				<input
					class="input w-full"
					type="number"
					bind:value={fields.bids}
					onchange={() => {
						dirty.bids = true;
						commit();
					}}
				/>
			</label>
			<label class="flex flex-1 flex-col gap-1">
				<span class="text-sm font-medium">Bids Per School:</span>
				<input
					class="input w-full"
					type="number"
					bind:value={fields.bidsPerSchool}
					onchange={() => {
						dirty.bidsPerSchool = true;
						commit();
					}}
				/>
			</label>
		</div>
		{#if dirty.bids && !fields.bids}
			<p class="err">Bids are required!</p>
		{/if}
	</Step>
	<Step
		{step}
		fieldCount={0}
		title="How many medals and trophies are you awarding?"
	>
		<p>
			These values will help generate award slides and highlight results, and
			can be changed later too.
		</p>
		<div class="flex flex-wrap items-center gap-4">
			<label class="flex flex-1 flex-col gap-1">
				<span class="text-sm font-medium">Medals:</span>
				<input
					class="input w-full"
					type="number"
					bind:value={fields.medals}
					onchange={() => {
						dirty.medals = true;
						commit();
					}}
				/>
			</label>
			<label class="flex flex-1 flex-col gap-1">
				<span class="text-sm font-medium">Trophies:</span>
				<input
					class="input w-full"
					type="number"
					bind:value={fields.trophies}
					onchange={() => {
						dirty.trophies = true;
						commit();
					}}
				/>
			</label>
		</div>
	</Step>

	<Step {step} fieldCount={0} title="Additional settings">
		<p>
			If you don't know what these are, they probably don't apply. You can also
			change these settings later at any time.
		</p>
		<label class="mb-3 flex cursor-pointer items-center gap-3">
			<input
				type="checkbox"
				class="toggle toggle-primary"
				bind:checked={fields.enableTracks}
				onchange={() => {
					dirty.enableTracks = true;
					commit();
				}}
			/>
			<span class="text-sm font-medium">Enable Tracks</span>
		</label>

		<div class="space-y-3">
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Drops (Optional):</span>
				<input
					class="input w-full"
					type="number"
					bind:value={fields.drops}
					onchange={() => {
						dirty.drops = true;
						commit();
					}}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">N-Offset (Optional):</span>
				<input
					class="input w-full"
					type="number"
					bind:value={fields.nOffset}
					onchange={() => {
						dirty.nOffset = true;
						commit();
					}}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium">Per-event N (Optional):</span>
				<select
					class="select w-full"
					bind:value={fields.perEventN}
					onchange={() => {
						dirty.perEventN = true;
						commit();
					}}
				>
					{#each perEventNOptions as opt (opt.value)}
						<option value={opt.value}>{opt.name}</option>
					{/each}
				</select>
			</label>
		</div>
	</Step>
	<Step {step} title="Finish!">
		<p>
			Please review your tournament information. If everything looks good, click
			"Create Tournament" to create your tournament.
		</p>
		<button
			type="button"
			class="btn btn-primary"
			disabled={invalid || creating}
			onclick={createTournament}
		>
			Create Tournament
		</button>
		{#if invalid}
			<p class="mt-2 text-sm text-red-700 dark:text-red-400">
				Please fix the errors above before continuing.
			</p>
		{/if}
	</Step>
</ol>

<style lang="postcss">
	@reference '#app.css';
	.err {
		@apply mt-1 text-sm text-red-700 dark:text-red-400;
	}
	.warn {
		@apply mt-1 text-sm text-blue-700 dark:text-blue-400;
	}
</style>
