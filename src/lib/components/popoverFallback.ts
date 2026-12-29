export function positionPopoverFallback(e: Event) {
	if (typeof CSS !== 'undefined' && CSS.supports('position-anchor', '--a')) {
		return;
	}
	const el = e.currentTarget as HTMLElement;
	if (!el.matches(':popover-open') || !el.id) return;
	const trigger = document.querySelector<HTMLElement>(
		`[popovertarget="${el.id}"]`
	);
	if (!trigger) return;
	const rect = trigger.getBoundingClientRect();
	el.style.position = 'fixed';
	el.style.inset = 'auto';
	el.style.top = `${rect.bottom}px`;
	el.style.right = `${Math.max(0, window.innerWidth - rect.right)}px`;
	el.style.left = 'auto';
	el.style.marginTop = '0.5rem';
}
