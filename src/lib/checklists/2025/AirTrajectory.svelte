<script lang="ts">
	import type { ScoreStatus } from '#drizzle/types.ts';
	import { Status, type CheckboxValue } from '../components/Checkbox.svelte';
	import Checklist from '../components/Checklist.svelte';
	import Disqualified from '../components/Disqualified.svelte';
	import TF from '../components/questions/TF.svelte';
	import Number from '../components/questions/Number.svelte';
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

	let hasDevice = $state<CheckboxValue>();
	let meetsParams = $state<CheckboxValue>();
	let impounded = $state<CheckboxValue>();

	let meetsNear1Rules = $state<CheckboxValue>();
	let near1Dist = $state<number | null | undefined>();
	let meetsNear2Rules = $state<CheckboxValue>();
	let near2Dist = $state<number | null | undefined>();
	let nearBucket = $state<CheckboxValue>();
	let nearBucketHit = $state<CheckboxValue>();
	let nearBucketInside = $state<CheckboxValue>();

	let meetsFar1Rules = $state<CheckboxValue>();
	let far1Dist = $state<number | null | undefined>();
	let meetsFar2Rules = $state<CheckboxValue>();
	let far2Dist = $state<number | null | undefined>();
	let farBucket = $state<CheckboxValue>();
	let farBucketHit = $state<CheckboxValue>();
	let farBucketInside = $state<CheckboxValue>();

	let dqed = $state(false);

	const bucketColor = (val: Status | undefined) => {
		if (val === 'True') {
			return 'green';
		}
		return 'gray';
	};

	const nts1 = $derived(
		(2000 - (near1Dist ?? 2000)) * ($meetsNear1Rules === 'False' ? 0.9 : 1)
	);
	const nts2 = $derived(
		$nearBucket === 'True'
			? 0
			: (2000 - (near2Dist ?? 2000)) * ($meetsNear2Rules === 'False' ? 0.9 : 1)
	);
	const bestNTS = $derived(Math.max(0, nts1, nts2));

	const fts1 = $derived(
		(4000 - (far1Dist ?? 4000)) * ($meetsFar1Rules === 'False' ? 0.9 : 1)
	);
	const fts2 = $derived(
		$farBucket === 'True'
			? 0
			: (4000 - (far2Dist ?? 4000)) * ($meetsFar2Rules === 'False' ? 0.9 : 1)
	);
	const bestFTS = $derived(Math.max(0, fts1, fts2));

	const bucketScore = $derived(
		[
			$nearBucket === 'True' && $nearBucketHit === 'True' ? 200 : 0,
			$nearBucket === 'True' && $nearBucketInside === 'True' ? 300 : 0,
			$farBucket === 'True' && $farBucketHit === 'True' ? 200 : 0,
			$farBucket === 'True' && $farBucketInside === 'True' ? 300 : 0
		].reduce((a, b) => a + b, 0)
	);

	const score = $derived(
		$hasDevice === 'False' ? 0 : bestNTS + bestFTS + bucketScore
	);
	const tier = $derived(
		$impounded === 'False' ? 3 : $meetsParams === 'False' ? 2 : 1
	);
	const status = $derived<ScoreStatus>(
		dqed
			? 'DISQUALIFICATION'
			: $hasDevice === 'Blank'
				? 'NOSHOW'
				: $hasDevice === 'False' || score <= 0
					? 'PARTICIPATION'
					: 'COMPETED'
	);
	const tiebreak = $derived([
		bestNTS + bestFTS,
		Math.max(bestNTS, bestFTS),
		Math.max(0, Math.min(fts1, fts2)),
		Math.max(0, Math.min(nts1, nts2))
	]);

	const rules = {
		'5.b.':
			'Team places their device at a location they select in the launch area.',
		'5.c.':
			'No part of the launch device extends outside of the launch area' +
			' before or after a shot. Any part of the launching device extending beyond' +
			' the launch area during the launching action returns to and remains in the' +
			' launch area immediately after the launch without assistance of the' +
			' competitors.',
		'5.d.':
			'When triggering the device, competitors do not touch the device or' +
			' triggering mechanism, except for the #2 pencil.',
		nDist:
			'Straight line distance, in mm, from the center of the initial impact of the' +
			' projectile to the center of the target. If projectile does not impact the' +
			' elevated surface, put 2000.',
		fDist:
			'Straight line distance, in mm, from the center of the initial impact of the' +
			' projectile to the center of the target.',
		bucket:
			'For Launch 2 only: If Launch 1 at a target lands within 500mm, a bucket shot may be ' +
			' requested in place of the second shot. If this is a bucket shot, circle T and fill out ' +
			' the items below and leave 7.b. blank. Otherwise, leave the items below blank and fill ' +
			' out 7.b.',
		'7.d.1': 'The projectile hits the bucket at first impact.',
		'7.d.2':
			'The projectile contacts with the inside bottom surface of the bucket.'
	};
</script>

