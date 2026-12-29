<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		wrapperClass = '',
		contentClass = '',
		innerClass = '',
		id = undefined,
		title,
		content
	}: {
		wrapperClass?: string;
		contentClass?: string;
		innerClass?: string;
		id?: string;
		title?: Snippet;
		content?: Snippet;
	} = $props();
</script>

<section class={[wrapperClass, 'px-8']} {id}>
	<div class={['mx-auto w-full max-w-7xl pt-14 pb-8', innerClass]}>
		<h2 class="mb-8 text-center text-4xl leading-snug font-bold">
			{@render title?.()}
		</h2>
		<div class={[contentClass, 'text-base-content/85 leading-relaxed']}>
			{@render content?.()}
		</div>
	</div>
</section>
