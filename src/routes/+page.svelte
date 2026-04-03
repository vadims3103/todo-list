<script lang="ts">
	import { onMount } from 'svelte';
	import ThemeToggle from '$lib/ThemeToggle.svelte';
	import { supabase } from '$lib/supabaseClient';

	type DbTask = {
		id: number;
		user_id: string;
		title: string;
		description: string | null;
		is_done: boolean;
		due_date: string | null;
		created_at: string;
		updated_at: string;
	};

	type Todo = {
		id: number;
		title: string;
		done: boolean;
		createdAt: string;
	};

	type Filter = 'all' | 'active' | 'completed';

	let todos = $state<Todo[]>([]);
	let filter = $state<Filter>('all');
	let draft = $state('');
	let hydrated = $state(false);
	let editingId = $state<number | null>(null);
	let editDraft = $state('');

	let authHydrated = $state(false);
	let session = $state<import('@supabase/supabase-js').Session | null>(null);
	let authMode = $state<'login' | 'register'>('login');
	let authEmail = $state('');
	let authPassword = $state('');
	let authError = $state('');
	let authNotice = $state('');
	let authBusy = $state(false);
	let deleteBusy = $state(false);

	onMount(() => {
		let alive = true;
		(async () => {
			const { data } = await supabase.auth.getSession();
			if (!alive) return;
			session = data.session;
			authHydrated = true;
		})();

		const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
			session = s;
		});

		return () => {
			alive = false;
			sub.subscription.unsubscribe();
		};
	});

	$effect(() => {
		if (!authHydrated) return;
		if (!session) {
			todos = [];
			hydrated = false;
			editingId = null;
			editDraft = '';
			return;
		}
		(async () => {
			const { data, error } = await supabase
				.from('tasks')
				.select('id,user_id,title,is_done,created_at')
				.order('created_at', { ascending: false });
			if (error) {
				authError = error.message;
				todos = [];
				hydrated = true;
				return;
			}
			const rows = (data ?? []) as Pick<DbTask, 'id' | 'user_id' | 'title' | 'is_done' | 'created_at'>[];
			todos = rows.map((t) => ({
				id: t.id,
				title: t.title,
				done: t.is_done,
				createdAt: t.created_at
			}));
			hydrated = true;
		})();
	});

	const visible = $derived.by(() => {
		switch (filter) {
			case 'active':
				return todos.filter((t) => !t.done);
			case 'completed':
				return todos.filter((t) => t.done);
			default:
				return todos;
		}
	});

	const activeCount = $derived(todos.filter((t) => !t.done).length);
	const completedCount = $derived(todos.length - activeCount);

	function addTodo() {
		const title = draft.trim();
		if (!title) return;
		if (!session) return;
		(async () => {
			const { data, error } = await supabase
				.from('tasks')
				.insert({ user_id: session.user.id, title, is_done: false })
				.select('id,user_id,title,is_done,created_at')
				.single();
			if (error) {
				authError = error.message;
				return;
			}
			const row = data as Pick<DbTask, 'id' | 'user_id' | 'title' | 'is_done' | 'created_at'>;
			todos = [
				{ id: row.id, title: row.title, done: row.is_done, createdAt: row.created_at },
				...todos
			];
			draft = '';
		})();
	}

	function toggle(id: number) {
		if (!session) return;
		const next = todos.find((t) => t.id === id);
		if (!next) return;
		const newDone = !next.done;
		todos = todos.map((t) => (t.id === id ? { ...t, done: newDone } : t));
		(async () => {
			const { error } = await supabase
				.from('tasks')
				.update({ is_done: newDone })
				.eq('id', id)
				.eq('user_id', session.user.id);
			if (error) {
				authError = error.message;
			}
		})();
	}

	function remove(id: number) {
		if (editingId === id) cancelEdit();
		todos = todos.filter((t) => t.id !== id);
		if (!session) return;
		(async () => {
			const { error } = await supabase
				.from('tasks')
				.delete()
				.eq('id', id)
				.eq('user_id', session.user.id);
			if (error) authError = error.message;
		})();
	}

	function clearCompleted() {
		if (!session) return;
		const toDelete = todos.filter((t) => t.done).map((t) => t.id);
		todos = todos.filter((t) => !t.done);
		if (toDelete.length === 0) return;
		(async () => {
			const { error } = await supabase
				.from('tasks')
				.delete()
				.in('id', toDelete)
				.eq('user_id', session.user.id);
			if (error) authError = error.message;
		})();
	}

	function commitEdit() {
		const id = editingId;
		if (id === null) return;
		const trimmed = editDraft.trim();
		editingId = null;
		editDraft = '';
		if (trimmed === '') return;
		todos = todos.map((t) => (t.id === id ? { ...t, title: trimmed } : t));
		if (!session) return;
		(async () => {
			const { error } = await supabase
				.from('tasks')
				.update({ title: trimmed })
				.eq('id', id)
				.eq('user_id', session.user.id);
			if (error) authError = error.message;
		})();
	}

	function cancelEdit() {
		editingId = null;
		editDraft = '';
	}

	function startEdit(todo: Todo) {
		if (editingId !== null && editingId !== todo.id) {
			commitEdit();
		}
		editingId = todo.id;
		editDraft = todo.title;
	}

	function onEditKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			commitEdit();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			cancelEdit();
		}
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			addTodo();
		}
	}

	function focusSelect(node: HTMLInputElement) {
		queueMicrotask(() => {
			node.focus();
			node.select();
		});
		return {};
	}

	function handleLogout() {
		(async () => {
			await supabase.auth.signOut();
		})();
		draft = '';
		authError = '';
	}

	async function deleteAccount() {
		if (!session) return;
		authError = '';

		const ok = confirm(
			'Delete your account?\n\nThis will permanently remove your account and all your tasks from the database.'
		);
		if (!ok) return;

		deleteBusy = true;
		try {
			const res = await fetch('/api/delete-account', {
				method: 'POST',
				headers: { Authorization: `Bearer ${session.access_token}` }
			});
			const body = (await res.json().catch(() => ({}))) as { error?: string };
			if (!res.ok) {
				authError = body.error ?? 'Failed to delete account.';
				return;
			}
			await supabase.auth.signOut();
		} catch {
			authError = 'Failed to delete account.';
		} finally {
			deleteBusy = false;
		}
	}

	async function submitAuth(e: SubmitEvent) {
		e.preventDefault();
		authError = '';
		authNotice = '';
		authBusy = true;
		const email = authEmail.trim();
		const password = authPassword;
		const res =
			authMode === 'register'
				? await supabase.auth.signUp({ email, password })
				: await supabase.auth.signInWithPassword({ email, password });
		authBusy = false;
		if (res.error) {
			authError = res.error.message;
			return;
		}

		authPassword = '';

		if (authMode === 'register') {
			// If email confirmations are enabled in Supabase, signUp succeeds but no session is created yet.
			if (!res.data.session) {
				authNotice = `Check your email (${email}) to confirm your account, then come back and sign in.`;
			}
		}
	}

	function switchAuthMode(mode: 'login' | 'register') {
		authMode = mode;
		authError = '';
	}
