import {
	PUBLIC_SUPABASE_ANON_KEY,
	PUBLIC_SUPABASE_URL
} from '$env/static/public';
import type { LayoutLoad } from './$types';
import {
	createBrowserClient,
	createServerClient,
	isBrowser
} from '@supabase/ssr';

export const load: LayoutLoad = async ({ parent, fetch, depends }) => {
	depends('supabase:auth');

	const data = await parent();

	const supabase = isBrowser()
		? createBrowserClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
				global: {
					fetch
				}
			})
		: createServerClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
				global: {
					fetch
				},
				cookies: {
					getAll() {
						return data.cookies;
					}
				}
			});

	return { supabase, session: data.session, user: data.supabaseUser };
};
