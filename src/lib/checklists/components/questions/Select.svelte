<script lang="ts" generics="Options extends string">
	import { getContext, type Snippet } from 'svelte';
	import Base, { COLORS } from './Base.svelte';

	interface Props {
		rule?: string;
		numberItem?: true;
		options?: readonly Options[];
		value?: Options | null;
		blankOk?: boolean;
		highlightFunction?: (
			value: Options | null | undefined
		) => keyof typeof COLORS;
		children?: Snippet;
	}

	let {
		rule = undefined,
		numberItem = undefined,
		options = [],
		value = $bindable(undefined),
		blankOk = false,
		highlightFunction = (
			val: Options | null | undefined
		): keyof typeof COLORS => {
			if (val != null) {
				return 'green';
			}
			if (val === null) {
				return 'red';
			}
			return 'gray';
		},
		children
	}: Props = $props();

	const readonly: boolean = getContext('readonly');
	const blank = $derived(value == null);
</script>

<Base {rule} {numberItem} {blank} {blankOk} bind:value {highlightFunction}>
	{#snippet input()}
		<span class="mx-2 flex flex-row items-center justify-center space-x-2 px-1">
			{#each options as option (option)}
				<button
					type="button"
					onclick={() => {
						if (readonly) return;
						value = value === option ? null : option;
					}}
					class={{ circled: value === option }}
					disabled={readonly}
				>
					{option}
				</button>
			{/each}
		</span>
	{/snippet}
	{#snippet text()}
		{@render children?.()}
	{/snippet}
</Base>

<style lang="postcss">
	@reference '#app.css';

	button:disabled {
		cursor: default;
	}
	button {
		@apply grid h-8 min-w-8 place-content-center rounded-full border-2 border-transparent p-1.5;
	}
	.circled {
		@apply border-gray-500;
	}
</style>
