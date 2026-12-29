<script lang="ts">
	import { BarChart } from 'chartist';
	// @ts-expect-error chartist-plugin-axistitle lacks type declarations
	import ChartistAxisTitle from 'chartist-plugin-axistitle';
	import type { PageData } from './$types';
	import './histo.scss';

	let { data }: { data: PageData } = $props();

	let histogramData = $derived(
		data.histograms
			? {
					start: data.histograms.start,
					width: data.histograms.width,
					count: data.histograms.counts
				}
			: null
	);

	let labels = $derived(
		histogramData
			? histogramData.count.map((_, i) =>
					(histogramData.start + histogramData.width * i).toFixed(
						histogramData.width.toString().split('.')[1]?.length || 0
					)
				)
			: null
	);

	let chart = $state<HTMLDivElement | undefined>();

	$effect(() => {
		if (!chart || !histogramData || !labels) return;
		const countLen = histogramData.count.length;
		const instance = new BarChart(
			chart,
			{
				labels,
				series: [histogramData.count]
			},
			{
				plugins: [
					ChartistAxisTitle({
						axisX: {
							axisTitle: 'Score',
							offset: { x: 0, y: 46 }
						},
						axisY: {
							axisTitle: 'Frequency',
							flipTitle: true,
							offset: { x: 0, y: -8 }
						}
					})
				]
			}
		).on('draw', (drawData) => {
			if (drawData.type === 'bar') {
				drawData.element.attr({
					style: `stroke-width: ${100 / countLen}%`
				});
			}
		});
		return () => instance.detach();
	});
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link
		rel="preconnect"
		href="https://fonts.gstatic.com"
		crossorigin="anonymous"
	/>
	<link
		href="https://fonts.googleapis.com/css2?family=Roboto&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

{#if data.histograms}
	<h1>{data.name}</h1>
	<div bind:this={chart} class="ct-chart ct-octave"></div>
	{#if data.histograms.info}
		<dl>
			{#each Object.entries(data.histograms.info) as [key, value] (key)}
				<div>
					<dt>{key}:</dt>
					<dd>{value}</dd>
				</div>
			{/each}
		</dl>
	{/if}
{:else if data.error}
	<div class="error">{data.error}</div>
{/if}
