<script lang="ts" module>
	import { nanoid } from 'nanoid';

	export type ToastType = 'success' | 'error' | 'warning' | 'info';

	let messages = $state<{ id: string; text: string; type: ToastType }[]>([]);

	export function addToastMessage(
		message: string,
		type: ToastType = 'success'
	) {
		const id = nanoid(6);
		messages.push({ id, text: message, type });
		setTimeout(() => {
			messages = messages.filter((m) => m.id !== id);
		}, 5000);
	}

	export function clearToasts() {
		messages = [];
	}

	function dismissToast(id: string) {
		messages = messages.filter((m) => m.id !== id);
	}
</script>

<script lang="ts">
	import { slide } from 'svelte/transition';
</script>

<div class="toast toast-end toast-bottom z-50">
	{#each messages as message (message.id)}
		<div
			role="alert"
			class={[
				'alert max-w-md shadow-md',
				message.type === 'info' && 'alert-info',
				message.type === 'success' && 'alert-success',
				message.type === 'warning' && 'alert-warning',
				message.type === 'error' && 'alert-error'
			]}
			transition:slide
		>
			{#if message.type === 'success'}
				<svg
					aria-hidden="true"
					class="h-5 w-5 shrink-0"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					viewBox="0 0 24 24"
					xmlns="http://www.w3.org/2000/svg"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="m4.5 12.75 6 6 9-13.5"
					/>
				</svg>
				<span class="sr-only">Success</span>
			{:else if message.type === 'error'}
				<svg
					aria-hidden="true"
					class="h-5 w-5 shrink-0"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					viewBox="0 0 24 24"
					xmlns="http://www.w3.org/2000/svg"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="M6 18 18 6M6 6l12 12"
					/>
				</svg>
				<span class="sr-only">Error</span>
			{:else if message.type === 'warning'}
				<svg
					aria-hidden="true"
					class="h-5 w-5 shrink-0"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					viewBox="0 0 24 24"
					xmlns="http://www.w3.org/2000/svg"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
					/>
				</svg>
				<span class="sr-only">Warning</span>
			{:else}
				<span class="loading loading-spinner loading-sm shrink-0"></span>
				<span class="sr-only">Loading</span>
			{/if}
			<span>{message.text}</span>
			<button
				type="button"
				class="btn btn-xs btn-square -my-1 -mr-1 ml-auto border-0 bg-transparent text-current shadow-none hover:bg-current/15"
				aria-label="Close"
				onclick={() => dismissToast(message.id)}
			>
				✕
			</button>
		</div>
	{/each}
</div>
