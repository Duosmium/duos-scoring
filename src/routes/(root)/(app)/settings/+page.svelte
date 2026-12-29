<script lang="ts">
	import type { ActionData, PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import { enhance } from '$app/forms';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<Head title="Settings | Duosmium Scoring" />

<h1 class="mb-6">Account Settings</h1>

<form use:enhance method="post" class="max-w-lg space-y-4">
	<label class="flex flex-col gap-2">
		<span class="text-sm font-medium">Name</span>
		<input
			class="input w-full"
			type="text"
			name="name"
			value={form?.name ?? data.user.name}
			required
		/>
	</label>
	<label class="flex flex-col gap-2">
		<span class="text-sm font-medium">Email</span>
		<input
			class="input w-full"
			type="email"
			name="email"
			value={form?.email ?? data.user.email}
			required
		/>
	</label>
	{#if form?.success}
		<div role="alert" class="alert alert-success alert-soft">
			<span>
				Changes successfully saved!{form?.emailChanged
					? ' Check your email to confirm your new email.'
					: ''}
			</span>
		</div>
	{/if}
	{#if form?.error}
		<div role="alert" class="alert alert-error alert-soft">
			<span>{form.error}</span>
		</div>
	{/if}
	<button class="btn btn-primary" type="submit">Save</button>
</form>
