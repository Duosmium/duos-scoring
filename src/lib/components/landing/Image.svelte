<script lang="ts">
	let {
		alt,
		imageData,
		className = '',
		imgClass = '',
		loading = 'lazy',
		sizes = '(max-width:65ch) 100vw, 65ch',
		preload = false
	}: {
		alt: string;
		imageData: {
			metadata: { width: number; height: number; src: string };
			jpeg: string;
			webp: string;
		};
		className?: string;
		imgClass?: string;
		loading?: 'lazy' | 'eager';
		sizes?: string;
		preload?: boolean;
	} = $props();

	let width = $derived(imageData.metadata.width);
	let height = $derived(imageData.metadata.height);
	let src = $derived(imageData.metadata.src);
</script>

<svelte:head>
	{#if preload}
		<link
			rel="preload"
			as="image"
			imagesrcset={imageData.webp}
			imagesizes={sizes}
			type="image/webp"
		/>
		<link
			rel="preload"
			as="image"
			imagesrcset={imageData.jpeg}
			imagesizes={sizes}
			type="image/jpeg"
		/>
	{/if}
</svelte:head>

<picture class={className}>
	<source srcset={imageData.webp} type="image/webp" {sizes} />
	<source srcset={imageData.jpeg} type="image/jpeg" {sizes} />
	<img
		class={imgClass}
		{alt}
		{loading}
		decoding="async"
		{width}
		{height}
		{src}
	/>
</picture>
