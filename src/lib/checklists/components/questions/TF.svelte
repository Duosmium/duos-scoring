<script lang="ts">
	import Checkbox, { Status, type CheckboxValue } from '../Checkbox.svelte';
	import { getContext, setContext, untrack, type Snippet } from 'svelte';
	import { get, writable, type Writable } from 'svelte/store';
	import Base, { COLORS } from './Base.svelte';

	interface Props {
		rule?: string;
		numberItem?: true;
		checkbox?: CheckboxValue;
		enableFixed?: boolean;
		linkChildren?: boolean;
		childValues?: Status[];
		noInput?: boolean;
		blankOk?: boolean;
		highlightFunction?: (value: Status | undefined) => keyof typeof COLORS;
		summary?: Snippet;
		items?: Snippet;
		children?: Snippet;
	}

	let {
		rule = undefined,
		numberItem = undefined,
		checkbox = $bindable(),
		enableFixed = false,
		linkChildren = false,
		childValues = $bindable([]),
		noInput = false,
		blankOk = false,
		highlightFunction = (val: Status | undefined): keyof typeof COLORS => {
			if (val === 'False') {
				return 'red';
			}
			if (val === 'Fixed') {
				return 'yellow';
			}
			if (val === 'True') {
				return 'green';
			}
			return 'gray';
		},
		summary,
		items,
		children
	}: Props = $props();

	let value = $state<Status | undefined>(undefined);
	const blank = $derived(!noInput && (value == null || value === Status.Blank));

	const readonly: boolean = getContext('readonly');

	const parent = getContext<Writable<CheckboxValue | undefined> | undefined>(
		'checkboxParent'
	);
	let parentValue = $state<CheckboxValue | undefined>(undefined);
	$effect(() => {
		if (!parent) return;
		return parent.subscribe((val) => {
			parentValue = val;
		});
	});

	const self: Writable<CheckboxValue | undefined> = writable(undefined);
	$effect(() => {
		self.set(checkbox);
	});
	if (untrack(() => linkChildren)) {
		setContext('checkboxParent', self);
	}

	$effect(() => {
		if (!checkbox) return;
		let initial = true;
		return checkbox.subscribe((val) => {
			const current = untrack(() => value);
			if (initial && val === Status.Blank && current !== undefined) {
				initial = false;
				return;
			}
			initial = false;
			if (val !== current) {
				value = val;
			}
		});
	});

	$effect(() => {
		const cb = checkbox;
		if (cb && value !== undefined && untrack(() => get(cb)) !== value) {
			cb.set(value);
		}
	});
</script>

<Base {rule} {numberItem} {blank} {blankOk} bind:value {highlightFunction}>
	{#snippet input()}
		{#if !noInput}
			<Checkbox
				bind:childValues
				{enableFixed}
				parent={parentValue}
				bind:value={checkbox}
				{readonly}
			/>
		{/if}
	{/snippet}

	{#snippet text()}
		{@render children?.()}
	{/snippet}

	{#snippet subcontent()}
		{#if items}
			<details class="mt-2" open>
				<summary class="mb-2 cursor-pointer">
					{#if summary}
						{@render summary()}
					{:else}
						Check individual parameters:
					{/if}
				</summary>

				{@render items()}
			</details>
		{/if}
	{/snippet}
</Base>
