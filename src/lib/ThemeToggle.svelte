<script lang="ts">
	import { theme, toggleTheme } from './theme.svelte';
</script>

<button
	type="button"
	class="flex size-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white/90 text-zinc-700 shadow-sm backdrop-blur-sm transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:bg-zinc-800"
	onclick={toggleTheme}
	aria-label={theme.mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
>
	{#if theme.mode === 'dark'}
		<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
			<circle cx="12" cy="12" r="4" />
			<path
				d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
				stroke-linecap="round"
			/>
		</svg>
	{:else}
		<svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
			<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke-linecap="round" />
		</svg>
	{/if}
</button>
