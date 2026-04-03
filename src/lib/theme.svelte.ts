import { setStoredTheme, type Theme } from './theme-storage';

export const theme = $state<{ mode: Theme }>({ mode: 'light' });

export function toggleTheme(): void {
	const next = theme.mode === 'dark' ? 'light' : 'dark';
	theme.mode = next;
	setStoredTheme(next);
}
