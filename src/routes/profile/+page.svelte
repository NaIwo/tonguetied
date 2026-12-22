<script lang="ts">
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const chosen = $derived(data.languages.find(({ code }) => code === data.user.learningLanguage));
</script>

<svelte:head>
	<title>Your profile – Tonguetied</title>
</svelte:head>

<div class="top">
	<header>
		<Logo />
		<form method="POST" action="?/logout">
			<button class="logout">Log out</button>
		</form>
	</header>

	<div class="hello">
		{#key chosen?.code}
			<p class="bubble" lang={chosen?.code} dir={chosen?.rtl ? 'rtl' : undefined}>
				{chosen?.greeting ?? 'Hello!'}
			</p>
		{/key}
		<h1>{data.user.name}</h1>
		<p aria-live="polite">
			{chosen ? `You are learning ${chosen.name}.` : 'Pick a language to learn.'}
		</p>
		{#if chosen}
			<p>Flashcards and exercises are on the way.</p>
		{/if}
	</div>
</div>

<main>
	<section aria-labelledby="language-title">
		<h2 id="language-title">Which language are you learning?</h2>
		<Form action="?/language" keepLatest>
			{#snippet children(_pending, choice)}
				{#if form?.languageError}
					<p class="error" role="alert">{form.languageError}</p>
				{/if}
				<ul class="languages">
					{#each data.languages as language (language.code)}
						<li>
							<button
								name="language"
								value={language.code}
								aria-pressed={language.code === (choice ?? chosen?.code)}
							>
								<span class="greeting" lang={language.code} dir={language.rtl ? 'rtl' : undefined}>
									{language.greeting}
								</span>
								<span>{language.name}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/snippet}
		</Form>
	</section>

	<section aria-labelledby="name-title">
		<h2 id="name-title">Name</h2>
		<Form action="?/name">
			{#snippet children(pending)}
				<Field
					name="name"
					label="What should we call you?"
					hint="You still log in as {data.user.username}."
					value={form?.name ?? data.user.name}
					error={form?.nameError}
					autocomplete="given-name"
				/>
				<div class="actions">
					<button class="button">{pending ? 'Saving…' : 'Save name'}</button>
					<p role="status">{form?.nameSaved ? 'Name saved' : ''}</p>
				</div>
			{/snippet}
		</Form>
	</section>

	<section aria-labelledby="password-title">
		<h2 id="password-title">Password</h2>
		<Form action="?/password" reset>
			{#snippet children(pending)}
				<input
					type="text"
					name="username"
					defaultValue={data.user.username}
					autocomplete="username"
					readonly
					hidden
				/>
				<Field
					name="current"
					type="password"
					label="Current password"
					error={form?.currentError}
					autocomplete="current-password"
				/>
				<Field
					name="next"
					type="password"
					label="New password"
					hint="At least 8 characters. Changing it logs you out on your other devices."
					error={form?.nextError}
					autocomplete="new-password"
				/>
				<div class="actions">
					<button class="button">{pending ? 'Changing…' : 'Change password'}</button>
					<p role="status">{form?.passwordSaved ? 'Password changed' : ''}</p>
				</div>
			{/snippet}
		</Form>
	</section>
</main>

<style>
	.top {
		background: var(--surface);
	}

	header,
	.hello,
	main {
		max-width: 80rem;
		margin-inline: auto;
		padding-inline: var(--gutter);
	}

	header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		padding-block: 1rem;
	}

	.logout {
		min-height: 2.75rem;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: 650 1.0625rem var(--body);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}

	.hello {
		padding-block: 1.5rem 3rem;
	}

	.hello p {
		margin: 0;
	}

	.hello .bubble {
		width: fit-content;
		padding: 0.9rem 1.8rem 1.1rem;
		border-radius: 2.5rem 2.5rem 2.5rem 0.35rem;
		background: var(--accent);
		color: var(--on-accent);
		font: 700 clamp(2rem, 8vw, 4rem) / 1.2 var(--display);
		letter-spacing: -0.04em;
		transform-origin: 0 100%;
		animation: say 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.15);
	}

	@keyframes say {
		from {
			opacity: 0;
			transform: scale(0.8);
		}
	}

	h1 {
		margin: 1.25rem 0 0.25rem;
		font: 700 1.5rem / 1.3 var(--display);
		letter-spacing: -0.03em;
		overflow-wrap: anywhere;
	}

	main {
		display: grid;
		gap: 3.5rem clamp(2rem, 6vw, 6rem);
		padding-block: 3rem 5rem;
	}

	main > * {
		min-width: 0;
	}

	h2 {
		margin: 0 0 1.25rem;
		overflow-wrap: anywhere;
		font: 650 1.25rem / 1.3 var(--display);
		letter-spacing: -0.03em;
	}

	.languages {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.25rem), 1fr));
		gap: 0.65rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.languages button {
		display: grid;
		gap: 0.15rem;
		width: 100%;
		height: 100%;
		padding: 0.9rem 1.1rem 1rem;
		border: 2px solid transparent;
		border-radius: 1.4rem 1.4rem 1.4rem 0.3rem;
		background: var(--surface);
		color: var(--muted);
		font: 500 1rem / 1.4 var(--body);
		text-align: left;
		cursor: pointer;
	}

	.languages button:hover {
		border-color: var(--muted);
	}

	.greeting {
		color: var(--text);
		font: 650 1.2rem / 1.4 var(--display);
		letter-spacing: -0.03em;
		text-align: left;
		white-space: nowrap;
	}

	.languages button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--on-accent);
	}

	[aria-pressed='true'] .greeting {
		color: inherit;
	}

	@media (forced-colors: active) {
		.languages button[aria-pressed='true'] {
			border-color: Highlight;
		}
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.25rem;
	}

	.actions p,
	.error {
		margin: 0;
		font-weight: 600;
	}

	.actions p {
		color: var(--success);
	}

	.error {
		color: var(--error);
	}

	@media (min-width: 60rem) {
		main {
			grid-template-columns: 1fr 1fr;
		}

		section:first-child {
			grid-column: 1 / -1;
		}
	}
</style>
