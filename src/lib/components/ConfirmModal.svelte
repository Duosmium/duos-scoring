<script lang="ts">
	import type { Snippet } from 'svelte';
	import Modal from './Modal.svelte';

	type ButtonColor =
		| 'error'
		| 'warning'
		| 'success'
		| 'info'
		| 'primary'
		| 'secondary'
		| 'neutral';

	const colorClassMap: Record<ButtonColor, string> = {
		error: 'btn-error',
		warning: 'btn-warning',
		success: 'btn-success',
		info: 'btn-info',
		primary: 'btn-primary',
		secondary: 'btn-secondary',
		neutral: 'btn-neutral'
	};

	let {
		title,
		actionMessage,
		open = $bindable(false),
		disabled = false,
		onConfirm,
		confirmText = 'confirm',
		color = 'error',
		buttonText = 'Confirm',
		children
	}: {
		title: string;
		actionMessage: string;
		open: boolean;
		disabled?: boolean;
		onConfirm: () => void;
		confirmText?: string;
		color?: ButtonColor;
		buttonText?: string;
		children: Snippet;
	} = $props();

	let confirmInput = $state('');
	let matches = $derived(
		confirmInput.toLowerCase() === confirmText.toLowerCase()
	);
</script>

<Modal
	{title}
	bind:open
	size="sm"
	onopen={() => {
		confirmInput = '';
	}}
	onclose={() => {
		confirmInput = '';
	}}
>
	<p class="text-base-content/75 text-base leading-relaxed">
		{@render children()}
	</p>
	<label class="form-control mt-2 flex flex-col gap-2">
		<span class="text-sm font-medium">
			Type "{confirmText}" to {actionMessage}.
		</span>
		<input
			class="input w-full"
			type="text"
			required
			placeholder={confirmText}
			bind:value={confirmInput}
		/>
	</label>
	{#snippet footer()}
		<button
			type="button"
			class={['btn', colorClassMap[color]]}
			disabled={!matches || disabled}
			onclick={() => {
				if (matches && !disabled) {
					onConfirm();
					confirmInput = '';
					open = false;
				}
			}}
		>
			{buttonText}
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				open = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>
