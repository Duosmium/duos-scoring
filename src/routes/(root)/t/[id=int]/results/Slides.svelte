<script lang="ts">
	import Modal from '#lib/components/Modal.svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import {
		generatePdf,
		getColor,
		getImage,
		shuffleArray
	} from '#lib/slides/gen.ts';
	import printable from '#lib/slides/printable.ts';
	import type { Slides, Tournament } from '#drizzle/types.ts';
	import FullscreenPdf from '#lib/components/FullscreenPdf.svelte';
	import type { RealtimeChannel } from '@supabase/supabase-js';
	import { addToastMessage } from '#lib/components/Toasts.svelte';
	import { sendData } from '../helpers';

	let {
		tournament,
		generateFilename,
		generateSciolyFF
	}: {
		tournament: Tournament;
		generateFilename: (tournament: Tournament) => string;
		generateSciolyFF: (events?: bigint[]) => string;
	} = $props();

	let tournamentLogo = $state('');
	let tournamentLogoDimensions = $state<[number, number]>([0, 0]);
	let logoTextHeight = $state(1);
	let logoAwardsHeight = $state(1);
	let sidebarLineHeight = $state(0.5);
	let dividerOffset = $state(10);
	let titleFontSize = $state(48);
	let headerFontSize = $state(32);
	let sidebarFontSize = $state(16);
	let teamFontSize = $state(36);
	let teamLineHeight = $state(1.25);
	let themeBgColor = $state('#1f1b35');
	let themeTextColor = $state('#f5f5f5');
	let bgColor = $state('#fafafa');
	let textColor = $state('#212121');
	let headerTextColor = $state('#353535');
	let randomOrder = $state(false);
	let combineTracks = $state(false);
	let separateTracks = $state(false);
	let overallSchools = $state(true);
	let overallPoints = $state(true);
	let exhibitionMedals = $state(false);
	let eventsOnly = $state(false);
	let defaultImage = $state<[string, [number, number]] | undefined>(undefined);
	// svelte-ignore state_referenced_locally
	let tournamentUrl = $state(
		'https://www.duosmium.org/results/' +
			generateFilename(tournament).trim() +
			'/'
	);
	let qrCode = $state(true);
	let showSlidesPreview = $state(false);
	let slidesURL = $state('');

	const currentSettings = (preview = true) => ({
		tournamentLogo: tournamentLogo || defaultImage?.[0] || '',
		tournamentLogoDimensions:
			!tournamentLogo && defaultImage
				? defaultImage[1]
				: tournamentLogoDimensions,
		logoTextHeight,
		logoAwardsHeight,
		sidebarLineHeight,
		dividerOffset,
		titleFontSize,
		headerFontSize,
		sidebarFontSize,
		teamFontSize,
		teamLineHeight,
		themeBgColor,
		themeTextColor,
		bgColor,
		textColor,
		headerTextColor,
		randomOrder: preview ? randomOrder : false,
		preserveOrder: preview ? false : true,
		combineTracks,
		separateTracks,
		overallSchools,
		overallPoints,
		exhibitionMedals,
		eventsOnly,
		tournamentUrl,
		qrCode
	});

	let previewInitId = 0;
	let previewInitialized = $state(false);
	let skipNextPreviewEffect = false;
	let previewPromise = $state<Promise<void> | null>(null);
	async function initializeSlidesPreview() {
		const initId = ++previewInitId;
		previewInitialized = false;
		slidesURL = '';
		const sciolyff = generateSciolyFF();
		const bg = (await getColor(sciolyff)) || '#1f1b35';
		const img = await getImage(sciolyff);
		if (initId !== previewInitId || !showSlidesPreview) return;
		themeBgColor = bg;
		defaultImage = img;
		const url = await generatePdf(sciolyff, undefined, currentSettings());
		if (initId !== previewInitId || !showSlidesPreview) return;
		slidesURL = url;
		skipNextPreviewEffect = true;
		previewInitialized = true;
	}

	function resetPreviewState() {
		previewInitId++;
		previewInitialized = false;
		skipNextPreviewEffect = false;
		previewPromise = null;
	}

	$effect(() => {
		if (!showSlidesPreview || !previewInitialized) return;
		const settings = currentSettings();
		if (skipNextPreviewEffect) {
			skipNextPreviewEffect = false;
			return;
		}
		let cancelled = false;
		generatePdf(generateSciolyFF(), undefined, settings).then((url) => {
			if (!cancelled) slidesURL = url;
		});
		return () => {
			cancelled = true;
		};
	});

	let showPrintable = $state(false);
	let reversePrintable = $state(true);
	let printableHtml = $derived(
		showPrintable
			? printable(generateSciolyFF(), '', {
					combineTracks,
					separateTracks,
					overallSchools,
					reverse: reversePrintable,
					contentOnly: false
				})
			: ''
	);

	export function setPrintable(value: boolean) {
		showPrintable = value;
	}
	export function setPreview(value: boolean) {
		showSlidesPreview = value;
		if (value) {
			previewPromise = initializeSlidesPreview();
		} else {
			resetPreviewState();
		}
	}

	let broadcastChannel: RealtimeChannel | undefined;
	let viewer = $state<FullscreenPdf | undefined>();
	let batchIndex = 0;

	const fetchLatestBatches = async () => {
		const resp = await fetch(`/t/${page.params.id}/results/slides`);
		const data: Slides = await resp.json();

		if (!data.batches || data.batches.length <= batchIndex) return;

		const events = data.batches
			.slice(batchIndex, data.done ? -1 : undefined)
			.flat()
			.map((e) => BigInt(e));

		if (events.length > 0 && viewer) {
			const sciolyff = generateSciolyFF(events);
			const slides = await generatePdf(
				sciolyff,
				undefined,
				currentSettings(false),
				['events']
			);
			await viewer.appendPdf(slides);
		}
		if (data.done && viewer) {
			const sciolyff = generateSciolyFF([]);
			const slides = await generatePdf(
				sciolyff,
				undefined,
				currentSettings(false),
				['overall', 'closing']
			);
			await viewer.appendPdf(slides);
		}

		if (!broadcastChannel && data.channelId) {
			broadcastChannel = page.data.supabase!.channel(data.channelId);
			broadcastChannel
				.on('broadcast', { event: 'update' }, () => {
					fetchLatestBatches();
				})
				.subscribe();
		}

		batchIndex = data.batches.length;
	};

	let presentationSeq = 0;

	export async function startPresentation(events: bigint[]) {
		if (!viewer) return;
		const seq = ++presentationSeq;
		const sciolyff = generateSciolyFF(events);
		const slides = await generatePdf(
			sciolyff,
			undefined,
			currentSettings(false),
			['intro', 'events']
		);
		if (seq !== presentationSeq) return;

		const resp = await fetch(`/t/${page.params.id}/results/slides`, {
			method: 'PUT',
			body: JSON.stringify({ events: events.map((e) => e.toString()) })
		});
		if (seq !== presentationSeq) {
			if (resp.ok) {
				await fetch(`/t/${page.params.id}/results/slides`, {
					method: 'DELETE',
					body: '{}'
				});
				await invalidateAll();
			}
			return;
		}
		if (!resp.ok) {
			addToastMessage('Failed to start presentation!', 'error');
			await invalidateAll();
			return;
		}
		const channelId = await resp.text();
		batchIndex = 1;

		broadcastChannel = page.data.supabase!.channel(channelId);
		broadcastChannel
			.on('broadcast', { event: 'update' }, () => {
				fetchLatestBatches();
			})
			.subscribe();

		await viewer.appendPdf(slides);
		if (seq !== presentationSeq) return;
		viewer.enterFullScreen();

		await invalidateAll();
	}

	export async function resumePresentation() {
		if (!viewer) return;
		if (!broadcastChannel) {
			const intro = await generatePdf(
				generateSciolyFF([]),
				undefined,
				currentSettings(false),
				['intro']
			);
			await viewer.appendPdf(intro);
			fetchLatestBatches();
		}
		viewer.enterFullScreen();
	}

	export async function addBatch(events: bigint[], done?: boolean) {
		if (currentSettings().randomOrder) {
			shuffleArray(events);
		}
		sendData({
			method: 'PUT',
			body: { events: events.map((e) => e.toString()), done },
			path: `/t/${page.params.id}/results/slides`,
			msgs: {
				info: 'Pushing events...',
				success: 'Events pushed!',
				error: 'Failed to push events!'
			}
		});
	}

	export async function stopPresentation() {
		presentationSeq++;
		if (broadcastChannel) {
			broadcastChannel.unsubscribe();
			broadcastChannel = undefined;
		}
		await sendData({
			method: 'DELETE',
			path: `/t/${page.params.id}/results/slides`,
			body: {},
			msgs: {
				info: 'Stopping presentation...',
				success: 'Presentation stopped!',
				error: 'Failed to stop presentation!'
			}
		});
		batchIndex = 0;
	}
