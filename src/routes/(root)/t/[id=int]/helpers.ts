import { invalidateAll } from '$app/navigation';
import { page } from '$app/state';
import { addToastMessage, clearToasts } from '#lib/components/Toasts.svelte';

export async function sendData(opts: {
	path?: string;
	method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	body: SerializableJson;
	multiple?: boolean;
	msgs?: {
		info?: string;
		success?: string;
		error?: string;
	};
}) {
	if (opts.msgs?.info) {
		addToastMessage(opts.msgs.info, 'info');
	}

	const url = opts.path ?? page.url.pathname;
	let ok: boolean;
	let msg = '';
	if (opts.multiple) {
		const resp = await Promise.all(
			(opts.body as unknown[]).map(async (body) => {
				return await fetch(url, {
					method: opts.method,
					body: JSON.stringify(body),
					headers: {
						'Content-Type': 'application/json'
					}
				});
			})
		);
		ok = resp.every((r) => r.ok);
	} else {
		const resp = await fetch(url, {
			method: opts.method,
			body: JSON.stringify(opts.body),
			headers: {
				'Content-Type': 'application/json'
			}
		});
		ok = resp.ok;
		msg = await resp.text();
	}
	if (ok) {
		await invalidateAll();
		if (opts.msgs?.info) {
			clearToasts();
		}
		if (opts.msgs?.success) {
			addToastMessage(opts.msgs.success, 'success');
		}
		return msg;
	} else {
		await invalidateAll();
		if (opts.msgs?.info) {
			clearToasts();
		}
		if (opts.msgs?.error) {
			addToastMessage(opts.msgs.error, 'error');
		}
		throw new Error('Failed to send data');
	}
}
