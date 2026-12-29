<script lang="ts" module>
	export enum Status {
		True = 'True',
		False = 'False',
		Blank = 'Blank',
		Fixed = 'Fixed'
	}

	export interface CheckboxValue {
		subscribe: (subscription: (value: Status) => void) => () => void;
		set: (value: Status) => void;
		update: (fn: (value: Status) => Status) => void;
		addChild: (childStatus: Writable<Status>) => () => void;
		getFixed: () => boolean;
	}
</script>

<script lang="ts">
	import { get, writable, type Writable } from 'svelte/store';

	interface Props {
		readonly?: boolean;
		enableFixed?: boolean;
		parent?: CheckboxValue;
		childValues?: Status[];
		value?: CheckboxValue;
	}

	const status: Writable<Status> = writable<Status>(Status.Blank);
	const children: Writable<Status>[] = [];

	let showFixed = $state(false);
	let childVersion = $state(0);

	const onChildUpdate = () => {
		const values = children.map(get);
		if (values.every((v) => v === Status.True)) {
			status.set(Status.True);
		} else if (values.some((v) => v === Status.False)) {
			status.set(Status.False);
		} else if (values.some((v) => v === Status.Fixed)) {
			status.set(Status.Fixed);
		} else if (values.some((v) => v === Status.Blank)) {
			status.set(Status.Blank);
		}
		childVersion += 1;
	};

	const checkboxValue: CheckboxValue = {
		subscribe: status.subscribe,
		set: status.set,
		update: status.update,
		addChild: (childStatus: Writable<Status>) => {
			children.push(childStatus);
			let initial = true;
			const unsub = childStatus.subscribe(() => {
				if (initial && get(childStatus) === Status.Blank) {
					initial = false;
					childVersion += 1;
					return;
				}
				initial = false;
				onChildUpdate();
			});
			return () => {
				unsub();
				const idx = children.indexOf(childStatus);
				if (idx !== -1) {
					children.splice(idx, 1);
					childVersion += 1;
				}
			};
		},
		getFixed: () => effectiveFixed
	};

	let {
		readonly = false,
		enableFixed = false,
		parent = undefined,
		childValues = $bindable([]),
		value = $bindable()
	}: Props = $props();

	value = checkboxValue;

	const effectiveFixed = $derived(enableFixed || showFixed);

	$effect(() => {
		if (!parent) return;
		const cleanup = parent.addChild(status);
		showFixed = parent.getFixed();
		return cleanup;
	});

	$effect(() => {
		return status.subscribe((val: Status) => {
			if (val === Status.True) {
				children.forEach((child) => {
					child.set(Status.True);
				});
			}
		});
	});

	$effect(() => {
		void childVersion;
		childValues = children.map(get);
	});
</script>

<span class="mx-2 flex flex-row items-center justify-center space-x-2 px-1">
	<button
		type="button"
		onclick={() => {
			if (readonly) return;
			status.set($status === Status.True ? Status.Blank : Status.True);
		}}
		class={{ circled: $status === Status.True }}
		disabled={readonly}
	>
		T
	</button>
	{#if effectiveFixed}
		<button
			type="button"
			onclick={() => {
				if (readonly) return;
				status.set($status === Status.Fixed ? Status.Blank : Status.Fixed);
			}}
			class={{ circled: $status === Status.Fixed }}
			disabled={readonly}
		>
			X
		</button>
	{/if}
	<button
		type="button"
		onclick={() => {
			if (readonly) return;
			status.set($status === Status.False ? Status.Blank : Status.False);
		}}
		class={{ circled: $status === Status.False }}
		disabled={readonly}
	>
		F
	</button>
</span>

<style lang="postcss">
	@reference '#app.css';

	button:disabled {
		cursor: default;
	}
	button {
		@apply grid h-8 w-8 place-content-center rounded-full p-1.5;
	}
	.circled {
		@apply border-2 border-gray-500;
	}
</style>
