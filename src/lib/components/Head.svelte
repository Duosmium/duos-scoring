<script lang="ts">
	import { page } from '$app/state';
	import { SvelteURL } from 'svelte/reactivity';

	interface PageImage {
		url: string;
		type: string;
		alt: string;
	}

	let {
		title,
		description = 'Duosmium Scoring: Next-level scoring for Science Olympiad',
		pageImage = undefined,
		canonical = undefined
	}: {
		title: string;
		description?: string;
		pageImage?: PageImage;
		canonical?: string;
	} = $props();

	let url = $derived.by(() => {
		const u = new SvelteURL('https://scoring.duosmium.org');
		u.pathname = page.url.pathname;
		return u;
	});

	let resolvedCanonical = $derived(canonical || url.toString());
	let largeImage = $derived(!!pageImage);
	let resolvedImage = $derived<PageImage>(
		pageImage ?? {
			url: '/assets/logo_dark.png',
			type: 'image/png',
			alt: 'Duosmium Logo'
		}
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={resolvedCanonical} />
	<meta name="theme-color" content="#1f1b35" />

	<!-- Allow search engines to crawl certain pages -->
	{#if page.url.pathname.startsWith('/t/') || page.url.pathname.startsWith('/dashboard')}
		<meta name="robots" content="none" />
		<meta name="googlebot" content="none" />
	{:else}
		<meta name="robots" content="index, follow" />
		<meta name="googlebot" content="index, follow" />
	{/if}

	<!-- Social cards (twitter, open graph) -->
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:locale" content="en_US" />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={resolvedCanonical} />

	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:domain" content={url.host} />
	<meta name="twitter:url" content={resolvedCanonical} />

	{#if largeImage}
		<meta name="twitter:card" content="summary_large_image" />
	{:else}
		<meta name="twitter:card" content="summary" />
	{/if}

	<meta property="og:image" content={resolvedImage.url} />
	<meta property="og:image:type" content={resolvedImage.type} />
	<meta property="og:image:alt" content={resolvedImage.alt} />

	<meta name="twitter:image" content={resolvedImage.url} />
	<meta name="twitter:image:alt" content={resolvedImage.alt} />

	<!-- Other assorted tags -->
	<meta name="twitter:dnt" content="on" />
	<meta name="pinterest" content="nopin" />
	<meta name="format-detection" content="telephone=no" />
	<meta name="skype_toolbar" content="skype_toolbar_parser_compatible" />
	<meta http-equiv="x-ua-compatible" content="ie=edge" />
</svelte:head>
