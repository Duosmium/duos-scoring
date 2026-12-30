import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_SENTRY_DSN: { public: true, static: true },
	PUBLIC_SENTRY_ENV: { public: true, static: true },
	PUBLIC_SUPABASE_URL: { public: true, static: true },
	PUBLIC_SUPABASE_ANON_KEY: { public: true, static: true },
	PRIVATE_GH_APP_ID: { static: true },
	PRIVATE_GH_APP_KEY: { static: true },
	PRIVATE_GH_INSTALLATION_ID: { static: true },
	DATABASE_URL: { static: true },
	PRIVATE_SUPABASE_SERVICE_KEY: { static: true }
});