<Checklist
	event="Air Trajectory B/C"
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
		<TF bind:checkbox={hasDevice} rule="7.g." numberItem>
			Team operates safely.
		</TF>
	</Section>

	<Section title="Construction Parameters">
		<TF linkChildren bind:checkbox={meetsParams} rule="3." numberItem>
			<strong>
				DEVICE MEETS ALL CONSTRUCTION PARAMETERS AT THE TIME OF FIRST LAUNCH.
			</strong>

			{#snippet items()}
				<TF rule="3.a.">
					When ready-to-launch, the launch device, projectiles, stabilizing
					weights, and all other device components fit in a 75.0 cm (B) or 85.0
					cm (C) per side cube. The #2 pencil, supplied by the ES, may extend
					beyond these dimensions.
				</TF>
				<TF rule="3.b.">
					Launch force is entirely supplied by gravitational potential energy
					from a falling mass ≤ 5.0 kg (B) or 3.5 kg (C).
				</TF>
				<TF rule="3.d.">
					The gravitational potential energy is converted to air pressure or air
					movement, which is then used to launch the projectile.
				</TF>
				<TF rule="3.e.">
					All device air chambers start each launch at ambient air pressure and
					automatically return to ambient air pressure.
				</TF>
				<TF rule="3.f.">
					The device is triggered with an unsharpened #2 pencil to actuate a
					release mech. for the falling mass and does not contribute significant
					energy to launch.
				</TF>
				<TF rule="3.g.">
					Teams prepare a spherical projectile for launch greater than 1 in. and
					less than 3 in. in diameter, which does not damage the floor.
				</TF>
				<TF rule="3.h.">
					The launch device is designed and operated in such a way to not damage
					or alter the floor.
				</TF>
				<TF rule="3.i.">
					Electrical components are not part of the device or triggering device,
					with the exception of electronic sighting devices removed before
					launch.
				</TF>
			{/snippet}
		</TF>

		<TF bind:checkbox={impounded} rule="2.b." numberItem>
			<strong>
				Team impounds one launch device with the mass(es) detached, projectiles,
				calibration (if prep.)
			</strong>
		</TF>
	</Section>

	<Section title="Near Target: Launch 1">
		<TF linkChildren bind:checkbox={meetsNear1Rules} rule="5." numberItem>
			<strong>DEVICE MEETS ALL COMPETITION RULES FOR THIS LAUNCH</strong>

			{#snippet items()}
				<TF rule="5.b.">{rules['5.b.']}</TF>
				<TF rule="5.c.">{rules['5.c.']}</TF>
				<TF rule="5.d.">{rules['5.d.']}</TF>
			{/snippet}
		</TF>
		<Number bind:value={near1Dist} rule="7.b." numberItem min={0}>
			{rules.nDist}
		</Number>
	</Section>
	<Section title="Near Target: Launch 2">
		<TF linkChildren bind:checkbox={meetsNear2Rules} rule="5." numberItem>
			<strong>DEVICE MEETS ALL COMPETITION RULES FOR THIS LAUNCH</strong>

			{#snippet items()}
				<TF rule="5.b.">{rules['5.b.']}</TF>
				<TF rule="5.c.">{rules['5.c.']}</TF>
				<TF rule="5.d.">{rules['5.d.']}</TF>
			{/snippet}
		</TF>
		<Number
			bind:value={near2Dist}
			rule="7.b."
			numberItem
			min={0}
			blankOk={$nearBucket === 'True'}
		>
			{rules.nDist}
		</Number>
		<TF
			bind:checkbox={nearBucket}
			highlightFunction={bucketColor}
			rule="5.g."
			numberItem
		>
			{rules.bucket}

			{#snippet summary()}Bucket shot parameters:{/snippet}
			{#snippet items()}
				<TF
					bind:checkbox={nearBucketHit}
					rule="7.d."
					numberItem
					blankOk={$nearBucket === 'False'}
				>
					{rules['7.d.1']}
				</TF>
				<TF
					bind:checkbox={nearBucketInside}
					rule="7.d."
					numberItem
					blankOk={$nearBucket === 'False'}
				>
					{rules['7.d.2']}
				</TF>
			{/snippet}
		</TF>
	</Section>
	<Section title="Far Target: Launch 1">
		<TF linkChildren bind:checkbox={meetsFar1Rules} rule="5." numberItem>
			<strong>DEVICE MEETS ALL COMPETITION RULES FOR THIS LAUNCH</strong>

			{#snippet items()}
				<TF rule="5.b.">{rules['5.b.']}</TF>
				<TF rule="5.c.">{rules['5.c.']}</TF>
				<TF rule="5.d.">{rules['5.d.']}</TF>
			{/snippet}
		</TF>
		<Number bind:value={far1Dist} rule="7.b." numberItem min={0}>
			{rules.fDist}
		</Number>
	</Section>
	<Section title="Far Target: Launch 2">
		<TF linkChildren bind:checkbox={meetsFar2Rules} rule="5." numberItem>
			<strong>DEVICE MEETS ALL COMPETITION RULES FOR THIS LAUNCH</strong>

			{#snippet items()}
				<TF rule="5.b.">{rules['5.b.']}</TF>
				<TF rule="5.c.">{rules['5.c.']}</TF>
				<TF rule="5.d.">{rules['5.d.']}</TF>
			{/snippet}
		</TF>
		<Number
			bind:value={far2Dist}
			rule="7.b."
			numberItem
			min={0}
			blankOk={$farBucket === 'True'}
		>
			{rules.fDist}
		</Number>
		<TF
			bind:checkbox={farBucket}
			highlightFunction={bucketColor}
			rule="5.g."
			numberItem
		>
			{rules.bucket}

			{#snippet summary()}Bucket shot parameters:{/snippet}
			{#snippet items()}
				<TF
					bind:checkbox={farBucketHit}
					rule="7.d."
					numberItem
					blankOk={$farBucket === 'False'}
				>
					{rules['7.d.1']}
				</TF>
				<TF
					bind:checkbox={farBucketInside}
					rule="7.d."
					numberItem
					blankOk={$farBucket === 'False'}
				>
					{rules['7.d.2']}
				</TF>
			{/snippet}
		</TF>
	</Section>

	<Disqualified {status} bind:checked={dqed} />
</Checklist>