</script>

<svelte:head>
	<title>{session ? 'Todos' : 'Sign in'}</title>
	<meta name="description" content="A simple todo list built with SvelteKit and Svelte 5" />
</svelte:head>

<div
	class="mx-auto flex min-h-[calc(100dvh-1.5rem)] max-w-lg flex-col px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-10 sm:min-h-[calc(100dvh-3rem)] sm:pb-16 sm:pt-16"
>
	{#if !authHydrated}
		<p class="py-20 text-center text-sm text-zinc-500 dark:text-zinc-500">Loading…</p>
	{:else if !session}
		<div class="mb-6 flex justify-end">
			<ThemeToggle />
		</div>
		<header class="mb-8 text-center">
			<h1 class="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
				Todos
			</h1>
			<p class="mt-2 text-sm text-zinc-600 dark:text-zinc-500">Sign in to sync your list</p>
		</header>

		<div
			class="rounded-2xl border border-zinc-200 bg-white/70 p-1 shadow-lg shadow-zinc-900/5 ring-1 ring-zinc-950/5 backdrop-blur-sm dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:shadow-xl dark:shadow-black/20 dark:ring-white/5"
		>
			<div class="rounded-xl bg-white/90 p-5 sm:p-6 dark:bg-zinc-900/80">
				<div
					class="mb-5 flex gap-1 rounded-lg bg-zinc-100/90 p-1 ring-1 ring-zinc-200 dark:bg-zinc-950/60 dark:ring-zinc-800/80"
				>
					<button
						type="button"
						class="flex-1 rounded-md py-2 text-xs font-medium transition {authMode === 'login'
							? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
							: 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}"
						onclick={() => switchAuthMode('login')}
					>
						Sign in
					</button>
					<button
						type="button"
						class="flex-1 rounded-md py-2 text-xs font-medium transition {authMode === 'register'
							? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
							: 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}"
						onclick={() => switchAuthMode('register')}
					>
						Create account
					</button>
				</div>

				<form class="space-y-4" onsubmit={submitAuth}>
					<div>
						<label for="auth-email" class="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
							>Email</label
						>
						<input
							id="auth-email"
							type="email"
							class="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:placeholder:text-zinc-600"
							bind:value={authEmail}
							autocomplete="email"
							required
							aria-invalid={authError ? true : undefined}
						/>
					</div>
					<div>
						<label for="auth-pass" class="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
							>Password</label
						>
						<input
							id="auth-pass"
							type="password"
							class="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:placeholder:text-zinc-600"
							bind:value={authPassword}
							autocomplete={authMode === 'register' ? 'new-password' : 'current-password'}
							required
							minlength="6"
						/>
					</div>
					{#if authMode === 'register'}
						<p class="text-xs leading-relaxed text-zinc-500 dark:text-zinc-500">
							You may receive a confirmation email to finish creating your account. After confirming,
							you’ll be redirected back here.
						</p>
					{/if}
				{#if authError}
					<p class="text-sm text-rose-600 dark:text-rose-400" role="alert">{authError}</p>
				{/if}
				{#if authNotice}
					<p class="text-sm text-emerald-700 dark:text-emerald-300" role="status">{authNotice}</p>
				{/if}
					<button
						type="submit"
						class="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
						disabled={authBusy}
					>
						{authBusy ? 'Please wait…' : authMode === 'register' ? 'Create account' : 'Sign in'}
					</button>
				</form>

				<p class="mt-4 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-600">
					This app uses Supabase for email/password auth and a Postgres database for tasks.
				</p>
			</div>
		</div>
	{:else}
	<header class="mb-10 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
		<div class="text-center sm:text-left">
			<h1 class="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
				Todos
			</h1>
				<p class="mt-2 text-sm text-zinc-600 dark:text-zinc-500">
					Signed in as <span class="text-zinc-800 dark:text-zinc-400">{session.user.email}</span>
				</p>
		</div>
		<div class="flex items-center justify-center gap-2 sm:justify-end sm:self-start">
			<ThemeToggle />
			<button
				type="button"
				class="inline-flex h-10 items-center rounded-lg border border-rose-200 bg-white/90 px-4 text-sm font-medium text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900/60 dark:bg-zinc-900/80 dark:text-rose-300 dark:hover:border-rose-900 dark:hover:bg-rose-950/30"
				onclick={deleteAccount}
				disabled={deleteBusy}
			>
				{deleteBusy ? 'Deleting…' : 'Delete account'}
			</button>
			<button
				type="button"
				class="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white/90 px-4 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
				onclick={handleLogout}
			>
				Log out
			</button>
		</div>
	</header>

	<div
		class="rounded-2xl border border-zinc-200 bg-white/70 p-1 shadow-lg shadow-zinc-900/5 ring-1 ring-zinc-950/5 backdrop-blur-sm dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:shadow-xl dark:shadow-black/20 dark:ring-white/5"
	>
		<div class="rounded-xl bg-white/90 p-4 sm:p-5 dark:bg-zinc-900/80">
			<div class="flex gap-2">
				<input
					class="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:placeholder:text-zinc-600"
					placeholder="What needs doing?"
					bind:value={draft}
					onkeydown={onKeydown}
					autocomplete="off"
					aria-label="New todo title"
				/>
				<button
					type="button"
					class="shrink-0 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
					onclick={addTodo}
					disabled={!draft.trim()}
				>
					Add
				</button>
			</div>

			<div
				class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800/80"
				role="tablist"
				aria-label="Filter todos"
			>
				<div
					class="flex gap-1 rounded-lg bg-zinc-100/90 p-1 ring-1 ring-zinc-200 dark:bg-zinc-950/60 dark:ring-zinc-800/80"
				>
					{#each ['all', 'active', 'completed'] as f (f)}
						<button
							type="button"
							role="tab"
							aria-selected={filter === f}
							class="rounded-md px-3 py-1.5 text-xs font-medium capitalize transition {filter === f
								? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
								: 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300'}"
							onclick={() => (filter = f as Filter)}
						>
							{f}
						</button>
					{/each}
				</div>
				{#if completedCount > 0}
					<button
						type="button"
						class="text-xs font-medium text-zinc-500 underline-offset-2 hover:text-rose-600 hover:underline dark:hover:text-rose-400"
						onclick={clearCompleted}
					>
						Clear completed
					</button>
				{/if}
			</div>
		</div>

		<ul class="divide-y divide-zinc-200 px-2 pb-2 dark:divide-zinc-800/80" aria-live="polite">
			{#if visible.length === 0}
				<li class="px-3 py-10 text-center text-sm text-zinc-500 dark:text-zinc-600">
					{#if todos.length === 0}
						No todos yet. Add one above.
					{:else if filter === 'active'}
						Nothing left to do. Nice.
					{:else if filter === 'completed'}
						No completed items.
					{:else}
						No todos.
					{/if}
				</li>
			{:else}
				{#each visible as todo (todo.id)}
					<li
						class="group flex items-center gap-3 px-3 py-3 transition hover:bg-zinc-100/80 sm:px-4 dark:hover:bg-zinc-800/30"
					>
						<input
							type="checkbox"
							class="size-4 shrink-0 rounded border-zinc-300 bg-white text-emerald-600 focus:ring-emerald-500/30 dark:border-zinc-600 dark:bg-zinc-950"
							checked={todo.done}
							onchange={() => toggle(todo.id)}
							aria-label="Mark as {todo.done ? 'active' : 'complete'}"
						/>
						{#if editingId === todo.id}
							<input
								class="min-w-0 flex-1 rounded-md border border-emerald-500/50 bg-white px-2 py-1 text-sm text-zinc-900 outline-none ring-2 ring-emerald-500/20 dark:bg-zinc-950 dark:text-zinc-100"
								bind:value={editDraft}
								onblur={() => commitEdit()}
								onkeydown={onEditKeydown}
								use:focusSelect
								aria-label="Edit todo title"
							/>
						{:else}
							<span
								role="button"
								tabindex="0"
								class="min-w-0 flex-1 cursor-text truncate rounded px-0.5 py-0.5 text-left text-sm hover:bg-zinc-200/80 dark:hover:bg-zinc-800/50 {todo.done
									? 'text-zinc-400 line-through dark:text-zinc-500'
									: 'text-zinc-800 dark:text-zinc-200'}"
								ondblclick={() => startEdit(todo)}
								onkeydown={(e) => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										startEdit(todo);
									}
								}}
								title="Double-click to edit"
							>
								{todo.title}
							</span>
						{/if}
						<div class="flex shrink-0 items-center gap-0.5">
							{#if editingId !== todo.id}
								<button
									type="button"
									class="rounded-md p-1.5 text-zinc-400 opacity-100 transition hover:bg-zinc-200 hover:text-zinc-800 md:opacity-0 md:group-hover:opacity-100 dark:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
									onclick={() => startEdit(todo)}
									aria-label="Edit todo"
								>
									<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
										<path
											d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
										<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke-linecap="round" stroke-linejoin="round" />
									</svg>
								</button>
							{/if}
							<button
								type="button"
								class="rounded-md p-1.5 text-zinc-400 opacity-100 transition hover:bg-zinc-200 hover:text-rose-600 md:opacity-0 md:group-hover:opacity-100 dark:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-rose-400 {editingId === todo.id
									? 'md:opacity-100'
									: ''}"
								onclick={() => remove(todo.id)}
								aria-label="Delete todo"
							>
								<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" />
								</svg>
							</button>
						</div>
					</li>
				{/each}
			{/if}
		</ul>
	</div>

	{#if todos.length > 0}
		<p class="mt-6 text-center text-xs text-zinc-500 dark:text-zinc-600">
			{activeCount} active · {completedCount} completed
		</p>
	{/if}
	{/if}
</div>
