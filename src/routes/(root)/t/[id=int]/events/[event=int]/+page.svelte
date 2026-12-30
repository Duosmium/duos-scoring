<script lang="ts">
	import type { PageData } from './$types';
	import Head from '#lib/components/Head.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import { beforeNavigate } from '$app/navigation';
	import type { ScoreStatus, Score } from '#drizzle/types.ts';
	import papaparse from 'papaparse';
	import { addToastMessage } from '#lib/components/Toasts.svelte';
	import SelectableTable from '#lib/components/SelectableTable.svelte';
	import ConfirmModal from '#lib/components/ConfirmModal.svelte';
	import checklists from '#lib/checklists/index.ts';
	import { sendData } from '../../helpers';
	import { formatSchool } from '#lib/sciolyffHelpers.ts';
	import { compareTeams } from '#lib/scoreHelpers.ts';
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';

	let { data }: { data: PageData } = $props();

	let ChecklistComponent = $derived(
		checklists[data.tournament.year]?.[data.event.name]
	);
	beforeNavigate(({ cancel, shallow, type }) => {
		if (shallow && type === 'goto') return;

		if (!clean) {
			showConfirmDiscard = true;
			cancel();
		}
	});

	const highScoringOptions = [
		{ value: 'true', name: 'High Score Wins' },
		{ value: 'false', name: 'Low Score Wins' }
	];

	const statusLookup = {
		NA: 'N/A',
		COMPETED: 'CO',
		PARTICIPATION: 'PO',
		NOSHOW: 'NS',
		DISQUALIFICATION: 'DQ'
	} as const;

	const scoreStatuses = [
		{ value: 'NA', name: 'N/A' },
		{ value: 'COMPETED', name: 'CO' },
		{ value: 'PARTICIPATION', name: 'PO' },
		{ value: 'NOSHOW', name: 'NS' },
		{ value: 'DISQUALIFICATION', name: 'DQ' }
	];

	const scoreAliases = [
		{ value: 'NA', name: 'N/A' },
		{ value: 'COMPETED', name: 'CO' },
		{ value: 'COMPETED', name: 'C' },
		{ value: 'PARTICIPATION', name: 'PO' },
		{ value: 'NOSHOW', name: 'NS' },
		{ value: 'DISQUALIFICATION', name: 'DQ' }
	] as const;

	const statusOrder = {
		COMPETED: 0,
		PARTICIPATION: 1,
		NOSHOW: 2,
		DISQUALIFICATION: 3,
		NA: 4,
		CO: 0,
		PO: 1,
		NS: 2,
		DQ: 3,
		'N/A': 4
	} as const;

	interface ScoreFieldState<T> {
		old: T;
		new: T;
		dirty: boolean;
	}
	type TeamRow = PageData['teams'][number] & {
		score: {
			id: bigint | undefined;
			rawScore: ScoreFieldState<number | null>;
			tier: ScoreFieldState<number | null>;
			tiebreak: ScoreFieldState<number | null>;
			status: ScoreFieldState<ScoreStatus | 'NA'>;
			notes: ScoreFieldState<string | null>;
			checklist: DbJson.ChecklistData | null | undefined;
			checklistUuid: string | null | undefined;
		};
		ranking: number | (typeof statusLookup)[keyof typeof statusLookup];
	};

	function generateModifiedTeams(pageData: PageData): TeamRow[] {
		const scores = (
			typeof pageData.scores === 'boolean' ? [] : pageData.scores
		).reduce((acc, s) => {
			acc.set(s.team.id, s);
			return acc;
		}, new Map<bigint, Score>());

		return pageData.teams.map((t) => {
			const origScore = scores.get(t.id);
			const score = origScore
				? {
						...origScore,
						rawScore: {
							old: origScore.rawScore,
							new: origScore.rawScore,
							dirty: false
						},
						tier: { old: origScore.tier, new: origScore.tier, dirty: false },
						tiebreak: {
							old: origScore.tiebreak,
							new: origScore.tiebreak,
							dirty: false
						},
						status: {
							old: (origScore.status ?? 'NA') as ScoreStatus | 'NA',
							new: (origScore.status ?? 'NA') as ScoreStatus | 'NA',
							dirty: false
						},
						notes: { old: origScore.notes, new: origScore.notes, dirty: false }
					}
				: {
						id: undefined,
						rawScore: { old: null, new: null, dirty: false },
						tier: { old: null, new: null, dirty: false },
						tiebreak: { old: null, new: null, dirty: false },
						status: {
							old: 'NA' as ScoreStatus | 'NA',
							new: 'NA' as ScoreStatus | 'NA',
							dirty: false
						},
						notes: { old: null, new: null, dirty: false },
						checklist: undefined,
						checklistUuid: undefined
					};
			return {
				...t,
				score,
				ranking: -1
			};
		});
	}

	let locked = $derived(data.event.locked);
	let sortBy = $state('number');
	let rawTeams = $state<TeamRow[]>(untrack(() => generateModifiedTeams(data)));

	// Pure Svelte 5 derived pipeline replacing the 4 order-dependent `$:` mutations
	let modifiedTeams = $derived.by<TeamRow[]>(() => {
		const hasChecklists = Boolean(
			ChecklistComponent && data.event.enableChecklist
		);

		// 1. Copy current rows and compute checklist tiebreaks without mutating $state
		const withTiebreaks: TeamRow[] = rawTeams.map((t) => ({
			...t,
			score: {
				...t.score,
				rawScore: { ...t.score.rawScore },
				tier: { ...t.score.tier },
				tiebreak: { ...t.score.tiebreak },
				status: { ...t.score.status },
				notes: { ...t.score.notes }
			}
		}));

		if (hasChecklists) {
			for (const t of withTiebreaks) {
				if (t.score.checklist && t.score.checklist.tiebreak.length > 0) {
					const tiedTeams = withTiebreaks.filter(
						(x) =>
							x.score.rawScore.new === t.score.rawScore.new &&
							x.score.tier.new === t.score.tier.new &&
							x.score.status.new === 'COMPETED'
					);
					if (tiedTeams.length <= 1) {
						t.score.tiebreak.new = null;
					} else {
						const sortedTied = [...tiedTeams].sort(
							(a, b) =>
								a.score.checklist?.tiebreak
									?.map((x, i) => x - (b.score.checklist?.tiebreak?.[i] ?? 0))
									?.find((x) => x !== 0) ?? 0
						);
						const idx = sortedTied.findIndex((x) => x.id === t.id);
						t.score.tiebreak.new = idx / 10 || null;
					}
				}
			}
		}

		// 2. Rank teams and update TIE markers
		const compare = (a: TeamRow | undefined, b: TeamRow | undefined) =>
			compareTeams(
				a && {
					status: a.score.status.new,
					tier: a.score.tier.new,
					rawScore: a.score.rawScore.new,
					tiebreak: a.score.tiebreak.new
				},
				b && {
					status: b.score.status.new,
					tier: b.score.tier.new,
					rawScore: b.score.rawScore.new,
					tiebreak: b.score.tiebreak.new
				},
				data.event.highScoring
			);

		const ranked = [...withTiebreaks].sort(compare);
		for (let i = 0; i < ranked.length; i++) {
			const t = ranked[i];
			const prev = ranked[i - 1];
			const next = ranked[i + 1];
			const isTied =
				t.score.status.new === 'COMPETED' &&
				(compare(t, prev) === 0 || compare(t, next) === 0);

			if (isTied) {
				if (t.score.notes.new && t.score.notes.new !== 'TIE') {
					t.score.notes.new =
						'TIE; ' + t.score.notes.new.replace('TIE; ', '').replace('TIE', '');
				} else {
					t.score.notes.new = 'TIE';
				}
			} else {
				t.score.notes.new =
					t.score.notes.new?.replace('TIE; ', '').replace('TIE', '') || null;
			}

			t.ranking =
				t.score.status.new !== 'COMPETED'
					? statusLookup[t.score.status.new]
					: compare(t, prev) === 0
						? prev.ranking
						: i + 1;

			// 3. Mark dirty fields
			(['rawScore', 'tier', 'tiebreak', 'status', 'notes'] as const).forEach(
				(key) => {
					t.score[key].dirty = t.score[key].new !== t.score[key].old;
				}
			);
		}

		// 4. Sort for display
		return ranked.sort((a, b) => {
			switch (sortBy) {
				case 'number':
					return a.number - b.number;
				case 'school':
					return a.school.localeCompare(b.school);
				case 'score':
					return (
						((b.score.rawScore.new ?? (data.event.highScoring ? 0 : Infinity)) -
							(a.score.rawScore.new ??
								(data.event.highScoring ? 0 : Infinity))) *
							(data.event.highScoring ? 1 : -1) ||
						(a.score.tier.new ?? Infinity) - (b.score.tier.new ?? Infinity) ||
						(b.score.tiebreak.new ?? 0) - (a.score.tiebreak.new ?? 0)
					);

				case 'tier':
					return (
						(a.score.tier.new ?? Infinity) - (b.score.tier.new ?? Infinity)
					);

				case 'status':
					return (
						statusOrder[a.score.status.new ?? 'NA'] -
						statusOrder[b.score.status.new ?? 'NA']
					);

				case 'ranking':
					return typeof a.ranking === 'number' && typeof b.ranking === 'number'
						? a.ranking - b.ranking
						: typeof a.ranking === 'string' && typeof b.ranking === 'string'
							? statusOrder[a.ranking] - statusOrder[b.ranking]
							: typeof a.ranking === 'number'
								? -1
								: 1;
				default:
					return 0;
			}
		});
	});

	let selected = $state<TeamRow[]>([]);
	let clean = $derived(
		modifiedTeams.every((t) =>
			(['rawScore', 'tier', 'tiebreak', 'status', 'notes'] as const).every(
				(a) => !t.score[a].dirty
			)
		)
	);
	let teamLookup = $derived(
		rawTeams.reduce((acc, t) => {
			acc.set(t.number, t);
			return acc;
		}, new Map<number, TeamRow>())
	);

	function updateData(
		teamNumber: number,
		field: 'rawScore' | 'tier' | 'tiebreak' | 'status' | 'notes'
	) {
		return (e: Event) => {
			if (locked) return;
			const team = teamLookup.get(teamNumber);
			if (!team) return;
			switch (field) {
				case 'rawScore': {
					const raw = parseFloat((e.target as HTMLInputElement).value);
					team.score.rawScore.new = isNaN(raw) ? null : raw;
					if (!isNaN(raw) && team.score.status.new !== 'DISQUALIFICATION') {
						team.score.status.new = 'COMPETED';
					}
					if (isNaN(raw) && team.score.status.new === 'COMPETED') {
						team.score.status.new = 'NA';
					}
					break;
				}
				case 'tier': {
					const tier = parseInt((e.target as HTMLInputElement).value);
					team.score.tier.new = isNaN(tier) ? null : tier;
					break;
				}
				case 'tiebreak': {
					const tiebreak = parseFloat((e.target as HTMLInputElement).value);
					team.score.tiebreak.new = isNaN(tiebreak) ? null : tiebreak;
					break;
				}
				case 'status': {
					team.score.status.new = (e.target as HTMLSelectElement).value as
						ScoreStatus | 'NA';
					if (
						team.score.status.new === 'NOSHOW' ||
						team.score.status.new === 'PARTICIPATION' ||
						team.score.status.new === 'NA'
					) {
						team.score.rawScore.new = null;
						team.score.tier.new = null;
						team.score.tiebreak.new = null;
					}
					break;
				}
				case 'notes': {
					team.score.notes.new =
						(e.target as HTMLTextAreaElement).value || null;
					break;
				}
			}
		};
	}

	let showHelp = $state(false);
	let showImportScores = $state(false);
	let importScoresData = $state('');

	interface RawImportRow {
		Number?: string;
		'Team #'?: string;
		'Raw Score'?: string;
		Score?: string;
		Tier?: string;
		Tiebreak?: string;
		Tiebreaker?: string;
		Status?: string;
	}

	let importResult = $derived.by(() => {
		const parseObj = papaparse.parse<RawImportRow>(importScoresData, {
			header: true,
			skipEmptyLines: 'greedy'
		});
		const errors: string[] = [];
		const scores: {
			number: number;
			rawScore: number | null;
			tier: number | null;
			tiebreak: number | null;
			status: ScoreStatus | 'NA';
		}[] = [];

		const seenTeams = new SvelteSet<number>();
		const duplicateTeams = new SvelteSet<string>();

		if (
			importScoresData &&
			!parseObj.meta.fields?.some((h) => h.match(/(number|#|score)/i))
		) {
			errors.push(
				'Missing required fields - did you forget to copy the header row?'
			);
		}

		for (const t of parseObj.data) {
			const teamStr = t.Number || t['Team #'] || '';
			const parsedNumber = parseInt(/\d+/.exec(teamStr)?.[0] ?? '');
			const team = teamLookup.get(parsedNumber);

			if (!isNaN(parsedNumber) && seenTeams.has(parsedNumber)) {
				if (!duplicateTeams.has(teamStr)) {
					duplicateTeams.add(teamStr);
					errors.push(`Duplicate team: ${teamStr}`);
				}
				continue;
			} else if (!isNaN(parsedNumber)) {
				seenTeams.add(parsedNumber);
			}
			if (!t.Number && !t['Team #']) {
				errors.push('Entry missing team number');
				continue;
			} else if (!team) {
				errors.push(`Invalid team number: ${teamStr}`);
				continue;
			}
			if (!t.Status && !t['Raw Score'] && !t.Score) {
				errors.push(`Team ${teamStr} missing score or status`);
				continue;
			} else if (t.Status && scoreAliases.every((s) => s.name !== t.Status)) {
				errors.push(`Team ${teamStr} has invalid status: ${t.Status}`);
				continue;
			}
			if (
				!t['Raw Score'] &&
				!t.Score &&
				(t.Status === 'CO' || t.Status === 'C')
			) {
				errors.push(`Team ${teamStr} missing score`);
				continue;
			}
			const rawStr = t['Raw Score'] || t.Score || '';
			if (
				(t.Status === 'CO' || t.Status === 'C') &&
				rawStr &&
				isNaN(parseFloat(rawStr))
			) {
				errors.push(`Team ${teamStr} has invalid score: ${rawStr}`);
				continue;
			}
			if (
				(t.Status === 'CO' || t.Status === 'C') &&
				t.Tier &&
				isNaN(parseInt(t.Tier))
			) {
				errors.push(`Team ${teamStr} has invalid tier: ${t.Tier}`);
				continue;
			}
			const tbStr = t.Tiebreak || t.Tiebreaker || '';
			if (
				(t.Status === 'CO' || t.Status === 'C') &&
				tbStr &&
				isNaN(parseFloat(tbStr))
			) {
				errors.push(`Team ${teamStr} has invalid tiebreaker: ${tbStr}`);
				continue;
			}

			const rawScore = ((r) => (isNaN(r) ? null : r))(parseFloat(rawStr));
			const tier = ((x) => (isNaN(x) ? null : x))(parseInt(t.Tier ?? ''));
			const tiebreak = ((x) => (isNaN(x) ? null : x))(parseFloat(tbStr));
			const status = scoreAliases.find((s) => s.name === t.Status)?.value;
			scores.push({
				number: parsedNumber,
				rawScore,
				tier,
				tiebreak,
				status:
					(rawScore != null || tier != null || tiebreak != null) &&
					status !== 'DISQUALIFICATION'
						? 'COMPETED'
						: (status ?? team.score.status.old)
			});
		}

		return { parsedImportScores: scores, parsedErrors: errors };
	});

	function importScores() {
		if (locked) return;
		for (const parsedScore of importResult.parsedImportScores) {
			const team = teamLookup.get(parsedScore.number);
			if (!team) continue;
			team.score.rawScore.new = parsedScore.rawScore;
			team.score.tier.new = parsedScore.tier;
			team.score.tiebreak.new = parsedScore.tiebreak;
			team.score.status.new = parsedScore.status;
		}
		showImportScores = false;
	}

	let showConfirmDiscard = $state(false);
	function discardChanges() {
		rawTeams = rawTeams.map((t) => ({
			...t,
			score: {
				...t.score,
				rawScore: {
					old: t.score.rawScore.old,
					new: t.score.rawScore.old,
					dirty: false
				},
				tier: { old: t.score.tier.old, new: t.score.tier.old, dirty: false },
				tiebreak: {
					old: t.score.tiebreak.old,
					new: t.score.tiebreak.old,
					dirty: false
				},
				status: {
					old: t.score.status.old,
					new: t.score.status.old,
					dirty: false
				},
				notes: { old: t.score.notes.old, new: t.score.notes.old, dirty: false }
			}
		}));
	}

	let showEditEvent = $state(false);
	let editHighScoring = $state('true');
	let editEventMedals = $state('');
	let editEnableChecklist = $state(false);
	function openEditEvent() {
		editHighScoring = data.event.highScoring ? 'true' : 'false';
		editEventMedals = data.event.medals?.toString() || '';
		editEnableChecklist = data.event.enableChecklist;
		showEditEvent = true;
	}
	function editEvent() {
		sendData({
			method: 'PATCH',
			body: {
				highScoring: editHighScoring,
				enableChecklist:
					ChecklistComponent == undefined ? undefined : editEnableChecklist,
				medals: parseInt(editEventMedals) || undefined
			},
			msgs: {
				info: 'Updating event...',
				success: 'Event edited!',
				error: 'Failed to edit event!'
			}
		});
		showEditEvent = false;
	}

	async function saveScores(teamIds: bigint[] = []) {
		if (locked) return;
		const body = modifiedTeams
			.filter(
				(t) =>
					teamIds.includes(t.id) ||
					(['rawScore', 'tier', 'tiebreak', 'status', 'notes'] as const).some(
						(a) => t.score[a].dirty
					)
			)
			.map((t) => ({
				id: t.score.id?.toString(),
				teamId: t.id.toString(),
				rawScore: t.score.rawScore.dirty ? t.score.rawScore.new : undefined,
				tier: t.score.tier.dirty ? t.score.tier.new : undefined,
				tiebreak: t.score.tiebreak.dirty ? t.score.tiebreak.new : undefined,
				status: t.score.status.dirty ? t.score.status.new : undefined,
				notes: t.score.notes.dirty ? t.score.notes.new : undefined,
				checklist: t.score.checklist
			}));

		const savedSnapshot = rawTeams.map((t) => ({
			...t,
			score: {
				...t.score,
				rawScore: { ...t.score.rawScore },
				tier: { ...t.score.tier },
				tiebreak: { ...t.score.tiebreak },
				status: { ...t.score.status },
				notes: { ...t.score.notes }
			}
		}));

		rawTeams = modifiedTeams.map((t) => ({
			...t,
			score: {
				...t.score,
				rawScore: {
					old: t.score.rawScore.new,
					new: t.score.rawScore.new,
					dirty: false
				},
				tier: { old: t.score.tier.new, new: t.score.tier.new, dirty: false },
				tiebreak: {
					old: t.score.tiebreak.new,
					new: t.score.tiebreak.new,
					dirty: false
				},
				status: {
					old: t.score.status.new,
					new: t.score.status.new,
					dirty: false
				},
				notes: { old: t.score.notes.new, new: t.score.notes.new, dirty: false }
			}
		}));

		try {
			await sendData({
				method: 'PUT',
				body,
				msgs: {
					info: 'Saving scores...',
					success: 'Scores saved!',
					error: 'Failed to save scores!'
				}
			});
			rawTeams = generateModifiedTeams(data);
		} catch {
			rawTeams = savedSnapshot;
		}
	}

	let showLockDirty = $state(false);
	let showConfirmUnlockAudited = $state(false);
	let lockOverride = false;
	function unlockAudited() {
		lockOverride = true;
		toggleLock();
		lockOverride = false;
	}
	function toggleLock() {
		if (!locked && modifiedTeams.some((t) => t.score.status.old === 'NA')) {
			addToastMessage('Cannot lock an event with missing scores!', 'error');
			return;
		}
		if (!lockOverride && !clean) {
			showLockDirty = true;
			return;
		}
		if (!lockOverride && data.event.audited && data.event.locked) {
			if (data.role.role === 'ES') {
				addToastMessage('Cannot unlock an audited event!', 'error');
				return;
			} else {
				showConfirmUnlockAudited = true;
				return;
			}
		}
		const nextLocked = !data.event.locked;
		locked = nextLocked;
		sendData({
			method: 'PATCH',
			body: { locked: nextLocked },
			msgs: {
				info: `${nextLocked ? 'Locking' : 'Unlocking'} event...`,
				success: `Event ${nextLocked ? 'marked as done grading' : 'unlocked'}!`,
				error: `Failed to ${nextLocked ? 'lock' : 'unlock'} event!`
			}
		});
	}

	let auditList = $state<boolean[]>(Array(8).fill(false));
	let showAuditConfirm = $state(false);
	function openAuditConfirm() {
		if (locked && data.role.role !== 'ES' && !data.event.audited) {
			showAuditConfirm = true;
		} else {
			addToastMessage('Cannot audit event!', 'error');
		}
	}
	function confirmAudit() {
		if (!locked || data.role.role === 'ES' || data.event.audited) {
			addToastMessage('Cannot audit event!', 'error');
			return;
		}
		sendData({
			method: 'PATCH',
			body: { audited: true },
			msgs: {
				info: 'Auditing event...',
				success: 'Event audited!',
				error: 'Failed to audit event!'
			}
		});
	}

	let checklistTeamId = $state<bigint | null>(null);
	let checklistTeam = $derived(
		checklistTeamId === null
			? undefined
			: rawTeams.find((t) => t.id === checklistTeamId)
	);
	let checklistData = $state<DbJson.ChecklistData | undefined>(undefined);
	let showChecklist = $state(false);
	let checklistUuid = $state<string | null | undefined>(undefined);

	// Sync checklist edits into the active team row
	$effect(() => {
		if (showChecklist && checklistTeam && checklistData) {
			checklistTeam.score.checklist = checklistData;
			checklistTeam.score.rawScore.new = checklistData.score;
			checklistTeam.score.tier.new = checklistData.tier;
			checklistTeam.score.status.new = checklistData.status;
		}
	});

	function openChecklist(team: TeamRow) {
		if (!ChecklistComponent) return;
		checklistTeamId = team.id;
		checklistData = team.score.checklist ?? undefined;
		checklistUuid = team.score.checklistUuid;
		showChecklist = true;
	}

	function handleKeypress(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			const el = e.target as HTMLInputElement;
			el.blur();
			(
				el.parentElement?.parentElement?.nextElementSibling?.children[
					(el.parentElement as HTMLTableCellElement)?.cellIndex ?? 0
				]?.firstElementChild as HTMLInputElement | undefined
			)?.focus();
		}
	}
</script>

<Head
	title="{data.event.name} | {data.tournament.year} {data.tournament
		.shortName} {data.tournament.division} | Duosmium Scoring"
/>

<svelte:window
	onbeforeunload={(e) => {
		if (!clean) {
			e.preventDefault();
		}
	}}
/>

<div class="mb-4 flex w-full flex-wrap items-center justify-between gap-3">
	<h2 class="mb-0 w-fit">{data.event.name}</h2>
	<div class="flex flex-wrap items-center gap-3">
		<select class="select w-36" bind:value={sortBy}>
			<option value="number">By Number</option>
			<option value="school">By School</option>
			<option value="score">By Score</option>
			<option value="tier">By Tier</option>
			<option value="status">By Status</option>
			<option value="ranking">By Ranking</option>
		</select>

		{#if !data.event.audited}
			<button
				type="button"
				class="btn btn-success"
				disabled={locked}
				onclick={() => {
					showImportScores = true;
				}}
			>
				Import
			</button>
			<div class="join">
				<button
					type="button"
					class="btn btn-success join-item"
					disabled={clean || locked}
					onclick={() => {
						saveScores();
					}}
				>
					Save
				</button>
				<button
					type="button"
					class="btn btn-error join-item"
					disabled={clean || locked}
					onclick={() => {
						showConfirmDiscard = true;
					}}
				>
					Discard
				</button>
			</div>
		{:else}
			<div class="text-sm">
				Event audited by {data.event.audited.name} at {data.event.auditedAt?.toLocaleString()}
			</div>
		{/if}

		{#if data.role.role !== 'ES' || !data.event.audited}
			<div class="join">
				<button
					type="button"
					class="btn btn-warning join-item"
					onclick={toggleLock}
				>
					{locked ? 'Unlock' : 'Lock'}
				</button>
				{#if data.role.role !== 'ES' && !data.event.audited}
					<button
						type="button"
						class="btn join-item border-purple-700 bg-purple-700 text-white hover:border-purple-800 hover:bg-purple-800"
						disabled={!locked}
						onclick={openAuditConfirm}
					>
						Audit
					</button>
				{/if}
				{#if !data.event.audited}
					<button
						type="button"
						class="btn btn-outline join-item"
						onclick={openEditEvent}
					>
						Settings
					</button>
				{/if}
			</div>
		{/if}

		<button
			type="button"
			class="btn btn-info rounded-full"
			onclick={() => {
				showHelp = true;
			}}
		>
			Help
		</button>
	</div>
</div>

<SelectableTable items={modifiedTeams} bind:selected>
	{#snippet buttons()}
		<button
			type="button"
			class="btn btn-outline btn-sm"
			onclick={() => {
				navigator.clipboard
					.writeText(
						selected
							.map((t) => `${t.number}\t${t.school}\t${t.suffix ?? ''}`)
							.join('\n')
					)
					.then(
						() => {
							addToastMessage('Copied!', 'success');
						},
						() => {
							addToastMessage('Copy failed!', 'error');
						}
					);
			}}
		>
			Copy Teams
		</button>
	{/snippet}
	{#snippet headers()}
		<th>
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'number';
				}}
			>
				#
			</button>
		</th>
		<th>
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'school';
				}}
			>
				School
			</button>
		</th>
		<th class="pr-4 pl-2">Suffix</th>
		{#if ChecklistComponent && data.event.enableChecklist}
			<th class="pr-4 pl-0">Checklist</th>
			<th class="pr-4 pl-0">Incomplete</th>
		{/if}
		<th class="px-0">
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'score';
				}}
			>
				Raw Score
			</button>
		</th>
		<th class="px-0">
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'tier';
				}}
			>
				Tier
			</button>
		</th>
		<th class="px-0">Tiebreak</th>
		<th class="px-0">
			<span class="flex items-center gap-1">
				<button
					type="button"
					class="cursor-pointer uppercase"
					onclick={() => {
						sortBy = 'status';
					}}
				>
					Status
				</button>
				<button
					type="button"
					class="cursor-pointer"
					aria-label="Help"
					onclick={() => {
						showHelp = true;
					}}
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="currentColor"
						class="h-4 w-4"
					>
						<path
							fill-rule="evenodd"
							d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm11.378-3.917c-.89-.777-2.366-.777-3.255 0a.75.75 0 0 1-.988-1.129c1.454-1.272 3.776-1.272 5.23 0 1.513 1.324 1.513 3.518 0 4.842a3.75 3.75 0 0 1-.837.552c-.676.328-1.028.774-1.028 1.152v.75a.75.75 0 0 1-1.5 0v-.75c0-1.279 1.06-2.107 1.875-2.502.182-.088.351-.199.503-.331.83-.727.83-1.857 0-2.584ZM12 18a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z"
							clip-rule="evenodd"
						></path>
					</svg>
				</button>
			</span>
		</th>
		<th class="px-4">
			<button
				type="button"
				class="cursor-pointer uppercase"
				onclick={() => {
					sortBy = 'ranking';
				}}
			>
				Ranking
			</button>
		</th>
		<th class="px-0">Notes</th>
	{/snippet}
	{#snippet row({ item: team })}
		{const disableScores = $derived(
			team.score.status.new === 'NOSHOW' ||
				team.score.status.new === 'PARTICIPATION'
		)}
		{const checklistsEnabled = $derived(
			ChecklistComponent != undefined && data.event.enableChecklist
		)}
		<td>{team.number}</td>
		<td>{formatSchool(team, 30)}</td>
		<td class="pr-4 pl-2">
			{team.suffix
				? team.suffix.slice(0, 20) + (team.suffix.length > 20 ? '…' : '')
				: ''}
		</td>
		{#if ChecklistComponent && data.event.enableChecklist}
			<td class="pr-4 pl-0">
				<button
					type="button"
					class="link link-primary link-hover cursor-pointer px-2 py-1 text-sm font-medium disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
					disabled={locked}
					onclick={() => {
						openChecklist(team);
					}}
				>
					Checklist
				</button>
			</td>
			<td class="pr-4 pl-0"></td>
		{/if}
		<td class="p-0">
			<input
				disabled={locked || disableScores || checklistsEnabled}
				class={[
					'input h-9 w-24 rounded-none bg-transparent! px-2.5 py-1.5 text-sm disabled:opacity-100',
					team.score.rawScore.dirty
						? 'border-2 border-orange-500!'
						: locked || disableScores || checklistsEnabled
							? 'border-0'
							: 'border-x-0 border-t-0 border-b border-b-slate-400 dark:border-b-slate-500',
					locked ? 'disabled:cursor-text' : 'disabled:cursor-not-allowed'
				]}
				type="text"
				inputmode="numeric"
				value={team.score.rawScore.new ?? ''}
				onchange={updateData(team.number, 'rawScore')}
				onkeypress={handleKeypress}
			/>
		</td>
		<td class="p-0">
			<input
				disabled={locked || disableScores || checklistsEnabled}
				class={[
					'input h-9 w-14 rounded-none bg-transparent! px-2.5 py-1.5 text-sm disabled:opacity-100',
					team.score.tier.dirty
						? 'border-2 border-orange-500!'
						: locked || disableScores || checklistsEnabled
							? 'border-0'
							: 'border-x-0 border-t-0 border-b border-b-slate-400 dark:border-b-slate-500',
					locked ? 'disabled:cursor-text' : 'disabled:cursor-not-allowed'
				]}
				type="text"
				inputmode="numeric"
				value={team.score.tier.new ?? ''}
				onchange={updateData(team.number, 'tier')}
				onkeypress={handleKeypress}
			/>
		</td>
		<td class="p-0">
			<input
				disabled={locked || disableScores}
				class={[
					'input h-9 w-20 rounded-none bg-transparent! px-2.5 py-1.5 text-sm disabled:opacity-100',
					team.score.tiebreak.dirty
						? 'border-2 border-orange-500!'
						: locked || disableScores
							? 'border-0'
							: 'border-x-0 border-t-0 border-b border-b-slate-400 dark:border-b-slate-500',
					locked ? 'disabled:cursor-text' : 'disabled:cursor-not-allowed'
				]}
				type="text"
				inputmode="numeric"
				value={team.score.tiebreak.new ?? ''}
				onchange={updateData(team.number, 'tiebreak')}
				onkeypress={handleKeypress}
			/>
		</td>
		<td class="p-0">
			<select
				disabled={locked}
				class={[
					'select h-9 w-24 rounded-none bg-transparent! py-1.5 pr-7 pl-2.5 text-sm',
					team.score.status.dirty ? 'border-2! border-orange-500!' : 'border-0!'
				]}
				value={team.score.status.new ?? 'NA'}
				onchange={updateData(team.number, 'status')}
			>
				{#each scoreStatuses as s (s.value)}
					<option value={s.value}>{s.name}</option>
				{/each}
			</select>
		</td>
		<td class="px-4 text-sm">{team.ranking}</td>
		<td class="p-0">
			<textarea
				disabled={locked}
				class={[
					'textarea min-h-9 w-40 rounded-none bg-transparent! px-2.5 py-1.5 text-sm leading-snug disabled:opacity-100',
					team.score.notes.dirty
						? 'border-2 border-orange-500!'
						: locked
							? 'border-0'
							: 'border-x-0 border-t-0 border-b border-b-slate-400 dark:border-b-slate-500',
					locked ? 'disabled:cursor-text' : 'disabled:cursor-not-allowed'
				]}
				rows={1}
				value={team.score.notes.new ?? ''}
				onchange={updateData(team.number, 'notes')}></textarea>
		</td>
	{/snippet}
</SelectableTable>

<Modal title="Scoring Help" bind:open={showHelp} size="md">
	<p class="text-base-content/80">
		Welcome to scoring! Enter scores for your event here.
	</p>
	<h2 class="mt-4 text-xl font-semibold">About Columns</h2>
	<dl class="text-base-content/85 mt-3 space-y-3">
		<div>
			<dt>Raw Score:</dt>
			<dd>The team's score for the event.</dd>
		</div>
		<div>
			<dt>Tier:</dt>
			<dd>
				Only used in some build and hybrid events.
				<strong>Leave blank if not used.</strong> Lower number tier (1) is always
				ranked better than a higher number tier (2, 3, 4).
			</dd>
		</div>
		<div>
			<dt>Tiebreak:</dt>
			<dd>
				In the case of a tie in raw score, the
				<strong>higher tiebreak score will win</strong>. Typically this is a
				value between 0 and 1 to the better ranked team.
			</dd>
		</div>
		<div>
			<dt>Statuses:</dt>
			<dd>
				<ul class="mt-1 list-disc pl-6">
					<li>
						Select <strong>"CO" (Competed)</strong> for teams that competed as normal.
					</li>
					<li>
						Select <strong>"PO" (Participation)</strong> for teams that participated
						but cannot be assigned a raw score.
					</li>
					<li>
						Select <strong>"NS" (No Show)</strong> for teams that did not show up.
					</li>
					<li>
						Select <strong>"DQ" (Disqualification)</strong> if a team is disqualified.
					</li>
				</ul>
			</dd>
		</div>
	</dl>
	<h2 class="mt-6 text-xl font-semibold">Toolbar</h2>
	<dl class="text-base-content/85 mt-3 space-y-3">
		<div>
			<dt>Sorting:</dt>
			<dd>Sort events by various columns.</dd>
		</div>
		<div>
			<dt class="text-green-700 dark:text-green-500">Import:</dt>
			<dd>Paste in scores from an external source, such as a Google Sheet.</dd>
		</div>
		<div>
			<dt>
				<span class="text-green-700 dark:text-green-500">Save</span>/<span
					class="text-red-700 dark:text-red-500"
				>
					Discard
				</span>:
			</dt>
			<dd>
				Changes you have made will be highlighted in orange. You will need to
				click "Save" to commit your changes, or use "Discard" to revert back to
				the original scores.
			</dd>
		</div>
		<div>
			<dt class="text-amber-700 dark:text-amber-500">Lock/Unlock:</dt>
			<dd>
				Locking an event will prevent scores from being edited and indicates
				that the event is done grading.
			</dd>
		</div>
		<div>
			<dt>Settings:</dt>
			<dd>
				Change the event's scoring method (high, low) or the number of medals
				offered.
			</dd>
		</div>
	</dl>
</Modal>

<Modal title="Import Scores" bind:open={showImportScores} size="lg">
	<p>
		To import scores, paste in a CSV or TSV of the data. You can use
		<a
			class="text-violet-700 underline dark:text-violet-300"
			href="https://docs.google.com/spreadsheets/d/12fKJX4-gEuy_tp1AaDC6MkLhHcHmcAVmy5BrZFr9yb4/copy"
		>
			this spreadsheet
		</a>
		as a template for data import if necessary. Include the following headings when
		you copy and paste:
	</p>
	<ul class="my-2 list-inside list-disc space-y-1">
		<li><code>Number</code> <i>(Required)</i>: Team Number</li>
		<li>
			<code class="text-green-700 dark:text-green-300">Raw Score</code>
			<i>(Required)</i>: The team's score.
		</li>
		<li>
			<code class="text-blue-700 dark:text-blue-300">Tier</code>
			<i>(Optional)</i>: Only used in some build/hybrid events. Lower number
			tier is better than higher number.
		</li>
		<li>
			<code class="text-pink-700 dark:text-pink-300">Tiebreak</code>
			<i>(Optional unless there's a tie)</i>: A number between 0-1. Give the
			tiebreaker to the better ranked team.
		</li>
		<li>
			<code class="text-violet-700 dark:text-violet-300">Status</code>
			<i>(Optional, default CO)</i>: CO, PO, NS, or DQ for Competed,
			Participation Only, No Show, or Disqualified, respectively.
		</li>
	</ul>
	<label class="mt-3 flex flex-col gap-1">
		<span class="text-sm font-medium">Teams</span>
		<textarea
			disabled={locked}
			class="textarea min-h-28 w-full"
			required
			bind:value={importScoresData}></textarea>
	</label>

	<div class="mt-4">
		<h3 class="text-base font-semibold">Preview</h3>

		{#if importResult.parsedErrors.length > 0}
			<div role="alert" class="alert alert-error my-2 py-2">
				<ul class="list-inside list-disc">
					{#each importResult.parsedErrors as err, idx (idx)}
						<li>{err}</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if importResult.parsedImportScores.length > 0}
			<ol class="list-inside list-decimal space-y-1">
				{#each importResult.parsedImportScores as score (score.number)}
					{const t = $derived(teamLookup.get(score.number))}
					<li>
						<span class="tabular-nums">#{score.number}:</span>
						<span>
							{t
								? `${formatSchool(t)}${t.suffix ? ' ' + t.suffix : ''}`
								: 'Team Not Found'}
						</span>
						<span class="text-green-700 dark:text-green-300">
							{score.rawScore ?? ''}
						</span>
						<span class="text-blue-700 dark:text-blue-300">
							{score.tier ? ` [Tier ${score.tier}]` : ''}
						</span>
						<span class="text-pink-700 dark:text-pink-300">
							{score.tiebreak ? ` (*${score.tiebreak})` : ''}
						</span>
						<span class="text-violet-700 dark:text-violet-300">
							{statusLookup[score.status]}
						</span>
					</li>
				{/each}
			</ol>
		{/if}
		{#if importResult.parsedImportScores.length === 0 && importResult.parsedErrors.length === 0}
			<p>Waiting for score input...</p>
		{/if}
	</div>

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			disabled={importResult.parsedImportScores.length === 0}
			onclick={importScores}
		>
			Import {importResult.parsedImportScores.length} score{importResult
				.parsedImportScores.length != 1
				? 's'
				: ''}
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showImportScores = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<ConfirmModal
	title="Discard Changes"
	actionMessage="discard your changes"
	bind:open={showConfirmDiscard}
	onConfirm={discardChanges}
>
	Are you sure you want to discard your changes? This action cannot be undone.
</ConfirmModal>

<ConfirmModal
	title="Unlock Audited Event"
	actionMessage="unlock this event"
	bind:open={showConfirmUnlockAudited}
	onConfirm={unlockAudited}
>
	Unlocking this event will allow scores to be edited, but the event will need
	to be audited again. Are you sure you want to unlock this event?
</ConfirmModal>

<ConfirmModal
	title="Audit Event"
	actionMessage="audit this event"
	bind:open={showAuditConfirm}
	onConfirm={confirmAudit}
	confirmText={data.user.name}
	buttonText="Audit Results"
	color="success"
	disabled={auditList.some((a) => !a)}
>
	Marking this event as audited means that you certify that the scores inputted
	are correct. Ensure the following have been checked:

	<ul class="my-4 space-y-2">
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[0]}
				/>
				<span>Double check all scores</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[1]}
				/>
				<span>Break all ties (except PO/NS/DQ)</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[2]}
				/>
				<span>
					Spot check: Scores match each team, no unreasonable scores expected
				</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[3]}
				/>
				<span>Resolve appeals and adjust scores as necessary</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[4]}
				/>
				<span>
					Verify that teams have been notified of penalties (Tiers, PO)
				</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[5]}
				/>
				<span>Verify teams that competed (all other teams are NS)</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[6]}
				/>
				<span>Resolve DQs through tournament director</span>
			</label>
		</li>
		<li>
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					bind:checked={auditList[7]}
				/>
				<span>Verify order of all teams: competed, PO, NS, DQ</span>
			</label>
		</li>
	</ul>

	After checking the above, type your name below to certify these results.
