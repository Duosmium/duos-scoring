<script lang="ts">
	import type pdfJs from 'pdfjs-dist/types/src/pdf.d.ts';
	import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
	import { onDestroy, onMount } from 'svelte';

	let pdfjsLib: typeof pdfJs;
	let container: HTMLDivElement | undefined = $state();
	let pdfObjs: pdfJs.PDFDocumentProxy[] = [];
	let pages: number[] = [];
	let currentPage = $state(1);
	let fullscreen = $state(false);
	let rendering = false;
	const activeRenderTasks = new WeakMap<HTMLCanvasElement, pdfJs.RenderTask>();

	onMount(async () => {
		pdfjsLib = await import('pdfjs-dist');
		pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
	});

	onDestroy(() => {
		if (!container) return;
		for (const canvas of container.querySelectorAll('canvas')) {
			activeRenderTasks.get(canvas)?.cancel();
		}
	});

	export async function appendPdf(src: string) {
		const loadingPdf = pdfjsLib.getDocument({ url: src });
		const pdf = await loadingPdf.promise;

		pdfObjs.push(pdf);
		pages.push((pages.at(-1) || 0) + pdf.numPages);

		if (pdfObjs.length === 1 && container) {
			container.querySelector('p')?.remove();
			await renderPage();
		}
	}

	function getPdfIndex(pageNum: number) {
		const index = pages.findIndex((p) => p >= pageNum);
		const offset = pageNum - (index === 0 ? 0 : pages[index - 1]);
		return { index, offset };
	}

	async function renderPage() {
		if (rendering || pdfObjs.length === 0 || !container) return;
		rendering = true;

		try {
			const maxPage = pages.at(-1) ?? 1;
			currentPage = Math.max(1, Math.min(currentPage, maxPage));
			const { index, offset } = getPdfIndex(currentPage);

			const page = await pdfObjs[index].getPage(offset);
			const docSize = page.getViewport({ scale: 1 });
			const xScale = window.screen.width / docSize.width;
			const yScale = window.screen.height / docSize.height;
			const scale = Math.min(xScale, yScale);
			const dpr = window.devicePixelRatio || 1;

			const viewport = page.getViewport({ scale: scale * dpr });
			const canvas = document.createElement('canvas');
			const context = canvas.getContext('2d') as CanvasRenderingContext2D;
			canvas.height = viewport.height;
			canvas.width = viewport.width;
			canvas.style.width = `${viewport.width / dpr}px`;
			canvas.style.height = `${viewport.height / dpr}px`;

			canvas.hidden = true;
			container.append(canvas);

			const task = page.render({ canvas, canvasContext: context, viewport });
			activeRenderTasks.set(canvas, task);
			try {
				await task.promise;
			} catch (err) {
				if (
					err instanceof Error &&
					err.name === 'RenderingCancelledException'
				) {
					canvas.remove();
					return;
				}
				throw err;
			}

			for (const child of Array.from(container.children)) {
				if (child !== canvas) {
					if (child instanceof HTMLCanvasElement) {
						activeRenderTasks.get(child)?.cancel();
					}
					container.removeChild(child);
				}
			}
			canvas.hidden = false;
		} finally {
			rendering = false;
		}
	}

	export function enterFullScreen() {
		if (!document.fullscreenElement && container) {
			container.requestFullscreen();
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!fullscreen) return;
		if (e.key === 'ArrowLeft') {
			currentPage--;
			renderPage();
		} else if (e.key === 'ArrowRight' || e.key === ' ') {
			currentPage++;
			renderPage();
		}
	}
</script>

<svelte:window
	onkeydown={handleKeydown}
	onclick={() => {
		if (!fullscreen) return;
		currentPage++;
		renderPage();
	}}
/>

<div
	class={['pdf-container', !fullscreen && 'hidden']}
	bind:this={container}
	onfullscreenchange={() => {
		fullscreen = document.fullscreenElement !== null;
	}}
>
	<p>Loading... Please wait...</p>
</div>

<style>
	div.pdf-container {
		position: relative;
		display: grid;
		place-items: center;
	}
	div.pdf-container.hidden {
		display: none;
	}
	div.pdf-container :global(canvas) {
		max-width: 100vw;
		max-height: 100vh;
	}
	div.pdf-container p {
		font-size: 2rem;
		text-align: center;
		height: 50vh;
		width: 100%;
	}
</style>
