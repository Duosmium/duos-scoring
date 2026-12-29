<script lang="ts">
	import type { PageData } from './$types';
	import Head from '$lib/components/Head.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { page } from '$app/state';
	import { SvelteSet, SvelteURL } from 'svelte/reactivity';
	import SelectableTable from '$lib/components/SelectableTable.svelte';
	import { addToastMessage } from '$lib/components/Toasts.svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import papaparse from 'papaparse';
	import type { UserRole } from '$drizzle/types';
	import { sendData } from '../helpers';
	import { distance } from 'fastest-levenshtein';

	let { data }: { data: PageData } = $props();

	const roleOptions: { name: string; value: UserRole }[] = [
		{ name: 'Tournament Director', value: 'TD' },
		{ name: 'Scoremaster', value: 'SM' },
		{ name: 'Event Supervisor', value: 'ES' }
	];
	const roleNames = new Map(roleOptions.map((r) => [r.value, r.name]));
	const roleSort: Record<UserRole, number> = {
		TD: 0,
		SM: 1,
		ES: 2
	};

	let members = $derived(
		[...data.roles].sort((a, b) => roleSort[a.role] - roleSort[b.role])
	);
	let selectedMembers = $state<PageData['roles']>([]);

	let invites = $derived(data.invites.map((i) => ({ ...i, id: i.link })));
	let selectedInvites = $state<typeof invites>([]);

	let showConfirmDeleteMembers = $state(false);
	let showConfirmDeleteInvites = $state(false);
	function confirmDelete(thing: 'members' | 'invites') {
		const ids =
			thing === 'members'
				? { members: selectedMembers.map((m) => m.user.id) }
				: { invites: selectedInvites.map((i) => i.link) };
		sendData({
			method: 'DELETE',
			body: ids,
			msgs: {
				info: `Deleting ${thing}...`,
				success: `${thing[0].toLocaleUpperCase() + thing.slice(1)} deleted!`,
				error: `Failed to delete ${thing}!`
			}
		});
		if (thing === 'members') {
			members = members.filter((m) => !ids.members?.includes(m.user.id));
		} else {
			invites = invites.filter((i) => !ids.invites?.includes(i.link));
		}
	}

	function matchEvent(match: string) {
		match = match.toLowerCase().replace(/\s+/g, ' ');
		return (
			match &&
			data.events.reduce(
				(acc, e) => {
					const event = e.name.toLowerCase().replace(/\s+/g, ' ');
					const dist = distance(event, match);
					if (dist <= acc[1]) {
						return [e.name, dist] as [string, number];
					}
					if (match.length >= 5 && event.startsWith(match)) {
						return [e.name, 0] as [string, number];
					}
					return acc;
				},
				[undefined, Math.min(match.length - 3, 5)] as [
					string | undefined,
					number
				]
			)[0]
		);
	}

	const emailRegex =
		/(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))/;
	let showInviteMembers = $state(false);
	let inviteMembersData = $state('');
	let eventsMap = $derived(new Map(data.events.map((e) => [e.name, e])));

	let parsedResult = $derived.by(() => {
		const raw = [
			...(
				papaparse.parse(inviteMembersData, {
					header: false,
					skipEmptyLines: 'greedy',
					transform: (v) => {
						v = v.trim();
						return emailRegex.exec(v)?.[0] || matchEvent(v) || v;
					}
				}).data as string[][]
			)
				.reduce((acc, row) => {
					row = row.filter((d) => d !== '');
					if (row.length === 0) return acc;
					const userEvents = acc.get(row[0])?.events || new SvelteSet<string>();
					let role: UserRole = 'ES';
					row.slice(1).forEach((e) => {
						if (roleNames.has(e.toUpperCase() as UserRole)) {
							role = e.toUpperCase() as UserRole;
							return;
						}
						userEvents.add(e);
					});
					acc.set(row[0], { events: userEvents, role });
					return acc;
				}, new Map<string, { events: Set<string>; role: UserRole }>())
				.entries()
		].map(([email, { events, role }]) => ({
			email,
			events: [...events],
			role
		}));

		let error = '';
		const valid = raw.filter((t, i) => {
			if (!emailRegex.test(t.email)) {
				if (i !== 0) {
					error += `Invalid email '${t.email}'\n`;
				}
				return false;
			}
			if (t.events.length !== 0) {
				return t.events
					.map((e) => {
						if (!eventsMap.has(e)) {
							error += `Invalid event '${e}'\n`;
							return false;
						}
						return true;
					})
					.every(Boolean);
			}
			return true;
		});
		return { parsedInvites: valid, parsedError: error };
	});

	function openInviteMembers() {
		showInviteMembers = true;
	}
	function inviteMembers() {
		sendData({
			method: 'PUT',
			body: parsedResult.parsedInvites.map((i) => ({
				email: i.email,
				events: i.events.map((name) => eventsMap.get(name)?.id.toString()),
				role: i.role
			})),
			msgs: {
				info: 'Sending invites...',
				success: 'Invites sent!',
				error: 'Failed to send invites!'
			}
		}).then(() => {
			inviteMembersData = '';
		});
		showInviteMembers = false;
	}

	let showEditMember = $state(false);
	let editMemberData = $state<{
		userId: string;
		role: UserRole;
		events: bigint[];
	}>({ userId: '', role: 'ES', events: [] });
	function openEditMember(memberId: bigint) {
		const foundMember = members.find((m) => m.id === memberId);
		if (!foundMember) {
			addToastMessage('Failed to find member!', 'error');
			return;
		}
		editMemberData = {
			userId: foundMember.user.id,
			role: foundMember.role,
			events: foundMember.supEvents.map((e) => e.id)
		};
		showEditMember = true;
	}
	function editMember() {
		sendData({
			method: 'PATCH',
			body: {
				member: {
					userId: editMemberData.userId,
					role: editMemberData.role,
					events: editMemberData.events.map((e) => e.toString())
				}
			},
			msgs: {
				info: 'Updating member...',
				success: 'Member updated!',
				error: 'Failed to update member!'
			}
		});
		showEditMember = false;
	}

	let showEditInvite = $state(false);
	let editInviteData = $state<{
		link: string;
		events: bigint[];
		role: UserRole;
	}>({ link: '', events: [], role: 'ES' });
	function openEditInvite(inviteLink: string) {
		const foundInvite = invites.find((i) => i.link === inviteLink);
		if (!foundInvite) {
			addToastMessage('Failed to find invite!', 'error');
			return;
		}
		editInviteData = {
			link: foundInvite.link,
			events: foundInvite.events.map((e) => e.id),
			role: foundInvite.role
		};
		showEditInvite = true;
	}
	function editInvite() {
		sendData({
			method: 'PATCH',
			body: {
				invite: {
					link: editInviteData.link,
					events: editInviteData.events.map((e) => e.toString()),
					role: editInviteData.role
				}
			},
			msgs: {
				info: 'Updating invite...',
				success: 'Invite updated!',
				error: 'Failed to update invite!'
			}
		});
		showEditInvite = false;
	}

	function resendEmail(id: string) {
		sendData({
			method: 'POST',
			body: id,
			msgs: {
				info: 'Resending email...',
				success: 'Email sent!',
				error: `Failed to send email for invite ${id}!`
			}
		});
	}

	function copyInvite(inviteId: string) {
		const url = new SvelteURL(page.url);
		url.pathname = '/invite/' + inviteId;
		navigator.clipboard.writeText(url.toString());
		addToastMessage('Invite copied!', 'success');
	}

	function toggleId(list: bigint[], id: bigint, checked: boolean) {
		if (checked) {
			if (!list.includes(id)) list.push(id);
		} else {
			const idx = list.indexOf(id);
			if (idx !== -1) list.splice(idx, 1);
		}
	}
