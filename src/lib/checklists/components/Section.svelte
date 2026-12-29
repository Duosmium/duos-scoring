<script lang="ts" module>
	export interface SectionStatus {
		addChild: (childStatus: Writable<boolean>) => void;
	}
</script>

<script lang="ts">
	import { get, type Writable } from 'svelte/store';
	import { setContext, type Snippet } from 'svelte';

	interface Props {
		title: string;
		noIcon?: boolean;
		children?: Snippet;
	}

	let { title, noIcon = false, children }: Props = $props();

	let done = $state(false);
	const childStores: Writable<boolean>[] = [];
	const computeChildState = () => {
		done = childStores.every((s) => get(s));
	};

	const sectionStatus: SectionStatus = {
		addChild: (childStatus: Writable<boolean>) => {
			childStores.push(childStatus);
			childStatus.subscribe(() => {
				computeChildState();
			});
		}
	};
	setContext('sectionParent', sectionStatus);
</script>

<details open>
	<summary class="mt-8 mb-6 flex cursor-pointer flex-row items-center">
		<h3 class="m-0 mr-3 inline">{title}</h3>
		{#if !noIcon}
			{#if done}
				<svg
					class="h-8 w-8 text-green-500 dark:text-green-400"
					xmlns="http://www.w3.org/2000/svg"
					fill="none"
					viewBox="0 0 24 24"
					stroke-width="1.5"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
					/>
				</svg>
			{:else}
				<svg
					class="h-8 w-8 text-red-600 dark:text-red-500"
					xmlns="http://www.w3.org/2000/svg"
					fill="none"
					viewBox="0 0 24 24"
					stroke-width="1.5"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
					/>
				</svg>
			{/if}
		{/if}
	</summary>

	{@render children?.()}
</details>

<style>
	summary {
		list-style: none;
	}
	summary::before {
		content: '▶';
		margin-right: 0.75rem;
		width: 0.75rem;
	}
	details[open] summary::before {
		content: '▼';
	}
</style>
