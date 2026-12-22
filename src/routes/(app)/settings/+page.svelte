<script lang="ts">
	import Choices from '#lib/components/Choices.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import { LEVEL_NAMES, LEVELS } from '#lib/levels.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const settings = $derived(data.settings);
	const languages = $derived(
		data.languages.map(({ code, name, greeting, rtl, taught }) => ({
			value: code,
			title: greeting,
			note: name,
			lang: code,
			rtl,
			taught
		}))
	);
	const levels = LEVELS.map((level) => ({ value: level, title: level, note: LEVEL_NAMES[level] }));
</script>

<svelte:head>
	<title>Settings – Tonguetied</title>
</svelte:head>

{#snippet save(pending: boolean, label: string, saved: boolean | undefined)}
	<div class="actions">
		<button class="button">{pending ? 'Saving…' : label}</button>
		<p role="status">{saved ? 'Saved' : ''}</p>
	</div>
{/snippet}

{#snippet problem(error: string | undefined)}
	{#if error}<p class="error" role="alert">{error}</p>{/if}
{/snippet}

<main>
	<h1>Settings</h1>

	<section class="wide" aria-labelledby="native-title">
		<h2 id="native-title">I speak</h2>
		<Form action="?/native" keepLatest>
			{#snippet children(_pending, choice)}
				{@render problem(form?.nativeError)}
				<Choices name="native" options={languages} chosen={choice ?? settings.nativeLanguage} />
			{/snippet}
		</Form>
	</section>

	<section class="wide" aria-labelledby="language-title">
		<h2 id="language-title">I am learning</h2>
		<Form action="?/language" keepLatest>
			{#snippet children(_pending, choice)}
				{@render problem(form?.languageError)}
				<Choices
					name="language"
					options={languages.filter(({ taught }) => taught)}
					chosen={choice ?? settings.learningLanguage}
				/>
			{/snippet}
		</Form>
	</section>

	<section class="wide" aria-labelledby="level-title">
		<h2 id="level-title">My level</h2>
		<Form action="?/level" keepLatest>
			{#snippet children(_pending, choice)}
				{@render problem(form?.levelError)}
				<Choices name="level" options={levels} chosen={choice ?? settings.level} />
			{/snippet}
		</Form>
	</section>

	<section aria-labelledby="interests-title">
		<h2 id="interests-title">Interests</h2>
		<Form action="?/interests">
			{#snippet children(pending)}
				<Field
					name="interests"
					label="What do you like to talk about?"
					hint="One per line. The teacher adds what you mention in lessons."
					rows={5}
					value={form?.interests ?? settings.interests}
					error={form?.interestsError}
				/>
				{@render save(pending, 'Save interests', form?.interestsSaved)}
			{/snippet}
		</Form>
	</section>

	<section aria-labelledby="models-title">
		<h2 id="models-title">Claude models</h2>
		<Form action="?/models">
			{#snippet children(pending)}
				<Field
					name="teacher"
					label="Lessons"
					value={form?.teacher ?? settings.teacherModel}
					error={form?.teacherError}
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
				/>
				<Field
					name="helper"
					label="Topics and reviews"
					hint="opus, sonnet, haiku, fable or a full model name."
					value={form?.helper ?? settings.helperModel}
					error={form?.helperError}
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
				/>
				{@render save(pending, 'Save models', form?.modelsSaved)}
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
					hint="You still log in as {settings.username}."
					value={form?.name ?? settings.name}
					error={form?.nameError}
					autocomplete="given-name"
				/>
				{@render save(pending, 'Save name', form?.nameSaved)}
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
					defaultValue={settings.username}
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
					hint="At least 8 characters. Logs out your other devices."
					error={form?.nextError}
					autocomplete="new-password"
				/>
				{@render save(pending, 'Change password', form?.passwordSaved)}
			{/snippet}
		</Form>
	</section>

	<form class="wide" method="POST" action="?/logout">
		<button class="link">Log out</button>
	</form>
</main>

<style>
	main {
		display: grid;
		gap: 3rem clamp(2rem, 6vw, 6rem);
		width: min(100%, 80rem);
		margin-inline: auto;
		padding: 1.5rem var(--gutter) 5rem;
	}

	main > * {
		min-width: 0;
	}

	h1 {
		margin: 0;
		font: 700 clamp(1.75rem, 6vw, 2.5rem) / 1.15 var(--display);
		letter-spacing: -0.04em;
	}

	h2 {
		margin: 0 0 1.25rem;
		overflow-wrap: anywhere;
		font: 650 1.25rem / 1.3 var(--display);
		letter-spacing: -0.03em;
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

		h1,
		.wide {
			grid-column: 1 / -1;
		}
	}
</style>
