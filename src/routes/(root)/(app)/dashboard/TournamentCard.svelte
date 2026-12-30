<script lang="ts">
	import type { getUserInfo } from '#lib/server/db.ts';
	import { resolve } from '$app/paths';

	let {
		role
	}: {
		role: Exclude<
			Awaited<ReturnType<typeof getUserInfo>>,
			false
		>['roles'][number];
	} = $props();

	let dateLabel = $derived(
		role.tournament.startDate.toUTCString() ===
			role.tournament.endDate.toUTCString()
			? role.tournament.startDate.toUTCString().split(' ').slice(0, 4).join(' ')
			: role.tournament.startDate
					.toUTCString()
					.split(' ')
					.slice(0, 4)
					.join(' ') +
					' – ' +
					role.tournament.endDate.toUTCString().split(' ').slice(0, 4).join(' ')
	);
</script>

<div class="card border-base-300 bg-base-200 border">
	<div class="card-body">
		<div class="flex flex-1 flex-col justify-center">
			<h3 class="card-title mb-2 text-base font-bold">
				{role.tournament.year}
				{role.tournament.name}
				{role.tournament.division}
			</h3>
			<p class="text-base-content/80 mb-0">
				{dateLabel}
				<br />
				@ {role.tournament.location}
			</p>
		</div>
		{#if role.supEvents.length > 0}
			<h4 class="mt-4 font-semibold">Events</h4>
			<ul class="list-inside list-disc space-y-1">
				{#each role.supEvents as event (event.id)}
					<li>
						<a
							class="link link-primary"
							href={resolve('/(root)/t/[id=int]/events/[event=int]', {
								id: role.tournament.id.toString(),
								event: event.id.toString()
							})}
						>
							{event.name} Dashboard
						</a>
					</li>
				{/each}
			</ul>
		{:else if role.role === 'ES'}
			<ul class="mt-4 list-inside list-disc">
				<li>The tournament director has not assigned you a role yet.</li>
			</ul>
		{/if}
		{#if role.role === 'TD'}
			<div class="card-actions mt-6">
				<a
					href={resolve('/(root)/t/[id=int]', {
						id: role.tournament.id.toString()
					})}
					class="btn btn-primary w-full justify-center"
				>
					Tournament Director Dashboard
				</a>
			</div>
		{:else if role.role === 'SM'}
			<div class="card-actions mt-6">
				<a
					href={resolve('/(root)/t/[id=int]', {
						id: role.tournament.id.toString()
					})}
					class="btn btn-primary w-full justify-center"
				>
					Scoremaster Dashboard
				</a>
			</div>
		{/if}
	</div>
</div>