</script>

<Head
	title="Members | {data.tournament.year} {data.tournament.shortName} {data
		.tournament.division} | Duosmium Scoring"
/>

<div class="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
	<h2 class="mb-0 w-fit">Members</h2>
	<button type="button" class="btn btn-success" onclick={openInviteMembers}>
		Invite Members
	</button>
</div>

<SelectableTable items={members} bind:selected={selectedMembers}>
	{#snippet buttons()}
		<button
			type="button"
			class="btn btn-error btn-sm"
			onclick={() => {
				showConfirmDeleteMembers = true;
			}}
		>
			Delete
		</button>
	{/snippet}
	{#snippet headers()}
		<th class="px-2">Name</th>
		<th class="px-2">Email</th>
		<th class="px-2">Role</th>
		<th class="px-2">Events</th>
		<th class="px-2"><span class="sr-only">Edit</span></th>
	{/snippet}
	{#snippet row({ item: member })}
		<td class="px-2 py-2">{member.user.name}</td>
		<td class="px-2 py-2">{data.emails.get(member.user.id)}</td>
		<td class="px-2 py-2">{roleNames.get(member.role)}</td>
		<td class="px-2 py-2">
			{member.supEvents
				.map((event) => event.name)
				.sort((a, b) => a.localeCompare(b))
				.join(', ')}
		</td>
		<td class="px-2 py-2">
			<button
				type="button"
				class="btn btn-link btn-sm text-primary px-1"
				onclick={() => {
					openEditMember(member.id);
				}}
			>
				Edit
			</button>
		</td>
	{/snippet}
</SelectableTable>

<h3 class="mt-20 mb-6 w-fit">Pending Invites</h3>
<SelectableTable items={invites} bind:selected={selectedInvites}>
	{#snippet buttons()}
		<button
			type="button"
			class="btn btn-error btn-sm"
			onclick={() => {
				showConfirmDeleteInvites = true;
			}}
		>
			Delete
		</button>
	{/snippet}
	{#snippet headers()}
		<th class="px-2">Invite Link</th>
		<th class="px-2">Sent To Email</th>
		<th class="px-2">Invited As</th>
		<th class="px-2">Events</th>
		<th class="px-2"><span class="sr-only">Options</span></th>
	{/snippet}
	{#snippet row({ item: invite })}
		<td class="px-2 py-2">
			<button
				type="button"
				class="cursor-pointer font-mono hover:underline"
				onclick={() => copyInvite(invite.id)}
			>
				{invite.id}
			</button>
		</td>
		<td class="px-2 py-2">{invite.email}</td>
		<td class="px-2 py-2">{roleNames.get(invite.role)}</td>
		<td class="px-2 py-2">
			{invite.events
				.map((e) => e.name)
				.sort((a, b) => a.localeCompare(b))
				.join(', ')}
		</td>
		<td class="px-2 py-2 text-right whitespace-nowrap">
			<button
				type="button"
				class="btn btn-link btn-sm text-base-content/70 px-1"
				onclick={() => {
					resendEmail(invite.id);
				}}
			>
				Resend Email
			</button>
			<button
				type="button"
				class="btn btn-link btn-sm text-primary mx-2 px-1"
				onclick={() => {
					openEditInvite(invite.id);
				}}
			>
				Edit
			</button>
		</td>
	{/snippet}
</SelectableTable>

<ConfirmModal
	title="Remove Members"
	actionMessage="remove these members"
	bind:open={showConfirmDeleteMembers}
	onConfirm={() => {
		confirmDelete('members');
	}}
>
	Are you sure you want to remove {selectedMembers.length} member{selectedMembers.length >
	1
		? 's'
		: ''}? This action cannot be undone.
</ConfirmModal>

<ConfirmModal
	title="Delete Invites"
	actionMessage="delete these invites"
	bind:open={showConfirmDeleteInvites}
	onConfirm={() => {
		confirmDelete('invites');
	}}
>
	Are you sure you want to remove {selectedInvites.length} invite{selectedInvites.length >
	1
		? 's'
		: ''}? This action cannot be undone.
</ConfirmModal>

<Modal title="Add Member" bind:open={showInviteMembers} size="md">
	<p>
		To invite members, paste in list of emails below. You can also add events
		that the person will automatically be assigned to by separating the email
		and events by commas or tabs (the default in Google Sheets when you copy).
	</p>
	<ul class="my-2 list-inside list-disc space-y-1">
		<li>
			<code class="text-red-700 dark:text-red-300">Email</code>
			<i>(Required, first column)</i>: An invite link will be sent to this email
		</li>
		<li>
			<code class="text-blue-700 dark:text-blue-300">Tournament Role</code>
			<i>(Optional)</i>: Supported roles include "TD", "SM", "ES" (default)
		</li>
		<li>
			<code class="text-blue-700 dark:text-blue-300">Events</code>
			<i>(Optional)</i>: The invite will automatically add them to these events
		</li>
	</ul>
	<label class="mt-4 flex flex-col gap-2">
		<span class="text-sm font-medium">Emails</span>
		<textarea
			class="textarea min-h-28 w-full"
			required
			bind:value={inviteMembersData}></textarea>
	</label>

	<h3 class="mt-4 text-base font-semibold">Preview</h3>

	{#if parsedResult.parsedError}
		<div
			role="alert"
			class="alert alert-error alert-soft mt-2 whitespace-pre-line"
		>
			<span>{parsedResult.parsedError}</span>
		</div>
	{:else if parsedResult.parsedInvites.length !== 0}
		<ol class="list-inside list-decimal space-y-1">
			{#each parsedResult.parsedInvites as invite (invite.email)}
				<li>
					<span class="text-red-700 dark:text-red-300">
						{invite.email} ({invite.role}){invite.events.length !== 0
							? ': '
							: ''}
					</span>
					<span class="text-blue-700 dark:text-blue-300">
						{invite.events.length !== 0 ? invite.events.join(', ') : ''}
					</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p>Waiting for input...</p>
	{/if}

	{#snippet footer()}
		<button
			type="button"
			class="btn btn-success"
			disabled={parsedResult.parsedError.length !== 0}
			onclick={inviteMembers}
		>
			Invite Members
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showInviteMembers = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Edit Member" bind:open={showEditMember} size="md">
	<h2 class="mb-3 text-2xl font-semibold">Events</h2>
	<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
		{#each data.events as event (event.id)}
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					checked={editMemberData.events.includes(event.id)}
					onchange={(e) => {
						toggleId(
							editMemberData.events,
							event.id,
							(e.currentTarget as HTMLInputElement).checked
						);
					}}
				/>
				<span>{event.name}</span>
			</label>
		{/each}
	</div>
	{#if editMemberData.userId !== data.user.id}
		<h2 class="mt-8 mb-3 text-2xl font-semibold">Permissions</h2>
		<label class="mt-4 flex flex-col gap-1">
			<span class="text-sm font-medium">Role</span>
			<select
				class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
				bind:value={editMemberData.role}
			>
				{#each roleOptions as opt (opt.value)}
					<option value={opt.value}>{opt.name}</option>
				{/each}
			</select>
		</label>
	{/if}

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={editMember}>
			Save
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showEditMember = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>

<Modal title="Edit Invite" bind:open={showEditInvite} size="md">
	<h2 class="mb-3 text-2xl font-semibold">Events</h2>
	<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
		{#each data.events as event (event.id)}
			<label class="flex cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="checkbox checkbox-primary checkbox-sm"
					checked={editInviteData.events.includes(event.id)}
					onchange={(e) => {
						toggleId(
							editInviteData.events,
							event.id,
							(e.currentTarget as HTMLInputElement).checked
						);
					}}
				/>
				<span>{event.name}</span>
			</label>
		{/each}
	</div>

	<h2 class="mt-8 mb-3 text-2xl font-semibold">Permissions</h2>
	<label class="mt-4 flex flex-col gap-1">
		<span class="text-sm font-medium">Role</span>
		<select
			class="select select-ghost border-base-300 w-full rounded-none border-0 border-b"
			bind:value={editInviteData.role}
		>
			{#each roleOptions as opt (opt.value)}
				<option value={opt.value}>{opt.name}</option>
			{/each}
		</select>
	</label>

	{#snippet footer()}
		<button type="button" class="btn btn-success" onclick={editInvite}>
			Save
		</button>
		<button
			type="button"
			class="btn btn-ghost"
			onclick={() => {
				showEditInvite = false;
			}}
		>
			Cancel
		</button>
	{/snippet}
</Modal>
