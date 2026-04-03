export const THEME_STORAGE_KEY = 'sveltekit-theme-v1';

export type Theme = 'light' | 'dark';

export function getStoredTheme(): Theme | null {
	if (typeof localStorage === 'undefined') return null;
	const v = localStorage.getItem(THEME_STORAGE_KEY);
	return v === 'light' || v === 'dark' ? v : null;
}

export function setStoredTheme(t: Theme): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(THEME_STORAGE_KEY, t);
}
