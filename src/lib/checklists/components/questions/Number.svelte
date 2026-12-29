<script lang="ts">
	import { nanoid } from 'nanoid';
	import { getContext, type Snippet } from 'svelte';
	import Base, { COLORS } from './Base.svelte';

	interface Props {
		rule?: string;
		numberItem?: true;
		value?: number | null;
		min?: number;
		max?: number;
		blankOk?: boolean;
		highlightFunction?: (
			value: number | null | undefined
		) => keyof typeof COLORS;
		children?: Snippet;
	}

	let {
		rule = undefined,
		numberItem = undefined,
		value = $bindable(undefined),
		min = undefined,
		max = undefined,
		blankOk = false,
		highlightFunction = (
			val: number | null | undefined
		): keyof typeof COLORS => {
			if (
				val === null ||
				(val != null && min != null && val < min) ||
				(val != null && max != null && val > max)
			) {
				return 'red';
			}
			if (val != null && (max != null ? val < max : min != null && val > min)) {
				return 'yellow';
			}
			if (val == null || isNaN(val)) {
				return 'gray';
			}
			return 'green';
		},
		children
	}: Props = $props();

	const id = nanoid(5);
	const readonly: boolean = getContext('readonly');

	$effect(() => {
		if (value != null && !isNaN(value)) {
			const clamped = Math.min(
				max ?? Infinity,
				Math.max(min ?? -Infinity, value)
			);
			if (clamped !== value) {
				value = clamped;
			}
		}
	});

	const blank = $derived(value == null || isNaN(value));
</script>

<Base {rule} {numberItem} {blank} {blankOk} bind:value {highlightFunction}>
	{#snippet input()}
		<input
			{id}
			class="mx-2"
			type="number"
			{min}
			{max}
			bind:value
			disabled={readonly}
		/>
	{/snippet}
	{#snippet text()}
		<label for={id}>
			{@render children?.()}
		</label>
	{/snippet}
</Base>

<style>
	input[type='number']:disabled {
		cursor: default;
	}
</style>
