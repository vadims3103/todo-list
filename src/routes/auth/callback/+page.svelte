<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { supabase } from '$lib/supabaseClient';

	let status = $state<'working' | 'ok' | 'error'>('working');
	let message = $state('Confirming your email…');

	function cleanRedirectToHome() {
		// Remove the token fragment from the URL as soon as possible.
		try {
			history.replaceState(null, '', '/');
		} catch {}
		goto('/', { replaceState: true });
	}

	onMount(async () => {
		// Handle explicit errors from Supabase redirect (e.g. expired link).
		const err = page.url.searchParams.get('error_description') ?? page.url.searchParams.get('error');
		if (err) {
			status = 'error';
			message = decodeURIComponent(err);
			// Keep the user here so they can read the error.
			return;
		}

		try {
			// supabase-js (detectSessionInUrl=true by default) will parse the URL hash and persist a session.
			const { data, error } = await supabase.auth.getSession();
			if (error) {
				status = 'error';
				message = error.message;
				return;
			}

			if (data.session) {
				status = 'ok';
				message = 'Email confirmed. Your account is ready — you can now continue.';
				setTimeout(cleanRedirectToHome, 800);
				return;
			}

			// Some configurations redirect without a session; still treat as success.
			status = 'ok';
			message = 'Email confirmed. You can now sign in.';
			setTimeout(cleanRedirectToHome, 800);
		} catch {
			status = 'error';
			message = 'Could not complete confirmation. Please try the link again.';
		}
	});
</script>

<svelte:head>
	<title>Confirming…</title>
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-10 sm:py-16">
	<div
		class="rounded-2xl border border-zinc-200 bg-white/70 p-1 shadow-lg shadow-zinc-900/5 ring-1 ring-zinc-950/5 backdrop-blur-sm dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:shadow-xl dark:shadow-black/20 dark:ring-white/5"
	>
		<div class="rounded-xl bg-white/90 p-5 sm:p-6 dark:bg-zinc-900/80">
			<h1 class="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">Account</h1>
			<p class="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{message}</p>

			{#if status === 'working'}
				<div class="mt-5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
					<div class="h-full w-2/3 animate-pulse rounded-full bg-emerald-500/70"></div>
				</div>
			{:else if status === 'error'}
				<div class="mt-5">
					<a class="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-300" href="/"
						>Back to sign in</a
					>
				</div>
			{/if}
		</div>
	</div>
</div>

