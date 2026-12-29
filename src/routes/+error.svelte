<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Head from '$lib/components/Head.svelte';
	import DarkMode from '$lib/components/DarkMode.svelte';
</script>

<Head title="An error occurred | Duosmium Scoring System" />

<div class="bg-base-100 text-base-content min-h-screen pb-2">
	<div class="bar"></div>

	<main class="main">
		<h1 class="mb-2">An error occurred.</h1>
		<div
			role="alert"
			class="alert alert-error alert-soft mt-6 mb-6 font-medium"
		>
			<span>{page.status}: {page.error?.message}</span>
		</div>

		<p class="mb-4">
			If this error persists, please contact us at
			<a class="link" href="mailto:support@duosmium.org">
				support@duosmium.org
			</a>.
		</p>

		<p class="mb-4">
			<a class="link underline" href={resolve('/dashboard')}>
				Back to dashboard.
			</a>
		</p>
		<p class="mb-4">
			<a class="link underline" href={resolve('/logout')}>Log Out</a>
		</p>
	</main>
</div>
<footer>Duosmium Scoring System</footer>

<DarkMode />

<style>
	footer {
		display: grid;
		place-items: center;
		background-color: #1f1b35;
		color: #f5f5f4;
		padding: 64px;
		font-size: 1.1rem;
	}
</style>
