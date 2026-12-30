<script lang="ts">
	import type { Session } from '@supabase/supabase-js';
	import type { Snippet } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Avatar from './Avatar.svelte';
	import { popoverFallback } from './popoverFallback';

	let {
		user,
		session,
		brand,
		links
	}: {
		user: App.Locals['user'] | null;
		session: Session | null;
		brand?: Snippet;
		links?: Snippet;
	} = $props();

	let navMenu: HTMLUListElement | undefined = $state();
	let userMenu: HTMLUListElement | undefined = $state();

	function closeOnLinkClick(el: HTMLUListElement) {
		const handler = (e: MouseEvent) => {
			if ((e.target as HTMLElement | null)?.closest('a')) {
				el.hidePopover?.();
			}
		};
		el.addEventListener('click', handler);
		return () => el.removeEventListener('click', handler);
	}

	onNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;

		navMenu?.hidePopover?.();
		userMenu?.hidePopover?.();
	});
</script>

<div
	class="bg-base-100/95 border-base-300/60 fixed top-3 right-0 left-0 z-30 border-b backdrop-blur"
>
	<div class="navbar mx-auto w-full px-6 py-4 lg:py-7 xl:max-w-7xl">
		<div class="navbar-start w-auto flex-1 gap-2">
			<div class="brand flex items-center gap-2 overflow-hidden">
				<a
					class="logo shrink-0"
					href={resolve(user && session ? 'dashboard' : '/(root)')}
				>
					<img
						class="inline-block h-12 dark:hidden"
						src="/assets/logo_dark.png"
						alt="Duosmium Logo"
					/>
					<img
						class="hidden h-12 dark:inline-block"
						src="/assets/logo_light.png"
						alt="Duosmium Logo"
					/>
				</a>
				{#if brand}
					<div
						class="overflow-hidden text-xl font-semibold text-ellipsis whitespace-nowrap"
					>
						{@render brand()}
					</div>
				{:else}
					<a
						class="overflow-hidden text-xl font-semibold text-ellipsis whitespace-nowrap"
						href={resolve(user && session ? 'dashboard' : '/(root)')}
					>
						Duosmium Scoring
					</a>
				{/if}
			</div>
		</div>

		<div class="navbar-end w-auto lg:hidden">
			<button
				type="button"
				class="btn btn-ghost btn-square"
				popovertarget="mobile-nav-menu"
				style="anchor-name:--mobile-nav-button"
				aria-label="Open navigation menu"
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					class="h-6 w-6"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					stroke-width="2"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
					></path>
				</svg>
			</button>
			<ul
				class="menu dropdown dropdown-end rounded-box bg-base-200 border-base-300 z-40 mt-2 w-56 border p-2 shadow-lg"
				popover
				id="mobile-nav-menu"
				style="position-anchor:--mobile-nav-button"
				bind:this={navMenu}
				{@attach closeOnLinkClick}
				{@attach popoverFallback}
			>
				{@render links?.()}
				{#if user && session}
					<li class="border-base-300 my-1 border-t"></li>
					<li><a href={resolve('dashboard')}>Dashboard</a></li>
					<li><a href={resolve('settings')}>Settings</a></li>
					<li class="border-base-300 my-1 border-t"></li>
					<li><a href={resolve('logout')}>Sign Out</a></li>
				{:else}
					<li class="border-base-300 my-1 border-t"></li>
					<li>
						<a class="bg-primary text-primary-content" href={resolve('login')}>
							Sign In
						</a>
					</li>
				{/if}
			</ul>
		</div>

		<div class="navbar-end hidden w-auto items-center gap-5 lg:flex xl:gap-8">
			<ul
				class="menu menu-horizontal items-center gap-3 p-0 text-base font-medium xl:gap-6 [&_a]:px-2 [&_a]:py-1"
			>
				{@render links?.()}
			</ul>

			{#if user && session}
				<button
					type="button"
					class="btn btn-circle btn-ghost h-auto min-h-0 w-auto p-0"
					popovertarget="user-menu"
					style="anchor-name:--avatar-button"
					aria-label="Open user menu"
				>
					<Avatar name={user.name} size="md" />
				</button>
				<ul
					class="menu dropdown dropdown-end rounded-box bg-base-200 border-base-300 z-40 mt-2 w-56 border p-2 shadow-lg"
					popover
					id="user-menu"
					style="position-anchor:--avatar-button"
					bind:this={userMenu}
					{@attach closeOnLinkClick}
					{@attach popoverFallback}
				>
					<li class="menu-title px-3 py-2">
						<span class="text-base-content block text-sm font-semibold">
							{user.name}
						</span>

						<span
							class="text-base-content/70 block truncate text-xs font-normal"
						>
							{user.email}
						</span>
					</li>
					<li class="border-base-300 my-1 border-t"></li>
					<li><a href={resolve('dashboard')}>Dashboard</a></li>
					<li><a href={resolve('settings')}>Settings</a></li>
					<li class="border-base-300 my-1 border-t"></li>
					<li><a href={resolve('logout')}>Sign Out</a></li>
				</ul>
			{:else}
				<a
					class="btn btn-primary btn-sm px-4 text-base"
					href={resolve('login')}
				>
					Sign In
				</a>
			{/if}
		</div>
	</div>
</div>

<div class="h-24 lg:h-29.5"></div>
