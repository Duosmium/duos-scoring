<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import SelectableTable from '$lib/components/SelectableTable.svelte';
	import { addToastMessage } from '$lib/components/Toasts.svelte';
	import { popoverFallback } from '$lib/components/popoverFallback';
	import { page } from '$app/state';
	import * as zip from '@zip.js/zip.js';
	import { invalidateAll } from '$app/navigation';
	import Slides from './Slides.svelte';
	import { generateFilename, generateSciolyFF } from '$lib/sciolyffHelpers';
	import { sendData } from '../helpers';

	let { data }: { data: PageData } = $props();

	let slides = $state<Slides | undefined>();
	let otherMenu = $state<HTMLUListElement | undefined>();

	const trialStatusDisplay = {
		SCORING: 'Scoring',
		TRIAL: 'Trial',
		TRIALED: 'Trialed'
	} as const;

	let sortBy = $state('event');

	let events = $derived.by(() => {
		const mapped = data.events.map((e) => ({
			...e,
			initiallyChecked:
				e.scores.length === data.teams.length && e.lastExportedAt == null
		}));
		return mapped.sort((a, b) => {
			switch (sortBy) {
				case 'event':
					return a.name.localeCompare(b.name);
				case 'scoresIn':
					return a.scores.length - b.scores.length;
				case 'auditor':
					return (a.audited?.name ?? '').localeCompare(b.audited?.name ?? '');
				case 'auditTime':
					return (b.auditedAt?.getTime() ?? 0) - (a.auditedAt?.getTime() ?? 0);
				case 'exportTime':
					return (
						(b.lastExportedAt?.getTime() ?? 0) -
						(a.lastExportedAt?.getTime() ?? 0)
					);
				default:
					return 0;
			}
		});
	});

	let selected = $state<typeof events>([]);
	let exportHistos = $state(false);
	let showHisto = $state(false);
	let histoEvent = $state<bigint | null>(null);
	let histoLoaded = $state(false);

	function openHistogram(id: bigint) {
		histoEvent = id;
		histoLoaded = false;
		showHisto = true;
	}

	let showPreview = $state(false);
	let previewPromise = $state<Promise<string> | null>(null);
	let presentationActionId = 0;
	let presentationOverride = $state<boolean | null>(null);
	let presentationActive = $derived(
		presentationOverride ?? data.slides.channelId != null
	);

	function touchEventsExportedAt() {
		if (selected.length === 0) return;
		fetch(`/t/${page.params.id}/results/touch`, {
			method: 'PATCH',
			body: JSON.stringify(selected.flatMap((e) => e.id.toString()))
		}).then((res) => {
			if (res.status === 200) {
				invalidateAll();
			}
		});
	}

	function getSciolyFF(eventIds?: bigint[], touch = false) {
		if (touch && !eventIds && selected.length !== 0) touchEventsExportedAt();
		const selectedEvents =
			eventIds == null
				? selected.flatMap((e) => e.id)
				: eventIds.length !== 0
					? eventIds
					: data.events.map((e) => e.id);

		const filteredEvents = selectedEvents
			.map((id) => data.events.find((e) => e.id === id))
			.filter((e) => e != null);
		const filteredRankings = data.rankings.filter((r) =>
			selectedEvents.includes(r.event.id)
		);

		return generateSciolyFF(
			data.tournament,
			filteredEvents,
			data.tracks,
			data.teams,
			filteredRankings,
			exportHistos ? data.histos : undefined
		);
	}

	async function generatePreview() {
		try {
			const content = getSciolyFF(undefined, false);

			const res = await fetch('https://www.duosmium.org/preview/render/', {
				method: 'POST',
				body: JSON.stringify({ rep: content, superscore: false })
			});

			if (res.status !== 200) {
				throw new Error(`${res.status} ${res.statusText}`);
			}
			const html = await res.text();
			return html
				.replace('/main.css', 'https://www.duosmium.org/main.css')
				.replace('/main.js', 'https://www.duosmium.org/main.js');
		} catch (e) {
			return `<!doctype html><html><body>
          <style>body,html {
            font-family: Roboto, -apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, Arial, sans-serif, Apple Color Emoji, Segoe UI Emoji, Segoe UI Symbol;
          }</style>
          <h1>An error occurred.</h1>
          <p>This could be because of an issue with your SciolyFF input.
          Please check your SciolyFF with the SciolyFF validator before continuing.
          If this issue persists, please contact the Duosmium team through
          <a href="mailto:admin@duosmium.org">email</a> or <a href="https://discord.gg/D6H5KNScHB">Discord</a>.</p>
          <p style="color: #aaa">Error code: ${e}</p>
          </body></html>`;
		}
	}

	function openPreview() {
		previewPromise = generatePreview();
		touchEventsExportedAt();
		showPreview = true;
	}

	function openPublish() {
		previewPromise = generatePreview();
		showPublish = true;
	}

	function copySciolyFF() {
		otherMenu?.hidePopover?.();
		const content = getSciolyFF(undefined, true);
		navigator.clipboard.writeText(content).then(
			() => {
				addToastMessage('Copied!', 'success');
			},
			() => {
				addToastMessage('Copy failed!', 'error');
			}
		);
	}

	function downloadSciolyFF() {
		otherMenu?.hidePopover?.();
		const content = getSciolyFF(undefined, true);
		const url = URL.createObjectURL(new Blob([content], { type: 'text/yaml' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = generateFilename(data.tournament).trim() + '.yaml';
		a.hidden = true;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	}

	let printPreview = $state<HTMLIFrameElement | undefined>();
	async function printPdf() {
		if (!printPreview) return;
		const content = await generatePreview();
		touchEventsExportedAt();
		printPreview.srcdoc = content;
		printPreview.hidden = false;
	}
	function activatePrint() {
		if (!printPreview || printPreview.hidden) return;
		printPreview.contentWindow?.focus();
		printPreview.contentWindow?.print();
		printPreview.hidden = true;
		printPreview.srcdoc = '';
	}

	function downloadRaws() {
		otherMenu?.hidePopover?.();
		const header = ['Team #', 'Team'].concat(...data.events.map((e) => e.name));
		const body = data.teams.map((t) => [
			t.number,
			t.school + (t.suffix ? ` ${t.suffix}` : ''),
			...data.events.map((e) => {
				const score = e.scores.find((s) => s.teamId === t.id);
				return ['NOSHOW', 'DISQUALIFICATION', 'PARTICIPATION'].includes(
					score?.status ?? ''
				)
					? (score?.status ?? '')
					: (score?.rawScore ?? '');
			})
		]);
		const csv = [header, ...body].map((row) => row.join(',')).join('\n');
		const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = generateFilename(data.tournament).trim() + '_RAW_SCORES.csv';
		a.hidden = true;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	}

	async function downloadEventZip() {
		otherMenu?.hidePopover?.();
		const blobWriter = new zip.BlobWriter('application/zip');
		const writer = new zip.ZipWriter(blobWriter);

		await Promise.all(
			data.events.map(async (event) => {
				const header = [
					'Team #',
					'Team',
					'Raw Score',
					'Tier',
					'Tiebreak',
					'Status',
					'Ranking',
					'Notes'
				];
				const body = data.teams.map((t) => {
					const s = event.scores.find((sc) => sc.teamId === t.id);
					return [
						t.number,
						t.school + (t.suffix ? ` ${t.suffix}` : ''),
						s?.rawScore ?? '',
						s?.tier ?? '',
						s?.tiebreak ?? '',
						s?.status ?? '',
						data.rankings.find(
							(r) => r.teamId === t.id && r.event.id === event.id
						)?.ranking ?? '',
						s?.notes ?? ''
					];
				});
				const csv = [header, ...body].map((row) => row.join(',')).join('\n');
				await writer.add(
					`${event.name}.csv`,
					new zip.BlobReader(new Blob([csv], { type: 'text/csv' }))
				);
			})
		);

		await writer.close();
		const blob = await blobWriter.getData();
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = generateFilename(data.tournament).trim() + '_ALL_SCORES.zip';
		a.hidden = true;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	}

	let markPrelim = $state(true);
	let showPublish = $state(false);
	let showStatus = $state(false);
	let publishStatus = $state<[string, string, 'ok' | 'pending' | 'error'][]>(
		[]
	);

	function publishResults() {
		if (events.some((e) => !e.audited)) {
			addToastMessage('All events must be audited before publishing.', 'error');
			return;
		}
		showPublish = false;
		publishStatus = [['Uploading results...', '', 'pending']];
		showStatus = true;
		sendData({
			path: `/t/${page.params.id}/results/publish`,
			method: 'PUT',
			body: { exportHistos, markPrelim },
			msgs: {
				info: 'Uploading results...',
				success: 'Results uploaded successfully!',
				error: 'Failed to upload results.'
			}
		})
			.then(() => {
				selected = [];
				publishStatus = [
					['Uploading results...', '', 'ok'],
					['Results uploaded!', '', 'ok'],
					['Building website...', 'This may take a while.', 'pending']
				];
				const interval = setInterval(async () => {
					const resp = await fetch(
						'https://api.netlify.com/api/v1/sites/e5240f06-f560-42cf-9484-ed20ba5c7e87/deploys?per_page=1'
					);

					const status = (await resp.json())[0].state;
					if (status === 'ready') {
						clearInterval(interval);
						publishStatus = [
							['Uploading results...', '', 'ok'],
							['Results uploaded!', '', 'ok'],
							['Building website...', '', 'ok'],
							['Website built!', '', 'ok'],
							['Results published!', '', 'ok']
						];
						addToastMessage('Results published!', 'success');
					} else if (status === 'error') {
						clearInterval(interval);
						publishStatus = [
							['Uploading results...', '', 'ok'],
							['Results uploaded!', '', 'ok'],
							['Building website...', '', 'error'],
							[
								'Failed to build website.',
								'Please contact a Duosmium admin to resolve this issue.',
								'error'
							]
						];
						addToastMessage('Failed to publish (build error).', 'error');
					} else {
						publishStatus = [
							['Uploading results...', '', 'ok'],
							['Results uploaded!', '', 'ok'],
							[
								'Building website...',
								`This may take up to 3 minutes. Last status: ${status}; Last checked: ${new Date().toLocaleTimeString()}`,
								'pending'
							]
						];
					}
				}, 5000);
			})
			.catch(() => {
				publishStatus = [
					['Uploading results...', '', 'error'],
					[
						'Failed to upload results.',
						'Please contact a Duosmium admin to resolve this issue.',
						'error'
					]
				];
			});
	}

	function requestApproval() {
		sendData({
			path: `/t/${page.params.id}`,
			method: 'PATCH',
			body: { requestingApproval: true },
			msgs: {
				info: 'Requesting approval...',
				success: 'Approval requested!',
				error: 'Failed to request approval!'
			}
		});
	}
</script>

<Head
	title="Results | {data.tournament.year} {data.tournament.shortName} {data
		.tournament.division} | Duosmium Scoring"
/>

<h2 class="mb-4 w-fit">Results</h2>

<p>
	Preview and export results on this page. Select the events you want to export
	with the checkboxes on the left, or check the top-most checkbox to check all
	the events. You must select the events you want included for all export
	methods.
</p>

<p>
	To update/publish results to duosmium.org, ensure the tournament is approved
	and all events are audited, then select all events. A publish button should
	appear at the bottom of your screen.
</p>

<ul class="mb-6 flex flex-wrap gap-4">
	<li class="font-bold">Publishing Status:</li>
	<li class="flex items-center gap-1">
		{#if data.tournament.approved}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="currentColor"
				class="size-6 text-green-500"
			>
				<path
					fill-rule="evenodd"
					d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
					clip-rule="evenodd"
				/>
			</svg>
			Tournament Approved
		{:else if data.tournament.requestingApproval}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="currentColor"
				class="size-6 text-yellow-400"
			>
				<path
					fill-rule="evenodd"
					d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm3 10.5a.75.75 0 0 0 0-1.5H9a.75.75 0 0 0 0 1.5h6Z"
					clip-rule="evenodd"
				/>
			</svg>
			Approval Pending
		{:else}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="currentColor"
				class="size-6 text-red-500"
			>
				<path
					fill-rule="evenodd"
					d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z"
					clip-rule="evenodd"
				/>
			</svg>
			<button
				type="button"
				class="cursor-pointer hover:underline"
				onclick={requestApproval}
			>
				Not Approved (Request Approval?)
			</button>
		{/if}
	</li>
	<li class="flex items-center gap-1">
		{#if events.every((e) => e.audited)}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="currentColor"
				class="size-6 text-green-500"
			>
				<path
					fill-rule="evenodd"
					d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
					clip-rule="evenodd"
				/>
			</svg>
			All Events Audited
		{:else}
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="currentColor"
				class="size-6 text-red-500"
			>
				<path
					fill-rule="evenodd"
					d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z"
					clip-rule="evenodd"
				/>
			</svg>
			Some Events Not Audited
		{/if}
	</li>
</ul>

<div class="mb-4 flex w-full flex-wrap items-center justify-between gap-3">
	<label class="flex cursor-pointer items-center gap-2">
		<input
			type="checkbox"
			class="checkbox checkbox-primary checkbox-sm"
			bind:checked={exportHistos}
		/>
		<span class="text-sm font-medium">Export Histograms</span>
	</label>

	<div class="flex flex-wrap items-center gap-3">
		<select class="select w-40" bind:value={sortBy}>
			<option value="event">By Event</option>
			<option value="scoresIn">By Scores In</option>
			<option value="auditor">By Auditor</option>
			<option value="auditTime">By Audit Time</option>
			<option value="exportTime">By Export Time</option>
		</select>

		<div class="join">
			<button
				type="button"
				class="btn btn-success join-item"
				disabled={selected.length === 0}
				onclick={openPreview}
			>
				Scoresheet
			</button>
			<button
				type="button"
				class="btn btn-success join-item"
				disabled={selected.length === 0}
				onclick={() => {
					addToastMessage('Generating PDF...', 'success');
					printPdf();
				}}
			>
				PDF
			</button>
		</div>

		<div class="join">
			<button
				type="button"
				class="btn btn-warning join-item"
				disabled={selected.length === 0}
				onclick={() => {
					touchEventsExportedAt();
					slides?.setPreview(true);
				}}
			>
				Generate Slides
			</button>
			{#if !presentationActive}
				<button
					type="button"
					class="btn btn-warning join-item"
					disabled={selected.length === 0}
					onclick={async () => {
						const actionId = ++presentationActionId;
						touchEventsExportedAt();
						presentationOverride = true;
						try {
							await slides?.startPresentation(selected.map((e) => e.id));
						} finally {
							if (actionId === presentationActionId) {
								presentationOverride = null;
							}
						}
					}}
				>
					Present
				</button>
			{:else}
				<button
					type="button"
					class="btn btn-warning join-item"
					disabled={selected.length === 0}
					onclick={() => {
						touchEventsExportedAt();
						slides?.addBatch(selected.map((e) => e.id));
					}}
				>
					Append Events
				</button>
				<button
					type="button"
					class="btn btn-warning join-item"
					disabled={selected.length === 0}
					onclick={() => {
						slides?.addBatch([], true);
					}}
				>
					Append Overall
				</button>
				<button
					type="button"
					class="btn btn-warning join-item"
					onclick={() => {
						slides?.resumePresentation();
					}}
				>
					Resume Presentation
				</button>
				<button
					type="button"
					class="btn btn-warning join-item"
					onclick={async () => {
						const actionId = ++presentationActionId;
						presentationOverride = false;
						try {
							await slides?.stopPresentation();
						} finally {
							if (actionId === presentationActionId) {
								presentationOverride = null;
							}
						}
					}}
				>
					Stop Presenting
				</button>
			{/if}
		</div>

		<button
			type="button"
			class="btn border-purple-700 bg-purple-700 text-white hover:border-purple-800 hover:bg-purple-800"
			disabled={selected.length === 0}
			onclick={() => {
				slides?.setPrintable(true);
			}}
		>
			Printable Medals List
		</button>

		<div>
			<button
				type="button"
				class="btn btn-info gap-1"
				popovertarget="results-other-menu"
				style="anchor-name:--results-other-btn"
			>
				Other
				<svg
					xmlns="http://www.w3.org/2000/svg"
					fill="none"
					viewBox="0 0 24 24"
					stroke-width="2"
					stroke="currentColor"
					class="h-4 w-4"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="m19.5 8.25-7.5 7.5-7.5-7.5"
					/>
				</svg>
			</button>
			<ul
				class="menu dropdown dropdown-end rounded-box bg-base-200 border-base-300 z-40 mt-2 w-56 border p-2 shadow-lg"
				popover
				id="results-other-menu"
				style="position-anchor:--results-other-btn"
				bind:this={otherMenu}
				{@attach popoverFallback}
			>
				<li>
					<button type="button" onclick={downloadRaws}>
						Export Raw Scores Only
					</button>
				</li>
				<li>
					<button type="button" onclick={downloadEventZip}>
						Export All Event Data
					</button>
				</li>
				<li>
					<button
						type="button"
						disabled={selected.length === 0}
						onclick={copySciolyFF}
					>
						Copy SciolyFF
					</button>
				</li>
				<li>
					<button
						type="button"
						disabled={selected.length === 0}
						onclick={downloadSciolyFF}
					>
						Download SciolyFF
					</button>
				</li>
			</ul>
		</div>
	</div>
</div>

<SelectableTable items={events} bind:selected>
	{#snippet buttons()}
		{#if selected.length === events.length && data.tournament.approved && events.every((e) => e.audited)}
			<button type="button" class="btn btn-info btn-sm" onclick={openPublish}>
				Publish to duosmium.org
			</button>
		{/if}
	{/snippet}
	{#snippet headers()}
		<th>
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'event';
				}}
			>
				Event
			</button>
		</th>
		<th>Medals</th>
		<th>Trial Status</th>
		<th>
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'scoresIn';
				}}
			>
				Scores In
			</button>
		</th>
		<th>
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'auditTime';
				}}
			>
				Audited
			</button>
		</th>
		<th>
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'exportTime';
				}}
			>
				Last Export
			</button>
		</th>
		<th><span class="sr-only">Histogram</span></th>
	{/snippet}
	{#snippet row({ item: event })}
		<td>
			<a
				class="hover:underline"
				href={resolve('/(root)/t/[id=int]/events/[event=int]', {
					id: page.params.id ?? '',
					event: event.id.toString()
				})}
			>
				{event.name}
			</a>
		</td>
		<td>{event.medals ?? data.tournament.medals}</td>
		<td>{trialStatusDisplay[event.trialStatus]}</td>
		<td>{event.scores.length} / {data.teams.length}</td>
		<td class="py-2">
			{#if event.audited}
				<Avatar name={event.audited.name} size="sm" tooltip />
			{:else}
				No
			{/if}
		</td>
		<td>
			{event.lastExportedAt?.toLocaleString('en-US', {
				month: 'numeric',
				day: 'numeric',
				hour12: false,
				hour: '2-digit',
				minute: '2-digit'
			}) ?? 'None'}
		</td>
		<td>
			<button
				type="button"
				class="link link-primary link-hover cursor-pointer px-1 text-sm font-medium disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
				disabled={event.scores.filter((s) => s.rawScore !== null).length === 0}
				onclick={() => {
					openHistogram(event.id);
				}}
			>
				Histogram
			</button>
		</td>
	{/snippet}
</SelectableTable>

<Slides
	{generateFilename}
	generateSciolyFF={getSciolyFF}
	tournament={data.tournament}
	bind:this={slides}
/>

<Modal
	title={events.find((e) => e.id === histoEvent)?.name}
	bind:open={showHisto}
	size="md"
>
	{#if histoEvent !== null}
		<img
			class={!histoLoaded ? 'sr-only' : ''}
			aria-hidden={!histoLoaded}
			src={`/t/${page.params.id}/results/histo/${histoEvent}`}
			alt="Histogram"
			onload={() => {
				histoLoaded = true;
			}}
		/>
	{/if}
	<div class={['grid h-60 place-items-center', histoLoaded && 'hidden']}>
		<span class="flex items-center gap-2">
			<span class="loading loading-spinner loading-md"></span>
			<span>Loading...</span>
		</span>
	</div>
	{#snippet footer()}
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showHisto = false;
			}}
		>
			Done
		</button>
	{/snippet}
</Modal>

<Modal title="Results Preview" bind:open={showPreview} size="2xl">
	{#if previewPromise}
		{#await previewPromise}
			<div class="grid h-60 place-items-center">
				<span class="flex items-center gap-2">
					<span class="loading loading-spinner loading-md"></span>
					<span>Loading...</span>
				</span>
			</div>
		{:then previewContent}
			<iframe
				title="Results Preview"
				class="h-[calc(100vh-200px)] w-full"
				srcdoc={previewContent}
			></iframe>
		{/await}
	{/if}
</Modal>

<Modal
	title="Publish to duosmium.org"
	bind:open={showPublish}
	size="xl"
	classFooter="justify-end"
>
	<div role="alert" class="alert alert-success sticky top-0 mb-3">
		<span>
			Check the below preview, then hit "Publish" if everything looks correct.
			Additional publishes overwrite previous publishes.
			<strong>
				Once published, results can only be removed by a Duosmium admin.
			</strong>
		</span>
	</div>
	{#if previewPromise}
		{#await previewPromise}
			<div class="grid h-60 place-items-center">
				<span class="flex items-center gap-2">
					<span class="loading loading-spinner loading-md"></span>
					<span>Loading...</span>
				</span>
			</div>
		{:then previewContent}
			<iframe
				title="Results Preview"
				class="h-[calc(100vh-320px)] w-full"
				srcdoc={previewContent}
			></iframe>
		{/await}
	{/if}
	{#snippet footer()}
		<div class="mr-auto flex flex-wrap gap-4">
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={exportHistos}
					onchange={() => {
						previewPromise = generatePreview();
					}}
				/>
				<span class="text-sm">Export Histograms</span>
			</label>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={markPrelim}
				/>
				<span class="text-sm">Mark as Preliminary</span>
			</label>
		</div>
		<button
			type="button"
			class="btn btn-info"
			disabled={selected.length !== events.length || !data.tournament.approved}
			onclick={publishResults}
		>
			Publish
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showPublish = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Publish Status" bind:open={showStatus} size="sm">
	<p>
		Results are being published! You do not need to keep this window open, but
		it's helpful to check publishing status.
	</p>
	<ul class="timeline timeline-vertical timeline-compact ml-2">
		{#each publishStatus as [title, body, status], idx (idx)}
			<li>
				{#if idx > 0}
					<hr class="bg-base-300" />
				{/if}
				<div class="timeline-middle">
					{#if status === 'ok'}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="currentColor"
							class="size-6 text-green-500"
						>
							<path
								fill-rule="evenodd"
								d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm13.36-1.814a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
								clip-rule="evenodd"
							/>
						</svg>
					{:else if status === 'pending'}
						<span class="loading loading-spinner loading-sm text-info"></span>
					{:else}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="currentColor"
							class="size-6 text-red-500"
						>
							<path
								fill-rule="evenodd"
								d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z"
								clip-rule="evenodd"
							/>
						</svg>
					{/if}
				</div>
				<div class="timeline-end mb-4 ml-2">
					<div class="font-semibold">{title}</div>
					{#if body}
						<p class="text-base-content/75 mb-0 text-sm">{body}</p>
					{/if}
				</div>
				{#if idx < publishStatus.length - 1}
					<hr class="bg-base-300" />
				{/if}
			</li>
		{/each}
	</ul>
</Modal>

<div class="sr-only" aria-hidden="true">
	<iframe
		title="Results Print Preview"
		class="invisible h-[calc(100vh-200px)] w-full"
		hidden={true}
		bind:this={printPreview}
		onload={activatePrint}
	></iframe>
</div>
