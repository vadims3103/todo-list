<script lang="ts">
	import { browser } from '$app/environment';
	import { getStoredTheme } from '$lib/theme-storage';
	import { theme } from '$lib/theme.svelte';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();

	$effect(() => {
		if (!browser) return;
		const stored = getStoredTheme();
		if (stored) {
			theme.mode = stored;
			return;
		}
		theme.mode = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
	});

	$effect(() => {
		if (!browser) return;
		document.documentElement.classList.toggle('dark', theme.mode === 'dark');
		const meta = document.querySelector('meta[name="theme-color"]');
		if (meta) {
			meta.setAttribute('content', theme.mode === 'dark' ? '#09090b' : '#fafafa');
		}
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<div
	class="min-h-dvh bg-zinc-50 font-sans text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-100"
>
	{@render children()}
</div>
