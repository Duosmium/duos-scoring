<script lang="ts" module>
	export const COLORS = {
		green: 'bg-green-100 dark:bg-green-900 ring-green-500',
		red: 'bg-red-100 dark:bg-red-900 ring-red-500',
		yellow: 'bg-yellow-100 dark:bg-yellow-900 ring-yellow-500',
		gray: 'bg-slate-100 dark:bg-slate-800 ring-gray-500'
	};
</script>

<script lang="ts" generics="Value extends string | number | null | undefined">
	import { getContext, onMount, untrack, type Snippet } from 'svelte';
	import { get, writable, type Writable } from 'svelte/store';
	import type { SectionStatus } from '../Section.svelte';
	import type { ChecklistState } from '../Checklist.svelte';

	interface Props {
		rule: string | undefined;
		numberItem: true | undefined;
		blank: boolean;
		blankOk: boolean;
		value: Value;
		highlightFunction: (value: Value) => keyof typeof COLORS;
		input?: Snippet;
		text?: Snippet;
		subcontent?: Snippet;
	}

	let {
		rule,
		numberItem,
		blank,
		blankOk,
		value = $bindable(),
		highlightFunction,
		input,
		text,
		subcontent
	}: Props = $props();

	const checklistNumber: number | undefined = untrack(() => numberItem)
		? (getContext('checklistNumbering') as () => number)()
		: undefined;

	const notBlank: Writable<boolean> = writable(false);
	const sectionStatus: SectionStatus | undefined = getContext('sectionParent');
	if (sectionStatus) {
		sectionStatus.addChild(notBlank);
	}
	$effect(() => {
		notBlank.set(blankOk || !blank);
	});

	const highlight = $derived(COLORS[highlightFunction(value)]);

	const questionKey = (
		getContext('questionCounter') as () => number
	)().toString();
	const checklistState: ChecklistState = getContext('checklistState');
	let saveState = $state<Writable<Value>>();

	onMount(() => {
		if (checklistState.state.has(questionKey)) {
			const existing = checklistState.state.get(questionKey) as Writable<Value>;
			value = get(existing);
			saveState = existing;
		} else {
			const created = writable(value);
			checklistState.addState(questionKey, created);
			saveState = created;
		}
	});

	$effect(() => {
		if (saveState) {
			saveState.set(value);
		}
	});
</script>

<div class={'p-2 ring-1 ' + highlight}>
	<div class="flex flex-col items-start sm:flex-row sm:items-baseline">
		<div class="flex flex-row items-center">
			{#if numberItem}
				<strong class="mr-1 mb-1">
					{checklistNumber}.
				</strong>
			{/if}

			{#if input}
				<span class="mb-1">
					{@render input()}
				</span>
			{/if}
		</div>
		<div class="flex-1">
			{#if rule}
				<strong
					class="mr-1 mb-1 min-w-fit font-medium text-black dark:text-white"
				>
					{rule}
				</strong>
			{/if}

			{@render text?.()}
		</div>
	</div>

	{@render subcontent?.()}
</div>
