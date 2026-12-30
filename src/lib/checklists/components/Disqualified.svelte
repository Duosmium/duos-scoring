<script lang="ts">
	import type { ScoreStatus } from '#drizzle/types.ts';
	import TF from './questions/TF.svelte';
	import { Status, type CheckboxValue } from './Checkbox.svelte';

	interface Props {
		status: ScoreStatus;
		checked?: boolean;
	}

	let { status, checked = $bindable(false) }: Props = $props();

	let checkbox = $state<CheckboxValue>();

	$effect(() => {
		if (!checkbox) {
			checked = status === 'DISQUALIFICATION';
			return;
		}
		return checkbox.subscribe((val) => {
			checked = val === Status.True;
		});
	});

	const highlightFunction = (val: Status | undefined) => {
		if (val === 'True') {
			return 'red';
		}
		if (val === 'False') {
			return 'green';
		}
		return 'gray';
	};
</script>

<div class="my-8">
	<TF numberItem {highlightFunction} bind:checkbox>
		The team is disqualified. (Notify the team and their coach as soon as
		possible.)
	</TF>
</div>
