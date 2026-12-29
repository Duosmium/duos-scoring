import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { sentrySvelteKit } from '@sentry/sveltekit';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sentrySvelteKit({
			sourceMapsUploadOptions: {
				org: 'sciolyid',
				project: 'duos-scoring',
				authToken: process.env.PRIVATE_SENTRY_AUTH_TOKEN,
				telemetry: false
			}
		}),
		tailwindcss(),
		sveltekit()
	],
	build: {
		target: 'es2022'
	},
	oxc: {
		target: 'es2022'
	},
	css: {
		preprocessorOptions: {
			scss: {
				loadPaths: ['node_modules']
			}
		}
	}
});
