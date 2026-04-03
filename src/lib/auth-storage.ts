const USERS_KEY = 'sveltekit-auth-users-v1';
const SESSION_KEY = 'sveltekit-auth-session-v1';

export type Session = { username: string };

type UserRecord = { salt: string; hash: string };
type Registry = Record<string, UserRecord>;

function hex(buf: ArrayBuffer): string {
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function digest(password: string, salt: string): Promise<string> {
	const data = new TextEncoder().encode(`${salt}\0${password}`);
	const buf = await crypto.subtle.digest('SHA-256', data);
	return hex(buf);
}

function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let out = 0;
	for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return out === 0;
}

function loadRegistry(): Registry {
	if (typeof localStorage === 'undefined') return {};
	try {
		const raw = localStorage.getItem(USERS_KEY);
		if (!raw) return {};
		const parsed = JSON.parse(raw) as unknown;
		if (parsed === null || typeof parsed !== 'object') return {};
		return parsed as Registry;
	} catch {
		return {};
	}
}

function saveRegistry(registry: Registry): void {
	if (typeof localStorage === 'undefined') return;
	try {
		localStorage.setItem(USERS_KEY, JSON.stringify(registry));
	} catch {
		/* quota */
	}
}

export function normalizeUsername(raw: string): string {
	return raw.trim().toLowerCase();
}

export function getSession(): Session | null {
	if (typeof localStorage === 'undefined') return null;
	try {
		const raw = localStorage.getItem(SESSION_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as unknown;
		if (
			parsed === null ||
			typeof parsed !== 'object' ||
			typeof (parsed as Session).username !== 'string' ||
			!(parsed as Session).username
		) {
			return null;
		}
		const { username } = parsed as Session;
		const registry = loadRegistry();
		if (!registry[normalizeUsername(username)]) {
			localStorage.removeItem(SESSION_KEY);
			return null;
		}
		return { username: normalizeUsername(username) };
	} catch {
		return null;
	}
}

export function clearSession(): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.removeItem(SESSION_KEY);
}

function setSessionUsername(username: string): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(SESSION_KEY, JSON.stringify({ username }));
}

export async function register(
	rawUsername: string,
	password: string
): Promise<{ ok: true } | { ok: false; message: string }> {
	const username = normalizeUsername(rawUsername);
	if (username.length < 2) {
		return { ok: false, message: 'Username must be at least 2 characters.' };
	}
	if (password.length < 6) {
		return { ok: false, message: 'Password must be at least 6 characters.' };
	}
	const registry = loadRegistry();
	if (registry[username]) {
		return { ok: false, message: 'That username is already taken.' };
	}
	const salt = crypto.randomUUID();
	const hash = await digest(password, salt);
	registry[username] = { salt, hash };
	saveRegistry(registry);
	setSessionUsername(username);
	return { ok: true };
}

export async function login(
	rawUsername: string,
	password: string
): Promise<{ ok: true } | { ok: false; message: string }> {
	const username = normalizeUsername(rawUsername);
	const registry = loadRegistry();
	const rec = registry[username];
	if (!rec) {
		return { ok: false, message: 'Invalid username or password.' };
	}
	const hash = await digest(password, rec.salt);
	if (!timingSafeEqual(hash, rec.hash)) {
		return { ok: false, message: 'Invalid username or password.' };
	}
	setSessionUsername(username);
	return { ok: true };
}

export function logout(): void {
	clearSession();
}
