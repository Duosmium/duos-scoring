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

	let dqed = $state(false);

	let impounded = $state<CheckboxValue>();
	let elasticityLength = $state<number | null | undefined>();
	let elasticityPass = $state<CheckboxValue>();
	let drop1 = $state<number | null | undefined>();
	let drop2 = $state<number | null | undefined>();
	let bonusDrop = $state<CheckboxValue>();

	const score = $derived(
		$impounded === 'False'
			? 20000
			: ((drop1 ?? 10000) + (drop2 ?? 10000)) *
					($bonusDrop === 'True' ? 0.8 : 1)
	);
	const tier = $derived($elasticityPass === 'False' ? 2 : 1);
	const status = $derived<ScoreStatus>(
		dqed ? 'DISQUALIFICATION' : $impounded === 'Blank' ? 'NOSHOW' : 'COMPETED'
	);
	const tiebreak = $derived([
		$bonusDrop === 'True' ? 1 : 0,
		-Math.min(drop1 ?? 10000, drop2 ?? 10000),
		elasticityLength ?? 0
	]);
</script>

<Checklist
	event="Bungee Drop C"
	year={2025}
	{score}
	{tier}
	{status}
	{teamNumber}
	{teamName}
	{tiebreak}
	{...rest}
	bind:checklistData
>
	<Section title="Check In">
		<TF bind:checkbox={impounded} rule="2.a." numberItem>
			One elastic cord with a closed metal ring, calibration data (if prep.),
			and tools (if used) are impounded.
		</TF>
	</Section>

	<Section title="Construction Parameters">
		<Number bind:value={elasticityLength} rule="3.b." numberItem>
			<strong>Elasticity Test:</strong> Length of bottom meter of the cord during
			Elasticity Test (cm).
		</Number>
		<TF bind:checkbox={elasticityPass} rule="3.b." numberItem>
			<strong>Elasticity Test:</strong> The bottom meter of the cord stretches at
			least 1.25 m when a single 500 g mass is attached to the cord section and returns
			to approximately original length after mass is removed. “Self-limiting-brake”
			mechanisms such as separate, parallel, non-elastic strands are not used.
		</TF>
	</Section>

	<Section title="Drops">
		<Number bind:value={drop1} rule="3.c." numberItem min={0}>
			<strong>Drop Distance #1:</strong> Distance between lowest point of the
			bottle and surface.
			<strong>
				A drop that strikes the landing surface has a distance of 0.5 x drop
				height.
			</strong>
		</Number>
		<Number bind:value={drop2} rule="3.c." numberItem min={0}>
			<strong>Drop Distance #2:</strong> Distance between lowest point of the
			bottle and surface.
			<strong>
				A drop that strikes the landing surface has a distance of 0.5 x drop
				height.
			</strong>
		</Number>
		<TF bind:checkbox={bonusDrop} rule="3.e." numberItem>
			<strong>Bonus Drop:</strong> If either Drop Distance is within 30 cm
			(Regionals) / 20 cm (States) / 10 cm (Nationals), competitors get a bonus
			drop.
			<div>
				The competitors are within a predetermined window at the lowest point
				and is in the window determined by the ES.
			</div>
		</TF>
	</Section>

	<Disqualified {status} bind:checked={dqed} />
</Checklist>
