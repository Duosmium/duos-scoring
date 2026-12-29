<script lang="ts">
	import QRCode from 'qrcode';

	interface Props {
		url: string;
		class?: string;
	}

	let { url, class: className = '' }: Props = $props();

	let qrCode = $state<string>();

	$effect(() => {
		let cancelled = false;
		QRCode.toDataURL(url, { scale: 6 }).then((dataUrl) => {
			if (!cancelled) {
				qrCode = dataUrl;
			}
		});
		return () => {
			cancelled = true;
		};
	});
</script>

<img class={className} alt={url} src={qrCode} />
