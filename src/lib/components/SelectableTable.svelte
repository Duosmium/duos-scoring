<script
	lang="ts"
	generics="K extends unknown, T extends { id: K; disabled?: boolean; initiallyChecked?: boolean }"
>
	import { untrack, type Snippet } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

	let {
		items,
		selected = $bindable([]),
		buttons,
		headers,
		row,
		onselect,
		fixed = false
	}: {
		items: T[];
		selected: T[];
		buttons?: Snippet;
		headers?: Snippet;
		row?: Snippet<[{ item: T }]>;
		onselect?: (selected: T[]) => void;
		fixed?: boolean;
	} = $props();

	let checked = new SvelteMap<K, boolean>();
	let selectAll = $state(false);
	let lastIndex = $state(-1);
	let shiftDown = $state(false);

	// Keep selection map synchronized when items change without wiping existing user picks
	$effect(() => {
		const validIds = new SvelteSet<K>();
		let removedSelected = false;
		for (const item of items) {
			validIds.add(item.id);
			if (!checked.has(item.id)) {
				checked.set(item.id, !item.disabled && !!item.initiallyChecked);
			}
		}
		for (const key of Array.from(checked.keys())) {
			if (!validIds.has(key)) {
				if (checked.get(key)) removedSelected = true;
				checked.delete(key);
			}
		}
		if (removedSelected) {
			untrack(() => notifySelect());
		}
	});

	let currentSelected = $derived(
		items.filter((item) => checked.get(item.id) && !item.disabled)
	);

	$effect(() => {
		selected = currentSelected;
	});

	function notifySelect() {
		onselect?.(items.filter((item) => checked.get(item.id) && !item.disabled));
	}

	function toggleCheck(id: K) {
		selectAll = false;
		const currentIndex = items.findIndex((item) => item.id === id);
		if (currentIndex === -1) return;
		if (items[currentIndex].disabled === true) return;

		if (!shiftDown || lastIndex === -1) {
			checked.set(id, !checked.get(id));
			lastIndex = currentIndex;
		} else {
			const targetState = !checked.get(id);
			const minIndex = Math.min(currentIndex, lastIndex);
			const maxIndex = Math.max(currentIndex, lastIndex);
			for (let i = minIndex; i <= maxIndex; i++) {
				const item = items[i];
				if (item.disabled !== true) {
					checked.set(item.id, targetState);
				}
			}
			lastIndex = currentIndex;
		}
		notifySelect();
	}

	function toggleAll() {
		selectAll = !selectAll;
		for (const item of items) {
			checked.set(item.id, item.disabled === true ? false : selectAll);
		}
		notifySelect();
	}

	function clearSelection() {
		for (const item of items) {
			checked.set(item.id, false);
		}
		selectAll = false;
		lastIndex = -1;
		notifySelect();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Shift') shiftDown = true;
	}

	function handleKeyup(event: KeyboardEvent) {
		if (event.key === 'Shift') shiftDown = false;
	}
</script>

<svelte:window onkeydown={handleKeydown} onkeyup={handleKeyup} />

{#if selected.length > 0}
	<div
		class="bg-base-300 border-base-content/10 fixed bottom-12 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-3 rounded-lg border p-4 shadow-lg"
	>
		<span class="font-medium tabular-nums">{selected.length} selected</span>
		<button
			type="button"
			class="link link-primary link-hover cursor-pointer px-2 text-sm font-medium"
			onclick={clearSelection}
		>
			Clear
		</button>
		{@render buttons?.()}
	</div>
{/if}

<div class="relative overflow-x-auto rounded-lg">
	<table
		class={[
			'selectable-table table w-full',
			fixed && items.length > 0 && 'table-fixed'
		]}
	>
		<thead class="bg-base-300/60 text-base-content/80 text-xs uppercase">
			<tr>
				<th class="w-12 pr-2 pl-4">
					<input
						type="checkbox"
						class="checkbox checkbox-primary checkbox-sm"
						checked={selectAll}
						onchange={toggleAll}
						aria-label="Select all rows"
					/>
				</th>
				{@render headers?.()}
			</tr>
		</thead>
		<tbody class="divide-base-300 divide-y">
			{#if items.length === 0}
				<tr>
					<td colspan="999" class="text-base-content/70 py-8 text-center">
						This table is empty!
					</td>
				</tr>
			{:else}
				{#each items as item (item.id)}
					<tr class="hover:bg-base-300/45">
						<td class="pr-2 pl-4">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								disabled={item.disabled === true}
								checked={checked.get(item.id) ?? false}
								onmousedown={(e) => {
									if (shiftDown) e.preventDefault();
								}}
								onchange={() => toggleCheck(item.id)}
								aria-label="Select row"
							/>
						</td>
						{@render row?.({ item })}
					</tr>
				{/each}
			{/if}
		</tbody>
	</table>
</div>

<style lang="postcss">
	@reference '#app.css';

	@layer utilities {
		:where(table.selectable-table :global(th)) {
			@apply px-2 py-4;
		}
		:where(table.selectable-table :global(td)) {
			@apply px-2 py-4;
		}
	}
</style>
