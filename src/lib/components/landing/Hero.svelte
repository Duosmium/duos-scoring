<script lang="ts">
	import type { Snippet } from 'svelte';
	import Image from './Image.svelte';
	import metadata from './hero.png?as=metadata&image';
	import jpeg from './hero.png?w=440;880;550;768;1075&format=jpeg&as=srcset&image';
	import webp from './hero.png?w=440;880;550;768;1075&format=webp&as=srcset&image';

	let {
		title,
		description,
		cta
	}: {
		title: string;
		description?: Snippet;
		cta?: Snippet;
	} = $props();
</script>

<section class="mx-auto mb-8 w-full max-w-7xl px-8 py-8">
	<div class="flex flex-col items-center md:flex-row">
		<div class="flex-1 md:mr-4 md:min-w-[400px] md:pl-6 lg:pl-14">
			<h1
				class="mb-10 max-w-lg text-center leading-tight font-bold md:text-left"
			>
				{title}
			</h1>
			<div
				class="text-base-content/80 mx-auto mb-6 max-w-md text-center md:mx-0 md:text-left"
			>
				<p class="text-lg leading-relaxed font-normal">
					{@render description?.()}
				</p>
			</div>
			<span class="flex flex-wrap items-start justify-center md:justify-start">
				{@render cta?.()}
			</span>
		</div>
		<Image
			preload={true}
			alt="a screenshot of Duosmium's interface"
			imageData={{ metadata, jpeg, webp }}
			className="block md:w-1/2 md:min-w-[440px] mt-6 -mr-20 md:m-0 min-w-[373px]"
			loading="eager"
			sizes="(max-width:437px) 437px,(max-width: 767px) 100vw,(max-width: 943px) 440px,(max-width:1280px) 50vw, 608px"
		/>
	</div>
</section>

<style>
	@media (min-width: 768px) {
		h1 {
			font-size: clamp(3.5rem, 7.7vw - 1.5rem, 4.5rem);
		}
	}
	@media (max-width: 767px) {
		h1 {
			font-size: clamp(2.25rem, 4.5vw + 1.4rem, 3.5rem);
		}
	}
</style>