</script>

<Modal
	title="Slides Preview"
	bind:open={showSlidesPreview}
	size="xl"
	onclose={resetPreviewState}
>
	{#if previewPromise}
		{#await previewPromise}
			<div class="grid h-60 place-items-center">
				<span class="flex items-center gap-2">
					<span class="loading loading-spinner loading-md"></span>
					<span>Loading...</span>
				</span>
			</div>
		{:then}
			<details class="mb-4">
				<summary class="cursor-pointer font-medium">Settings</summary>
				<div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
					<label class="flex items-center gap-2">
						Theme Background Color:
						<input type="color" bind:value={themeBgColor} />
					</label>
					<label class="flex items-center gap-2">
						Theme Text Color:
						<input type="color" bind:value={themeTextColor} />
					</label>
					<label class="flex flex-col gap-1">
						Tournament Logo:
						<input
							type="file"
							class="file-input file-input-sm"
							id="tournamentLogo"
							accept="image/png,image/jpeg"
						/>
					</label>
					<label class="flex items-center gap-2">
						Clear Logo:
						<button
							type="button"
							class="btn btn-sm btn-outline"
							id="clearLogo"
							onclick={() => {
								tournamentLogo = '';
							}}
						>
							Clear
						</button>
					</label>
					<label class="flex cursor-pointer items-center gap-2">
						<input
							type="checkbox"
							class="checkbox checkbox-primary checkbox-sm"
							id="qrCode"
							bind:checked={qrCode}
						/>
						Enable QR code for full results
					</label>
				</div>

				<details class="mt-3">
					<summary class="cursor-pointer font-medium">Advanced</summary>
					<div
						class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
					>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={eventsOnly}
							/>
							Include Event Slides Only
						</label>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={randomOrder}
							/>
							Shuffle Event Order
						</label>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={combineTracks}
							/>
							Score Tracks Together
						</label>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={separateTracks}
							/>
							Group Events By Track
						</label>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={overallSchools}
							/>
							Rank Overall by Schools
						</label>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={overallPoints}
							/>
							Display Overall Point Totals
						</label>
						<label class="flex cursor-pointer items-center gap-2">
							<input
								type="checkbox"
								class="checkbox checkbox-primary checkbox-sm"
								bind:checked={exhibitionMedals}
							/>
							Award medals to exhibition teams
						</label>

						<label class="flex items-center gap-2">
							Header Text Color:
							<input type="color" bind:value={headerTextColor} />
						</label>
						<label class="flex items-center gap-2">
							Text Color:
							<input type="color" bind:value={textColor} />
						</label>
						<label class="flex items-center gap-2">
							Background Color:
							<input type="color" bind:value={bgColor} />
						</label>
						<label class="flex items-center justify-between gap-2">
							Logo Height (Text Slides):
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={logoTextHeight}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Logo Height (Placement Slides):
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={logoAwardsHeight}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Title Font Size:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={titleFontSize}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Header Font Size:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={headerFontSize}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Sidebar Font Size:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={sidebarFontSize}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Sidebar Line Height:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={sidebarLineHeight}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Team Font Size:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={teamFontSize}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Team Line Height:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={teamLineHeight}
							/>
						</label>
						<label class="flex items-center justify-between gap-2">
							Divider Offset:
							<input
								class="input input-sm w-24"
								type="number"
								bind:value={dividerOffset}
							/>
						</label>
					</div>
				</details>
			</details>
			<iframe
				title="Slides Preview"
				class="h-[calc(100vh-200px)] w-full"
				src={slidesURL}
			></iframe>
		{/await}
	{/if}
</Modal>

<Modal title="Printable Medals List" bind:open={showPrintable} size="2xl">
	<details class="mb-4">
		<summary class="cursor-pointer font-medium">Settings</summary>
		<div class="mt-2 flex flex-wrap gap-4">
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={overallSchools}
				/>
				Rank Overall By Schools
			</label>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={combineTracks}
				/>
				Score Tracks Together
			</label>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={separateTracks}
				/>
				Group Events By Track
			</label>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={reversePrintable}
				/>
				Reverse Medal Order
			</label>
		</div>
	</details>
	<iframe
		title="Printable Medals List"
		class="h-[calc(100vh-200px)] w-full"
		srcdoc={printableHtml}
	></iframe>
</Modal>

<FullscreenPdf bind:this={viewer} />
