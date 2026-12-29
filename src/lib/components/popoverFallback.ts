function applyPosition(el: HTMLElement) {
	if (!el.isConnected || !el.matches(':popover-open') || !el.id) return;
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

export function popoverFallback(el: HTMLElement) {
	if (typeof CSS !== 'undefined' && CSS.supports('position-anchor', '--a')) {
		return;
	}
	let removeListeners: (() => void) | undefined;
	const cleanup = () => {
		removeListeners?.();
		removeListeners = undefined;
	};
	const reposition = () => {
		if (!el.isConnected || !el.matches(':popover-open')) {
			cleanup();
			return;
		}
		applyPosition(el);
	};
	const onToggle = () => {
		cleanup();
		if (!el.matches(':popover-open')) return;
		applyPosition(el);
		window.addEventListener('scroll', reposition, true);
		window.addEventListener('resize', reposition);
		removeListeners = () => {
			window.removeEventListener('scroll', reposition, true);
			window.removeEventListener('resize', reposition);
		};
	};
	el.addEventListener('toggle', onToggle);
	return () => {
		el.removeEventListener('toggle', onToggle);
		cleanup();
	};
}