</ConfirmModal>

<Modal title="Edit Event" bind:open={showEditEvent} size="sm">
	<div class="space-y-4">
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">High Scoring</span>
			<select
				disabled={locked || !!data.event.audited}
				class="select w-full"
				bind:value={editHighScoring}
			>
				{#each highScoringOptions as opt (opt.value)}
					<option value={opt.value}>{opt.name}</option>
				{/each}
			</select>
		</label>
		{#if ChecklistComponent}
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					disabled={locked || !!data.event.audited}
					bind:checked={editEnableChecklist}
				/>
				<span class="text-sm font-medium">Enable Digital Checklists</span>
			</label>
		{/if}
		<label class="flex flex-col gap-1">
			<span class="text-sm font-medium">Medals (Optional)</span>
			<input
				class="input w-full"
				type="text"
				required
				bind:value={editEventMedals}
			/>
		</label>
	</div>

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={editEvent}>
			Save
		</button>

		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showEditEvent = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Save Changes" bind:open={showLockDirty} size="sm">
	<p>
		Locking this event will mark grading as done and prevent further edits.
		Please save or discard your existing changes before locking this event.
	</p>

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			onclick={() => {
				showLockDirty = false;
			}}
		>
			Got it!
		</button>
	{/snippet}
</Modal>

<Modal
	title="Checklists"
	size="xl"
	bind:open={showChecklist}
	onclose={() => {
		const teamId = checklistTeam?.id;
		checklistTeamId = null;
		checklistData = undefined;
		checklistUuid = undefined;
		if (teamId !== undefined) saveScores([teamId]);
	}}
>
	{#if ChecklistComponent && checklistTeam}
		<ChecklistComponent
			teamNumber={checklistTeam.number}
			teamName={checklistTeam.school +
				(checklistTeam.suffix ? ' ' + checklistTeam.suffix : '')}
			bind:checklistData
			checklistUrl={checklistUuid
				? `https://scoring.duosmium.org/checklists/${checklistUuid}`
				: undefined}
		/>
	{/if}
	{#if checklistUuid == undefined}
		<p class="text-base-content -mt-20! mb-28! text-center text-lg">
			Save this checklist to generate a student access code.
		</p>
	{/if}
</Modal>

<style lang="postcss">
	@reference '#app.css';
	dt,
	dd {
		@apply inline;
	}
	dt {
		@apply font-semibold;
	}
</style>
