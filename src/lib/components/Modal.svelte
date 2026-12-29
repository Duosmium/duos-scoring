<script lang="ts">
	import { untrack, type Snippet } from 'svelte';

	const sizes = {
		sm: 'max-w-lg',
		md: 'max-w-2xl',
		lg: 'max-w-4xl',
		xl: 'max-w-6xl',
		'2xl': 'max-w-7xl',
		full: 'max-w-screen'
	} as const;

	let {
		open = $bindable(false),
		children,
		title = undefined,
		header,
		footer,
		size = 'md',
		outsideclose = true,
		class: className = '',
		classFooter = '',
		onopen,
		onclose
	}: {
		open: boolean;
		children: Snippet;
		title?: string;
		header?: Snippet;
		footer?: Snippet;
		size?: keyof typeof sizes;
		outsideclose?: boolean;
		class?: string;
		classFooter?: string;
		onopen?: () => void;
		onclose?: () => void;
	} = $props();

	let dialog: HTMLDialogElement | undefined = $state();
	let width = $derived(sizes[size]);
	let wasOpen = false;

	$effect(() => {
		if (open) {
			if (dialog && !dialog.open) {
				dialog.showModal();
				wasOpen = true;
				untrack(() => onopen?.());
			}
		} else if (wasOpen) {
			wasOpen = false;
			untrack(() => onclose?.());
		}
	});
</script>

{#if open}
	<dialog
		bind:this={dialog}
		onclose={() => {
			if (!wasOpen) return;
			wasOpen = false;
			open = false;
			onclose?.();
		}}
		class="modal"
	>
		<div
			class={[
				'modal-box flex max-h-[90vh] w-full flex-col overflow-hidden p-0',
				width,
				className
			]}
		>
			{#if title || header}
				<div
					class="border-base-300 bg-base-100 sticky top-0 z-10 flex items-center justify-between gap-4 border-b px-6 py-4"
				>
					{#if title}
						<h3 class="m-0 text-xl font-semibold">{title}</h3>
					{/if}
					{#if header}
						{@render header()}
					{/if}
					<form method="dialog" class="ml-auto">
						<button
							class="btn btn-sm btn-circle btn-ghost"
							aria-label="Close modal"
						>
							✕
						</button>
					</form>
				</div>
			{:else}
				<form method="dialog">
					<button
						class="btn btn-sm btn-circle btn-ghost absolute top-3 right-3 z-10"
						aria-label="Close modal"
					>
						✕
					</button>
				</form>
			{/if}

			<div class="flex-1 overflow-y-auto px-6 py-4">
				{@render children()}
			</div>

			{#if footer}
				<div
					class={[
						'border-base-300 bg-base-100 sticky bottom-0 flex flex-wrap items-center gap-3 border-t px-6 py-4',
						classFooter
					]}
				>
					{@render footer()}
				</div>
			{/if}
		</div>
		{#if outsideclose}
			<form method="dialog" class="modal-backdrop">
				<button>close</button>
			</form>
		{/if}
	</dialog>
{/if}
