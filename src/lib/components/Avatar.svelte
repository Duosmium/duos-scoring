<script lang="ts">
	let {
		name,
		tooltip = false,
		size = 'md',
		color = 'neutral',
		class: className = ''
	}: {
		name: string;
		tooltip?: boolean;
		size?: 'sm' | 'md' | 'lg';
		color?: 'neutral' | 'primary' | 'secondary' | 'accent';
		class?: string;
	} = $props();

	let initials = $derived(
		name
			.trim()
			.split(/\s+/)
			.filter(Boolean)
			.map((w) => w[0])
			.join('')
			.toUpperCase()
	);

	const sizeMap = {
		sm: 'w-8 h-8 text-xs',
		md: 'w-10 h-10 text-sm',
		lg: 'w-12 h-12 text-base'
	} as const;

	const colorMap = {
		neutral: 'bg-neutral text-neutral-content',
		primary: 'bg-primary text-primary-content',
		secondary: 'bg-secondary text-secondary-content',
		accent: 'bg-accent text-accent-content'
	} as const;
</script>

<div
	class={['avatar avatar-placeholder', tooltip && 'tooltip', className]}
	data-tip={tooltip ? name : undefined}
>
	<div class={['rounded-full', sizeMap[size], colorMap[color]]}>
		<span>{initials}</span>
	</div>
</div>
