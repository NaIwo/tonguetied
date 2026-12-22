<script lang="ts">
	import Choices from '#lib/components/Choices.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Save from '#lib/components/Save.svelte';
	import { LEVEL_NAMES, LEVELS } from '#lib/levels.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const settings = $derived(data.settings);
	/** Everything else can wait until there is enough to start a lesson. */
	const ready = $derived(settings.nativeLanguage && settings.learningLanguage && settings.level);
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

{#snippet problem(error: string | undefined)}
	{#if error}<p class="error" role="alert">{error}</p>{/if}
{/snippet}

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

{#if ready}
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
				<Save label="Save interests" {pending} saved={form?.interestsSaved} />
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
				<Save label="Save name" {pending} saved={form?.nameSaved} />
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
				<Save label="Change password" {pending} saved={form?.passwordSaved} />
			{/snippet}
		</Form>
	</section>
{/if}

<form class="wide" method="POST" action="?/logout">
	<button class="link">Log out</button>
</form>

<style>
	.error {
		margin: 0;
		color: var(--error);
		font-weight: 600;
	}
</style>
