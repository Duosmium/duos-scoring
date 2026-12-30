<script lang="ts">
	import checklists from '#lib/checklists/index.ts';
	import Head from '#lib/components/Head.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import type { Component } from 'svelte';

	let ChecklistComponent = $state<Component<{
		teamNumber: number;
		teamName: string;
	}> | null>(null);
	let showChecklist = $state(false);
</script>

<Head title="All Digital Checklists" />

<main class="mx-auto my-8 w-full px-6 xl:max-w-7xl">
	<h1>Checklists</h1>

	{#each Object.entries(checklists) as [year, yearChecklists] (year)}
		{#if yearChecklists}
			<h2>{year}</h2>
			<ul class="ml-4 list-disc text-lg">
				{#each Object.entries(yearChecklists) as [event, eventChecklist] (event)}
					{#if eventChecklist}
						<li>
							<button
								type="button"
								class="link link-hover"
								onclick={() => {
									ChecklistComponent = eventChecklist;
									showChecklist = true;
								}}
							>
								{event}
							</button>
						</li>
					{/if}
				{/each}
			</ul>
		{/if}
	{/each}
</main>

<Modal title="Checklists" size="xl" bind:open={showChecklist}>
	{#if ChecklistComponent}
		<ChecklistComponent teamNumber={1} teamName="Duosmium High School" />
	{/if}
</Modal>
