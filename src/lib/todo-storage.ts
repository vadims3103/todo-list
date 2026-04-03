export type Todo = {
	id: string;
	title: string;
	done: boolean;
	createdAt: number;
};

const LEGACY_KEY = 'sveltekit-todos-v1';

function storageKey(username: string): string {
	return `sveltekit-todos-v1:${encodeURIComponent(username)}`;
}

function parseTodos(raw: string): Todo[] {
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(t): t is Todo =>
				t !== null &&
				typeof t === 'object' &&
				typeof (t as Todo).id === 'string' &&
				typeof (t as Todo).title === 'string' &&
				typeof (t as Todo).done === 'boolean' &&
				typeof (t as Todo).createdAt === 'number'
		);
	} catch {
		return [];
	}
}

export function loadTodos(username: string): Todo[] {
	if (typeof localStorage === 'undefined' || !username) return [];
	try {
		const key = storageKey(username);
		let raw = localStorage.getItem(key);
		if (!raw) {
			const legacyRaw = localStorage.getItem(LEGACY_KEY);
			if (legacyRaw) {
				const migrated = parseTodos(legacyRaw);
				if (migrated.length > 0) {
					localStorage.setItem(key, JSON.stringify(migrated));
				}
				localStorage.removeItem(LEGACY_KEY);
				return migrated;
			}
			return [];
		}
		return parseTodos(raw);
	} catch {
		return [];
	}
}

export function saveTodos(username: string, todos: Todo[]): void {
	if (typeof localStorage === 'undefined' || !username) return;
	try {
		localStorage.setItem(storageKey(username), JSON.stringify(todos));
	} catch {
		/* quota or private mode */
	}
}
