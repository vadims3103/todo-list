import { json, type RequestHandler } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { env as publicEnv } from '$env/dynamic/public';
import { env as privateEnv } from '$env/dynamic/private';

export const POST: RequestHandler = async ({ request }) => {
	const url = publicEnv.PUBLIC_SUPABASE_URL;
	const serviceRoleKey = privateEnv.SUPABASE_SERVICE_ROLE_KEY;

	if (!url || !serviceRoleKey) {
		return json(
			{ error: 'Server is missing Supabase configuration.' },
			{ status: 500 }
		);
	}

	const auth = request.headers.get('authorization') ?? '';
	const match = auth.match(/^Bearer\s+(.+)$/i);
	const token = match?.[1];
	if (!token) {
		return json({ error: 'Missing bearer token.' }, { status: 401 });
	}

	const supabaseAdmin = createClient(url, serviceRoleKey, {
		auth: { persistSession: false, autoRefreshToken: false }
	});

	const { data, error } = await supabaseAdmin.auth.getUser(token);
	if (error || !data.user) {
		return json({ error: 'Invalid session.' }, { status: 401 });
	}

	const { error: delError } = await supabaseAdmin.auth.admin.deleteUser(data.user.id);
	if (delError) {
		return json({ error: delError.message }, { status: 500 });
	}

	return json({ ok: true });
};

