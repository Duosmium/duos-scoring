<script lang="ts" module>
	export interface ChecklistState {
		state: Map<string, Writable<string | number | null | undefined>>;
		addState: (
			key: string,
			item: Writable<string | number | null | undefined>
		) => void;
	}
</script>

<script lang="ts">
	import type { ScoreStatus } from '#drizzle/types.ts';
	import { setContext, untrack, type Snippet } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { get, writable, type Writable } from 'svelte/store';
	import Section from './Section.svelte';
	import QrCode from './QrCode.svelte';

	interface Props {
		event: string;
		year: number;
		teamNumber: number;
		teamName: string;
		checklistData?: DbJson.ChecklistData;
		checklistUrl?: string;
		score: number;
		tier: number;
		status: ScoreStatus;
		tiebreak: number[];
		readonly?: boolean;
		children?: Snippet;
	}

	let {
		event,
		year,
		teamNumber,
		teamName,
		checklistData = $bindable(),
		checklistUrl = undefined,
		score,
		tier,
		status,
		tiebreak,
		readonly = false,
		children
	}: Props = $props();

	setContext(
		'readonly',
		untrack(() => readonly)
	);

	let version = $state(0);
	const onChange = () => {
		version += 1;
	};

	const fieldStores: ChecklistState['state'] = new SvelteMap();

	// Seed stores from initial checklistData once on creation
	const initialData = untrack(() => checklistData);
	if (initialData) {
		Object.entries(initialData.state).forEach(([key, value]) => {
			const store = writable(value);
			fieldStores.set(key, store);
			store.subscribe(onChange);
		});
	}

	setContext<ChecklistState>('checklistState', {
		state: fieldStores,
		addState: (key, item) => {
			fieldStores.set(key, item);
			item.subscribe(onChange);
		}
	});

	let studentNamesState: Writable<string>;
	if (fieldStores.has('studentNames')) {
		studentNamesState = fieldStores.get('studentNames') as Writable<string>;
	} else {
		studentNamesState = writable('');
		fieldStores.set('studentNames', studentNamesState);
		studentNamesState.subscribe(onChange);
	}

	let studentNamesValue = $state(get(studentNamesState));
	$effect(() => {
		return studentNamesState.subscribe((value) => {
			if (value !== untrack(() => studentNamesValue)) {
				studentNamesValue = value;
			}
		});
	});
	$effect(() => {
		if (untrack(() => get(studentNamesState)) !== studentNamesValue) {
			studentNamesState.set(studentNamesValue);
		}
	});

	$effect(() => {
		void version;
		checklistData = {
			state: Object.fromEntries(
				[...fieldStores.entries()].map(([k, v]) => [k, get(v)])
			),
			score,
			tier,
			status,
			tiebreak
		};
	});

	let counter = 0;
	setContext('questionCounter', () => {
		return counter++;
	});

	let checklistNumbering = 1;
	setContext('checklistNumbering', () => {
		return checklistNumbering++;
	});
</script>

<div
	class="bg-base-300 text-base-content border-base-content/15 fixed bottom-12 left-1/2 z-40 flex -translate-x-1/2 items-center space-x-4 rounded-lg border px-4 py-3 shadow-md"
>
	Score: {Math.round(score * 1000) / 1000} | Tier: {tier} | Status: {status}
</div>

<div class="mx-auto max-w-screen-lg pb-20">
	<h1>{event}</h1>
	<h2>Team Checklist - {year}</h2>

	<div>
		<p class="mb-2">
			<span class="font-semibold">Team Number:</span>
			{teamNumber}
		</p>
		<p class="mb-2">
			<span class="font-semibold">School and Team Name:</span>
			{teamName}
		</p>
		<label>
			<span class="font-semibold">Student Names:</span>
			<input type="text" bind:value={studentNamesValue} disabled={readonly} />
		</label>

		{@render children?.()}

		{#if checklistUrl}
			<Section title="Student Access" noIcon>
				<p>Scan the QR code below to access this checklist.</p>
				<QrCode class="mx-auto mt-4 mb-12 block" url={checklistUrl} />
			</Section>
		{/if}
	</div>
</div>

<style lang="postcss">
	@reference '#app.css';

	input[type='text']:disabled {
		cursor: default;
	}
	label {
		display: block;
	}
	:where(*) {
		@apply text-base-content;
	}
	* :global(input[type='text']),
	* :global(input[type='number']) {
		font-size: 16px;
		font-size: max(16px, 1em);
		font-family: inherit;
		padding: 0.25em 0.5em;
		background-color: transparent;
		line-height: 1;
		height: 2.25rem;
		max-width: 100%;
		@apply border-base-content border-0 border-b-2;
	}

	* :global(input[inputmode='numeric']),
	* :global(input[type='number']) {
		width: 80px;
	}
	* :global(input[type='number']::-webkit-inner-spin-button),
	* :global(input[type='number']::-webkit-outer-spin-button) {
		-webkit-appearance: none;
		-moz-appearance: none;
		appearance: none;
		margin: 0;
	}
	* :global(input[type='number']) {
		appearance: none;
		-moz-appearance: textfield;
	}
</style>
