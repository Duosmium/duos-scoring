<script lang="ts">
	import checklists from '#lib/checklists/index.ts';
	import Head from '#lib/components/Head.svelte';

	let { data } = $props();

	let ChecklistComponent = $derived(
		checklists[data.score.event.tournament.year]?.[data.score.event.name]
	);
</script>

<Head
	title="{data.score.event.tournament.division}{data.score.team.number} - {data
		.score.event.name} Team Checklist"
/>

<main class="mx-auto w-full px-6 py-24 xl:max-w-7xl">
	{#if ChecklistComponent}
		<ChecklistComponent
			teamNumber={data.score.team.number}
			teamName={data.score.team.school +
				(data.score.team.suffix ? ' ' + data.score.team.suffix : '')}
			checklistData={data.score.checklist ?? undefined}
			readonly
		/>
	{/if}
</main>
