<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		icon,
		children
	}: {
		title: string;
		icon?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<section
	class="bg-base-100 border-base-300/60 rounded-box m-2 max-w-[375px] min-w-[275px] flex-1 border p-6 shadow-md"
>
	{@render icon?.()}
	<h3 class="mt-4 mb-2 text-xl font-bold">{title}</h3>
	<p class="text-base-content/80 font-light">
		{@render children?.()}
	</p>
</section>
