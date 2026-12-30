<script lang="ts">
	import type { ScoreStatus } from '#drizzle/types.ts';
	import type { CheckboxValue } from '../components/Checkbox.svelte';
	import Checklist from '../components/Checklist.svelte';
	import Disqualified from '../components/Disqualified.svelte';
	import Number from '../components/questions/Number.svelte';
	import TF from '../components/questions/TF.svelte';
	import Section from '../components/Section.svelte';

	interface Props {
		teamNumber: number;
		teamName: string;
		checklistData?: DbJson.ChecklistData;
		[prop: string]: unknown;
	}

	let {
		teamNumber,
		teamName,
		checklistData = $bindable(),
		...rest
	}: Props = $props();

	let logCover = $state<CheckboxValue>();
	let logComponents = $state<CheckboxValue>();
	let logTable = $state<CheckboxValue>();
	let logGraph = $state<CheckboxValue>();
	let meetsParams = $state<CheckboxValue>();
	let cm20 = $state<CheckboxValue>();
	let cm40 = $state<CheckboxValue>();
	let cm60 = $state<CheckboxValue>();
	let cm80 = $state<CheckboxValue>();
	let cm100 = $state<CheckboxValue>();
	let writtenScore = $state<number | null | undefined>();
	let labScore = $state<number | null | undefined>();

	let dqed = $state(false);

	// TODO: implement shared high score, tiebreaking
	const highestWritten = 100;
	const highestLab = 100;

	const dl = $derived(
		[$logCover, $logComponents, $logTable, $logGraph].reduce(
			(a, v) => (v === 'True' ? a + 2 : a),
			0
		)
	);
	const pt = $derived(
		$meetsParams === 'True'
			? [$cm20, $cm40, $cm60, $cm80, $cm100].reduce(
					(a, v) => (v === 'True' ? a + 2 : a),
					0
				)
			: 0
	);
	const wt = $derived(((writtenScore ?? 0) / highestWritten) * 50);
	const la = $derived(((labScore ?? 0) / highestLab) * 32);

	const score = $derived(dl + pt + wt + la);
	const tier = 1;
	const status = $derived<ScoreStatus>(
		dqed ? 'DISQUALIFICATION' : score <= 0 ? 'NOSHOW' : 'COMPETED'
	);
</script>

<Checklist
	event="Material Science C"
	year={2025}
	{score}
	{tier}
	{status}
	{teamNumber}
	{teamName}
	{...rest}
	tiebreak={[]}
	bind:checklistData
>
	<Section title="Design Log (DL)">
		<TF bind:checkbox={logCover} rule="4.b.i." numberItem>
			Design log has a front cover with school name, team number, and
			competitors' names.
		</TF>
		<TF bind:checkbox={logComponents} rule="4.b.ii." numberItem>
			Design log has a list of components (including quantities or ratios of
			each) used in the construction of puck.
		</TF>
		<TF bind:checkbox={logTable} rule="4.b.iii." numberItem>
			Design log has a data table with ≥10 trials of different amts. of
			materials used for different pucks and how they performed.
		</TF>
		<TF bind:checkbox={logGraph} rule="4.b.iv." numberItem>
			Design log has a graph of the data from 4.b.iii.
		</TF>
	</Section>

	<Section title="Puck Testing (PT)">
		<TF linkChildren bind:checkbox={meetsParams} rule="3.">
			<strong>Does the puck meet all below criteria?</strong>
			If any of the above rules are broken,
			<strong>do not score the rest of this section.</strong>

			{#snippet items()}
				<TF rule="3.a.">The puck is 4.0 ± 0.2 cm in diameter.</TF>
				<TF rule="3.a.">
					The puck is some combination of Portland cement Type I or II, sand,
					gravel and water.
				</TF>
				<TF rule="3.a.">The puck is at least 10% cement.</TF>
				<TF rule="3.a.">The puck is totally dry.</TF>
				<TF rule="3.a.">
					Pucks can be up to 1.5 cm thick for Invitationals and Regionals, 1.0
					cm thick for State, and 0.5 thick for Nationals.
				</TF>
				<TF rule="3.a.">
					The puck is not found to be moist after breaking open.
				</TF>
			{/snippet}
		</TF>
		<TF rule="5.1." numberItem noInput>
			Circle all distances that the puck survives the drop from in increasing
			order. Stop testing when the puck breaks.
			{#snippet items()}
				<TF bind:checkbox={cm20}>20 cm</TF>
				<TF bind:checkbox={cm40}>40 cm</TF>
				<TF bind:checkbox={cm60}>60 cm</TF>
				<TF bind:checkbox={cm80}>80 cm</TF>
				<TF bind:checkbox={cm100}>100 cm</TF>
			{/snippet}
		</TF>
	</Section>

	<Section title="Written Test (WT)">
		<Number bind:value={writtenScore} rule="5.2." numberItem>
			Raw Written Test Score
		</Number>
	</Section>
	<Section title="Lab Activities (LA)">
		<Number bind:value={labScore} rule="5.3." numberItem>
			Raw Lab Activity Score
		</Number>
	</Section>

	<Disqualified {status} bind:checked={dqed} />
</Checklist>
