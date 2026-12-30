import { PRIVATE_SUPABASE_SERVICE_KEY } from '$app/env/private';
import { PUBLIC_SUPABASE_URL } from '$app/env/public';
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
	PUBLIC_SUPABASE_URL,
	PRIVATE_SUPABASE_SERVICE_KEY,
	{
		auth: {
			persistSession: false,
			autoRefreshToken: false
		}
	}
);
