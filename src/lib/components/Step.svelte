<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getContext } from 'svelte';
	import { get, type Writable } from 'svelte/store';
	import { fade } from 'svelte/transition';

	let {
		step,
		hide = false,
		fieldCount = 1,
		title = '',
		children
	}: {
		step: number;
		hide?: boolean;
		fieldCount?: number;
		title?: string;
		children: Snippet;
	} = $props();

	let thisStep = $state(0);

	getContext<(() => void)[]>('renumber').push(renumber);
	const counter = getContext<Writable<number>>('step');
	renumber();

	function renumber() {
		thisStep = get(counter);
		if (!hide) {
			counter.update((v) => v + fieldCount);
		}
	}
</script>

{#if thisStep <= step && !hide}
	<li class="relative pb-8 pl-8" transition:fade>
		<span
			class="bg-primary/15 text-primary ring-base-100 absolute top-0.5 -left-3 flex h-6 w-6 items-center justify-center rounded-full ring-4"
		>
			<span class="bg-primary h-2.5 w-2.5 rounded-full"></span>
		</span>
		{#if title}
			<h3 class="text-base-content mb-2 text-lg font-semibold">{title}</h3>
		{/if}
		{@render children()}
	</li>
{/if}

<style lang="postcss">
	@reference '#app.css';

	li:has(:global(.note)) > span:first-child {
		@apply animate-bounce bg-red-600;
	}
</style>
